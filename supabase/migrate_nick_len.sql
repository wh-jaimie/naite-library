-- 백업 닉네임 길이를 1~20자로(2026-12-17 운영자: 이미 신청 때 적은 닉네임(최대 15자)도 모두 쓸 수 있게).
-- 스터디 신청 창에서 닉네임 + 숫자 4자리로 백업까지 한 번에 만들 때 쓴다. 여러 번 실행해도 안전.
do $do$
declare d text := pg_get_functiondef('public.backup_reader(text,text,text)'::regprocedure);
begin
  if position('between 2 and 12' in d) > 0 then
    execute replace(d, 'between 2 and 12', 'between 1 and 20');
  end if;
end $do$;
