-- 📖 나이테 Pick '나이테 엄마들이 요즘 읽은 책' 줄(2026-12-02 운영자 확정, UX 발견형 개편)
-- 최근 p_days일(기본 14일, 서울 날짜 read_on 기준) 읽기 기록을 책 키로 묶어 '읽은 집 수(기록 ID 수)'만 돌려줌.
-- 스터디 책(book_id)과 제목 기록(other_title)을 같은 책 키로 합침(book_counts와 같은 방식). 누가 읽었는지는 내보내지 않음.
-- 2집 이상 읽은 책만, 많은 순 최대 p_limit권. 여러 번 실행해도 안전.
create or replace function public.recent_reads(p_days int default 14, p_limit int default 30)
returns table(book_key text, title text, readers int)
language sql stable security definer set search_path = public as $$
  with x as (
    select public._title_key(coalesce(b.title, l.other_title)) as k, coalesce(b.title, btrim(l.other_title)) as t, l.reader
      from public.reading_logs l left join public.books b on b.id = l.book_id
     where (l.book_id is not null or coalesce(btrim(l.other_title),'') <> '')
       and l.read_on >= (now() at time zone 'Asia/Seoul')::date - least(greatest(coalesce(p_days,14),1),60)
  )
  select k, min(t), count(distinct reader)::int from x
   where coalesce(k,'') <> ''
   group by k
  having count(distinct reader) >= 2
   order by 3 desc, 2
   limit least(greatest(coalesce(p_limit,30),1),60);
$$;

grant execute on function public.recent_reads(int, int) to anon, authenticated;
