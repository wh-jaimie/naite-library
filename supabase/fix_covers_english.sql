-- 2026-11-30 표지 정리: 안 뜨는 표지·외국어판(스페인어·독일어·중국어)·엉뚱한 책·도서관 스캔 표지를 서점 영어판 표지로.
-- fix_store_covers.sql 내용도 포함(이 파일만 실행해도 됨). Supabase SQL Editor 에서 Run. 여러 번 실행해도 안전.

update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/8809445504638.jpg' where cover ~ '^https://wh\-jaimie\.github\.io/naite\-library/covers/fire\-engine\.jpg$';  -- fire-engine
update public.books set cover = 'https://images-na.ssl-images-amazon.com/images/P/1775435172.01.L.jpg' where cover ~ '^https://wh\-jaimie\.github\.io/naite\-library/covers/nee\-naw\-cowtastrophe\.jpg$';  -- nee-naw-cowtastrophe
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9781788005746.jpg' where cover ~ '^https://wh\-jaimie\.github\.io/naite\-library/covers/peekaboo\-sun\.jpg$';  -- peekaboo-sun
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780063216723.jpg' where cover ~ '^https://wh\-jaimie\.github\.io/naite\-library/covers/fireworks\.jpg$';  -- fireworks
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780761163800.jpg' where cover ~ '^https://wh\-jaimie\.github\.io/naite\-library/covers/safari\-photicular\.jpg$';  -- safari-photicular
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780230747722.jpg' where cover ~ 'openlibrary\.org/b/id/10577107-';  -- Dear Zoo
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780859537971.jpg' where cover ~ 'openlibrary\.org/b/id/9662881-';  -- The Wheels on the Bus
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9781407191447.jpg' where cover ~ 'openlibrary\.org/b/isbn/9781464239441-';  -- The Leaf Thief
update public.books set cover = 'https://images-na.ssl-images-amazon.com/images/P/0394800184.01.L.jpg' where cover ~ 'openlibrary\.org/b/id/254626-';  -- Are You My Mother?
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780671449025.jpg' where cover ~ 'openlibrary\.org/b/id/438326-';  -- The Going to Bed Book
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780062467768.jpg' where cover ~ 'openlibrary\.org/b/id/36480-';  -- The Bad Seed
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780786818709.jpg' where cover ~ 'openlibrary\.org/b/id/2815321-';  -- Knuffle Bunny: A Cautionary Tale
update public.books set cover = 'https://images-na.ssl-images-amazon.com/images/P/0399229191.01.L.jpg' where cover ~ 'openlibrary\.org/b/id/1199659-';  -- The Very Busy Spider
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780394800202.jpg' where cover ~ 'openlibrary\.org/b/id/2078976-';  -- Go, Dog. Go!
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780689832130.jpg' where cover ~ 'openlibrary\.org/b/id/5725264-';  -- Click, Clack, Moo: Cows That Type
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780394826202.jpg' where cover ~ 'openlibrary\.org/b/id/5017594-';  -- Swimmy
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9781509804757.jpg' where cover ~ 'openlibrary\.org/b/id/8561698-';  -- The Gruffalo
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780399215988.jpg' where cover ~ 'openlibrary\.org/b/id/2243425-';  -- Do You Want to Be My Friend?
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780590930024.jpg' where cover ~ 'openlibrary\.org/b/id/2269809-';  -- No, David!
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9781406313284.jpg' where cover ~ 'openlibrary\.org/b/id/4781955-';  -- Piggybook
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780060256654.jpg' where cover ~ 'openlibrary\.org/b/id/655727-';  -- The Giving Tree
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780140544510.jpg' where cover ~ 'openlibrary\.org/b/id/12986275-';  -- The True Story of the 3 Little Pigs
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780062976581.jpg' where cover ~ 'openlibrary\.org/b/id/10523448-';  -- The Boy the Mole the Fox and the Horse
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9781419723834.jpg' where cover ~ 'openlibrary\.org/b/id/188787-';  -- Making Faces
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780723247708.jpg' where cover ~ 'openlibrary\.org/b/id/2557658-';  -- The Tale of Peter Rabbit
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9789815022735.jpg' where cover ~ 'openlibrary\.org/b/id/8259140-';  -- Not Me
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780312510787.jpg' where cover ~ 'openlibrary\.org/b/id/1389428-';  -- First 100 Words
update public.books set cover = 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780064436168.jpg' where cover ~ 'openlibrary\.org/b/id/13537401-';  -- Biscuit Goes to School

-- 회원이 등록한 책 표지(book_covers)
update public.book_covers set cover = 'https://covers.openlibrary.org/b/isbn/1562823248-L.jpg' where book_key = 'waltdisneys101dalmatiansacountingbook';  -- 101 Dalmatians: A Counting Book(없는 이미지였음)
delete from public.book_covers where book_key = 'beehivefence' and cover like '%/b/id/-1-%';  -- The Beehive Fence: 없는 이미지 주소 → 표지 없이(제목 칸으로)

-- 확인(0줄이면 끝)
select title, cover from public.books where cover like '%naite-library/covers/%' or cover ~ 'openlibrary\.org/b/(id/(10577107|9662881)-|isbn/9781464239441-)';
