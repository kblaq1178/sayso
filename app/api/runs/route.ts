import { MAX_UPLOAD_BYTES } from "@/lib/config";
import { newId } from "@/lib/ids";
import { scheduleRun } from "@/lib/pipeline/run";
import {
  MAX_ACTIVE_RUNS,
  MAX_RUNS_PER_HOUR,
  MAX_STORED_BYTES,
  quotaError,
} from "@/lib/quotas";
import {
  countActiveRuns,
  countRecentRuns,
  getBrief,
  listRuns,
  saveMedia,
  saveRun,
  storedBytesForViewer,
} from "@/lib/store";
import type { RunRecord } from "@/lib/types";
import { privateJson, refusePreviewWrite, requireApiViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ALLOWED = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-matroska",
  "video/x-msvideo",
  "application/octet-stream",
]);

export async function GET(request: Request) {
  const identity = await requireApiViewer(request);
  if (identity instanceof Response) return identity;
  return privateJson(await listRuns(identity.sub));
}

export async function POST(request: Request) {
  const identity = await requireApiViewer(request);
  if (identity instanceof Response) return identity;
  const preview = refusePreviewWrite(identity);
  if (preview) return preview;

  if ((await countRecentRuns(identity.sub)) >= MAX_RUNS_PER_HOUR) {
    return quotaError("Too many delivery checks in the last hour. Try again later.");
  }
  if ((await countActiveRuns(identity.sub)) >= MAX_ACTIVE_RUNS) {
    return quotaError("Two delivery checks are already running. Wait for one to finish.");
  }

  const form = await request.formData();
  const briefId = String(form.get("briefId") ?? "");
  const file = form.get("video");
  if (!briefId) return privateJson({ error: "Choose a campaign brief." }, 400);
  if (!(file instanceof File)) return privateJson({ error: "Upload a video file." }, 400);
  if (file.size <= 0) return privateJson({ error: "The video file is empty." }, 400);
  if (file.size > MAX_UPLOAD_BYTES) {
    return privateJson({ error: "Videos must be 80 MB or smaller in this prototype." }, 400);
  }
  if ((await storedBytesForViewer(identity.sub)) + file.size > MAX_STORED_BYTES) {
    return quotaError("This account has reached its stored-video limit.");
  }
  const contentType = file.type || "video/mp4";
  if (!ALLOWED.has(contentType) && !file.name.match(/\.(mp4|mov|webm|mkv|avi)$/i)) {
    return privateJson({ error: "Upload an MP4, MOV, WebM, MKV, or AVI file." }, 400);
  }
  const brief = await getBrief(briefId, identity.sub);
  if (!brief) return privateJson({ error: "Brief not found." }, 404);

  const bytes = Buffer.from(await file.arrayBuffer());
  const id = newId("run");
  const now = new Date().toISOString();
  const media = await saveMedia({
    runId: id,
    kind: "original",
    contentType: contentType === "application/octet-stream" ? "video/mp4" : contentType,
    bytes,
  });
  const run: RunRecord = {
    id,
    briefId: brief.id,
    briefTitle: brief.title,
    status: "queued",
    stage: "queued",
    message: "Video received. The delivery check is starting.",
    createdAt: now,
    updatedAt: now,
    originalFilename: file.name,
    originalBytes: bytes.length,
    durationSeconds: null,
    transcript: null,
    scorecard: null,
    compression: {
      beforeBytes: bytes.length,
      afterBytes: null,
      codec: null,
      verified: false,
    },
    media: [media],
    subnets: [],
    receiptId: newId("rcpt"),
    error: null,
  };
  await saveRun(run, identity.sub);
  scheduleRun(id);
  return privateJson(run, 202);
}
