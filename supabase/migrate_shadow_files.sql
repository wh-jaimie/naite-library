-- 🔒 나이테 쉐도잉 달별 자료(2026-12-20 운영자 결정): 문장·음성·PDF를 비공개 보관함에 두고 서버가 비밀번호를 확인
-- 비밀번호는 이 파일에 적지 않음. 관리 › 운영 › 🎧 쉐도잉 자료에서 정함(암호화한 값만 저장).
-- 다음 순서: 이 SQL → Edge Function 'shadow' 배포(Verify JWT 끔) → 관리자 화면에서 비밀번호·파일. 여러 번 실행해도 안전.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.shadow_months (
  month      text primary key check (month ~ '^\d{4}-\d{2}$'),
  pw_hash    text,
  close_on   date,                         -- 이날 밤 12시(한국)까지 열림. 비우면 자동으로 안 닫힘
  closed     boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists public.shadow_files (
  id         bigserial primary key,
  month      text not null references public.shadow_months(month) on delete cascade,
  kind       text not null check (kind in ('content','sulsul','scribble','kit')),
  book       text not null default '',     -- content 는 파일 이름, 나머지는 책 키(jamberry …)
  stage      text not null default '',     -- 끄적북: 새싹·줄기·나무
  path       text not null,
  name       text not null,                -- 받을 때 파일 이름
  size       bigint,
  updated_at timestamptz not null default now(),
  unique (month, kind, book, stage)
);
create table if not exists public.shadow_tries (
  ip text not null, at timestamptz not null default now()
);
create index if not exists shadow_tries_idx on public.shadow_tries(ip, at);

alter table public.shadow_months enable row level security;
alter table public.shadow_files  enable row level security;
alter table public.shadow_tries  enable row level security;   -- 정책 없음 = 서버 함수만
revoke all on public.shadow_months, public.shadow_files, public.shadow_tries from anon, authenticated;
-- 관리자도 pw_hash 는 못 읽음(칸별 권한)
grant select (month, close_on, closed, updated_at) on public.shadow_months to authenticated;
grant insert (month, close_on, closed), update (close_on, closed, updated_at) on public.shadow_months to authenticated;
grant select, insert, update, delete on public.shadow_files to authenticated;
grant usage, select on sequence public.shadow_files_id_seq to authenticated;
grant select, insert, update, delete on public.shadow_months, public.shadow_files, public.shadow_tries to service_role;
grant usage, select on sequence public.shadow_files_id_seq to service_role;
drop policy if exists "admin shadow_months" on public.shadow_months;
create policy "admin shadow_months" on public.shadow_months for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin shadow_files" on public.shadow_files;
create policy "admin shadow_files" on public.shadow_files for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 관리자: 비밀번호 정하기·바꾸기
create or replace function public.shadow_set_pw(p_month text, p_pw text)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare v text := normalize(btrim(coalesce(p_pw,'')), NFC);
begin
  if not public.is_admin() then return jsonb_build_object('ok', false, 'error', 'admin'); end if;
  if char_length(v) < 6 or octet_length(v) > 72 then return jsonb_build_object('ok', false, 'error', 'length'); end if;
  insert into public.shadow_months(month, pw_hash) values (p_month, crypt(v, gen_salt('bf', 10)))
  on conflict (month) do update set pw_hash = excluded.pw_hash, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.shadow_set_pw(text, text) from public, anon;
grant execute on function public.shadow_set_pw(text, text) to authenticated;

-- 관리자: 비밀번호를 정해 두었는지만
create or replace function public.shadow_has_pw(p_month text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() and exists(select 1 from public.shadow_months where month = p_month and pw_hash is not null);
$$;
revoke all on function public.shadow_has_pw(text) from public, anon;
grant execute on function public.shadow_has_pw(text) to authenticated;

-- 서버 함수 전용: 비밀번호 확인. 'ok' · 'pw' · 'closed' · 'none' · 'many'(10분에 20번 넘게 틀림)
create or replace function public.shadow_check(p_month text, p_pw text, p_ip text)
returns text language plpgsql volatile security definer set search_path = public, extensions as $$
declare m public.shadow_months; v text := normalize(btrim(coalesce(p_pw,'')), NFC);
begin
  delete from public.shadow_tries where at < now() - interval '1 day';
  if (select count(*) from public.shadow_tries where ip = p_ip and at > now() - interval '10 minutes') >= 20 then return 'many'; end if;
  select * into m from public.shadow_months where month = p_month;
  if m.month is null or m.pw_hash is null then return 'none'; end if;
  if m.closed or (m.close_on is not null and (now() at time zone 'Asia/Seoul')::date > m.close_on) then return 'closed'; end if;
  if octet_length(v) > 72 or m.pw_hash <> crypt(v, m.pw_hash) then
    insert into public.shadow_tries(ip) values (p_ip); return 'pw';
  end if;
  return 'ok';
end $$;
revoke all on function public.shadow_check(text, text, text) from public, anon, authenticated;
grant execute on function public.shadow_check(text, text, text) to service_role;

-- 비공개 보관함: 관리자만 직접 다룸. 회원은 서버 함수가 주는 잠깐 쓰는 주소로만
insert into storage.buckets (id, name, public, file_size_limit) values ('shadow-files', 'shadow-files', false, 31457280)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;
drop policy if exists "admin shadow-files" on storage.objects;
create policy "admin shadow-files" on storage.objects for all to authenticated
  using (bucket_id = 'shadow-files' and public.is_admin()) with check (bucket_id = 'shadow-files' and public.is_admin());

-- 1월: 스터디 마지막 날(1/31)까지. 관리자 화면에서 바꿀 수 있음
insert into public.shadow_months(month, close_on) values ('2027-01', '2027-01-31') on conflict (month) do nothing;

notify pgrst, 'reload schema';
