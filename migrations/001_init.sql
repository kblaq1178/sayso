create table if not exists briefs (
  id text primary key,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists runs (
  id text primary key,
  brief_id text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists media_objects (
  id text primary key,
  run_id text not null,
  kind text not null,
  content_type text not null,
  sha256 text not null,
  size_bytes integer not null,
  bytes bytea not null,
  created_at timestamptz not null default now()
);

create index if not exists media_objects_run_kind on media_objects (run_id, kind);
