import { getMedia, getRun } from "@/lib/store";
import { requireApiViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

const KINDS = new Set(["original", "compressed", "srt", "receipt"]);

export async function GET(
  request: Request,
  context: { params: Promise<{ runId: string; kind: string }> },
) {
  const identity = await requireApiViewer(request);
  if (identity instanceof Response) return identity;
  const { runId, kind } = await context.params;
  if (!KINDS.has(kind) || !/^run_[a-f0-9]+$/.test(runId)) {
    return Response.json(
      { error: "Not found" },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }
  const run = await getRun(runId, identity.sub);
  const media = await getMedia(runId, kind);
  if (!run || !media) {
    return Response.json(
      { error: "Not found" },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  const url = new URL(request.url);
  const download = url.searchParams.get("download") === "1";
  const filename =
    kind === "srt"
      ? "captions.srt"
      : kind === "receipt"
        ? "delivery-receipt.json"
        : kind === "compressed"
          ? "compressed.mp4"
          : run.originalFilename || "original.mp4";

  const size = media.bytes.length;
  const range = request.headers.get("range");
  const headers: Record<string, string> = {
    "Content-Type": media.contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    ...(download ? { "Content-Disposition": `attachment; filename="${filename}"` } : {}),
  };

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Number(match[2]) : size - 1;
    if (start >= size || end >= size || start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    const chunk = media.bytes.subarray(start, end + 1);
    return new Response(new Uint8Array(chunk), {
      status: 206,
      headers: {
        ...headers,
        "Content-Length": String(chunk.length),
        "Content-Range": `bytes ${start}-${end}/${size}`,
      },
    });
  }

  return new Response(new Uint8Array(media.bytes), {
    headers: {
      ...headers,
      "Content-Length": String(size),
    },
  });
}
