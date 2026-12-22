-- 숫자 '라임·운율' 교체: Ten Fat Sausages 전래동요 판(Child's Play) → Michelle Robinson 판(그림 Tor Freeman, Andersen Press 2018)
-- 제목이 같아서 author로 구분해요. 기존 행을 제자리 update (책 id 유지 → 회원 읽기 기록 보존).
-- 예전 책의 쿠팡·워크지 링크는 비움. 읽어주기 영상은 이미 Michelle Robinson이 읽은 영상이라 그대로.
-- Supabase SQL Editor 에서 한 번 실행하세요. 다시 실행해도 안전해요.
update public.books set
  buy_url    = case when author = 'Michelle Robinson' then buy_url else '' end,
  workbook   = case when author = 'Michelle Robinson' then workbook else '' end,
  author     = 'Michelle Robinson',
  cover      = 'https://image.aladin.co.kr/product/16914/69/cover500/1783447516_2.jpg',
  reason     = '터지기 싫은 소시지들이 프라이팬을 탈출하는 라임 그림책',
  kr_popular = false,
  ar         = null,
  word_count = 445
where theme_key = 'numbers' and tier = 2 and title = 'Ten Fat Sausages';
