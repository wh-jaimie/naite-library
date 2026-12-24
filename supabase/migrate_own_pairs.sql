-- '집에 이 책 있나요?'(2026-12-23): '집에 있어요'로 같이 등록된 책 짝.
-- 세 집 이상 겹칠 때만, 책 키와 집 수만 내보냄(누구 책인지는 안 나감). a = b 인 줄은 그 책이 있는 집 수.
-- 여러 번 실행해도 됨. 테이블·기록은 바꾸지 않음. 실행 전에도 앱은 시리즈·많이 보는 책으로 그대로 돌아감.
create or replace function public.own_pairs()
returns table(a text, b text, n int)
language sql stable security definer set search_path = public as $$
  with pop as (
    select book_key from public.book_shelf where status = 'have' group by book_key having count(distinct reader) >= 3
  ), h as (
    select distinct s.reader, s.book_key from public.book_shelf s join pop p using (book_key) where s.status = 'have'
  )
  select x.book_key, y.book_key, count(*)::int
    from h x join h y on x.reader = y.reader
   group by 1, 2 having count(*) >= 3
   order by 3 desc, 1, 2 limit 1000;
$$;
revoke all on function public.own_pairs() from public;
grant execute on function public.own_pairs() to anon, authenticated, service_role;
