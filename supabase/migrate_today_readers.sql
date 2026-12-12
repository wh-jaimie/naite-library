-- 앱 맨 위 '오늘 n명이 읽었습니다' (2026-12-12 운영자 확정)
-- 오늘·어제(앱이 보내는 하루 기준 p_today, 없으면 서울 날짜)에 기록한 읽기 기록 ID 수만 돌려줌. 누가 읽었는지는 내보내지 않음.
-- p_today는 서버 서울 날짜 ±1일 안으로만 받아 엉뚱한 날짜를 못 묻게 함. 여러 번 실행해도 안전.
create or replace function public.today_readers(p_today date default null)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_s date := (now() at time zone 'Asia/Seoul')::date;
  v_d date := coalesce(p_today, v_s);
  v_t int; v_y int;
begin
  if v_d < v_s - 1 or v_d > v_s + 1 then v_d := v_s; end if;
  select count(distinct reader)::int into v_t from public.reading_logs where read_on = v_d;
  select count(distinct reader)::int into v_y from public.reading_logs where read_on = v_d - 1;
  return jsonb_build_object('d', v_d, 'today', coalesce(v_t,0), 'yesterday', coalesce(v_y,0));
end $$;

grant execute on function public.today_readers(date) to anon, authenticated;
