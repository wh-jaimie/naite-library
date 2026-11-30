-- 회원이 등록한 책(2026-11-30): 직접 적은 책(다른 책 기록)·내 책장에 넣은 책은 모두 나이테 책 목록에 함께 보임(다같이 쓰는 책 목록)
-- 앱은 books.json(120권·대박책·인기 책장·드니네 기록 책) + added_books() 를 책 키로 합쳐 검색·표지에 씀.
-- 표지는 관리자가 book_covers 에 SQL로 채움(책 목록에 표지가 없는 책). Supabase SQL Editor 에서 Run. 여러 번 실행해도 안전.

create table if not exists public.book_covers (
  book_key   text primary key,
  title      text not null default '',
  cover      text not null,
  updated_at timestamptz not null default now()
);
alter table public.book_covers enable row level security;
grant select, insert, update, delete on public.book_covers to anon, authenticated, service_role;
drop policy if exists "public read book_covers" on public.book_covers;
create policy "public read book_covers" on public.book_covers for select using (true);
drop policy if exists "admin write book_covers" on public.book_covers;
create policy "admin write book_covers" on public.book_covers for all using (public.is_admin()) with check (public.is_admin());

-- 등록된 책 전부: 책 키·제목(가장 많이 쓴 표기)·표지·등록한 집 수
create or replace function public.added_books()
returns table(book_key text, title text, cover text, readers bigint)
language sql stable security definer set search_path = public as $$
  with t as (
    select public._title_key(other_title) as k, left(btrim(other_title), 120) as title, reader from public.reading_logs
     where book_id is null and coalesce(btrim(other_title),'') <> ''
    union all
    select book_key, left(btrim(title), 120), reader from public.book_shelf where coalesce(btrim(title),'') <> ''
  ), n as (
    -- 한글책은 공용 목록에서 뺌(2026-11-30 운영자): 책 키에 영문이 하나도 없으면 제외. 회원 본인 기록에는 그대로 남음
    select k, title, count(*) c from t where length(k) >= 2 and k ~ '[a-z]' group by k, title
  ), best as (
    select distinct on (k) k, title from n order by k, c desc, title
  )
  select b.k, coalesce(nullif(cv.title,''), b.title), coalesce(cv.cover,''),
         (select count(distinct t.reader) from t where t.k = b.k)
    from best b left join public.book_covers cv on cv.book_key = b.k
   order by 4 desc, 2;
$$;
grant execute on function public.added_books() to anon, authenticated;
