import { briefFromInput } from "@/lib/briefs";
import { MAX_BRIEFS, quotaError } from "@/lib/quotas";
import { countOwnedBriefs, listBriefs, saveBrief } from "@/lib/store";
import { privateJson, refusePreviewWrite, requireApiViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireApiViewer(request);
  if (identity instanceof Response) return identity;
  return privateJson(await listBriefs(identity.sub));
}

export async function POST(request: Request) {
  const identity = await requireApiViewer(request);
  if (identity instanceof Response) return identity;
  const preview = refusePreviewWrite(identity);
  if (preview) return preview;
  if ((await countOwnedBriefs(identity.sub)) >= MAX_BRIEFS) {
    return quotaError("This account already has the maximum number of saved briefs.");
  }
  const body = (await request.json()) as Record<string, unknown>;
  const brief = briefFromInput(body);
  await saveBrief(brief, identity.sub);
  return privateJson(brief, 201);
}
