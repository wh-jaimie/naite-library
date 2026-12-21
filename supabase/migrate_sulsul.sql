-- ⚠️ 2026-12-21: 앱은 더 이상 신청 정보를 받지 않음 → migrate_sulsul_cafe.sql을 이 파일 다음에 실행(sulsul_state가 바뀜)
-- 🌿 술술 스터디(유료) 신청(2026-12-12 운영자 결정): 신청 기간에만 앱에 팝업 → 닉네임·이메일·입금자명 → 입금 계좌 안내
-- 이메일·입금자명은 관리자만 볼 수 있음. 계좌·환불 안내는 DB에만 두고(공개 저장소 X) 신청한 사람에게만 알려 줌.
-- 관리자 › 🌳 운영 › 🌿 술술 스터디에서 회차를 만들어야 앱에 뜸. 여러 번 실행해도 안전.

create table if not exists public.sulsul_rounds (
  id         text primary key,            -- 예: 2027-01
  title      text not null,               -- 예: 1월 술술 스터디
  start_date date not null,
  end_date   date not null,
  apply_from date not null,               -- 신청 첫날(서울)
  apply_to   date not null,               -- 신청 마지막 날(이날까지)
  price      int  not null default 20000,
  books      int  not null default 5,
  goal       int  not null default 20,    -- 수료: 쉐도잉 인증 횟수
  account    text not null default '',    -- 입금 계좌 안내(신청한 사람에게만)
  refund     text not null default '',    -- 환불 안내(신청 창에 보임)
  active     boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.sulsul_applies (
  id         bigserial primary key,
  round_id   text not null references public.sulsul_rounds(id) on delete cascade,
  reader     text not null,
  nickname   text not null,
  email      text not null,
  depositor  text not null,
  agreed_at  timestamptz not null default now(), -- 개인정보 수집 동의한 때
  paid_at    timestamptz,                 -- 운영자가 입금 확인
  sent_at    timestamptz,                 -- 운영자가 술술북 발송
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (round_id, reader)
);
alter table public.sulsul_rounds  enable row level security;
alter table public.sulsul_applies enable row level security;
-- 개인정보·계좌라 로그인 안 한 쪽(anon)에는 표 권한을 아예 주지 않음
revoke all on public.sulsul_rounds, public.sulsul_applies from anon;
grant select, insert, update, delete on public.sulsul_rounds, public.sulsul_applies to authenticated, service_role;
grant usage, select on sequence public.sulsul_applies_id_seq to authenticated, service_role;
drop policy if exists "admin all sulsul_rounds" on public.sulsul_rounds;
create policy "admin all sulsul_rounds" on public.sulsul_rounds for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin all sulsul_applies" on public.sulsul_applies;
create policy "admin all sulsul_applies" on public.sulsul_applies for all using (public.is_admin()) with check (public.is_admin());

-- 앱: 지금 신청받는 회차(없으면 null). 신청했으면 계좌까지. 이메일·입금자명은 돌려주지 않음
create or replace function public.sulsul_state(p_reader text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.sulsul_rounds%rowtype; a public.sulsul_applies%rowtype; v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select * into r from public.sulsul_rounds where active and v_today between apply_from and apply_to order by apply_from desc limit 1;
  if not found then -- 신청이 끝났어도 이미 신청한 사람은 스터디가 끝나는 날까지 입금 안내를 다시 볼 수 있음
    select x.* into r from public.sulsul_rounds x join public.sulsul_applies y on y.round_id = x.id and y.reader = p_reader
     where x.active and x.end_date >= v_today order by x.start_date desc limit 1;
    if not found then return null; end if;
  end if;
  if coalesce(length(p_reader),0) between 16 and 64 then
    select * into a from public.sulsul_applies where round_id = r.id and reader = p_reader;
  end if;
  return jsonb_build_object('id', r.id, 'title', r.title, 'start', r.start_date, 'end', r.end_date, 'to', r.apply_to, 'open', v_today between r.apply_from and r.apply_to,
    'price', r.price, 'books', r.books, 'goal', r.goal, 'refund', r.refund,
    'applied', a.id is not null, 'paid', a.paid_at is not null, 'account', case when a.id is not null then r.account end);
end $$;
grant execute on function public.sulsul_state(text) to anon, authenticated;

-- 앱: 신청(다시 내면 고침. 입금 확인된 뒤에는 못 고침)
create or replace function public.sulsul_apply(p_round text, p_reader text, p_nickname text, p_email text, p_depositor text, p_agree boolean)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Seoul')::date; v_n int;
        v_nick text := left(btrim(coalesce(p_nickname,'')),20); v_mail text := lower(btrim(coalesce(p_email,''))); v_dep text := left(btrim(coalesce(p_depositor,'')),30);
begin
  if coalesce(length(p_reader),0) not between 16 and 64 then return jsonb_build_object('ok',false,'error','reader'); end if;
  if not exists(select 1 from public.sulsul_rounds where id = p_round and active and v_today between apply_from and apply_to) then
    return jsonb_build_object('ok',false,'error','closed'); end if;
  if v_nick = '' or v_dep = '' then return jsonb_build_object('ok',false,'error','name'); end if;
  if length(v_mail) > 120 or v_mail !~ '^[^@\s,;<>"]+@[^@\s,;<>"]+\.[a-z]{2,}$' then return jsonb_build_object('ok',false,'error','email'); end if;
  if p_agree is not true then return jsonb_build_object('ok',false,'error','agree'); end if;
  if exists(select 1 from public.sulsul_applies where round_id = p_round and reader = p_reader and paid_at is not null) then
    return jsonb_build_object('ok',false,'error','paid'); end if;
  select count(*) into v_n from public.sulsul_applies where round_id = p_round;
  if v_n >= 2000 then return jsonb_build_object('ok',false,'error','limit'); end if; -- 장난 방지용 상한
  insert into public.sulsul_applies(round_id, reader, nickname, email, depositor) values (p_round, p_reader, v_nick, v_mail, v_dep)
  on conflict (round_id, reader) do update set nickname = excluded.nickname, email = excluded.email, depositor = excluded.depositor, agreed_at = now(), updated_at = now();
  return jsonb_build_object('ok',true,'state',public.sulsul_state(p_reader));
end $$;
grant execute on function public.sulsul_apply(text, text, text, text, text, boolean) to anon, authenticated;

notify pgrst, 'reload schema';
