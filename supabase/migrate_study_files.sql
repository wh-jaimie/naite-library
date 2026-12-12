-- 🌱 무료 스터디 1월부터(2026-12-12 운영자 결정): 신청 때 책 준비 여부 · 신청하면 워크지 · 수료하면 만들기 키트
-- 12월 스터디에는 영향 없음: 파일은 2027-01 주제부터만 알려 주고, 기존 신청·기록·후기는 그대로.
-- 월 바뀌기 전 '다음 달 미리 신청'은 이제 안 받음(join_study 가 이번 달 주제만 받음).
-- migrate_study_reviews.sql, migrate_grad_rings.sql, migrate_challenge_joins.sql(Storage 'challenge-files' 버킷) 다음에 실행. 여러 번 실행해도 안전.

-- 1) 책 준비 여부: 1 = 다 있어요 · 2 = 일부 있어요 · 3 = 아직 없어요
alter table public.study_joins add column if not exists books_ready smallint;

-- 2) 달별 파일(kind: wb = 신청하면 받는 워크지, kit = 수료하면 받는 만들기 키트). 관리자만 읽고 씀
create table if not exists public.study_files (
  id         bigserial primary key,
  theme_key  text not null references public.themes(key) on delete cascade,
  kind       text not null check (kind in ('wb','kit')),
  label      text not null,
  url        text not null,
  path       text,
  sort       int  not null default 0,
  created_at timestamptz not null default now()
);
alter table public.study_files enable row level security;
grant select, insert, update, delete on public.study_files to anon, authenticated, service_role;
grant usage, select on sequence public.study_files_id_seq to authenticated, service_role;
drop policy if exists "admin all study_files" on public.study_files;
create policy "admin all study_files" on public.study_files for all using (public.is_admin()) with check (public.is_admin());

create or replace function public._study_files(p_theme text, p_kind text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('label', label, 'url', url) order by sort, id), '[]'::jsonb)
    from public.study_files where theme_key = p_theme and kind = p_kind;
$$;
revoke all on function public._study_files(text, text) from public, anon, authenticated;

-- 3) 앱: 내가 받을 수 있는 파일. 신청했으면 wb, 수료했으면(my_grad_themes와 같은 규칙) kit 까지. p_theme 비우면 이번 달
create or replace function public.my_study_files(p_reader text, p_voice text default null, p_theme text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_key text := p_theme; v_m date; v_grad boolean := false;
begin
  if v_key is null then select current_theme into v_key from public.settings where id = 1; end if;
  v_m := public.theme_month(v_key);
  if coalesce(length(p_reader),0) not between 16 and 64 or v_m is null or v_m < date '2027-01-01'
     or not exists(select 1 from public.study_joins where reader = p_reader and theme_key = v_key) then
    return jsonb_build_object('key', v_key, 'joined', false, 'grad', false, 'wb', '[]'::jsonb, 'kit', '[]'::jsonb);
  end if;
  v_grad := exists(select 1 from jsonb_array_elements(public.my_grad_themes(p_reader, p_voice)) g where g->>'key' = v_key);
  return jsonb_build_object('key', v_key, 'joined', true, 'grad', v_grad, 'wb', public._study_files(v_key, 'wb'),
    'kit', case when v_grad then public._study_files(v_key, 'kit') else '[]'::jsonb end);
end $$;
grant execute on function public.my_study_files(text, text, text) to anon, authenticated;

-- 4) 신청: p_ready 추가, 이번 달 주제만 받음(예전 앱이 p_ready 없이 불러도 그대로 됨)
drop function if exists public.join_study(text, text, int, text, text, boolean);
create or replace function public.join_study(p_reader text, p_nickname text, p_kid_age int, p_came_from text, p_theme text default null, p_gb boolean default null, p_ready int default null)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_cur text; v_nick text; v_n int;
begin
  if coalesce(length(p_reader),0) not between 16 and 64 then return jsonb_build_object('ok',false,'error','reader'); end if;
  v_nick := left(btrim(coalesce(p_nickname,'')), 20);
  if v_nick = '' then return jsonb_build_object('ok',false,'error','name'); end if;
  select current_theme into v_cur from public.settings where id = 1;
  if v_cur is null or (p_theme is not null and p_theme <> v_cur) then return jsonb_build_object('ok',false,'error','theme'); end if;
  insert into public.study_joins(reader, theme_key, nickname, kid_age, came_from, gb_interest, books_ready)
  values (p_reader, v_cur, v_nick,
          case when p_kid_age between 1 and 3 then p_kid_age end,
          case when p_came_from in ('kakao','daangn','insta','blog','friend','etc') then p_came_from end,
          coalesce(p_gb, false), case when p_ready between 1 and 3 then p_ready end)
  on conflict (reader, theme_key) do update set nickname = excluded.nickname, kid_age = excluded.kid_age,
     came_from = excluded.came_from, gb_interest = coalesce(p_gb, public.study_joins.gb_interest),
     books_ready = coalesce(excluded.books_ready, public.study_joins.books_ready), updated_at = now();
  select count(*) into v_n from public.study_joins where theme_key = v_cur;
  return jsonb_build_object('ok',true,'cur',v_cur,'count',v_n);
end $$;
grant execute on function public.join_study(text, text, int, text, text, boolean, int) to anon, authenticated;

notify pgrst, 'reload schema';
