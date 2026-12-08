-- 미니 챌린지 앱 안 신청 + 활동지·키트 파일(2026-12-08)
-- 스터디 앱 읽기 인증 › 챌린지 카드: [신청하고 활동지 받기] → '스터디 책 몇 권 준비하셨나요?'(0~5) + 아이 연생 → 활동지 파일 받기
-- 완주(읽어주기 N일 + 워크북 N번)하면 카드에서 만들기 키트 파일을 받음.
-- 파일: 관리자 › 🌳 운영 › 🏁 미니 챌린지에서 올림(Storage 'challenge-files' 버킷, 공개 읽기·관리자만 올리기).
--       파일 주소는 신청한 기록 ID에만 RPC로 알려 줌(사이트·저장소에 주소가 없음).
-- 먼저 migrate_challenges.sql 이 실행돼 있어야 함. Supabase → SQL Editor 에서 실행. 여러 번 실행해도 안전.

-- 1) 신청
create table if not exists public.challenge_joins (
  challenge_id text not null references public.challenges(id) on delete cascade,
  reader       text not null,                       -- 스터디 앱 기록 ID(기기별 익명)
  books_ready  int  not null check (books_ready between 0 and 5), -- 준비한 스터디 책 수(0 = 아직 없음)
  kid_year     int check (kid_year between 2000 and 2100), -- 아이 태어난 해(연생)
  done_at      timestamptz,                         -- 앱에서 완주한 때(키트 받기 열림)
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (challenge_id, reader)
);
alter table public.challenge_joins add column if not exists kid_year int;
alter table public.challenge_joins enable row level security;
grant select, insert, update, delete on public.challenge_joins to anon, authenticated, service_role;
drop policy if exists "admin read challenge_joins" on public.challenge_joins;
create policy "admin read challenge_joins" on public.challenge_joins for select using (public.is_admin());
drop policy if exists "admin delete challenge_joins" on public.challenge_joins;
create policy "admin delete challenge_joins" on public.challenge_joins for delete using (public.is_admin());

-- 2) 파일 목록(kind: wb = 신청하면 받는 활동지, kit = 완주하면 받는 키트)
create table if not exists public.challenge_files (
  id           bigserial primary key,
  challenge_id text not null references public.challenges(id) on delete cascade,
  kind         text not null check (kind in ('wb','kit')),
  label        text not null,
  url          text not null,
  path         text,                                -- Storage 안 경로(지울 때)
  sort         int  not null default 0,
  created_at   timestamptz not null default now()
);
alter table public.challenge_files enable row level security;
grant select, insert, update, delete on public.challenge_files to anon, authenticated, service_role;
drop policy if exists "admin all challenge_files" on public.challenge_files;
create policy "admin all challenge_files" on public.challenge_files
  for all using (public.is_admin()) with check (public.is_admin());

-- 3) Storage 버킷(공개 읽기 — 주소를 아는 사람만 받을 수 있고, 주소는 신청 후에만 알려 줌)
insert into storage.buckets (id, name, public)
values ('challenge-files', 'challenge-files', true)
on conflict (id) do update set public = true;
drop policy if exists "admin upload challenge-files" on storage.objects;
create policy "admin upload challenge-files" on storage.objects
  for insert to authenticated with check (bucket_id = 'challenge-files' and public.is_admin());
drop policy if exists "admin update challenge-files" on storage.objects;
create policy "admin update challenge-files" on storage.objects
  for update to authenticated using (bucket_id = 'challenge-files' and public.is_admin());
drop policy if exists "admin delete challenge-files" on storage.objects;
create policy "admin delete challenge-files" on storage.objects
  for delete to authenticated using (bucket_id = 'challenge-files' and public.is_admin());
drop policy if exists "admin read challenge-files" on storage.objects;
create policy "admin read challenge-files" on storage.objects
  for select to authenticated using (bucket_id = 'challenge-files' and public.is_admin());

-- 파일 목록 JSON
create or replace function public._chal_files(p_id text, p_kind text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('label', label, 'url', url) order by sort, id), '[]'::jsonb)
  from public.challenge_files where challenge_id = p_id and kind = p_kind;
$$;
revoke all on function public._chal_files(text, text) from public, anon, authenticated;

-- 4) 내 신청 상태(앱 카드가 열릴 때)
create or replace function public.challenge_state(p_id text, p_reader text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v public.challenge_joins%rowtype;
begin
  if p_reader is null or length(p_reader) < 16 then return jsonb_build_object('joined', false); end if;
  select * into v from public.challenge_joins where challenge_id = p_id and reader = p_reader;
  if not found then return jsonb_build_object('joined', false); end if;
  return jsonb_build_object('joined', true, 'books', v.books_ready, 'year', v.kid_year, 'done', v.done_at is not null,
    'files', public._chal_files(p_id, 'wb'),
    'kit', case when v.done_at is not null then public._chal_files(p_id, 'kit') else '[]'::jsonb end);
end $$;
grant execute on function public.challenge_state(text, text) to anon, authenticated;

-- 5) 신청(다시 내면 책 수·연생을 고침)
drop function if exists public.challenge_join(text, text, int);
create or replace function public.challenge_join(p_id text, p_reader text, p_books int, p_year int)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if p_reader is null or length(p_reader) < 16 or length(p_reader) > 64 then return jsonb_build_object('ok', false, 'error', 'reader'); end if;
  if p_books is null or p_books < 0 or p_books > 5 then return jsonb_build_object('ok', false, 'error', 'books'); end if;
  if p_year is null or p_year < 2000 or p_year > extract(year from now())::int then return jsonb_build_object('ok', false, 'error', 'year'); end if;
  if not exists (select 1 from public.challenges where id = p_id and active) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  insert into public.challenge_joins(challenge_id, reader, books_ready, kid_year) values (p_id, p_reader, p_books, p_year)
  on conflict (challenge_id, reader) do update set books_ready = excluded.books_ready, kid_year = excluded.kid_year, updated_at = now();
  return jsonb_build_object('ok', true) || public.challenge_state(p_id, p_reader);
end $$;
grant execute on function public.challenge_join(text, text, int, int) to anon, authenticated;

-- 6) 완주(앱이 완주를 확인하면 부름) → 키트 파일
create or replace function public.challenge_finish(p_id text, p_reader text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  update public.challenge_joins set done_at = coalesce(done_at, now()), updated_at = now()
   where challenge_id = p_id and reader = p_reader;
  return public.challenge_state(p_id, p_reader);
end $$;
grant execute on function public.challenge_finish(text, text) to anon, authenticated;
