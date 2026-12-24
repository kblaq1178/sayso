import { getIntegrationStatus } from "@/lib/config";
import { presignGet } from "@/lib/pipeline/hippius";
import { getRun } from "@/lib/store";
import { requireApiViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ runId: string; kind: string }> },
) {
  const identity = await requireApiViewer(_request);
  if (identity instanceof Response) return identity;
  const { runId, kind } = await context.params;
  const run = await getRun(runId, identity.sub);
  if (!run) {
    return Response.json(
      { error: "Not found" },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }
  const media = run.media.find((item) => item.kind === kind);
  if (media?.hippiusKey && getIntegrationStatus().hippius) {
    const url = await presignGet(media.hippiusKey);
    return new Response(null, {
      status: 302,
      headers: { Location: url, "cache-control": "private, no-store" },
    });
  }
  return new Response(null, {
    status: 302,
    headers: { Location: `/api/media/${runId}/${kind}`, "cache-control": "private, no-store" },
  });
}
