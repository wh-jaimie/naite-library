-- Jamberry 글밥 268 → 110 (본문만 센 수. 268은 책 뒤 '작가의 글' 포함)
-- Supabase SQL Editor에서 실행. 여러 번 실행해도 안전.
update public.books set word_count = 110 where theme_key = 'food' and title = 'Jamberry';
select title, word_count from public.books where theme_key = 'food' and title = 'Jamberry';
