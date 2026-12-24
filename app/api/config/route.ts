import { getIntegrationStatus } from "@/lib/config";
import { privateJson, requireApiViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireApiViewer(request);
  if (identity instanceof Response) return identity;
  return privateJson(getIntegrationStatus());
}
