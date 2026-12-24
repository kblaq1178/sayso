import { getRun } from "@/lib/store";
import { privateJson, requireApiViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireApiViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  const run = await getRun(id, identity.sub);
  if (!run) return privateJson({ error: "Receipt not found" }, 404);
  return privateJson({
    kind: "delivery-receipt",
    receiptId: run.receiptId,
    runId: run.id,
    briefTitle: run.briefTitle,
    status: run.status,
    scorecard: run.scorecard,
    subnets: run.subnets,
    compression: run.compression,
    media: run.media,
    createdAt: run.createdAt,
    updatedAt: run.updatedAt,
  });
}
