-- 🌿 술술 스터디 소개 페이지(sulsul.html): 신청이 열리기 전에도 다음 회차의 기간·참가비·신청 시작일을 보여 줌
-- 계좌·카페 주소·환불 문구는 내보내지 않음(신청 기간에만 sulsul_state가 알려 줌). 앱은 이 함수를 부르지 않음. 여러 번 실행해도 안전.
create or replace function public.sulsul_next()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.sulsul_rounds%rowtype; v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select * into r from public.sulsul_rounds where active and apply_from > v_today order by apply_from limit 1;
  if not found then return null; end if;
  return jsonb_build_object('id', r.id, 'title', r.title, 'start', r.start_date, 'end', r.end_date, 'from', r.apply_from, 'to', r.apply_to,
    'open', false, 'price', r.price, 'books', r.books, 'goal', r.goal);
end $$;
grant execute on function public.sulsul_next() to anon, authenticated;
notify pgrst, 'reload schema';
