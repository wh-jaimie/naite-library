-- 랭킹 창 '나' 줄(2027-01-02 운영자): 순위에서 빠지는 계정(rank_exclude)도 내 숫자는 그대로 보이게. 여러 번 실행해도 안전.
--  순위 목록은 그대로(rank_exclude 제외). me.reads·books·study·active만 제외 없이 셈.
create or replace function public.month_rank_of(p_reader text default null, p_voice text default null, p_ago int default 0)
returns jsonb
language sql stable security definer set search_path = public as $$
with t as (select (date_trunc('month', now() at time zone 'Asia/Seoul') - make_interval(months => case when p_ago = 1 then 1 else 0 end))::date m),
t2 as (select m, (m + interval '1 month')::date e, (now() at time zone 'Asia/Seoul')::date d from t),
th as (
  select s.current_theme k from settings s, t where p_ago is distinct from 1 and s.id = 1 and theme_month(s.current_theme) = t.m
  union all
  select k from (select h.key k from themes h, t where p_ago = 1 and theme_month(h.key) = t.m order by h.sort limit 1) y),
lg_all as (
  select l.reader, l.read_on, l.created_at, coalesce(b.title, btrim(l.other_title)) title, l.book_id,
         regexp_replace(regexp_replace(replace(lower(coalesce(b.title, l.other_title, '')), '&', 'and'), '^\s*the\s+', ''), '[^0-9a-z가-힣]', '', 'g') k
    from reading_logs l left join books b on b.id = l.book_id, t2
   where l.read_on >= t2.m and l.read_on < t2.e and l.read_on <= t2.d),
lg as (select * from lg_all g where not exists (select 1 from rank_exclude x where x.reader = g.reader)),
jn as (select j.reader, j.voice, j.nickname from study_joins j, th where j.theme_key = th.k),
pp as (
  select p.reader, p.read_on, p.ts from t2, public.photo_days(null, t2.m, t2.e) p
   where p.read_on <= t2.d and not exists (select 1 from rank_exclude x where x.reader = p.reader)),
d8 as (
  select reader, ts from (
    select reader, ts, row_number() over (partition by reader order by ts) rn
      from (select reader, read_on, min(ts) ts
              from (select reader, read_on, created_at ts from lg union all select reader, read_on, ts from pp) u group by 1, 2) a) b
   where rn = 8),
r3 as (
  select reader, ts from (
    select jn.reader, r.created_at ts, row_number() over (partition by jn.reader order by r.created_at, r.id) rn
      from jn join book_reviews r on r.reader = any(array_remove(array[jn.reader, jn.voice], null)), t2
     where not r.hidden and (coalesce(r.body, '') <> '' or cardinality(r.reactions) > 0)
       and (r.created_at at time zone 'Asia/Seoul')::date >= t2.m
       and (r.created_at at time zone 'Asia/Seoul')::date < t2.e) c
   where rn = 3),
grads as (
  select d8.reader, case when t.m < date '2026-12-01' then d8.ts else greatest(d8.ts, r3.ts) end ts
    from jn join d8 using (reader) left join r3 using (reader), t
   where t.m < date '2026-12-01' or r3.ts is not null),
-- 영어책(제목에 영문자)만: 횟수 n, 다른 책 b
en as (select reader, count(*)::int n, count(distinct k)::int b, max(created_at) last from lg where k ~ '[a-z]' group by 1),
rd as (select reader, n, last from en order by n desc, last, reader limit 3),
dd as (select reader, b n, last from en order by b desc, last, reader limit 5),
per as (
  select reader, k, count(*)::int n, max(title) title, bool_or(book_id is not null) known from lg where k ~ '[a-z]' group by 1, 2),
ag as (
  select k, max(n) n, max(title) title from per group by k
  having (bool_or(known) or count(distinct reader) >= 2) and max(n) >= 2
  order by 2 desc, 1 limit 3),
sb as (
  select l.reader, l.read_on, l.book_id from lg l join books bk on bk.id = l.book_id, th where bk.theme_key = th.k group by 1, 2, 3),
sa as (select reader, count(*)::int n, count(distinct book_id)::int c, max(read_on) last from sb group by 1),
st as (select reader, n, last from sa order by n desc, last, reader limit 3),
d5 as (select reader from sa where c >= 5 order by reader limit 40),
wv as (
  select w.reader, w.n from t2, public.wb_days(t2.m, t2.e) w where not exists (select 1 from rank_exclude x where x.reader = w.reader)),
