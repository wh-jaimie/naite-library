-- 랭킹 창에 상 3개 추가(2026-12-17 운영자). 모두 이번 달(KST) 기준, '나이테'(rank_exclude) 기록 제외.
--  📚 다독맘: 영어책(제목에 영문자 있는 책)을 읽어 준 횟수, 3등까지. 같은 날 같은 책을 여러 번 읽어도 모두 센다.
--  📗 스터디 책 열독상: 이번 달 스터디 책을 읽어 준 횟수(하루에 같은 책은 1번), 3등까지 + 스터디 책 5권 이상 읽은 엄마 모두.
--  🌟 적극 참여상: 후기(책마다 1번) + 인증 사진(하루 1번) + 워크북 인증(1번씩), 3등까지.
-- 새 키: top_reads, top_study, done5, top_active. 예전 키(readers, again, grads)는 그대로 둔다. 여러 번 실행해도 안전.
create or replace function public.photo_key_text(p_file text)
returns text
language plpgsql immutable set search_path = public as $$
declare s text := regexp_replace(p_file, '\.jpg$', '');
begin
  return convert_from(decode(translate(s, '-_', '+/') || repeat('=', (4 - length(s) % 4) % 4), 'base64'), 'UTF8');
exception when others then return null;
end $$;

-- 워크북 인증 사진: 기록 ID별 (키 'wb:<워크북>:<날짜>'에서 '#번호'를 뗀 것) 개수
create or replace function public.wb_days(p_from date, p_to date)
returns table(reader text, n int)
language sql stable security definer set search_path = public, storage as $$
  select x.r, count(distinct x.k)::int
    from (select split_part(o.name, '/', 1) r, split_part(public.photo_key_text(split_part(o.name, '/', 2)), '#', 1) k
            from storage.objects o where o.bucket_id = 'backup-photos') x
   where x.k like 'wb:%' and x.k ~ '^wb:[^:]+:\d{4}-\d{2}-\d{2}$'
     and right(x.k, 10)::date >= p_from and right(x.k, 10)::date < p_to
   group by x.r;
$$;
grant execute on function public.wb_days(date, date) to anon, authenticated;

create or replace function public.month_rank(p_reader text default null, p_voice text default null)
returns jsonb
language sql stable security definer set search_path = public as $$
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
      from (select reader, read_on, min(ts) ts from (select reader, read_on, created_at ts from lg union all select p.reader, p.read_on, p.ts from t, public.photo_days(null, t.m, (t.m + interval '1 month')::date) p where p.read_on <= (now() at time zone 'Asia/Seoul')::date and not exists (select 1 from rank_exclude x where x.reader = p.reader)) u group by 1, 2) a) b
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
rd as (
  select reader, count(*)::int n, max(created_at) last from lg where k ~ '[a-z]'
   group by 1 order by 2 desc, 3, 1 limit 3),
sb as (
  select l.reader, l.read_on, l.book_id from lg l join books bk on bk.id = l.book_id, th
   where bk.theme_key = th.k group by 1, 2, 3),
st as (
  select reader, count(*)::int n, max(read_on) last from sb group by 1 order by 2 desc, 3, 1 limit 3),
d5 as (
  select reader from (select reader, count(distinct book_id) c from sb group by 1) x where c >= 5 order by reader limit 40),
pp as (select reader, read_on from t, public.photo_days(null, t.m, (t.m + interval '1 month')::date) p
        where p.read_on <= (now() at time zone 'Asia/Seoul')::date and not exists (select 1 from rank_exclude x where x.reader = p.reader)),
pv as (select reader, count(*)::int n from pp group by 1),
wv as (select w.reader, w.n from t, public.wb_days(t.m, (t.m + interval '1 month')::date) w where not exists (select 1 from rank_exclude x where x.reader = w.reader)),
pe as (select reader, reader rid from lg group by 1 union select reader, voice from jn where voice is not null),
rv as (
  select pe.reader, count(distinct coalesce(r.book_id::text, r.title_key))::int n
    from pe join book_reviews r on r.reader = pe.rid, t
   where not r.hidden and (coalesce(r.body,'') <> '' or cardinality(r.reactions) > 0)
     and (r.created_at at time zone 'Asia/Seoul')::date >= t.m
     and (r.created_at at time zone 'Asia/Seoul')::date < (t.m + interval '1 month')::date
   group by 1),
ac as (
  select reader, sum(n)::int n from (select reader, n from pv union all select reader, n from wv union all select reader, n from rv) u
   where not exists (select 1 from rank_exclude x where x.reader = u.reader)
   group by 1 order by 2 desc, 1 limit 3),
nm as (
  select p.reader, coalesce(
      (select nullif(btrim(name),'') from reader_backups rb where rb.reader = p.reader order by updated_at desc limit 1),
      (select nullif(btrim(nickname),'') from jn where jn.reader = p.reader limit 1)) name
    from (select reader from grads union select reader from dd union select reader from rd union select reader from st
          union select reader from d5 union select reader from ac) p
   where not exists (select 1 from rank_prefs q where q.reader = p.reader and not q.show_name))
select jsonb_build_object(
  'month', (select extract(month from m)::int from t),
  'study', exists (select 1 from th),
  'grads', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name, 'day', extract(day from g.ts at time zone 'Asia/Seoul')::int) order by g.ts, g.reader)
                       from grads g left join nm on nm.reader = g.reader), '[]'::jsonb),
  'readers', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name, 'books', d.n) order by d.n desc, d.last, d.reader)
                       from dd d left join nm on nm.reader = d.reader), '[]'::jsonb),
  'again', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'n', n) order by n desc, k) from ag), '[]'::jsonb),
  'top_reads', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name, 'n', d.n) order by d.n desc, d.last, d.reader)
                       from rd d left join nm on nm.reader = d.reader), '[]'::jsonb),
  'top_study', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name, 'n', d.n) order by d.n desc, d.last, d.reader)
                       from st d left join nm on nm.reader = d.reader), '[]'::jsonb),
  'done5', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name) order by d.reader)
                       from d5 d left join nm on nm.reader = d.reader), '[]'::jsonb),
  'top_active', coalesce((select jsonb_agg(jsonb_build_object('name', nm.name, 'n', d.n) order by d.n desc, d.reader)
                       from ac d left join nm on nm.reader = d.reader), '[]'::jsonb),
  'me', jsonb_build_object(
    'show', coalesce((select show_name from rank_prefs where reader = p_reader), true),
    'joined', exists (select 1 from jn where jn.reader = p_reader),
    'days', (select rec_days(p_reader, t.m, (t.m + interval '1 month')::date) from t),
    'reviews', (select rev_count(array_remove(array[p_reader, p_voice, (select voice from jn where jn.reader = p_reader limit 1)], null), t.m, (t.m + interval '1 month')::date) from t)))
$$;
grant execute on function public.month_rank(text, text) to anon, authenticated;
