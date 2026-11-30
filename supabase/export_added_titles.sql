-- 회원이 등록한 책 중 표지가 아직 없는 책 → 결과를 CSV로 다운로드해서 표지 찾기(책 목록 books.json에 표지가 있는 책은 받은 뒤 스크립트가 거름)
-- Supabase SQL Editor 에서 Run → 결과 Export(CSV)
select book_key, title, readers from public.added_books() where cover = '' order by readers desc, title;
