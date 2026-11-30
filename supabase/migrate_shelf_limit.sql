-- 내 책장(집에 있어요/읽고 싶어요) 한 기기 500권 -> 2000권 (2026-11-30)
-- 다른 앱 기록(북모리 등)을 옮기면 집에 있는 책만 500권이 넘음. Supabase SQL Editor 에서 Run. 여러 번 실행해도 안전.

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
    if v_n >= 2000 then return jsonb_build_object('ok',false,'error','limit'); end if;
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
   order by s.created_at desc limit 2000;
$$;
