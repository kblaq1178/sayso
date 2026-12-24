import { briefFromInput } from "@/lib/briefs";
import { deleteBrief, getBrief, saveBrief } from "@/lib/store";
import { privateJson, refusePreviewWrite, requireApiViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireApiViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  const brief = await getBrief(id, identity.sub);
  if (!brief) return privateJson({ error: "Brief not found" }, 404);
  return privateJson(brief);
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireApiViewer(request);
  if (identity instanceof Response) return identity;
  const preview = refusePreviewWrite(identity);
  if (preview) return preview;
  const { id } = await context.params;
  const existing = await getBrief(id, identity.sub);
  if (!existing) return privateJson({ error: "Brief not found" }, 404);
  const body = (await request.json()) as Record<string, unknown>;
  if (existing.sample) {
    const copy = briefFromInput(body);
    await saveBrief(copy, identity.sub);
    return privateJson(copy);
  }
  const brief = briefFromInput(body, existing);
  await saveBrief(brief, identity.sub);
  return privateJson(brief);
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireApiViewer(request);
  if (identity instanceof Response) return identity;
  const preview = refusePreviewWrite(identity);
  if (preview) return preview;
  const { id } = await context.params;
  const deleted = await deleteBrief(id, identity.sub);
  if (!deleted) return privateJson({ error: "Brief not found" }, 404);
  return new Response(null, { status: 204, headers: { "cache-control": "private, no-store" } });
}
