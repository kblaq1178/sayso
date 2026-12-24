import { describe, expect, it } from "vitest";
import {
  alreadyEfficientDetail,
  compressedOutputExists,
  compressionWasSkipped,
  isAlreadyEfficientCompression,
  skippedCompressionStats,
  vidaioCompressionReason,
} from "../lib/compression";
import { VidaioError } from "../lib/pipeline/vidaio";
import type { RunRecord } from "../lib/types";

describe("already-efficient compression", () => {
  it("recognizes Vidaio INPUT_ALREADY_COMPRESSED as a skip, not a failure", () => {
    const error = new VidaioError(
      "INPUT_ALREADY_COMPRESSED video is already efficient. Choose a different video.",
      undefined,
      "INPUT_ALREADY_COMPRESSED",
    );
    expect(isAlreadyEfficientCompression(error)).toBe(true);
    expect(vidaioCompressionReason(error)).toMatch(/already efficient/i);
    expect(alreadyEfficientDetail()).toBe("Vidaio reported the video was already efficient.");
  });

  it("does not treat an unrelated compression failure as already efficient", () => {
    const error = new VidaioError("INPUT_TOO_LONG video exceeds the limit.", undefined, "INPUT_TOO_LONG");
    expect(isAlreadyEfficientCompression(error)).toBe(false);
  });

  it("records skipped compression without inventing an after size or a verified result", () => {
    const stats = skippedCompressionStats(
      1_048_576,
      "INPUT_ALREADY_COMPRESSED video is already efficient. Choose a different video.",
    );
    expect(stats).toEqual({
      beforeBytes: 1_048_576,
      afterBytes: null,
      codec: null,
      verified: false,
      skipped: true,
      reason: "INPUT_ALREADY_COMPRESSED video is already efficient. Choose a different video.",
    });

    const run = {
      compression: stats,
      media: [{ kind: "original", contentType: "video/mp4", sha256: "abc", sizeBytes: 1_048_576 }],
      subnets: [
        {
          id: "vidaio-compression",
          name: "Vidaio",
          netuid: 85,
          role: "Video compression",
          status: "skipped",
          latencyMs: 1200,
          inputSha256: "abc",
          outputSha256: null,
          detail: alreadyEfficientDetail(),
        },
      ],
    } as Pick<RunRecord, "compression" | "media" | "subnets">;

    expect(compressionWasSkipped(run)).toBe(true);
    expect(compressedOutputExists(run)).toBe(false);
  });
});
