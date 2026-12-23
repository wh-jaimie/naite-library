-- 같은 책이 다른 제목으로 들어간 것 합치기 (2026-12-23). 여러 번 실행해도 안전. books 테이블은 건드리지 않음.
-- 만든 곳: build_book_alias.py (목록 = book_alias.json)
begin;

create table if not exists public.book_alias (alias_key text primary key, title text not null);
alter table public.book_alias enable row level security;
revoke all on public.book_alias from anon, authenticated;
grant select, insert, update, delete on public.book_alias to service_role;

-- 목록은 이 파일이 전부. 남길 제목을 바꿀 수 있게 비우고 다시 넣음
delete from public.book_alias where true;
insert into public.book_alias(alias_key, title) values
  (public._title_key('Knuffle Bunny: A Cautionary Tale'), 'Knuffle Bunny'),
  (public._title_key('Fire Engine (픽토리)'), 'Fire Engine'),
  (public._title_key('Fire Engine Pictory'), 'Fire Engine'),
  (public._title_key('Choo Choo'), 'Noisy Peekaboo! Choo! Choo!'),
  (public._title_key('The Wheels on the Bus Go Round and Round'), 'The Wheels on the Bus'),
  (public._title_key('Dear Zoo: A Lift-the-Flap Book'), 'Dear Zoo'),
  (public._title_key('The Color Monster'), 'The Color Monster: A Pop-Up Book of Feelings'),
  (public._title_key('Knuffle Bunny Too: A Case of Mistaken Identity (Knuffle Bunny...'), 'Knuffle Bunny Too'),
  (public._title_key('Knuffle Bunny Free: An Unexpected Diversion'), 'Knuffle Bunny Free'),
  (public._title_key('Horray for fish'), 'Hooray for Fish!'),
  (public._title_key('The watermelon sees'), 'The Watermelon Seed'),
  (public._title_key('ten black dots donald crews'), 'Ten Black Dots'),
  (public._title_key('What Am I?: Looking Through Shapes at Apples and Grapes'), 'What Am I?'),
  (public._title_key('don’t push button a christmas adventure'), 'Don''t Push the Button! A Christmas Adventure'),
  (public._title_key('Froggy goes to the school'), 'Froggy Goes to School'),
  (public._title_key('Froggy''s hallowin'), 'Froggy''s Halloween'),
  (public._title_key('Bigmama''s: A Beautifully Illustrated Summer Adventure at Bigm...'), 'Bigmama''s'),
  (public._title_key('David Smells! A Diaper David Book'), 'David Smells!'),
  (public._title_key('The Foot Book: Dr. Seuss''s Wacky Book of Opposites'), 'The Foot Book'),
  (public._title_key('Dry bone'), 'Dry Bones'),
  (public._title_key('Happy Easter, Biscuit!: A Lift-the-Flap Book: An Easter And S...'), 'Happy Easter, Biscuit!'),
  (public._title_key('Maisy Goes Camping: A Maisy First Experience Book'), 'Maisy Goes Camping'),
  (public._title_key('Maisy Goes to the Library: A Maisy First Experience Book'), 'Maisy Goes to the Library'),
  (public._title_key('Maisy''s Garden: A Sticker Book'), 'Maisy''s Garden'),
  (public._title_key('Walt Disney''s 101 Dalmatians: A Counting Book'), 'Walt Disney''s 101 Dalmatians'),
  (public._title_key('Pete the Cat: Rocking in My School Shoes: A Back to School Bo...'), 'Pete the Cat: Rocking in My School Shoes'),
  (public._title_key('The Really, Really, Really Big Dinosaur: New Edition'), 'The Really, Really, Really Big Dinosaur'),
  (public._title_key('Let'' go for a drive'), 'Let''s Go for a Drive!'),
  (public._title_key('the pigeon had to go to school'), 'The Pigeon HAS to Go to School!'),
  (public._title_key('Pip and posy the scared monster'), 'Pip and Posy: The Scary Monster'),
  (public._title_key('Grandpa Pig Birthday'), 'Grandpa Pig''s Birthday'),
  (public._title_key('Granpa Pig''s Birthday'), 'Grandpa Pig''s Birthday'),
  (public._title_key('I reaaly like slop!'), 'I Really Like Slop!'),
  (public._title_key('tea kwon do'), 'Tae Kwon Do!'),
  (public._title_key('color me happy'), 'Colour Me Happy'),
  (public._title_key('튼튼영어 Come and Play With Me'), 'Come and Play with Me (튼튼영어 주니어)'),
  (public._title_key('튼튼영어 Finger Painting Jackie'), 'Finger Painting Jackie (튼튼영어 주니어)'),
  (public._title_key('튼튼영어 I''ll get dressed'), 'I''ll Get Dressed (튼튼영어 주니어)'),
  (public._title_key('The little dragon'), 'ORT: The little dragon'),
  (public._title_key('A minibeast zoo'), 'ORT: The Minibeast Zoo'),
  (public._title_key('Kipper’s Birthday(ORT)'), 'ORT: Kipper''s Birthday')
on conflict (alias_key) do update set title = excluded.title;

-- 제목 하나를 대표 제목으로. '(픽토리)'·'Pictory' 같은 출판사 표시는 뗌.
create or replace function public._canon_title(p text) returns text
language plpgsql stable security definer set search_path = public as $$
declare v text; s text;
begin
  if p is null then return null; end if;
  select title into v from public.book_alias where alias_key = public._title_key(p);
  if v is not null then return v; end if;
  s := btrim(regexp_replace(p, '\s*\(\s*(픽토리|pictory|노부영)\s*\)|\s+(픽토리|pictory)\s*$', '', 'gi'));
  if s = p or s !~* '[a-z]' then return p; end if;
  select title into v from public.book_alias where alias_key = public._title_key(s);
  return coalesce(v, s);
