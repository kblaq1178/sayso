alter table briefs add column if not exists owner_sub text;
alter table runs add column if not exists owner_sub text;

create index if not exists briefs_owner_sub on briefs (owner_sub);
create index if not exists runs_owner_sub on runs (owner_sub);
