-- 관리자 › 🗓️ 일정. 고치거나 지운 일정과 새로 넣은 일정만 저장(매달 반복 일정은 화면이 만든다).
-- 관리자만 읽고 쓴다. 여러 번 실행해도 안전.
create table if not exists public.ops_events (
  ym         text        not null check (ym ~ '^\d{4}-\d{2}$'),
  key        text        not null,
  kind       text        not null default 'etc' check (kind in ('free','sulsul','buy','etc')),
  title      text        not null default '',
  short      text        not null default '',
  short_end  text        not null default '',
  start_date date,
  end_date   date,
  when_text  text        not null default '',
  certainty  text        not null default '확정' check (certainty in ('확정','쯤','미정')),
  hidden     boolean     not null default false,
  updated_at timestamptz not null default now(),
  primary key (ym, key)
);

alter table public.ops_events enable row level security;

drop policy if exists ops_events_admin on public.ops_events;
create policy ops_events_admin on public.ops_events
  for all using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.ops_events to anon, authenticated, service_role;
