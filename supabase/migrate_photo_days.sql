-- 인증 사진만 올린 날도 '기록한 날'로 센다(2026-12-17 운영자). 책 기록이 없는 날도 사진이 있으면 1일.
-- 사진은 비공개 저장소 backup-photos/<기록 ID>/<base64url(키)>.jpg, 키 = 'YYYY-MM-DD' 또는 'YYYY-MM-DD#번호'(워크북 사진 'wb:…'은 제외).
-- rec_days를 쓰는 수료증(my_grad_themes)·관리자 현황(admin_study_progress)·랭킹(month_rank)이 같이 바뀐다. 여러 번 실행해도 안전.
create or replace function public.photo_key_date(p_file text)
returns date
language plpgsql immutable set search_path = public as $$
declare s text := regexp_replace(p_file, '\.jpg$', ''); k text;
begin
  k := convert_from(decode(translate(s, '-_', '+/') || repeat('=', (4 - length(s) % 4) % 4), 'base64'), 'UTF8');
  if k ~ '^\d{4}-\d{2}-\d{2}(#\d+)?$' then return left(k, 10)::date; end if;
  return null;
exception when others then return null;
end $$;

-- p_reader를 비우면 모든 사람. 사진이 있는 (기록 ID, 날짜) 목록과 올린 시각
create or replace function public.photo_days(p_reader text, p_from date, p_to date)
returns table(reader text, read_on date, ts timestamptz)
language sql stable security definer set search_path = public, storage as $$
  select x.r, x.d, min(x.c)
    from (select split_part(o.name, '/', 1) r, public.photo_key_date(split_part(o.name, '/', 2)) d, o.created_at c
            from storage.objects o
           where o.bucket_id = 'backup-photos'
             and (p_reader is null or (o.name like p_reader || '/%' and split_part(o.name, '/', 1) = p_reader))) x
   where x.d >= p_from and x.d < p_to
   group by x.r, x.d;
$$;

create or replace function public.rec_days(p_reader text, p_from date, p_to date)
returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from (
    select read_on from public.reading_logs where reader = p_reader and read_on >= p_from and read_on < p_to
    union
    select read_on from public.photo_days(p_reader, p_from, p_to)) d;
$$;
grant execute on function public.photo_days(text, date, date) to anon, authenticated;
grant execute on function public.rec_days(text, date, date) to anon, authenticated;

-- 랭킹 수료 선착순: 8번째 기록한 날(책 기록 또는 사진)을 남긴 시각
do $do$
declare d text := pg_get_functiondef('public.month_rank(text,text)'::regprocedure);
begin
  if position('photo_days' in d) = 0 then
    d := replace(d, 'from (select reader, read_on, min(created_at) ts from lg group by 1, 2) a) b',
      'from (select reader, read_on, min(ts) ts from (select reader, read_on, created_at ts from lg union all select p.reader, p.read_on, p.ts from t, public.photo_days(null, t.m, (t.m + interval ''1 month'')::date) p where p.read_on <= (now() at time zone ''Asia/Seoul'')::date and not exists (select 1 from rank_exclude x where x.reader = p.reader)) u group by 1, 2) a) b');
    if position('photo_days' in d) = 0 then raise exception 'month_rank patch failed'; end if;
    execute d;
  end if;
end $do$;
