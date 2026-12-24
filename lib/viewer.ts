import { headers } from "next/headers";
import { requireIdentity, type VerifiedIdentity } from "../cursor/identity";

export async function requireApiViewer(request: Request): Promise<VerifiedIdentity | Response> {
  return requireIdentity(request);
}

export async function requirePageViewer(): Promise<VerifiedIdentity | null> {
  const identity = await requireIdentity(await headers());
  if (identity instanceof Response) return null;
  return identity;
}

export function refusePreviewWrite(identity: VerifiedIdentity): Response | null {
  if (identity.stage === "preview") {
    return Response.json(
      { error: "This preview cannot save briefs or start a delivery check." },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }
  return null;
}

export function privateJson(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}
