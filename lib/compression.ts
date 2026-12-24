import type { CompressionStats, RunRecord, SubnetRecord } from "./types";

export function isAlreadyEfficientCompression(error: unknown): boolean {
  const code =
    error && typeof error === "object" && "code" in error && typeof error.code === "string"
      ? error.code
      : "";
  const message = error instanceof Error ? error.message : String(error ?? "");
  const haystack = `${code} ${message}`;
  return (
    /INPUT_ALREADY_COM/i.test(haystack) ||
    /already efficient/i.test(haystack) ||
    /already compressed/i.test(haystack)
  );
}

export function vidaioCompressionReason(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = typeof error.code === "string" ? error.code.trim() : "";
    const message = error instanceof Error ? error.message.trim() : "";
    if (code && message && !message.includes(code)) return `${code} ${message}`.trim();
    if (message) return message;
    if (code) return code;
  }
  if (error instanceof Error && error.message.trim()) return error.message.trim();
  return "video is already efficient. Choose a different video.";
}

export function alreadyEfficientDetail(): string {
  return "Vidaio reported the video was already efficient.";
}

export function skippedCompressionStats(beforeBytes: number, reason: string): CompressionStats {
  return {
    beforeBytes,
    afterBytes: null,
    codec: null,
    verified: false,
    skipped: true,
    reason,
  };
}

export function compressionWasSkipped(run: Pick<RunRecord, "compression" | "subnets">): boolean {
  if (run.compression?.skipped) return true;
  return run.subnets.some((row) => row.id === "vidaio-compression" && row.status === "skipped");
}

export function compressedOutputExists(
  run: Pick<RunRecord, "compression" | "media">,
): boolean {
  return (
    run.compression?.afterBytes != null && run.media.some((item) => item.kind === "compressed")
  );
}

export function compressionSubnetSkipped(row: SubnetRecord): boolean {
  return row.id === "vidaio-compression" && row.status === "skipped";
}
