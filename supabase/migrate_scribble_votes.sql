-- 끄적북(아이용 활동북) 무료 샘플 받기 + 구매 의향 투표 (2026-12-17)
-- Supabase → SQL Editor 에 붙여넣어 실행. 여러 번 실행해도 안전.
-- 폰(reader)마다 한 줄: 어느 샘플을 받았는지(samples) + 투표(choice 1 살 것 같아요 · 2 샘플 써 보고 정할래요 · 3 안 살 것 같아요). 투표는 나중에 바꿀 수 있음.
create table if not exists public.scribble_votes (
  reader     text not null,
  topic      text not null default '2027-01',
  choice     smallint check (choice between 1 and 3),
  samples    text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (reader, topic)
);
alter table public.scribble_votes enable row level security;
grant select, insert, update, delete on public.scribble_votes to anon, authenticated, service_role;
drop policy if exists "admin all scribble_votes" on public.scribble_votes;
create policy "admin all scribble_votes" on public.scribble_votes for all using (public.is_admin()) with check (public.is_admin());

-- 샘플 받음 기록(예: 'pipposy:1' = Pip and Posy 새싹). 같은 걸 또 받아도 한 번만 남음
create or replace function public.scribble_sample(p_reader text, p_sample text, p_topic text default '2027-01')
returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(length(p_reader),0) not between 16 and 64 or coalesce(length(p_sample),0) not between 3 and 40 then return; end if;
  insert into public.scribble_votes(reader, topic, samples) values (p_reader, p_topic, array[p_sample])
  on conflict (reader, topic) do update
    set samples = case when p_sample = any(public.scribble_votes.samples) then public.scribble_votes.samples else array_append(public.scribble_votes.samples, p_sample) end,
        updated_at = now();
end $$;
grant execute on function public.scribble_sample(text, text, text) to anon, authenticated;

-- 투표(처음이든 바꿀 때든 같은 함수)
create or replace function public.scribble_vote(p_reader text, p_choice int, p_topic text default '2027-01')
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if coalesce(length(p_reader),0) not between 16 and 64 or p_choice not between 1 and 3 then return false; end if;
  insert into public.scribble_votes(reader, topic, choice) values (p_reader, p_topic, p_choice::smallint)
  on conflict (reader, topic) do update set choice = p_choice::smallint, updated_at = now();
  return true;
end $$;
grant execute on function public.scribble_vote(text, int, text) to anon, authenticated;

-- 내 투표(앱이 내 답을 표시)
create or replace function public.my_scribble(p_reader text, p_topic text default '2027-01')
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('choice', choice, 'samples', to_jsonb(samples)) from public.scribble_votes where reader = p_reader and topic = p_topic),
                  jsonb_build_object('choice', null, 'samples', '[]'::jsonb));
$$;
grant execute on function public.my_scribble(text, text) to anon, authenticated;

-- 관리자 KPI: 답별 사람 수 + 샘플별 받은 사람 수(관리자만)
create or replace function public.admin_scribble_stats(p_topic text default '2027-01')
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return jsonb_build_object(
    'c1', (select count(*) from public.scribble_votes where topic = p_topic and choice = 1),
    'c2', (select count(*) from public.scribble_votes where topic = p_topic and choice = 2),
    'c3', (select count(*) from public.scribble_votes where topic = p_topic and choice = 3),
    'phones', (select count(*) from public.scribble_votes where topic = p_topic and cardinality(samples) > 0),
    'samples', coalesce((select jsonb_object_agg(s, n) from (select s, count(*) n from public.scribble_votes, unnest(samples) s where topic = p_topic group by s) x), '{}'::jsonb));
end $$;
grant execute on function public.admin_scribble_stats(text) to authenticated;
