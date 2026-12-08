-- Run once in the Supabase SQL editor.
create table if not exists public.runs (
  id           uuid primary key,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  file_name    text not null,
  file_size    bigint not null,
  sha256       text not null,
  storage_path text not null,
  status       text not null check (status in ('processing', 'done', 'error')),
  error        text,
  model        text,
  facts        jsonb,
  result       jsonb,
  duration_ms  integer
);
create index if not exists runs_created_at_idx on public.runs (created_at desc);

-- Only the server (service-role key) talks to the table; block anonymous access.
alter table public.runs enable row level security;

-- Private bucket for uploaded policy PDFs.
insert into storage.buckets (id, name, public)
values ('policies', 'policies', false)
on conflict (id) do nothing;
