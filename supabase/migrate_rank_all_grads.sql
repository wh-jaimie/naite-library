-- 랭킹 창 '수료 선착순'을 10명에서 수료자 전원으로(2026-12-19 운영자). 여러 번 실행해도 안전.
do $$
declare d text := pg_get_functiondef('public.month_rank(text,text)'::regprocedure);
begin
  if position('order by 2, 1 limit 10)' in d) > 0 then
    execute replace(d, 'order by 2, 1 limit 10)', 'order by 2, 1)');
  end if;
end $$;
