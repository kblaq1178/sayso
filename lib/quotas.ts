export const MAX_RUNS_PER_HOUR = 8;
export const MAX_ACTIVE_RUNS = 2;
export const MAX_STORED_BYTES = 400 * 1024 * 1024;
export const MAX_BRIEFS = 40;

export function quotaError(message: string): Response {
  return Response.json(
    { error: message },
    { status: 429, headers: { "cache-control": "private, no-store", "retry-after": "3600" } },
  );
}
