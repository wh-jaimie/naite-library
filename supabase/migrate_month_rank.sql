-- 🏆 이번 달 랭킹(2026-12-16): 수료 선착순 10 · 다독맘 5 · 또 읽어줘 3.
-- 다독맘·또 읽어줘는 영어책만(제목에 영문이 없는 책 제외). 수료는 모든 기록.
-- 닉네임은 기본 공개, '내 닉네임 올리기'를 끈 사람은 빼고, 기록 ID는 응답에 넣지 않는다. 여러 번 실행해도 안전.
create table if not exists public.rank_prefs (
  reader     text primary key,
  show_name  boolean     not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.rank_exclude (reader text primary key); -- 운영자·테스트 기록
alter table public.rank_prefs enable row level security;   -- 정책 없음: 아래 함수로만 읽고 씀
alter table public.rank_exclude enable row level security;
grant select, insert, update, delete on public.rank_prefs, public.rank_exclude to anon, authenticated, service_role;

insert into public.rank_exclude(reader)
  select reader from public.reader_backups where name = '나이테' and reader is not null
  on conflict do nothing;

create or replace function public.set_rank_show(p_reader text, p_on boolean)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if coalesce(length(p_reader),0) not between 16 and 64 or p_on is null then return jsonb_build_object('ok',false); end if;
  if not exists (select 1 from reading_logs where reader = p_reader) then return jsonb_build_object('ok',false,'error','empty'); end if;
  insert into rank_prefs(reader, show_name) values (p_reader, p_on)
    on conflict (reader) do update set show_name = excluded.show_name, updated_at = now();
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.month_rank(p_reader text default null, p_voice text default null)
returns jsonb
language sql stable security definer set search_path = public as $$
/*body*/
with t as (select date_trunc('month', now() at time zone 'Asia/Seoul')::date m),
th as (select s.current_theme k from settings s, t where s.id = 1 and theme_month(s.current_theme) = t.m),
lg as (
  select l.reader, l.read_on, l.created_at,
         coalesce(b.title, btrim(l.other_title)) title, l.book_id,
         regexp_replace(regexp_replace(replace(lower(coalesce(b.title, l.other_title, '')), '&', 'and'), '^\s*the\s+', ''), '[^0-9a-z가-힣]', '', 'g') k
    from reading_logs l left join books b on b.id = l.book_id, t
   where l.read_on >= t.m and l.read_on < (t.m + interval '1 month')::date
     and l.read_on <= (now() at time zone 'Asia/Seoul')::date
     and not exists (select 1 from rank_exclude x where x.reader = l.reader)),
jn as (select j.reader, j.voice, j.nickname from study_joins j, th where j.theme_key = th.k),
d8 as (
  select reader, ts from (
    select reader, ts, row_number() over (partition by reader order by ts) rn
      from (select reader, read_on, min(created_at) ts from lg group by 1, 2) a) b
   where rn = 8),
r3 as (
  select reader, ts from (
    select jn.reader, r.created_at ts, row_number() over (partition by jn.reader order by r.created_at, r.id) rn
      from jn join book_reviews r on r.reader = any(array_remove(array[jn.reader, jn.voice], null)), t
     where not r.hidden and (coalesce(r.body,'') <> '' or cardinality(r.reactions) > 0)
       and (r.created_at at time zone 'Asia/Seoul')::date >= t.m
       and (r.created_at at time zone 'Asia/Seoul')::date < (t.m + interval '1 month')::date) c
   where rn = 3),
grads as (
  select d8.reader, case when t.m < date '2026-12-01' then d8.ts else greatest(d8.ts, r3.ts) end ts
    from jn join d8 using (reader) left join r3 using (reader), t
   where t.m < date '2026-12-01' or r3.ts is not null
   order by 2, 1 limit 10),
dd as (
  select reader, count(distinct k)::int n, max(created_at) last from lg where k ~ '[a-z]'
   group by 1 order by 2 desc, 3, 1 limit 5),
per as (
  select reader, k, count(*)::int n, max(title) title, bool_or(book_id is not null) known
    from lg where k ~ '[a-z]' group by 1, 2),
ag as (
  select k, max(n) n, max(title) title from per group by k
  having (bool_or(known) or count(distinct reader) >= 2) and max(n) >= 2
  order by 2 desc, 1 limit 3),
nm as (
  select p.reader, coalesce(
      (select nullif(btrim(name),'') from reader_backups rb where rb.reader = p.reader order by updated_at desc limit 1),
      (select nullif(btrim(nickname),'') from jn where jn.reader = p.reader limit 1)) name
    from (select reader from grads union select reader from dd) p where not exists (select 1 from rank_prefs q where q.reader = p.reader and not q.show_name))
select jsonb_build_object(
  'month', (select extract(month from m)::int from t),
  'study', exists (select 1 from th),
  'grads', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name, 'day', extract(day from g.ts at time zone 'Asia/Seoul')::int) order by g.ts, g.reader)
                       from grads g left join nm on nm.reader = g.reader), '[]'::jsonb),
  'readers', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name, 'books', d.n) order by d.n desc, d.last, d.reader)
                       from dd d left join nm on nm.reader = d.reader), '[]'::jsonb),
  'again', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'n', n) order by n desc, k) from ag), '[]'::jsonb),
  'me', jsonb_build_object(
    'show', coalesce((select show_name from rank_prefs where reader = p_reader), true),
    'joined', exists (select 1 from jn where jn.reader = p_reader),
    'days', (select rec_days(p_reader, t.m, (t.m + interval '1 month')::date) from t),
    'reviews', (select rev_count(array_remove(array[p_reader, p_voice, (select voice from jn where jn.reader = p_reader limit 1)], null), t.m, (t.m + interval '1 month')::date) from t)))
/*end*/
$$;

grant execute on function public.set_rank_show(text, boolean) to anon, authenticated;
grant execute on function public.month_rank(text, text) to anon, authenticated;
