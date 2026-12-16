-- 스터디 신청 '어디서'에 쓰레드 추가. 여러 번 실행해도 안전.
create or replace function public.join_study(p_reader text, p_nickname text, p_kid_age int, p_came_from text, p_theme text default null, p_gb boolean default null, p_ready int default null)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_cur text; v_nick text; v_n int;
begin
  if coalesce(length(p_reader),0) not between 16 and 64 then return jsonb_build_object('ok',false,'error','reader'); end if;
  v_nick := left(btrim(coalesce(p_nickname,'')), 20);
  if v_nick = '' then return jsonb_build_object('ok',false,'error','name'); end if;
  select current_theme into v_cur from public.settings where id = 1;
  if v_cur is null or (p_theme is not null and p_theme <> v_cur) then return jsonb_build_object('ok',false,'error','theme'); end if;
  insert into public.study_joins(reader, theme_key, nickname, kid_age, came_from, gb_interest, books_ready)
  values (p_reader, v_cur, v_nick,
          case when p_kid_age between 1 and 3 then p_kid_age end,
          case when p_came_from in ('kakao','daangn','insta','threads','blog','friend','etc') then p_came_from end,
          coalesce(p_gb, false), case when p_ready between 1 and 3 then p_ready end)
  on conflict (reader, theme_key) do update set nickname = excluded.nickname, kid_age = excluded.kid_age,
     came_from = excluded.came_from, gb_interest = coalesce(p_gb, public.study_joins.gb_interest),
     books_ready = coalesce(excluded.books_ready, public.study_joins.books_ready), updated_at = now();
  select count(*) into v_n from public.study_joins where theme_key = v_cur;
  return jsonb_build_object('ok',true,'cur',v_cur,'count',v_n);
end $$;
