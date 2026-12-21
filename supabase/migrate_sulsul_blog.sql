-- 🌿 술술 스터디 안내 블로그 링크(2026-12-21 운영자): 신청 창에 "술술(쉐도잉) 스터디란?" 버튼 → 블로그 글
-- 관리자 › 🌳 운영 › 🌿 술술 스터디 회차에서 주소를 넣음. 비어 있으면 버튼이 안 보임. migrate_sulsul_cafe.sql 다음에 실행. 여러 번 실행해도 안전.

alter table public.sulsul_rounds add column if not exists blog_url text not null default '';

create or replace function public.sulsul_state(p_reader text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.sulsul_rounds%rowtype; a public.sulsul_applies%rowtype; v_today date := (now() at time zone 'Asia/Seoul')::date; v_open boolean;
begin
  select * into r from public.sulsul_rounds where active and v_today between apply_from and apply_to order by apply_from desc limit 1;
  if not found then -- 예전 방식으로 신청한 사람은 스터디가 끝나는 날까지 입금 안내를 다시 볼 수 있음
    select x.* into r from public.sulsul_rounds x join public.sulsul_applies y on y.round_id = x.id and y.reader = p_reader
     where x.active and x.end_date >= v_today order by x.start_date desc limit 1;
    if not found then return null; end if;
  end if;
  if coalesce(length(p_reader),0) between 16 and 64 then
    select * into a from public.sulsul_applies where round_id = r.id and reader = p_reader;
  end if;
  v_open := v_today between r.apply_from and r.apply_to;
  return jsonb_build_object('id', r.id, 'title', r.title, 'start', r.start_date, 'end', r.end_date, 'to', r.apply_to, 'open', v_open,
    'price', r.price, 'books', r.books, 'goal', r.goal, 'refund', r.refund, 'blog', r.blog_url,
    'applied', a.id is not null, 'paid', a.paid_at is not null,
    'account', case when v_open or a.id is not null then r.account end,
    'cafe', case when v_open or a.id is not null then r.cafe_url end);
end $$;
grant execute on function public.sulsul_state(text) to anon, authenticated;

notify pgrst, 'reload schema';
