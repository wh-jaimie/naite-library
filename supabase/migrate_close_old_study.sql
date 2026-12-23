-- 지난 달 무료 스터디 자료 닫기 (2026-12-23 운영자). 여러 번 실행해도 안전.
-- 이번 달·지난달 자료만 열림(한국 시간 기준, 매달 1일 자동). 2027-01-01 전에는 아무것도 닫히지 않음.
-- 닫힌 달: 표지·제목·지은이·유형·글밥·소개글·배지·구매 링크만 내려보냄. 관리자 로그인은 그대로 다 보임.
-- 주의: migrate_open_app.sql 등 get_study_member·get_study를 만드는 옛 SQL을 다시 실행하면 다시 열림 → 그때는 이 파일을 다시 실행.

create or replace function public.study_closed(p_theme text, p_preview boolean default false)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select d >= date '2027-01-01'
     and public.theme_month(p_theme) < (date_trunc('month', d) - interval '1 month')::date
     and p_theme is distinct from (select current_theme from public.settings where id = 1)
  from (select case when p_preview
                 then greatest((now() at time zone 'Asia/Seoul')::date, date '2027-01-01')
                 else (now() at time zone 'Asia/Seoul')::date end as d) x;
$$;

-- 닫힌 달에 내려보내는 책 정보(여기 적은 것만)
create or replace function public.study_intro_books(p_theme text)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', b.id, 'theme_key', b.theme_key, 'tier', b.tier, 'tier_label', b.tier_label,
      'title', b.title, 'author', b.author, 'cover', b.cover, 'reason', b.reason, 'sort', b.sort,
      'word_count', b.word_count, 'ar', b.ar, 'format', b.format,
      'pop_rank', b.pop_rank, 'lib_loans', b.lib_loans, 'award', b.award, 'kr_popular', b.kr_popular,
      'buy_url', b.buy_url) order by b.sort), '[]'::jsonb)
  from public.books b where b.theme_key = p_theme;
$$;
revoke all on function public.study_intro_books(text) from public, anon, authenticated;

-- p_code = 'preview-closed' : 2027-01-01이 된 것처럼 닫힌 화면 확인용(덜 보여 주기만 함)
create or replace function public.get_study_member(p_key text, p_code text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v_pub boolean; v_theme jsonb; v_content jsonb; v_books jsonb; v_prev boolean := coalesce(p_code,'') = 'preview-closed';
begin
  select to_jsonb(t) into v_theme from public.themes t where t.key = p_key;
  if v_theme is null then return jsonb_build_object('ok', false, 'error', 'notfound'); end if;
  select coalesce(c.published,false) into v_pub from public.content c where c.theme_key = p_key;
  if not coalesce(v_pub, false) then return jsonb_build_object('ok', false, 'error', 'unpublished'); end if;
  if public.study_closed(p_key, v_prev) and (v_prev or not coalesce(public.is_admin(), false)) then
    select jsonb_build_object('theme_key', c.theme_key, 'month_label', c.month_label, 'published', c.published)
      into v_content from public.content c where c.theme_key = p_key;
    return jsonb_build_object('ok', true, 'closed', true, 'theme', v_theme, 'content', v_content,
                              'books', public.study_intro_books(p_key));
  end if;
  select (to_jsonb(c) - 'passcode') into v_content from public.content c where c.theme_key = p_key;
  select coalesce(jsonb_agg(to_jsonb(b) order by b.sort), '[]'::jsonb) into v_books
    from public.books b where b.theme_key = p_key;
  return jsonb_build_object('ok', true, 'theme', v_theme, 'content', v_content, 'books', v_books);
end $$;

create or replace function public.get_study(p_key text, p_pass text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v_pass text; v_pub boolean; v_theme jsonb; v_content jsonb; v_books jsonb; v_cur text;
begin
  select to_jsonb(t) into v_theme from public.themes t where t.key = p_key;
  if v_theme is null then return jsonb_build_object('ok', false, 'error', 'notfound'); end if;

  select coalesce(c.passcode,''), coalesce(c.published,false)
    into v_pass, v_pub
    from public.content c where c.theme_key = p_key;

  if not coalesce(v_pub, false) then
    return jsonb_build_object('ok', false, 'error', 'unpublished');
  end if;

  if public.study_closed(p_key) and not coalesce(public.is_admin(), false) then
    return jsonb_build_object('ok', false, 'error', 'closed');
  end if;

  -- 지난 달(이번 달이 아닌 달)은 회원 전용
  select s.current_theme into v_cur from public.settings s where s.id = 1;
  if p_key is distinct from v_cur and not coalesce(public.check_member(p_pass), false) then
    return jsonb_build_object('ok', false, 'error', 'member');
  end if;

  if p_key = v_cur and v_pass <> '' and coalesce(p_pass,'') <> v_pass then
    return jsonb_build_object('ok', false, 'error', 'badpass');
  end if;

  select (to_jsonb(c) - 'passcode') into v_content
    from public.content c where c.theme_key = p_key;
  select coalesce(jsonb_agg(to_jsonb(b) order by b.sort), '[]'::jsonb) into v_books
    from public.books b where b.theme_key = p_key;

  return jsonb_build_object('ok', true, 'theme', v_theme, 'content', v_content, 'books', v_books);
end $$;
