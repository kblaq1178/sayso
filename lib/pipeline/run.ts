import {
  alreadyEfficientDetail,
  isAlreadyEfficientCompression,
  skippedCompressionStats,
  vidaioCompressionReason,
} from "../compression";
import { getIntegrationStatus } from "../config";
import { sha256Hex, sha256Json } from "../hash";
import { scoreBrief } from "../scoring";
import { getBrief, getMedia, getRun, saveMedia, saveRun } from "../store";
import { buildTranscript } from "../transcript";
import type { RunRecord, SubnetRecord } from "../types";
import { ensureBucket, putObject } from "./hippius";
import { checkBriefWithKitani } from "./kitani";
import {
  fetchCompressionResult,
  fetchTranscriptionArtifacts,
  startCompression,
  startTranscription,
  uploadVideo,
  waitForTask,
} from "./vidaio";

const locks = globalThis as unknown as { saysoLocks?: Set<string> };
locks.saysoLocks ??= new Set();

function subnet(
  partial: Omit<SubnetRecord, "latencyMs" | "inputSha256" | "outputSha256"> &
    Partial<Pick<SubnetRecord, "latencyMs" | "inputSha256" | "outputSha256">>,
): SubnetRecord {
  return {
    latencyMs: null,
    inputSha256: null,
    outputSha256: null,
    ...partial,
  };
}

async function patch(runId: string, update: Partial<RunRecord> & { message?: string; stage?: string }) {
  const current = await getRun(runId);
  if (!current) return null;
  return saveRun({ ...current, ...update });
}

export async function executeRun(runId: string): Promise<void> {
  if (locks.saysoLocks!.has(runId)) return;
  locks.saysoLocks!.add(runId);
  try {
    await executeRunInner(runId);
  } finally {
    locks.saysoLocks!.delete(runId);
  }
}

