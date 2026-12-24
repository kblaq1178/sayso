import { getRun } from "@/lib/store";
import { scheduleRun } from "@/lib/pipeline/run";
import { privateJson, requireApiViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireApiViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  const run = await getRun(id, identity.sub);
  if (!run) return privateJson({ error: "Run not found" }, 404);
  if (
    identity.stage !== "preview" &&
    (run.status === "queued" || run.status === "running")
  ) {
    scheduleRun(id);
  }
  return privateJson(run);
}
