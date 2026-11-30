-- 2026-11-30 표지 주소 바꾸기: 직접 찍은 표지 사진(docs/covers)을 지운 뒤 비어 버린 표지를 서점 표지 이미지로.
-- Supabase SQL Editor 에서 Run. 여러 번 실행해도 안전(예전 주소인 줄만 바뀜).
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/8809445504638.jpg'
 where cover = 'https://wh-jaimie.github.io/naite-library/covers/fire-engine.jpg';
update public.books set cover = 'https://images-na.ssl-images-amazon.com/images/P/1775435172.01.L.jpg'
 where cover = 'https://wh-jaimie.github.io/naite-library/covers/nee-naw-cowtastrophe.jpg';
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9781788005746.jpg'
 where cover = 'https://wh-jaimie.github.io/naite-library/covers/peekaboo-sun.jpg';
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780063216723.jpg'
 where cover = 'https://wh-jaimie.github.io/naite-library/covers/fireworks.jpg';
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780761163800.jpg'
 where cover = 'https://wh-jaimie.github.io/naite-library/covers/safari-photicular.jpg';
-- 남은 예전 주소 확인(0줄이면 끝)
select id, title, cover from public.books where cover like '%naite-library/covers/%';