async function executeRunInner(runId: string): Promise<void> {
  const run = await getRun(runId);
  if (!run || run.status === "completed") return;
  const brief = await getBrief(run.briefId);
  const original = await getMedia(runId, "original");
  if (!brief || !original) {
    await patch(runId, {
      status: "failed",
      stage: "failed",
      message: "The brief or uploaded video is missing.",
      error: "The brief or uploaded video is missing.",
    });
    return;
  }

  const integrations = getIntegrationStatus();
  const originalHash = original.sha256;
  await patch(runId, {
    status: "running",
    stage: "starting",
    message: "Starting the delivery check.",
    error: null,
  });

  const subnets: SubnetRecord[] = [];
  let transcript = run.transcript;
  let compressedBytes: Buffer | null = null;
  let compressedHash: string | null = null;
  let srtHash: string | null = null;

  // --- Vidaio SN85: transcription + compression ---
  if (!integrations.vidaio) {
    subnets.push(
      subnet({
        id: "vidaio-transcription",
        name: "Vidaio",
        netuid: 85,
        role: "Timed transcription",
        status: "unverified",
        detail: "VIDAIO_API_KEY is not set. Transcription was not run.",
        inputSha256: originalHash,
      }),
      subnet({
        id: "vidaio-compression",
        name: "Vidaio",
        netuid: 85,
        role: "Video compression",
        status: "unverified",
        detail: "VIDAIO_API_KEY is not set. Compression was not run.",
        inputSha256: originalHash,
      }),
    );
    await patch(runId, {
      subnets: [...subnets],
      stage: "vidaio",
      message: "Vidaio is not configured. Transcription and compression stay UNVERIFIED.",
      compression: {
        beforeBytes: original.bytes.length,
        afterBytes: null,
        codec: null,
        verified: false,
      },
    });
  } else {
    const vidaioStarted = Date.now();
    let compressionStartedAt: number | null = null;
    try {
      await patch(runId, { stage: "vidaio-upload", message: "Uploading the video to Vidaio." });
      const uploadId = await uploadVideo(original.bytes, original.contentType);

      await patch(runId, {
        stage: "vidaio-transcription",
        message: "Vidaio is transcribing the video with speaker labels when available.",
      });
      const transcriptionStarted = Date.now();
      const transcriptionTask = await startTranscription(uploadId, runId);
      await waitForTask("transcription", transcriptionTask, async (status) => {
        await patch(runId, {
          message: status.message || `Transcription ${status.status}.`,
        });
      });
      const artifacts = await fetchTranscriptionArtifacts(transcriptionTask);
      transcript = buildTranscript({
        json: artifacts.json,
        srt: artifacts.srt,
        language:
          typeof artifacts.result.subtitles === "object" && artifacts.result.subtitles
            ? String((artifacts.result.subtitles as { source_language?: string }).source_language ?? "")
            : undefined,
        speakers:
          typeof artifacts.result.subtitles === "object" && artifacts.result.subtitles
            ? Number((artifacts.result.subtitles as { speakers?: number }).speakers ?? 0) || undefined
            : undefined,
      });
      if (!transcript) {
        throw new Error("Vidaio completed transcription but returned no timed segments.");
      }
      const srtMedia = await saveMedia({
        runId,
        kind: "srt",
        contentType: "application/x-subrip",
        bytes: Buffer.from(transcript.srt, "utf8"),
      });
      srtHash = srtMedia.sha256;
      subnets.push(
        subnet({
          id: "vidaio-transcription",
          name: "Vidaio",
          netuid: 85,
          role: "Timed transcription",
          status: "ok",
          latencyMs: Date.now() - transcriptionStarted,
          inputSha256: originalHash,
          outputSha256: sha256Hex(transcript.srt),
          detail: `Transcription completed${transcript.speakers ? ` with ${transcript.speakers} speaker label(s)` : ""}.`,
          taskIds: [transcriptionTask],
        }),
      );

      await patch(runId, {
        transcript,
        media: upsertMedia(run.media, srtMedia),
        subnets: [...subnets],
        stage: "vidaio-compression",
        message: "Vidaio is compressing the video.",
      });

      const compressionStarted = Date.now();
      compressionStartedAt = compressionStarted;
      const compressionTask = await startCompression(uploadId, runId);
      await waitForTask("compression", compressionTask, async (status) => {
        await patch(runId, {
          message: status.message || `Compression ${status.status}.`,
        });
      });
      const compressed = await fetchCompressionResult(compressionTask);
      compressedBytes = compressed.bytes;
      const compressedMedia = await saveMedia({
        runId,
        kind: "compressed",
        contentType: "video/mp4",
        bytes: compressed.bytes,
      });
      compressedHash = compressedMedia.sha256;
      subnets.push(
        subnet({
          id: "vidaio-compression",
          name: "Vidaio",
          netuid: 85,
          role: "Video compression",
          status: "ok",
          latencyMs: Date.now() - compressionStarted,
          inputSha256: originalHash,
          outputSha256: compressedHash,
          detail: `Compressed from ${original.bytes.length} to ${compressed.bytes.length} bytes.`,
          taskIds: [compressionTask],
        }),
      );
      const latest = await getRun(runId);
      await patch(runId, {
        media: upsertMedia(latest?.media ?? [], compressedMedia),
        compression: {
          beforeBytes: original.bytes.length,
          afterBytes: compressed.bytes.length,
          codec: "h264",
          verified: true,
        },
        subnets: [...subnets],
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Vidaio request failed.";
      const alreadyEfficient = Boolean(transcript) && isAlreadyEfficientCompression(error);
      if (!subnets.some((row) => row.id === "vidaio-transcription")) {
        subnets.push(
          subnet({
            id: "vidaio-transcription",
            name: "Vidaio",
            netuid: 85,
            role: "Timed transcription",
            status: "failed",
            latencyMs: Date.now() - vidaioStarted,
            inputSha256: originalHash,
            detail,
          }),
        );
      }
      if (!subnets.some((row) => row.id === "vidaio-compression")) {
        subnets.push(
          subnet({
            id: "vidaio-compression",
            name: "Vidaio",
            netuid: 85,
            role: "Video compression",
            status: alreadyEfficient ? "skipped" : transcript ? "failed" : "unverified",
            latencyMs: Date.now() - (compressionStartedAt ?? vidaioStarted),
            inputSha256: originalHash,
            detail: alreadyEfficient
              ? alreadyEfficientDetail()
              : transcript
                ? detail
                : "Compression did not run because transcription failed.",
          }),
        );
      }
      await patch(runId, {
        subnets: [...subnets],
        transcript,
        compression: alreadyEfficient
          ? skippedCompressionStats(original.bytes.length, vidaioCompressionReason(error))
          : {
              beforeBytes: original.bytes.length,
              afterBytes: compressedBytes?.length ?? null,
              codec: compressedBytes ? "h264" : null,
              verified: Boolean(compressedBytes),
            },
        message: alreadyEfficient
          ? "Vidaio reported the video was already efficient. The original upload is the delivered file."
          : detail,
      });
    }
  }

  // --- Kitani SN132 ---
  const afterVidaio = await getRun(runId);
  transcript = afterVidaio?.transcript ?? transcript;
  let kitaniResult = null;
  let kitaniError: string | null = null;
  if (!integrations.kitani) {
    subnets.push(
      subnet({
        id: "kitani-compliance",
        name: "Kitani",
        netuid: 132,
        role: "Brief compliance check",
        status: "unverified",
        detail: "KITANI_API_KEY is not set. The brief check was not run.",
        inputSha256: transcript ? sha256Hex(transcript.text) : null,
      }),
    );
  } else if (!transcript) {
    subnets.push(
      subnet({
        id: "kitani-compliance",
        name: "Kitani",
        netuid: 132,
        role: "Brief compliance check",
        status: "unverified",
        detail: "No verified transcript was available, so Kitani was not asked to score the brief.",
      }),
    );
  } else {
    const started = Date.now();
    await patch(runId, {
      stage: "kitani",
      message: "Kitani is checking the transcript against the brief.",
      subnets: [...subnets],
    });
    try {
      const checked = await checkBriefWithKitani(brief, transcript);
      kitaniResult = checked.result;
      subnets.push(
        subnet({
          id: "kitani-compliance",
          name: "Kitani",
          netuid: 132,
          role: "Brief compliance check",
          status: "ok",
          latencyMs: Date.now() - started,
          inputSha256: sha256Json({ briefId: brief.id, transcript: transcript.text }),
          outputSha256: sha256Hex(checked.raw),
          detail: `Kitani model ${checked.model} returned structured compliance JSON.`,
        }),
      );
    } catch (error) {
      kitaniError = error instanceof Error ? error.message : "Kitani request failed.";
      subnets.push(
        subnet({
          id: "kitani-compliance",
          name: "Kitani",
          netuid: 132,
          role: "Brief compliance check",
          status: "failed",
          latencyMs: Date.now() - started,
          inputSha256: sha256Hex(transcript.text),
          detail: kitaniError,
        }),
      );
    }
  }

  const scorecard = scoreBrief({
    brief,
    transcript,
    kitani: kitaniResult,
    kitaniConfigured: integrations.kitani,
    kitaniError,
  });

  // Future stages (not built in this MVP):
  // - Chutes SN64 vision checks on keyframes
  // - Desearch SN22 checks that mentioned offers are still current

  const receiptDraft = {
    receiptId: run.receiptId,
    runId,
    briefId: brief.id,
    briefTitle: brief.title,
    originalSha256: originalHash,
    compressedSha256: compressedHash,
    srtSha256: srtHash,
    scorecard,
    subnets,
  };

  // --- Hippius SN75 ---
  if (!integrations.hippius) {
    subnets.push(
      subnet({
        id: "hippius-storage",
        name: "Hippius",
        netuid: 75,
        role: "Object storage for video, captions, and receipt",
        status: "unverified",
        detail:
          "Hippius S3 credentials or bucket are not set. Files stay in Sayso's own store and are not on Hippius.",
        inputSha256: sha256Json(receiptDraft),
      }),
    );
  } else {
    const started = Date.now();
    await patch(runId, {
      stage: "hippius",
      message: "Storing the compressed video, captions, and receipt on Hippius.",
      scorecard,
      subnets: [...subnets],
    });
    try {
      await ensureBucket();
      const stored: string[] = [];
      const latest = await getRun(runId);
      const compressed = await getMedia(runId, "compressed");
      const srt = await getMedia(runId, "srt");
      if (compressed) {
        const put = await putObject({
          key: `sayso/${runId}/compressed.mp4`,
          body: compressed.bytes,
          contentType: "video/mp4",
        });
        stored.push(put.key);
        if (latest) {
          latest.media = latest.media.map((item) =>
            item.kind === "compressed"
              ? { ...item, hippiusKey: put.key, playbackUrl: put.playbackUrl }
              : item,
          );
          await saveRun(latest);
        }
      }
      if (srt) {
        const put = await putObject({
          key: `sayso/${runId}/captions.srt`,
          body: srt.bytes,
          contentType: "application/x-subrip",
        });
        stored.push(put.key);
      }
      const receiptBytes = Buffer.from(JSON.stringify({ ...receiptDraft, subnets }, null, 2));
      const receiptMedia = await saveMedia({
        runId,
        kind: "receipt",
        contentType: "application/json",
        bytes: receiptBytes,
      });
      const receiptPut = await putObject({
        key: `sayso/${runId}/receipt.json`,
        body: receiptBytes,
        contentType: "application/json",
      });
      stored.push(receiptPut.key);
      subnets.push(
        subnet({
          id: "hippius-storage",
          name: "Hippius",
          netuid: 75,
          role: "Object storage for video, captions, and receipt",
          status: "ok",
          latencyMs: Date.now() - started,
          inputSha256: sha256Hex(receiptBytes),
          outputSha256: sha256Hex(stored.join("\n")),
          detail: `Stored ${stored.join(", ")}. Playback uses a time-limited presigned URL.`,
        }),
      );
      const afterStore = await getRun(runId);
      await patch(runId, {
        media: upsertMedia(afterStore?.media ?? [], {
          ...receiptMedia,
          hippiusKey: receiptPut.key,
          playbackUrl: receiptPut.playbackUrl,
        }),
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Hippius request failed.";
      subnets.push(
        subnet({
          id: "hippius-storage",
          name: "Hippius",
          netuid: 75,
          role: "Object storage for video, captions, and receipt",
          status: "failed",
          latencyMs: Date.now() - started,
          inputSha256: sha256Json(receiptDraft),
          detail,
        }),
      );
    }
  }

  const receiptBytes = Buffer.from(
    JSON.stringify(
      {
        kind: "delivery-receipt",
        receiptId: run.receiptId,
        runId,
        brief: { id: brief.id, title: brief.title, brand: brief.brand, platform: brief.platform },
        originalSha256: originalHash,
        compressedSha256: compressedHash,
        srtSha256: srtHash,
        scorecard,
        subnets,
        createdAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
  const receiptMedia = await saveMedia({
    runId,
    kind: "receipt",
    contentType: "application/json",
    bytes: receiptBytes,
  });
  const finalRun = await getRun(runId);
  await saveRun({
    ...(finalRun ?? run),
    status: "completed",
    stage: "done",
    message: "Delivery receipt ready.",
    transcript,
    scorecard,
    subnets,
    media: upsertMedia(finalRun?.media ?? run.media, receiptMedia),
    error: null,
  });
}

function upsertMedia(list: RunRecord["media"], item: RunRecord["media"][number]) {
  const next = list.filter((row) => row.kind !== item.kind);
  next.push(item);
  return next;
}

export function scheduleRun(runId: string) {
  void executeRun(runId).catch(async (error) => {
    const message = error instanceof Error ? error.message : "Run failed.";
    await patch(runId, { status: "failed", stage: "failed", message, error: message });
  });
}
