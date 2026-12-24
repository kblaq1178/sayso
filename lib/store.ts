import { SAMPLE_BRIEFS } from "./sample-briefs";
import { sql } from "./db";
import type { CampaignBrief, MediaRef, RunRecord } from "./types";
import { sha256Hex } from "./hash";

interface PayloadRow {
  payload: unknown;
  owner_sub: string | null;
}

function canAccess(ownerSub: string | null | undefined, viewerSub: string): boolean {
  return !ownerSub || ownerSub === viewerSub;
}

interface MediaRow {
  content_type: string;
  sha256: string;
  size_bytes: number;
  bytes: Buffer | Uint8Array;
}

function parsePayload<T>(payload: unknown): T {
  return (typeof payload === "string" ? JSON.parse(payload) : payload) as T;
}

export async function ensureSeedBriefs(): Promise<void> {
  const rows = await sql<{ count: string }>("select count(*)::text as count from briefs");
  if (Number(rows[0]?.count ?? 0) > 0) return;
  for (const brief of SAMPLE_BRIEFS) {
    await sql(
      "insert into briefs (id, payload, created_at, updated_at) values ($1, $2::jsonb, $3, $4) on conflict (id) do nothing",
      [brief.id, JSON.stringify(brief), brief.createdAt, brief.updatedAt],
    );
  }
}

export async function listBriefs(viewerSub: string): Promise<CampaignBrief[]> {
  await ensureSeedBriefs();
  const rows = await sql<PayloadRow>(
    "select payload, owner_sub from briefs where owner_sub is null or owner_sub = $1 order by updated_at desc",
    [viewerSub],
  );
  return rows.map((row) => parsePayload<CampaignBrief>(row.payload));
}

export async function getBrief(id: string, viewerSub?: string): Promise<CampaignBrief | null> {
  await ensureSeedBriefs();
  const rows = await sql<PayloadRow>("select payload, owner_sub from briefs where id = $1", [id]);
  const row = rows[0];
  if (!row) return null;
  if (viewerSub && !canAccess(row.owner_sub, viewerSub)) return null;
  return parsePayload<CampaignBrief>(row.payload);
}

export async function countOwnedBriefs(viewerSub: string): Promise<number> {
  const rows = await sql<{ count: string }>(
    "select count(*)::text as count from briefs where owner_sub = $1",
    [viewerSub],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function saveBrief(brief: CampaignBrief, viewerSub?: string): Promise<CampaignBrief> {
  const owner = brief.sample ? null : (viewerSub ?? null);
  await sql(
    `insert into briefs (id, payload, owner_sub, created_at, updated_at)
     values ($1, $2::jsonb, $3, $4, $5)
     on conflict (id) do update set payload = excluded.payload, owner_sub = coalesce(briefs.owner_sub, excluded.owner_sub), updated_at = excluded.updated_at`,
    [brief.id, JSON.stringify(brief), owner, brief.createdAt, brief.updatedAt],
  );
  return brief;
}

export async function deleteBrief(id: string, viewerSub: string): Promise<boolean> {
  const existing = await getBrief(id, viewerSub);
  if (!existing || existing.sample) return false;
  await sql("delete from briefs where id = $1 and owner_sub = $2", [id, viewerSub]);
  return true;
}

export async function listRuns(viewerSub: string): Promise<RunRecord[]> {
  const rows = await sql<PayloadRow>(
    "select payload, owner_sub from runs where owner_sub is null or owner_sub = $1 order by created_at desc",
    [viewerSub],
  );
  return rows.map((row) => parsePayload<RunRecord>(row.payload));
}

export async function getRun(id: string, viewerSub?: string): Promise<RunRecord | null> {
  const rows = await sql<PayloadRow>("select payload, owner_sub from runs where id = $1", [id]);
  const row = rows[0];
  if (!row) return null;
  if (viewerSub && !canAccess(row.owner_sub, viewerSub)) return null;
  return parsePayload<RunRecord>(row.payload);
}

export async function countRecentRuns(viewerSub: string): Promise<number> {
  const rows = await sql<{ count: string }>(
    "select count(*)::text as count from runs where owner_sub = $1 and created_at > now() - interval '1 hour'",
    [viewerSub],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function countActiveRuns(viewerSub: string): Promise<number> {
  const rows = await sql<{ count: string }>(
    `select count(*)::text as count from runs
     where owner_sub = $1 and payload->>'status' in ('queued', 'running')`,
    [viewerSub],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function storedBytesForViewer(viewerSub: string): Promise<number> {
  const rows = await sql<{ total: string }>(
    `select coalesce(sum(m.size_bytes), 0)::text as total
     from media_objects m
     join runs r on r.id = m.run_id
     where r.owner_sub = $1`,
    [viewerSub],
  );
  return Number(rows[0]?.total ?? 0);
}

export async function saveRun(run: RunRecord, viewerSub?: string): Promise<RunRecord> {
  const next = { ...run, updatedAt: new Date().toISOString() };
  await sql(
    `insert into runs (id, brief_id, payload, owner_sub, created_at, updated_at)
     values ($1, $2, $3::jsonb, $4, $5, $6)
     on conflict (id) do update set payload = excluded.payload, brief_id = excluded.brief_id, updated_at = excluded.updated_at`,
    [next.id, next.briefId, JSON.stringify(next), viewerSub ?? null, next.createdAt, next.updatedAt],
  );
  return next;
}

export async function saveMedia(options: {
  runId: string;
  kind: MediaRef["kind"];
  contentType: string;
  bytes: Buffer;
}): Promise<MediaRef> {
  const sha256 = sha256Hex(options.bytes);
  const id = `${options.runId}:${options.kind}`;
  await sql(
    `insert into media_objects (id, run_id, kind, content_type, sha256, size_bytes, bytes)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (id) do update set content_type = excluded.content_type, sha256 = excluded.sha256, size_bytes = excluded.size_bytes, bytes = excluded.bytes`,
    [id, options.runId, options.kind, options.contentType, sha256, options.bytes.length, options.bytes],
  );
  return {
    kind: options.kind,
    contentType: options.contentType,
    sha256,
    sizeBytes: options.bytes.length,
  };
}

export async function getMedia(
  runId: string,
  kind: string,
): Promise<{ contentType: string; sha256: string; bytes: Buffer } | null> {
  const rows = await sql<MediaRow>(
    "select content_type, sha256, size_bytes, bytes from media_objects where run_id = $1 and kind = $2",
    [runId, kind],
  );
  const row = rows[0];
  if (!row) return null;
  const bytes = Buffer.isBuffer(row.bytes) ? row.bytes : Buffer.from(row.bytes);
  return { contentType: row.content_type, sha256: row.sha256, bytes };
}

export async function updateMediaHippius(
  runId: string,
  kind: MediaRef["kind"],
  hippiusKey: string,
  playbackUrl?: string,
): Promise<void> {
  const run = await getRun(runId);
  if (!run) return;
  run.media = run.media.map((item) =>
    item.kind === kind ? { ...item, hippiusKey, playbackUrl } : item,
  );
  await saveRun(run);
}
