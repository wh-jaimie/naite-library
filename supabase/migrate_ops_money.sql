-- 관리자 › 💰 수익. 수입·지출 내역. 관리자만 읽고 쓴다. 여러 번 실행해도 안전.
-- 금액은 DB에만 둔다(저장소 공개). 이 파일에 내역을 적지 않는다.
create table if not exists public.ops_money (
  id         uuid        primary key default gen_random_uuid(),
  type       text        not null check (type in ('coupang','study','buy','etc','expense')),
  ym         text        not null check (ym ~ '^\d{4}-\d{2}$'),
  title      text        not null,
  people     int,
  unit       int,
  sales      int,
  rate       numeric,
  amount     int,
  pay_ym     text        check (pay_ym is null or pay_ym ~ '^\d{4}-\d{2}$'),
  done       boolean     not null default false,
  memo       text        not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ops_money enable row level security;

drop policy if exists ops_money_admin on public.ops_money;
create policy ops_money_admin on public.ops_money
  for all using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.ops_money to anon, authenticated, service_role;