end $$;
revoke all on function public._canon_title(text) from public, anon, authenticated;

-- 앞으로 들어오는 것도 저장할 때 대표 제목으로
create or replace function public._canon_book_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if tg_table_name = 'reading_logs' then
    new.other_title := public._canon_title(new.other_title);
  elsif tg_table_name in ('book_shelf', 'book_likes') then
    if new.title is not null then
      t := public._canon_title(new.title);
      if t is distinct from new.title then new.title := t; new.book_key := public._title_key(t); end if;
    end if;
  elsif tg_table_name = 'book_notes' then
    if new.book_key like 'o:%' then
      select 'o:' || public._title_key(title) into t from public.book_alias where alias_key = substr(new.book_key, 3);
      if t is not null then new.book_key := t; end if;
    end if;
  end if;
  return new;
end $$;

-- 이미 있는 것과 겹쳐 저장이 실패하지 않게: 책장·좋아요는 대표 제목이 이미 있으면 그대로 넘어감
create or replace function public._canon_book_skip() returns trigger
language plpgsql security definer set search_path = public as $$
declare t text; k text;
begin
  if new.title is null then return new; end if;
  t := public._canon_title(new.title);
  if t is not distinct from new.title then return new; end if;
  k := public._title_key(t);
  if tg_table_name = 'book_shelf' then
    if exists (select 1 from public.book_shelf where reader = new.reader and book_key = k and status = new.status) then return null; end if;
  elsif exists (select 1 from public.book_likes where reader = new.reader and book_key = k) then return null;
  end if;
  new.title := t; new.book_key := k;
  return new;
end $$;

drop trigger if exists canon_title on public.reading_logs;
create trigger canon_title before insert or update of other_title on public.reading_logs for each row execute function public._canon_book_row();
drop trigger if exists canon_title on public.book_shelf;
create trigger canon_title before insert on public.book_shelf for each row execute function public._canon_book_skip();
drop trigger if exists canon_title on public.book_likes;
create trigger canon_title before insert on public.book_likes for each row execute function public._canon_book_skip();
drop trigger if exists canon_title on public.book_notes;
create trigger canon_title before insert on public.book_notes for each row execute function public._canon_book_row();

-- 스터디 책 제목도 짧게(2026-12-24). id·기록은 그대로
update public.books set title = 'Knuffle Bunny' where title = 'Knuffle Bunny: A Cautionary Tale';

-- 지금 있는 기록 합치기
update public.reading_logs set other_title = public._canon_title(other_title)
 where other_title is not null and public._canon_title(other_title) is distinct from other_title;

-- 책장·좋아요: 옮길 수 있으면 옮기고, 같은 사람이 대표 제목으로 이미 갖고 있으면 겹치는 줄만 지움
do $$
declare r record; t text; k text;
begin
  for r in select reader, book_key, status, title from public.book_shelf loop
    t := public._canon_title(r.title); k := public._title_key(t);
    continue when t is not distinct from r.title or k = r.book_key;
    if exists (select 1 from public.book_shelf where reader = r.reader and book_key = k and status = r.status) then
      delete from public.book_shelf where reader = r.reader and book_key = r.book_key and status = r.status;
    else
      update public.book_shelf set book_key = k, title = t where reader = r.reader and book_key = r.book_key and status = r.status;
    end if;
  end loop;
  for r in select reader, book_key, title from public.book_likes loop
    t := public._canon_title(r.title); k := public._title_key(t);
    continue when t is not distinct from r.title or k = r.book_key;
    if exists (select 1 from public.book_likes where reader = r.reader and book_key = k) then
      delete from public.book_likes where reader = r.reader and book_key = r.book_key;
    else
      update public.book_likes set book_key = k, title = t where reader = r.reader and book_key = r.book_key;
    end if;
  end loop;
  -- 후기는 지우지 않음: 겹치면 그대로 둠
  for r in select id, reader, title_key, title from public.book_reviews where title_key is not null loop
    t := public._canon_title(r.title); k := public._title_key(t);
    continue when t is not distinct from r.title or k = r.title_key;
    update public.book_reviews set title_key = k, title = t where id = r.id
      and not exists (select 1 from public.book_reviews where reader = r.reader and title_key = k);
  end loop;
  for r in select n.reader, n.book_key, n.read_on, a.title from public.book_notes n
           join public.book_alias a on n.book_key = 'o:' || a.alias_key loop
    update public.book_notes set book_key = 'o:' || public._title_key(r.title)
     where reader = r.reader and book_key = r.book_key and read_on = r.read_on
       and not exists (select 1 from public.book_notes where reader = r.reader and read_on = r.read_on and book_key = 'o:' || public._title_key(r.title));
  end loop;
end $$;

-- 직접 올린 표지: 대표 책에 표지가 없으면 옮김
update public.book_covers c set book_key = public._title_key(a.title), title = a.title
  from public.book_alias a
 where c.book_key = a.alias_key
   and c.book_key = (select min(c2.book_key) from public.book_covers c2 join public.book_alias a2 on c2.book_key = a2.alias_key where a2.title = a.title)
   and not exists (select 1 from public.book_covers where book_key = public._title_key(a.title));

commit;

select (select count(*) from public.book_alias) as alias_rows,
       (select count(*) from public.reading_logs where other_title is not null and public._canon_title(other_title) is distinct from other_title) as left_logs;
