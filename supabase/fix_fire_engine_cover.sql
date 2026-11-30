-- 2026-11-30 Fire Engine 표지: CD 그림 있는 픽토리 판 → 같은 그림의 DK 원서(Jumbo Shaped Board Book) 표지. SQL Editor 에서 Run.
update public.books set cover = 'https://images-na.ssl-images-amazon.com/images/P/0789434644.01.L.jpg'
 where cover in ('https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/8809445504638.jpg','https://wh-jaimie.github.io/naite-library/covers/fire-engine.jpg');
select title, cover from public.books where title = 'Fire Engine';
