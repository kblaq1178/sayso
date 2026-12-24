import { vidaioKey } from "../config";

const API = "https://api.vidaio.io";

export class VidaioError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

function headers(extra?: Record<string, string>): Record<string, string> {
  const key = vidaioKey();
  return {
    "X-API-Key": key,
    Authorization: `Bearer ${key}`,
    ...extra,
  };
}

async function readError(response: Response): Promise<VidaioError> {
  const text = await response.text();
  try {
    const json = JSON.parse(text) as { detail?: string; code?: string };
    return new VidaioError(json.detail || text || response.statusText, response.status, json.code);
  } catch {
    return new VidaioError(text || response.statusText, response.status);
  }
}

export async function estimateByDuration(
  operation: "transcription" | "compression",
  durationSeconds: number,
): Promise<{ credits: string; duration_seconds: string } | null> {
  const url = new URL(`${API}/estimate`);
  url.searchParams.set("operation", operation);
  url.searchParams.set("duration_seconds", String(durationSeconds));
  if (operation === "compression") url.searchParams.set("tier", "Standard");
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) return null;
  return (await response.json()) as { credits: string; duration_seconds: string };
}

export async function uploadVideo(bytes: Buffer, contentType: string): Promise<string> {
  const start = await fetch(`${API}/uploads`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ size_bytes: bytes.length, content_type: contentType }),
  });
  if (!start.ok) throw await readError(start);
  const upload = (await start.json()) as {
    upload_id: string;
    put_url: string;
    headers: Record<string, string>;
  };
  const put = await fetch(upload.put_url, {
    method: "PUT",
    headers: upload.headers,
    body: new Uint8Array(bytes),
  });
  if (!put.ok) {
    throw new VidaioError(`Vidaio upload PUT failed (${put.status})`, put.status);
  }
  return upload.upload_id;
}

async function startJob(
  path: "/transcription" | "/compression",
  body: Record<string, unknown>,
  idempotencyKey: string,
): Promise<string> {
  const response = await fetch(`${API}${path}`, {
    method: "POST",
    headers: headers({
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    }),
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await readError(response);
  const json = (await response.json()) as { task_id: string };
  return json.task_id;
}

export async function startTranscription(uploadId: string, runId: string): Promise<string> {
  return startJob(
    "/transcription",
    { upload_id: uploadId, language: "auto", diarize: true },
    `${runId}-transcription`,
  );
}

export async function startCompression(uploadId: string, runId: string): Promise<string> {
  return startJob(
    "/compression",
    {
      upload_id: uploadId,
      compression_type: "Medium",
      codec: "h264",
      tier: "Standard",
    },
    `${runId}-compression`,
  );
}

interface TaskStatus {
  status: string;
  message?: string | null;
  code?: string | null;
  download_url?: string | null;
  progress?: number | null;
}

export async function waitForTask(
  operation: "transcription" | "compression",
  taskId: string,
  onProgress?: (status: TaskStatus) => Promise<void> | void,
  timeoutMs = 25 * 60_000,
): Promise<TaskStatus> {
  const deadline = Date.now() + timeoutMs;
  let delay = 4000;
  while (Date.now() < deadline) {
    const response = await fetch(`${API}/${operation}/${taskId}`, {
      headers: headers(),
      cache: "no-store",
    });
    if (response.status === 429) {
      const retry = Number(response.headers.get("Retry-After") || "5");
      await sleep(Math.max(retry, 1) * 1000);
      continue;
    }
    if (!response.ok) throw await readError(response);
    const status = (await response.json()) as TaskStatus;
    await onProgress?.(status);
    if (status.status === "completed") return status;
    if (status.status === "failed" || status.status === "cancelled") {
      throw new VidaioError(
        [status.code, status.message].filter(Boolean).join(" ") || `${operation} ${status.status}`,
        undefined,
        status.code ?? undefined,
      );
    }
    await sleep(delay);
    delay = Math.min(Math.round(delay * 1.4), 20_000);
  }
  throw new VidaioError(`${operation} timed out`);
}

export async function fetchTranscriptionArtifacts(taskId: string): Promise<{
  json: unknown;
  srt: string;
  result: Record<string, unknown>;
}> {
  const resultRes = await fetch(`${API}/transcription/${taskId}/result`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!resultRes.ok) throw await readError(resultRes);
  const result = (await resultRes.json()) as Record<string, unknown>;

  const jsonRes = await fetch(`${API}/transcription/${taskId}/subtitles?format=json`, {
    headers: headers(),
    cache: "no-store",
  });
  const srtRes = await fetch(`${API}/transcription/${taskId}/subtitles?format=srt`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!srtRes.ok) throw await readError(srtRes);
  const srt = await srtRes.text();
  let json: unknown = null;
  if (jsonRes.ok) {
    json = await jsonRes.json();
  }
  return { json, srt, result };
}

export async function fetchCompressionResult(taskId: string): Promise<{
  bytes: Buffer;
  result: Record<string, unknown>;
}> {
  const resultRes = await fetch(`${API}/compression/${taskId}/result`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!resultRes.ok) throw await readError(resultRes);
  const result = (await resultRes.json()) as { download_url: string };
  const fileRes = await fetch(result.download_url);
  if (!fileRes.ok) {
    throw new VidaioError(`Could not download compressed video (${fileRes.status})`, fileRes.status);
  }
  const bytes = Buffer.from(await fileRes.arrayBuffer());
  return { bytes, result };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
