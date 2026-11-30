-- 책 한 권 화면(2026-11-30) — Supabase SQL Editor 에서 Run
-- 1) 집에 있어요 / 읽고 싶어요 (기기별 익명 기록 ID = reading_logs.reader 와 같은 값 → 백업·아빠와 같이 쓰기에서도 이어짐)
-- 2) 책별 나이테 기록 수(몇 집이 몇 번 읽었는지, 이름 없이 숫자만)
-- 같은 책 = 책 키(_title_key: 소문자, &→and, 맨 앞 the 빼기, 영문·숫자·한글만, 80자)

create table if not exists public.book_shelf (
  reader     text not null,
  book_key   text not null,
  title      text not null default '',
  status     text not null check (status in ('have','want')),
  created_at timestamptz not null default now(),
  primary key (reader, book_key, status)
);
alter table public.book_shelf enable row level security;  -- 정책 없음: 아래 함수로만 읽고 씀

-- 켜기/끄기. 한 기기 500권까지
create or replace function public.set_shelf(p_reader text, p_key text, p_title text, p_status text, p_on boolean)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_key text := public._title_key(p_key); v_n int;
begin
  if coalesce(length(p_reader),0) not between 16 and 64 then return jsonb_build_object('ok',false,'error','reader'); end if;
  if coalesce(length(v_key),0) < 2 then return jsonb_build_object('ok',false,'error','key'); end if;
  if p_status not in ('have','want') then return jsonb_build_object('ok',false,'error','status'); end if;
  if p_on then
    select count(*) into v_n from public.book_shelf where reader = p_reader;
    if v_n >= 500 then return jsonb_build_object('ok',false,'error','limit'); end if;
    insert into public.book_shelf(reader, book_key, title, status)
    values (p_reader, v_key, left(btrim(coalesce(p_title,'')), 120), p_status)
    on conflict (reader, book_key, status) do update set title = excluded.title;
  else
    delete from public.book_shelf where reader = p_reader and book_key = v_key and status = p_status;
  end if;
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.my_shelf(p_reader text)
returns table(book_key text, title text, status text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.book_key, s.title, s.status, s.created_at from public.book_shelf s
   where coalesce(length(p_reader),0) between 16 and 64 and s.reader = p_reader
   order by s.created_at desc limit 500;
$$;

-- 책별 나이테 기록 수: 읽은 집 수(readers)·읽은 횟수(reads). 스터디 책(book_id)과 제목 기록(other_title)을 같은 책 키로 합침
create or replace function public.book_counts(p_keys text[])
returns table(book_key text, readers int, reads int)
language sql stable security definer set search_path = public as $$
  with x as (
    select public._title_key(coalesce(b.title, l.other_title)) as k, l.reader
      from public.reading_logs l left join public.books b on b.id = l.book_id
     where l.book_id is not null or coalesce(btrim(l.other_title),'') <> ''
  )
  select k, count(distinct reader)::int, count(*)::int from x
   where cardinality(p_keys) <= 200 and k = any(p_keys)
   group by k;
$$;

grant execute on function public.set_shelf(text, text, text, text, boolean) to anon, authenticated;
grant execute on function public.my_shelf(text)                            to anon, authenticated;
grant execute on function public.book_counts(text[])                       to anon, authenticated;