pe as (select reader, reader rid from lg group by 1 union select reader, voice from jn where voice is not null),
rv as (
  select pe.reader, count(distinct coalesce(r.book_id::text, r.title_key))::int n
    from pe join book_reviews r on r.reader = pe.rid, t2
   where not r.hidden and (coalesce(r.body, '') <> '' or cardinality(r.reactions) > 0)
     and (r.created_at at time zone 'Asia/Seoul')::date >= t2.m
     and (r.created_at at time zone 'Asia/Seoul')::date < t2.e
   group by 1),
aa as (
  select reader, sum(n)::int n
    from (select reader, count(*)::int n from pp group by 1 union all select reader, n from wv union all select reader, n from rv) u
   where not exists (select 1 from rank_exclude x where x.reader = u.reader)
   group by 1),
ac as (select reader, n from aa order by n desc, reader limit 3),
nm as (
  select p.reader, coalesce(
      (select nullif(btrim(name), '') from reader_backups rb where rb.reader = p.reader order by updated_at desc limit 1),
      (select nullif(btrim(nickname), '') from jn where jn.reader = p.reader limit 1)) name
    from (select reader from grads union select reader from dd union select reader from rd union select reader from st
          union select reader from d5 union select reader from ac) p
   where not exists (select 1 from rank_prefs q where q.reader = p.reader and not q.show_name)),
mine as (select '{"me": true}'::jsonb f),
myl as (select * from lg_all where reader = p_reader),
my as (
  select
    (select count(*)::int from myl where k ~ '[a-z]') reads,
    (select count(distinct k)::int from myl where k ~ '[a-z]') books,
    (select count(*)::int from (select 1 from myl l join books bk on bk.id = l.book_id, th where bk.theme_key = th.k group by l.read_on, l.book_id) q) study,
    (select count(*)::int from t2, public.photo_days(null, t2.m, t2.e) p where p.reader = p_reader and p.read_on <= t2.d)
    + coalesce((select sum(w.n)::int from t2, public.wb_days(t2.m, t2.e) w where w.reader = p_reader), 0)
    + (select count(distinct coalesce(r.book_id::text, r.title_key))::int from book_reviews r, t2
        where r.reader = any(array_remove(array[p_reader, (select voice from jn where jn.reader = p_reader limit 1)], null))
          and not r.hidden and (coalesce(r.body, '') <> '' or cardinality(r.reactions) > 0)
          and (r.created_at at time zone 'Asia/Seoul')::date >= t2.m
          and (r.created_at at time zone 'Asia/Seoul')::date < t2.e) active)
select jsonb_build_object(
  'month', (select extract(month from m)::int from t),
  'study', exists (select 1 from th),
  'grads', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name, 'day', extract(day from least((g.ts at time zone 'Asia/Seoul')::date, t2.e - 1))::int)
                                      || case when g.reader = p_reader then mine.f else '{}'::jsonb end order by g.ts, g.reader)
                       from grads g left join nm on nm.reader = g.reader, t2, mine), '[]'::jsonb),
  'readers', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name, 'books', d.n) || case when d.reader = p_reader then mine.f else '{}'::jsonb end order by d.n desc, d.last, d.reader)
                         from dd d left join nm on nm.reader = d.reader, mine), '[]'::jsonb),
  'again', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'n', n) order by n desc, k) from ag), '[]'::jsonb),
  'top_reads', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name, 'n', d.n) || case when d.reader = p_reader then mine.f else '{}'::jsonb end order by d.n desc, d.last, d.reader)
                           from rd d left join nm on nm.reader = d.reader, mine), '[]'::jsonb),
  'top_study', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name, 'n', d.n) || case when d.reader = p_reader then mine.f else '{}'::jsonb end order by d.n desc, d.last, d.reader)
                           from st d left join nm on nm.reader = d.reader, mine), '[]'::jsonb),
  'done5', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name) order by d.reader)
                       from d5 d left join nm on nm.reader = d.reader), '[]'::jsonb),
  'top_active', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name, 'n', d.n) || case when d.reader = p_reader then mine.f else '{}'::jsonb end order by d.n desc, d.reader)
                            from ac d left join nm on nm.reader = d.reader, mine), '[]'::jsonb),
  'me', jsonb_build_object(
    'show', coalesce((select show_name from rank_prefs where reader = p_reader), true),
    'joined', exists (select 1 from jn where jn.reader = p_reader),
    'days', (select rec_days(p_reader, t2.m, t2.e) from t2),
    'reviews', (select rev_count(array_remove(array[p_reader, p_voice, (select voice from jn where jn.reader = p_reader limit 1)], null), t2.m, t2.e) from t2),
    'reads', (select reads from my),
    'books', (select books from my),
    'study', (select study from my),
    'active', (select active from my)))
$$;
grant execute on function public.month_rank_of(text, text, int) to anon, authenticated;
