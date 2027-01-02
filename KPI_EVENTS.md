# 나이테 KPI 이벤트 사전

사용자가 어떤 메뉴를 누르고 무엇을 하는지 남기는 이벤트(`events` 테이블)의 이름표예요. 2026-11-16에 처음 정리했어요.
**기능을 만들거나 메뉴 이름·구조를 바꿀 때마다 이 문서와 KPI(`docs/study/kpi.html`의 `TABN`·`STABN`·`EMBN`·`EVN`)를 같이 고쳐요.** 운영 분석 스크립트(`분석/스크립트/분석.py`, 로컬)도 이 이름표를 따라요.

## 1. 공통 규칙
- **저장:**
  - 스터디 앱: `docs/record/app.html`의 `logEvent(type, meta)`를 써요. `reading-log.js`에서는 `S.onEvent(type, meta)`가 이 함수로 이어져요.
  - 사이트 페이지: `docs/track.js`가 `page_view`와 `ui_click`을 자동으로 남겨요.
- **관리자·제외 기기:** 관리자로 로그인한 기기와 `?notrack=1` 기기는 기록하지 않아요. 배포 뒤 점검(check_live.py)도 2027-01-02부터 기록하지 않아요. 그 전(11/20부터 267번)은 방문으로 섞여 있어요: 누른 것 없이 install·join·types·guide·domestic·challenge 6쪽을 5분 안에 모두 연 폰이에요.
- **사람 수:** `session_id`(폰별 익명 ID, localStorage `joy_sid`)로 세요. 읽기 기록은 `reading_logs.reader`(다른 ID)로 세요.
- **이벤트 이름:** 바꾸지 않아요. 화면 메뉴 이름이 바뀌어도 이벤트 `type`과 메뉴 **ID**(`meta.tab`)는 그대로 두고, KPI 이름표만 고쳐요. 그래야 기간을 이어서 볼 수 있어요.
- **meta에 넣는 것:**
  - 메뉴 ID처럼 바뀌지 않는 값을 넣어요. 화면 글자는 `label`로 따로 넣어요.
  - 개인정보는 넣지 않아요. 메모 내용, 닉네임, 숫자 4자리, 사진이 여기에 해당해요.
- **앱 탭 안에서 연 페이지:** 나이테 120, 인기 책장, 나이테 Pick은 iframe(`?embed=record`)으로 열려요. 이 페이지들의 이벤트는 `meta.src='record'`로 남고, KPI에서 앱 사용으로 세요. 사이트 방문에서는 빠져요.

## 2. 스터디 앱 메뉴
### 아래 탭: `tab_view` `{tab, init?}`
앱을 열 때 처음 보이는 탭도 `init:1`로 남겨요(11/16부터).

| tab ID | 화면 이름 | 비고 |
|---|---|---|
| study | 📘 이번 달 책 | |
| shelf | 📖 읽기 기록 | 옛 `stats`(읽기 통계)도 여기로 합침(11/7). 11/19 메뉴 이름 읽기 기록 → 읽기 인증, 12/23 프로토타입에서 다시 읽기 기록 |
| c120 | 🗺️ 나이테 책지도 (옛 나이테 120·스터디 과정) | 안은 `challenge.html` iframe. 11/19 독서 로드맵 → 스터디 과정 |
| books | 📚 내 책장 | 12/2부터 아래 탭(그 전엔 읽기 인증 안 '읽기 기록 \| 내 책장' 위 탭) |
| shop | 🛒 인기 책장 | 안은 `domestic.html` iframe. **12/2부터 아래 탭에서 빠짐**(나이테 Pick 안 '서점 인기 100'·'노부영 세트' 줄 → 더 보기로 domestic.html) |
| pick | 💛 나이테 Pick | 안은 12/2부터 `pick.html`(발견형 줄), 그 전 `road.html`. 더 보기 → road.html·domestic.html(back=pick) |

### 이번 달 책 안 메뉴: `study_tab` `{tab, label, via?}`
11/16부터 tab에 ID를 넣어요. 그전 기록은 tab에 화면 글자가 들어 있어요. `via:'swipe'`는 옆으로 밀어서 넘긴 경우예요.

| tab ID | 화면 이름 |
|---|---|
| s-books | 책소개·후기 (12/2까지 이름: 이번 달 5권) |
| s-words | 단어·줄거리 |
| s-how | 읽어주기 방법 |
| s-vid | 읽어주기 영상 |
| s-play | 놀이 활동 |
| s-exp | 영어표현 |
| s-next | 다음 달 |
| s-extra | (옛) 부가자료 탭 — 11/12 없앰, '이번 달 5권' 탭 안으로 옮김 |

## 3. 스터디 앱 이벤트

| type | 뜻 | meta |
|---|---|---|
| page_view | 스터디 앱 열기 | theme, pwa(홈 화면 앱이면 1), src = 링크의 `?src=`, 없으면 `?from=`(blog·c120·qr 등, 12/26부터 `?from=`도 읽음) |
| app_installed | 설치 완료(안드로이드만 잡힘) | |
| dwell | 머문 시간 | seconds |
| book_click | 책 표지 눌러 보기 | book_id, title, pick(💛 먼저 읽기 표시된 표지면 1) |
| study_book_info | (옛) 이번 달 5권 표지 누름 — 2026-11-30 저녁~밤 몇 시간만(#149 펼치기, #150 소개 칸 이동). **12/1부터 다시 표지 = 쿠팡이라 더 이상 안 남음** | title, to |
| read_aloud_click | 읽어주기 영상 | title |
| workbook_click | 워크지 | title |
| extra_click | 부가자료 열기 | title |
| study_closed_view / study_closed_go | (2027-01-01부터) 닫힌 지난 달 책 자료 화면이 보임 / 그 화면의 '이번 달 자료' 버튼 | theme, from(view) |
| buy_click | 쿠팡 클릭. **2026-12-19부터 책 자료 화면(record/book.html, 이번 달 책·QR) 맨 위 표지(at:'cover')·책 칸 빈 곳(at:'blank')을 누르면 쿠팡 → buy_click(meta.page='study_page', via='study_page', from=month·qr·app·web)** (그 화면의 🛒 구매 버튼·놀이 준비물은 예전처럼 study_page_click what=buy_head·buy_prep) | title, from?, pick?, at(이번 달 표지 카드: 'btn'=🛒 구매 버튼 · 'cover'=표지·제목, 11/17부터). 2026-12-23부터 쉐도잉 1월 페이지 만들기 도안 칸의 출력 종이 구매하기 = `from:'shadow'`(month). 2026-11-30부터 책 화면의 구매하기 버튼은 `from:'book_page'`, via=책 화면을 연 곳(2026-12-23부터 다음 달 미리보기 표지도 책 화면을 열어 via='next_preview', from='next_preview' buy_click은 더 이상 안 남음). 이번 달 5권 표지는 2026-11-30 저녁~밤 몇 시간만 쿠팡이 아니었고(#149·#150, 그동안 at:'info' = 소개 칸 큰 구매하기), 운영자 결정으로 다시 표지 = 쿠팡(at:'cover')·🛒 구매(at:'btn') 다음 달 미리 보기(`from:'next_preview'`)는 2026-12-01부터 have=그 5권 중 집에 있어요 권수. |
| title_copy | 책 제목 복사(다른 데서 사려는 행동). from: study(이번 달 책) · next(다음 달 미리보기 한 권씩, 2026-11-22부터 — 그 전 next_all = 5권 한 번에) | title, from |
| book_info_go / guide_click / blog_click / insta_click | 책 정보·가이드·블로그·인스타 | from 등 |
| guide_click (상세) | 사이트 guide.html 글 클릭 = `{title}`(11/19 전엔 insert에 .then이 없어 한 번도 안 남음 → KPI ‘가이드 글 클릭’·많이 누른 글은 guide.html의 글 링크 **ui_click**(href = guide/NN-… 또는 블로그 주소)으로 셈) / 스터디 앱 버튼 = `{from}`: app_top(맨 위 📚 가이드)·month_shelf(이번 달 책 5권 활용법, guide:12)·welcome(처음 안내)·welcome_faq(처음 안내의 자주 묻는 질문, 2027-01-01~. 전에는 가이드 목록이 열리고 welcome으로 남음) → KPI 나이테 탭 ‘앱에서 가이드로 가는 버튼’ 표(2026-11-19 분리) | title 또는 from |
| groupbuy_interest | 공동구매 관심(11월까지) | theme_key, page |
| groupbuy_apply_click | 공구 구매하기(상품 페이지로 이동, 11/24부터 · 그 전엔 공동구매 신청 구글 폼, 12월 자료부터): 메인 사이트 이번 달 5권 아래(main, 2027-01-02~) · 이번 달 자료(month) · 다음 달 미리보기(next_preview) · 스터디 신청 창(join) · 첫 화면 맨 위 띠(next_top, 11/23~, **2026-12-26부터 회원 홈만** — 처음 온 엄마는 공구 칸 home으로) · 공지 창의 공구 공지(news, 2027-01-01~) · 회원 홈 이번 달 초록 칸(home_month, 2026-12-26~, 맨 위 띠에 다음 달 공구가 없을 때만) · 인스타 shop 페이지(shop, 11/26~, meta.page=인스타 상품) · 이번 달 자료의 공구 책 '공구 구매하기' 버튼(book, 12/2~, app.html GB_BOOKS에 있는 책만, 마감일(until)까지) · 공구 책 표지는 12/2~12/8엔 여기(at=cover), 12/8부터는 쿠팡으로 가서 buy_click, 11/21~ | from, theme (book이면 book_id, title, at=btn·cover)_key |
| age_pick | 아이 나이 고르기 | age, from(popup·change·welcome) |
| age_popup_open / age_popup_skip / age_change_open | 처음 한 번 뜨는 나이 창 / '나중에' / 표지 아래 '나이 바꾸기' (11/17부터) | |
| survey_pop_open / _go / _today / _close | 노부영 공구 수요조사 팝업 뜸 / 참여 누름 / 오늘 안 보기 / 닫기 (12/8~12/10). 제출 수는 구글폼 응답으로 | id |
| age_book_go | (옛) 나이별 '먼저 읽을 2권' 카드 누름 — 11/17 카드 없앰, **더 이상 안 남음**(KPI는 예전 기간용으로 같이 셈). 지금은 💛 먼저 읽기 표지 누름 = `book_click`·`buy_click`의 `pick:1` | age, title |
| use120_pick | '집에 영어책이 얼마나 있나요?' 답 | |
| review_open / review_save / review_delete | 💬 이번 달 책 후기 창 열기 / 올리기 / 지우기 (2026-11-17) | book_id, title, write(창을 연 버튼이 '후기 남기기'면 1) · n(반응 수), body(한 줄 있음 1), edit(고침 1) · quick(기록할 때 반응 칩으로 바로 올림 1), from(card=자료 탭 '읽었어요' 뒤 / sheet=기록창) |
| review_prompt | 💬 기록할 때 후기 유도 칩이 보임 (2026-11-17, 이번 달 책·후기 없을 때) | book_id, from(card / sheet) |
| next_book_show | 📚 기록 창·책 정보 화면에서 아이 반응(웃었어요·또 읽어 달래요·따라 말했어요) 뒤 '다음 책' 칸이 보임 (2026-12-19). 칸의 '구매하기' = buy_click(from=after_read), '읽고 싶어요' = book_shelf_set(from=after_read) | title, after, kind(series/author) |
| book_like | 👍 추천 켜기/끄기 — 2026-12-01부터 하트 '재밌어요'를 엄지 '추천'으로 이름만 바꿈(같은 표·같은 이벤트) (2026-11-17, 나이테 120 · 국내 인기 책장 · 나이테 Pick 대박책, likes.js) | title, key(책 칸), on(켜기 1·끄기 0), page(나이테 120 / 국내 인기 책장 / 나이테 Pick), src(record = 앱 안에서 연 페이지) |
| book_page_open | 📖 책 한 권 화면 열기(2026-11-30). 읽기 인증 최근 기록·가장 많이 반복한 책·스터디 과정 표지에서, 인기 책장 단행본·Pick 대박책은 카드 아래 꺽쇠 '책 정보 ⌄'(그 줄 밑에 펼침), 세트·Pick 시기별 추천템은 '책 정보' 버튼(앱 안에서만)(2026-11-30 밤부터 — 그 전엔 표지를 누르면 열렸음, 이제 표지·카드는 쿠팡) | key(책 키), title, from(shelf / c120 / shop / pick / myshelf = 내 책장 / myshelf_next = 내 책장 '집에 있는데 아직 안 읽은 책' 줄, 2026-12-28부터), study(스터디 책이면 1) |
| book_related_open | 책 화면 아래 '같은 시리즈 · ○○' / '○○의 다른 책' 표지 누름(2026-12-01) → 같은 칸에 그 책 화면. 구매는 그 다음 buy_click(from=book_page, via=처음 연 곳) | key, title, to, kind(series/author), from |
| book_page_read | 책 화면에서 '오늘 읽었어요' 기록 | key, title, study, from |
| book_shelf_set | 책 화면 '집에 있어요'·'읽고 싶어요' 켜기/끄기(서버 book_shelf). 내 책장 '책 추가' 창에서도 | key, title, status(have/want), on, from(책 화면을 연 곳 / add = 책 추가 창 / add_own = 목록에 없는 책 제목 그대로 / next_preview = 다음 달 미리 보기 표지 아래, 2026-12-01부터 / edit = 내 책장 [편집]에서 × 로 뺌, edit_undo = 그 알림의 [되돌리기], 2026-12-11부터 / pick_grid = 책 추천 유형 칸 표지 아래 '+ 읽고 싶어요', 2026-12-28부터) |
| shelf_edit_open | 내 책장 집에 있어요·읽고 싶어요 목록의 [편집] 누름(2026-12-11) | status(have/want) |
| worksheet_open / worksheet_download | 📄 챌린지 워크지 페이지(worksheet.html?from=insta, 2026-12-11~) 열기 / [PDF 받기] 누름 | title, from, page='worksheet', set(몇 번째), name |
| study_pdf_open / study_pdf_download | 📄 한 달 스터디 자료 PDF 받기 페이지(study-pdf.html?m=theme&from=insta, 2026-12-03~, 인스타 DM 링크) 열기 / [PDF 받기] 누름 | m, from, page='study_pdf' |
| study_page_open / study_page_click | 📘 책 한 권 스터디 자료(2026-12-03~). 책에 붙인 QR → app.html?study=책키&from=qr → 앱 위 덮인 화면(record/book.html). meta.page='study_page', key, from(qr·app·web). 클릭 what: read(오늘 이 책 읽었어요 — 기록은 이번 달 자료 '읽었어요'와 같은 길) · other(이번 달 다른 책) · buy(놀이 준비물 쿠팡) · video_yt(유튜브에서 보기) · video_play(읽어주기 영상 재생, 화면을 연 동안 책마다 한 번, 2026-12-28부터) · tab_tip/words/expr/play/plot(탭, 12/3부터 — 그 전 jump_*는 바로가기 스크롤) | key, title, theme, from, what, page |
| (pick_rank_filter) | **더 이상 안 남음**(2026-12-22 책 추천 개편: '최근 한 달 많이 읽은 책'·노부영 세트 줄을 뺌. row=recent·sets도 안 남음) | |
| pick_rank_tab | 책 추천 '순위로 보기'의 [엄마들 추천 순]/[서점 인기 순] 바꾸기. meta: mode=best·shop, row | mode |
| pick_level | 책 추천(pick.html, 앱 안) 유형 아래 글밥 버튼(전체·적음·보통·많음, 2026-12-28~) | level, tier, row, page, src |
| pick_more / pick_age / pick_type | 나이테 Pick 발견형 화면(pick.html, 앱 안 2026-12-02~): 줄 '더 보기 ›' / 맨 위 나이 버튼(naite_age) / 유형 색 버튼. 같은 화면의 표지 클릭은 buy_click(쿠팡 링크)·shop_search_click(검색), 세트 칸은 shop_set_open — 모두 meta.row(best·recent·age·type·shop·sets·gear)로 어느 줄에서 눌렀는지 | row, age, tier, title, set, page, src |
| my_shelf_open | 📚 내 책장 열기·칸 바꾸기(2026-11-30, 12/2부터 아래 탭 '내 책장'(tab_view tab=books)을 열 때도 남음. 그 전엔 읽기 인증 안 위 탭) | filter(read 읽은 책 / have 집에 있어요 / want 읽고 싶어요), tap(칸 버튼으로 바꿨으면 1), from(next = '집에 있는데 아직 안 읽은 책' 줄의 [모두 보기], 2026-12-28부터) |
| shop_view_switch | 인기 책장 맨 위 '단행본·세트' 탭 바꾸기(2026-11-30) | v(top/sets), page, src |
| shop_set_open | 인기 책장 노부영 세트 카드 펼치기(2026-11-30). 세트 안 표지는 쿠팡 검색(shop_search_click), 앱 안의 '책 정보' 버튼은 book_page_open(from=shop) | set, page, src |
| book_cover_add | 직접 찍은 책 표지 올림(12/15~) | key, title, from(book_page/shelf_add/record_new) |
| book_cover_del | 내가 올린 표지 지움(12/15~) | key, title |
| shelf_to_pick | 빈 내 책장 '읽고 싶어요'에서 '책 추천 보러 가기'(2026-12-23 프로토타입) | |
| shelf_find | 📚 내 책장 '읽은 책'에서 제목 찾기(20권부터 나옴, 2026-12-28). 앱을 연 동안 1번만, 적은 글자는 안 남김 | n(책장 권수) |
| shelf_add_open | 내 책장 '+ 책 추가' 창 열기 | status(have/want) |
| book_page_material | 책 화면 '이 책 자료' → 그 달 이번 달 책 자료로 | key, title |
| news_open / welcome_open | 공지 / 처음 오셨나요 열기 | welcome_open 의 from=join 은 스터디 신청 뒤 뜬 팝업(2026-12-18). 2026-12-28부터 긴 안내 대신 짧은 '이렇게 시작하세요' 창이고, '자세한 안내 보기'를 누르면 welcome_open(from 없음)이 따로 남음 |
| news_item_open / news_more / news_link | 지난 공지 제목을 눌러 펼침 / '지난 공지 N개 더 보기' / 공지 안 '자세한 글 보기'·'링크 열기' 버튼(2027-01-01~). 맨 위 공지는 늘 펼쳐져 있어 남지 않음. 공지 안 공구 버튼은 groupbuy_apply_click from=news | id·title / 없음 / id |
| welcome_click | '처음 오셨나요' 안내 버튼(2027-01-01~): join(무료 스터디 신청하기 → 이어서 join_open)·install_how(방법 보기)·blog_how(운영 방법 글)·types(5가지 유형)·blog(이웃추가). 홈 화면 추가는 install_click from=welcome, 크롬·사파리로 열기는 stay_click at=welcome, 채팅방은 room_click 그대로 | what |
| push_on / push_off / push_denied | 알림 켜기 / 끄기 / 거절 | |
| record_sheet_open | 읽은 책 기록 창 열기 | day, past, from(shelf_empty = 빈 내 책장 '읽은 책 기록하기', shelf_have = 읽은 책은 없고 집에 있는 책만 있을 때 '다른 책 기록하기', 2026-12-23 프로토타입 · rank = 랭킹 창 '오늘 읽은 책 기록하기', 2027-01-02) |
| other_read | 다른 책 기록 | titled |
| today_fab / today_cam / today_book / today_share | ✏️ 오늘 기록 버튼과 그다음 행동 | |
| cal_day_open / cal_from_card / month_nav / shelf_month | 달력 날짜 열기 / 카드에서 달력 / 달 넘기기 / 기록 달 바꾸기 | month_nav now=1: 지난 달에서 [이번 달로] 누름(2026-12-12) |
| cal_mode | 읽기 인증 달력 보기 바꾸기(2026-11-19) | mode: month / 5w |
| shelf_click | 📖 읽기 기록 탭 안 버튼(2026-12-26~) | what: first_rec(달력 아래 '오늘 읽은 책 기록하기', 이번 달 기록이 없을 때) · review(수료 칸 '후기 쓰기' → 읽은 책 목록으로) · all('N권 모두 보기') |
| first_rec_open / first_rec_pick / first_rec_later | 🌱 신청 직후 첫 기록 창(2026-12-18, app.html). meta.how=join(신청 직후 자동)·line(표지 위 '아직 첫 기록이 없습니다' 한 줄) · meta.ready=책 준비 답 1/2/3(12월은 0) · pick 의 what=book(이번 달 책)·other(집에 있는 다른 책·예시 책)·title(제목 적기). **first_rec_other**(2026-12-28~): 그 창에서 '집에 있는 다른 책'을 누름 → 같은 창에서 제목 적기·흔한 책 고르기(전엔 큰 기록 창 record_sheet_open이 열렸음) |
| scribble_open / scribble_sample_open | ✏️ 끄적북(아이용 활동북, 2026-12-17). 창 열기(scribble_open)와 창 안 단계별 'PDF 받기'(meta {book, stage 1~3}). 창은 이번 달 책 첫 화면의 '끄적북 무료 샘플' 칸과 책 화면 '샘플 받기' 버튼에서 열며 meta.from 으로 구분(home=첫 화면 칸, book=책 화면). 숫자는 KPI 한눈에 '끄적북 샘플'. 2026-12-18: 구매 의향 투표(scribble_vote)와 구매 버튼(scribble_buy_click)은 없앰 — 더 이상 안 남음. 2026-12-19: 앱에서 끄적북 샘플 받기 자체를 없앰(첫 화면 칸·scribble.js 삭제) — scribble_open / scribble_sample_open 도 더 이상 안 남음. 지난 기록은 KPI '끄적북 샘플'에 그대로 |
| study_page_enter | 이번 달 책 목록 카드의 '이 책 자료 보기'를 눌러 책 자료 화면을 엶(2026-12-12). 책 정보 화면의 '읽어주는 법·영상·영어표현'은 book_page_material 뒤 study_page_open(from=book_page) | key, from(month) |
| (최근 기록 지우기) | 읽기 인증 맨 밑 '최근 기록' 목록을 2026-12-12에 없앰 → record_delete의 from=recent는 더 이상 안 남음(날짜 창 from=day만) | |
| (study_page_enter) | 이번 달 책 목록의 '이 책 자료 보기'(data-bkmat)를 2026-12-12에 없앰(이번 달 책은 열면 바로 자료) → 더 이상 안 남음. 대신 study_page_click what=cover·next·read, study_page_open auto=1(저절로 열린 책)/0(눌러서 연 책). what=next·read는 같은 날 아래 고정 버튼을 빼면서 더 이상 안 남음(cover만 남음, 기록은 '오늘 기록' 버튼) | |
| (tts_word / tts_expr / tts_expr_slow) | 책 자료 화면의 🔊 듣기 버튼(단어 / 영어표현 / 천천히). study_page_click의 what (12/12~) | |
| (tab_tip) | 책 자료 첫 탭 이름이 12/12부터 '팁' → '읽어주기'(영상+팁). 이벤트 what=tab_tip은 그대로 | |
| (study_tab) | 이번 달 책 안 종류별 탭(책소개·단어·영상…)을 2026-12-12에 없앰 → study_tab은 더 이상 안 남음. 책 자료 화면 안 탭은 study_page_click what=tab_* | |
| review_expand | 책 화면에서 '우리 아이 후기 남기기' 한 줄을 눌러 펼침(2026-12-12). 쓴 뒤 저장은 review_save | title, from(book_page), via(책 화면을 연 곳), edit(1=이미 쓴 후기 고치기) |
| record_delete | 읽기 기록 지우기(2026-12-12) — 날짜 창 책 줄의 [지우기](from=day, 그 책의 그날 마지막 1번) / 최근 기록 줄의 [지우기](from=recent) | from(day/recent), other(1=직접 적은 책) |
| chal_fold | 읽기 인증 챌린지 카드 접기/펼치기(2026-11-19) | id, fold: 1 접음 / 0 펼침. 2026-12-12부터 접힌 게 기본이라 처음 누르면 fold=0(펼침) |
| stamp_camera_open / stamp_photo_save / stamp_photo_share / stamp_photo_open / stamp_album / camera_fail / photo_reload | 인증샷 (**stamp_photo_open = 인증샷이 달력에 저장된 순간** → KPI 📸 인증의 '인증샷 찍은 폰'). 2027-01-02부터: 찍는 화면에 '앨범'·'☀️ 밝게' 버튼, 카메라가 안 열리면(camera_fail) 앨범으로 이어 주는 창. 앨범에서 고른 사진 = stamp_album + stamp_photo_open src=album | day, tpl, bri(자동으로 밝게 한 정도: 1=그대로, 1보다 크면 밝게 함, 0=밝게 끔), src |
| share_card_open / _save / _share / _photo | 오늘 카드 이미지 — **더 이상 안 남음**('읽은 책 카드' 버튼 10/30 제거, 오늘 기록 공유도 11/10부터 day_card/day_photo로). KPI는 예전 기간용으로만 같이 셈 | day |
| month_card_open / _save / _share | 달력 이미지 | month, ver: month(그 달 달력) / 5w(최근 5주, 2026-11-19) |
| day_card_open / _save / _share | 하루 사진 모음 카드(사진 여러 장) | day |
| day_photo_open / _save / _share | 하루 인증 사진 한 장 내보내기 | day |
| chal_card_open / _save / _share | 1주 미니 챌린지 완주샷 | id |
| chal_card_locked | 완주 전에 '완주하면 완주샷' 버튼 누름(2026-11-19 이름표 보충) | id, read, wb |
| tip_open | (옛) '이 책 읽어주기 팁' 펼치기 — 팁이 항상 보이게 바뀌어 지금은 안 남음 | title |
| review_save (from:'memo') | 기록 창 '💬 이 메모를 후기로도 올리기'로 올린 후기(11/17부터) — 그 밖의 review_* 는 후기 기능 세션 기준 | book_id, title, body, edit, from |
| review_save (from:'book_page') | 책 정보 창 '✍️ 우리 아이 후기 남기기'(아이 반응·한 줄 후기, 2026-12-01부터 모든 책) | book_id, title, n(반응 수), body, edit, kind(book/title), via(책 정보를 연 곳), after(1='오늘 읽었어요' 바로 아래 칸에서 고름, 2027-01-01) |
| book_search_open / book_search / book_search_pick | 맨 위 바 🔍 책 찾기 열기 / 검색(입력 멈추고 1.2초, 2글자 이상, 같은 검색어 1번) / 결과 눌러 책 정보 열기(2026-12-01) | tab / q, hits(120까지, 2026년엔 60까지), near(0권일 때 보여 준 비슷한 책 수, 2027-01-01) / title, q, near(1=비슷한 책에서 고름) |
| book_search_chip / book_search_new | 책 찾기에서 글밥·주제 버튼을 누름 / 0권일 때 '목록에 없는 책입니다'를 눌러 적은 제목으로 책 정보를 엶(2027-01-01). 글밥·주제 버튼은 book_search로는 안 남음 | kind(lv=글밥·topic=주제), v / q, near |
| rank_open | 맨 위 바 🏆 → 이번 달 랭킹 창 열림(2026-12-16) | tab |
| rank_click | 랭킹 창 안에서 누름(2027-01-02): 지난달·이번 달 바꿔 보기 / 또 읽어줘 책 표지 → 책 정보(book_page_open from=rank) | what(month_prev·month_cur·book), title(book일 때) |
| rank_name_toggle | 랭킹 창 '내 닉네임 올리기' 저장됨 | on(켰으면 1) |
| top_nick_click | 맨 위 바 닉네임(또는 '닉네임 정하기') 누름 → 기록 백업 창(2026-12-01) | has(닉네임 있었으면 1) |
| pick_form_open / pick_post_save / pick_post_delete / pick_vote | 나이테 Pick 엄마들 추천(11/17~): 쓰기 창 열기 / 올림 / 내 추천 지움 / 👍 추천(kind act = 엄마들 활동, road = 나이테 걸어온 길 항목, 키 roadit<제목>). 대박책 투표는 재밌어요(likes.js)와 같은 표 | kind(book·act), age_m |
| past_month_go / past_month_list | 이번 달 책 맨 위 '‹ 지난 달 자료'로 지난 달 가기 / 지난 달이 여럿일 때 목록 펼치기(11/18~12/12). 12/12에 맨 위 버튼을 빼서 더 이상 안 남음(지난 달 자료는 스터디 과정에서) | to, from / n |
| memo_pop_open | (옛) 기록 창에서 '📝 메모·후기 남기기' 눌러 따로 뜨는 창 열기(11/17부터). 창을 없애 **더 이상 안 남음**(지금은 record_memo_open) | book(스터디 책 1), has(이미 메모 있음 1) |
| record_memo_open | 기록한 뒤 '📝 한 줄 메모 쓰기'를 눌러 메모 칸을 엶(2027-01-01, 전에는 늘 열려 있었음). 저장은 book_note | other(1=직접 적은 책), from(book_page=책 정보 창, 없으면 기록 창) |
| book_note / note_book_open | 한 줄 메모 쓰기(이벤트엔 내용 안 남김, del=지우기) / 책 메모 모아보기 — KPI '📝 메모 남긴 사람'(지우기 제외)·날짜별 흐름 | other, del, len |
| c120_study_open | 로드맵에서 스터디 자료 열기 | |
| chal_wb_open / chal_wb_save / chal_name | 1주 미니 챌린지 | id |
| chal_apply_open / chal_apply_save / chal_file_click / chal_done | 미니 챌린지 앱 안 신청(2026-12-08~): 신청 창 열기 / 신청(준비한 스터디 책 수) / 활동지·키트 파일 받기 / 완주 확인(키트 열림, 기기당 1번) | id, from(card·edit·link) / id, books(0~5), year(연생), again / id, kind(wb·kit), label / id, kit(키트 파일 수) |
| challenge_apply_click / challenge_apply_done | 챌린지 구글폼 신청 버튼 / '신청했어요' — **더 이상 안 남음**(12/8 앱 안 신청으로 바뀜) | id |
| study_graduate / cert_open / cert_save / cert_share | 이번 달 기록한 날 8번 = 수료(주제당 기기 한 번) / 읽기 기록 수료 표시의 🎓 수료증 열기·저장·공유(11/18~) · cert_open meta: first=1(처음 받기)/0(다시 보기), past=1(지난 달 수료증, 읽기 인증 ‹ 달에서 수료한 달만 '다시 보기') (12/12~) | theme_key, days |
| next_preview_open | 다음 달 미리보기 창 열기(from=top 맨 위 띠 · hero 주제 줄 · home_gb 처음 온 엄마 홈의 공구 칸 '미리 보기', 2026-12-26~ · home_new 처음 온 엄마 홈 이번 달 책 아래 한 줄, 2027-01-02~). 관리자 '다음 달 미리보기'가 켜졌을 때만 | theme_key, from |
| next_preview_click | 다음 달 미리보기 창 버튼(2027-01-02~): join(신청 전인 사람에게만 나오는 '무료 스터디 신청하기' → 이어서 join_open)·own('집에 있는 책 N권' 줄 펼치기, 집에 있는 책은 창을 다시 열 때 이 줄로 모임). 책 누름은 book_page_open from=next_preview, 집에 있어요는 book_shelf_set, 제목 복사는 title_copy from=next 그대로 | what, theme_key |
| next_join_click | 다음 달 미리 신청 — **더 이상 안 남음**(2026-12-12 뺌: 월이 바뀌어 자료가 열리면 신청). 12월 신청까지의 옛 기록만 | theme_key |
| study_file_click | 📄 신청하면 받는 워크지(kind=wb) 누름(2027-01 스터디부터). 수료 키트(kind=kit)는 2026-12-20에 없앰 | kind, theme_key, label |
| sulsul_open / sulsul_apply | 🌿 술술 스터디 신청 창 열기 / [신청하기] 눌러 계좌를 봄(2026-12-21부터 입력 없음. 12/12~12/20엔 닉네임·이메일·입금자명 내고 신청 완료)(from=popup 팝업, **2026-12-31부터 무료 스터디 회원에게만, 신청한 다음 날부터**, 2027-01-01부터 달이 바뀌어 백업 안내(backup_nudge)가 뜬 날은 안 뜸 · line 홈 한 줄. 처음 온 엄마 홈에서는 무료 스터디 칸 아래, meta.mode=new·member. **2026-12-22부터 소개 페이지 docs/sulsul.html에서도 같은 이름으로 남김: meta.src='page', from=유입 출처(blog·insta 등, ?from= 꼬리표)**) | id, from, applied, mode |
| sulsul_today / sulsul_account_copy | 🌿 술술 팝업 '오늘 하루 보지 않기'(2026-12-26부터 '닫기'도 그날은 다시 안 뜨지만 이 이벤트는 '오늘 하루 보지 않기'만) / 입금 계좌 복사 | id |
| sulsul_about_click | 🌿 술술 신청 창의 '술술 스터디란?' 버튼(2026-12-22~). 블로그 소개 글로 이동 | id, from |
| stay_offer | 🏠 첫 기록 직후 '내일도 바로 열기' 칸·아래 띠가 보일 때(2026-12-22~). 폰 상태에 따라 하나만 | at(first_done·later), env(inapp·ios_web·android_web·app), show(install·push·open_out) |
| stay_click | 위 칸·띠의 버튼 누름 | at, what(install·push·open_out·backup·how), env |
| pwa_first_open | 이 기기에서 홈 화면 앱을 처음 열 때 한 번 | restored(기록이 이미 있으면 1) |
| exit_pop_show / exit_pop_stay | 🚪 안드로이드 홈 화면 앱 첫 화면에서 뒤로가기 → 종료 안내 창(종료할 때마다, 2026-12-22~) / [계속 보기] | — |
| home_open | 🏠 홈 화면 열림(2026-12-22~). 첫 탭 ID study는 그대로라 tab_view study는 이때부터 '홈' | from=init·tab·back·button |
| month_open | 📘 홈에서 자료 화면(이번 달 책) 열기 | from=cover·quick·phrase·join(신청 뒤 창의 '이번 달 자료 보기', 2026-12-28~) (more는 2026-12-22까지) |
| home_click | 🏠 홈 칸 누름. 홈 인기 책의 쿠팡 버튼(buy_click from=home_week)은 2026-12-23 프로토타입에서 뺌(표지 → 책 정보 → 구매하기), 책 정보는 book_page_open from=home, 공구는 groupbuy_apply_click from=home | what=cover·week_book·week_pick·guide·guide_all·faq(맨 아래 자주 묻는 질문). what=record는 2026-12-23부터 더 이상 안 남음(떠 있는 '오늘 기록' 버튼 today_fab로) |
| home_q_tip / home_q_words / home_q_expr / home_q_play / home_q_rv | 🏠 홈 스터디 칸 버튼 줄(영상·단어·영어표현·놀이·후기). 12/23 프로토타입에서 다시 넣음(배포 전까지는 안 남음)(2026-12-23 버튼 줄 뺌) | |
| home_mode | 🏠 홈 종류(프로토타입). new=처음 온 엄마, member=신청·기록·백업이 있는 폰. **2026-12-24부터 처음 온 엄마 초록 카드에도 회원과 같은 '○월 스터디 책 n / n권 · 스터디 자료 보기 ›'와 이번 달 표지**(그 전엔 여러 달 책 맛보기 표지 → 책 정보) | mode |
| (mode 붙임) | 2026-12-24부터 `home_click`(what=cover·study_go), `home_q_*`, `join_lock_click`에 `mode`(new·member)를 붙임 → 처음 온 엄마의 '자료 보기' 누름 = home_click what=study_go·cover mode=new, 자료 → 신청 누름 = join_lock_click mode=new | mode |
| own_quiz_open | 📚 '집에 이 책 있나요?'(표지 넘기며 집에 있는 책 넣기) 열기(프로토타입). 넣은 책은 book_shelf_set status=have/want, from=quiz(낱권)·quiz_set(묶음)·quiz_undo(이전으로) | from(home_new = 처음 온 엄마 홈 / home / shelf = 내 책장 '집에 있어요' / shelf_few = 읽은 책이 12권 미만이고 집에 있는 책이 없을 때 책장 아래 버튼, 2026-12-28부터 / add = 책 추가 창), resume(1 = 지난번에 이어서), have |
| own_quiz_set | 시리즈·노부영 세트 묶음에 답함 | set, n(있어요 권수), want(읽고 싶어요 권수), of(보여 준 권수) |
| own_quiz_done | 그만하기 또는 끝까지 봄. 앱을 그냥 닫으면 안 남음 | n(있어요 권수), want(읽고 싶어요 권수), seen(답한 화면 수), how(stop/all) |
| own_quiz_rec | 마친 화면에서 '오늘 읽은 책 기록하기' | n |
| home_own_show | 📖 홈 '집에 있는 책 중 다음 책' 칸 뜸(프로토타입). 누름은 home_click what=own_read(오늘 읽었어요)·own_more(다른 책)·own_add(집에 있는 책 고르기)·own_open(표지). 기록은 book_page_read from=home_own | kind(month·have·again·empty·new = 처음 온 엄마 칸), n, have |
| home_click (추가) | 새 홈에서 누름(프로토타입). what: log(전체 기록)·c120·next(다음 달 책)·age·pick(먼저 읽을 책)·join(신청)·tete(캐릭터 테테 누름, 2026-12-24)·first_rec(달력 아래 '오늘 읽은 책 기록하기', 이번 달 기록이 없는 회원, 2026-12-26)·grad(달력 아래 '수료까지 남은 것' → 읽기 기록, 2026-12-26) | what, key |
| map_gift | **더 이상 안 남음**(2026-12-23 운영자: 보상 뺌). 책지도 보상이 처음 생김(만난 주제 3·8·16·24개, 기기마다 단계별 1번, 2026-12-23). 지도 안 버튼은 `ui_click` label `책지도: 테테`(가운데 캐릭터를 눌러 최근 7일 읽은 날 보기, 2026-12-24)·`책지도: 주제`·`책지도: 유형`·`책지도: 책`·`책지도: 책 자세히`·`책지도: 저장·공유` | n(주제 수), from(map 지도 / after_rec 기록 직후 창) |
| after_rec_show / after_rec_click | 🗓️ 기록 직후 창 뜸(하루 한 번) / 누름(프로토타입). 구매는 buy_click from=after_rec | next, kind(own=집에 있는 책·month·next), have / what |
| phrase_open / phrase_listen | 💬 이번 달 책 첫 화면 '오늘의 한마디' 누름(영어표현 열기) / 🔊 듣기 (2026-12-22~) | key(책) |
| (week_top_open / week_top_pick) | 2026-12-22 홈으로 옮기며 창을 없앰 → 더 이상 안 남음. 창의 buy_click from=week_top도 안 남고 홈은 from=home_week | |
| exit_ad_click | 위 창의 쿠팡 배너 누름(액자가 초점을 가져가면 셈) | — |
| sulsul_cafe_click | 🌿 술술 입금 안내 아래 '카페 가입 신청하기' 버튼(2026-12-21~). 주소는 관리 › 운영 › 술술 회차의 카페 가입 주소 | id, from |
| sulsul_kakaopay_click | 🌿 술술 입금 안내의 '카카오페이로 보내기'(운영자 카카오페이 송금 주소, 2026-12-24~). 앱 신청 창과 소개 페이지(sulsul.html, meta.src='page') 둘 다 | id, from |
| shadow_file_get | 🎧 쉐도잉 페이지(shadow/YYYY-MM/) 자료 받기 버튼. kind=sulsul 술술북 · scribble 끄적북 · kit 만들기 도안 | month, kind, book, stage |
| shadow_tab | 🎧 쉐도잉 페이지 첫 화면 탭 바꿈(2026-12-23). 문장과 자료가 둘 다 있을 때만 탭이 보임. 처음엔 쉐도잉 | month, tab(ln=쉐도잉 · dl=자료 받기) |
| shadow_day | 🎧 쉐도잉 페이지에서 그날 처음으로 문장 하나를 듣고 따라 말하기까지 끝냄(2026-12-28). 기기·달마다 하루 1번. 수료는 15일 | month, n(이번 달 체크한 날 수) |
| site_click | 앱에서 나이테 사이트(🌳 나이테를 만든 이야기 보기 → 사이트 맨 위)로: 처음 오셨나요? 운영자 칸(welcome_owner) · 이번 달 책 맨 아래(month_foot), 11/19~ | from |
| contact_click | 💬 운영자에게 문의하기(운영자 카톡 오픈프로필로 이동): 처음 오셨나요? 운영자 칸(welcome_owner), 11/21~ | from |
| room_click | '처음 오셨나요?'의 💬 오픈채팅방 참여하기(오픈채팅방으로 바로, 11/19~) | at |
| join_lock_click / study_complete | 잠긴 스터디 자료(신청 전)에서 [참여하기] / 신청한 엄마가 이번 달 5권 다 만남(주제당 기기 한 번, 11/18~) | sec / theme_key |
| join_open / join_done / join_again / join_edit | 스터디 참여 신청(잠긴 스터디 자료의 [참여하기], 신청자 전용 자료는 12월부터): 참여 창 열기 / 처음 참여 / 지난 달 참여자가 버튼 한 번으로 이번 달도 참여 / 참여 정보 고치기. 명단은 관리 › 운영 › 🌱 이번 달 스터디 참여(study_joins) | how / theme_key, age, from |
| join_retry | 처음 온 엄마 홈의 '무료 스터디 신청하기'를 눌렀는데 신청 정보를 아직 못 받아 다시 불러옴(2026-12-26, 전에는 눌러도 반응이 없었음). ok=0이면 '연결이 잠시 끊겼습니다' 안내가 뜸(인터넷이 완전히 끊긴 폰은 이 이벤트도 안 남음) | ok(1/0) |
| backup_made / backup_restored | 기록 백업 / 이어보기(아빠와 같이 쓰기 포함) | |
| family_open / family_share | 아빠와 같이 쓰기 열기 / 아빠에게 링크 보내기 | |
| file_backup / file_restore | 메모·사진 파일 저장 / 불러오기 | n, p(개수만) |
| backup_first_nudge / backup_nudge | 첫 기록 뒤 / 달 바뀔 때 백업 안내가 뜸 | |
| pin_nudge_open / pin_nudge_done / pin_nudge_skip | 스터디만 신청하고 백업(숫자)이 없는 엄마에게 닉네임을 채운 숫자 정하기 창: 뜸 / 정함(백업 만듦) / 다음에 하기 | at = 1·3·8(몇 번째 기록) · cert(수료증) · top(맨 위 '숫자 정하기'), done은 restored(이어보기로 합침) |
| pin_nick_taken | 신청 창·숫자 정하기 창에서 '이미 쓰는 닉네임' 안내가 뜸 | src = join·nudge |
| backup_made | 기록 백업을 만듦 | src = join(스터디 신청 창에서 한 번에)·nudge(숫자 정하기 창), 없으면 백업 창 |
| install_offer / install_click / install_bar_close | 설치 안내 뜸 / 설치 버튼 / 안내 닫기. 2027-01-03~ 설치 방법 페이지(install.html)의 '스터디 앱 열기'·'앱 설치하기'(install_click from=install)를 누르면 앱이 `?install=1`로 열려 설치 창이 바로 뜸(install_offer from=link) → 안드로이드는 그 창의 '앱 설치하기'가 install_click from=link → app_installed. 아이폰은 설치를 마쳤는지 안 남음. 카카오톡 등 앱 안에서 누른 '사파리로/크롬으로 열기'는 inapp_open_try how=install | env, from |

## 4. 사이트 이벤트
- `page_view` `{page, src}`: src는 유입 출처예요(`?from=`, referrer, `record`는 앱 안).
- `ui_click` `{page, label, href, src}`: 버튼 이름은 `data-ev` → 글자(40자) → aria-label 순서로 정해요.
- `cta_click` `{cta}`: 메인 주요 버튼이에요. 이름표는 KPI `MAINCTA`에 있어요.
- `groupbuy_interest`, `join_click` `{from}`
- 참여 안내 `join.html`(2027-01-02 개편, page='스터디 참여'): `ui_click` label = `참여 안내: 무료 스터디 신청`(앱 신청 창이 바로 열려 `join_open`)·`참여 안내: 무료 스터디 자료`·`참여 안내: 홈 화면에 추가하는 방법`·`참여 안내: 카톡 스터디방`. 앞의 두 개는 앱 `page_view` src=join. 채팅방은 `join_click`도 그대로 남음. 더 이상 안 남음: `install_click` from=join(앱 열기 버튼을 뺌)
- `join_inapp_open` `{app}` (12/14~): 카카오톡 안에서 연 신청 창의 '외부 브라우저로 열기' 누름 · 12/18부터 인스타·당근 등 모든 앱 안 브라우저, `kind` 추가(아래 inapp.js)
- **앱 안 브라우저(`docs/inapp.js`, 2026-12-18~)**: 스터디 앱·랜딩·shop에서 씀. meta에 늘 `page`·`kind`·`os`(ios·android·etc)·`src`(있으면)
  - kind: `instagram`·`threads`·`daangn`·`kakao`·`naver`·`band`·`facebook`·`line` / `wv`(안드로이드 이름 모르는 앱) / `ios_app`(아이폰 이름 모르는 앱) / `browser`
  - `browser_kind` `{pwa, ua}`: 탭(세션)마다 1번. ua(300자)로 당근 등 UA 글자 확인
  - `inapp_bar_show` `{has}`: 스터디 앱 맨 위 '○○ 안에서 열려 있습니다' 바 뜸. has = backup(이 창에 백업 닉네임 있음)·rows(기록만 있음)·''
  - `inapp_open_try` `{how}`: 기본 브라우저로 열기 시도. how = auto(열자마자, 카톡·라인·안드로이드 인스타·쓰레드·페이스북만, 이 창에 기록 없을 때. 12/18 밤부터 안드로이드 당근·이름 모르는 앱(wv)도) · bar(바 버튼) · join(신청 창 버튼) · shop_join(shop 신청 버튼)
  - `inapp_copy` / `inapp_stay`: 바의 주소 복사 / 여기서 계속(하루 동안 바·자동 열기 안 함)
- `join_done`·`join_again`·`join_edit`에 `br`(위 kind, 12/18~): 어느 브라우저에서 신청했는지
- **join_done 빠짐(~2026-12-24):** 신청 창에서 '이미 쓰는 닉네임 → 이어보고 신청'으로 간 신청은 새로 고침 직전에 신청돼서 `join_done`이 안 남았음(12/19·12/24 확인, study_joins에는 저장됨). 12/24 PR부터 새로 고친 뒤 이어서 신청하고 `join_done`을 남김
- `study_join_link` `{page}` (12/14~): 받기 페이지(worksheet·study_pdf)의 '무료 스터디 상시모집 신청' 누름
- 메인 사이트(2027-01-02 개편): `cta_click` cta = hero_join(첫 화면 '무료 스터디 신청하기')·dock_join(아래 고정 줄 '스터디 신청') → 앱 신청 창이 바로 열려 `join_open`, 앱 `page_view` src=main. 더 이상 안 남음: hero_shop·dock_comm(참여방법)·comm_app·more_blog·foot_blog, 메인의 groupbuy_interest·insta_click at=month
- shop 페이지(2026-12-14): 맨 위 '무료 스터디 상시모집 신청' 버튼 = `ui_click` label `shop_join`. 누르면 앱 신청 창이 바로 열려 `join_open`이 남음
- 나이테 120(독서 로드맵) 탭(2026-11-16): `ui_click` label로 남아요 — `로드맵 탭: 120권 목록` / `로드맵 탭: 나이테 120 소개`, 소개 탭 안 `소개: 0~3세`·`소개: 4~6세`·`소개: 7~9세`·`소개: 책 없음`·`소개: 전집 한 질`·`소개: 이미 많아요`·`소개: 목록 보러 가기`(2027-01-02부터 버튼 글은 '이번 달 음식 5권 보기', 이름표는 그대로)·`소개: 무료 스터디 신청`(2027-01-02, 사이트만. 누르면 앱 신청 창이 바로 열려 `join_open`이 남고 `page_view` src=c120_intro), 목록 탭 `로드맵: 지금 스터디 달로`. 처음 연 기기는 소개 탭부터(`naite_c120_intro_seen`), `?tab=about|list`로 지정. 고른 답은 `naite_age`(1~3, 앱 '이번 달 책' 나이와 공유)·`naite_use120`(앱 '처음 오셨나요?'와 공유).
- `share_click` `{page, how}`: how = `link`(목록 탭 링크) · `link_about`(소개 탭 링크, `?tab=about`) · `image` · `image_save`. 이름표는 KPI `HOW`.

## 5. 새 기능을 만들 때 체크리스트
1. 사용자가 누르는 주요 버튼과 화면 열기마다 이벤트를 남겨요. 사이트 페이지는 `track.js`가 자동으로 남기니, 이름이 애매하면 `data-ev`를 붙여요.
2. 새 `type`이면 이 문서 3절과 KPI `EVN`에 이름을 추가해요. 이름표가 없으면 KPI 스터디 앱 카드에 '이름표 없는 이벤트' 경고가 떠요.
3. 메뉴·탭을 추가하거나 이름을 바꾸면 2절 표와 KPI `TABN`·`STABN`·`EMBN`을 고쳐요. ID는 되도록 그대로 둬요.
4. 로컬에서 Playwright로 `/rest/v1/events` POST를 가로채 이벤트가 실제로 나가는지 확인해요(예: 첫 화면 `tab_view init:1`).
5. KPI 화면에서 새 이벤트가 이름표대로 보이는지 확인해요(가짜 이벤트로 `kpi.html` 렌더링).

## 사이트 이벤트 보충(2026-11-19 점검)
| type | 뜻 | meta |
|---|---|---|
| daangn_click | 메인 당근모임 링크 | |
| c120_search | 나이테 120 제목 검색(입력 멈추고 1.2초 뒤, 같은 검색어는 1번, 2글자 이상, 2026-11-20) | q(30자까지), hits(찾은 권수), src |
| pick_tab / ext_gb_click | 나이테 Pick 탭 누름(시기별 책·영상·대박책·엄마표 준비물, 2026-12-02부터. 그 전 이름: 시기별 추천템·단권 대박책·공구 추천) / ext_gb_click은 **더 이상 안 남음**(공구 추천 탭 2026-12-02에 뺌, 그 전: 다른 인플루언서 공구 보러 가기, 인스타 to=insta) | t / title, to, page, src |
| best_search | 나이테 Pick 대박책 제목 검색(입력 멈추고 1.2초 뒤, 같은 검색어는 1번, 2글자 이상, 2026-11-20) | q(30자까지), hits(찾은 권수), page, src |
| record_new_title | 기록하기 검색에서 목록에 없는 제목을 그대로 기록 | (없음) |
| c120_book_detail | 나이테 120 책 제목 눌러 자세히 열기(2026-11-20 개편: 설명·재밌어요·제목 복사·쿠팡이 자세히 안으로) | title, src |
| title_copy (나이테 120) | 자세히 안 제목 복사 아이콘(2026-11-20부터 사이트 이벤트로 남김) | title, page:'나이테 120', src |
| past_month_back | 지난 달 자료 페이지 맨 위 '‹ 이번 달 자료'로 돌아감(2026-11-20) | theme_key |
| (참고) age_pick·join_done 의 meta.age | 2026-11-20부터 개월 표기 바로잡음: ~24개월→~47개월(0~3세), 25~48개월→48~83개월(4~6세), 49개월~→84개월~(7~9세). 같은 나이대로 묶어서 볼 것 |

> 2026-12-22: 앱 아래 메뉴 '나이테 Pick' → '책 추천'으로 이름만 변경. 탭 ID `pick`, meta.page='나이테 Pick'은 그대로.
> 2026-12-22: 책 추천(pick.html) 앱 안에서는 표지 = 책 정보(book_page_open from=pick), 🛒 = buy_click meta.at='cart'(링크 없으면 shop_search_click). 이번 달 책 맨 위 표지는 눌러도 안 움직임 → buy_click at='cover'는 더 이상 안 남음.
> 2026-12-23(프로토타입): 책 추천(pick.html)의 책마다 붙은 🛒를 뺌 → buy_click·shop_search_click의 at='cart'는 더 이상 안 남음. 책 정보의 '구매하기' 버튼은 작은 표지·제목·'가격·판본 보기 ›' 칸으로 바꿈(가격은 안 보여 줌) → buy_click from=book_page 그대로 + at='card'. 책 추천에서 연 책에 쿠팡 링크가 없으면 쿠팡 검색 = shop_search_click from=book_page. 효과는 via=pick인 buy_click 사람 수 ÷ book_page_open from=pick 사람 수로 봄.
> 2026-12-23(프로토타입) 운영자: '구매하기'는 공구 페이지로만, 쿠팡 링크는 '가격·판본 보기 ›'. 공구 책·주소·기간은 docs/gb-books.js 한 곳(1월부터 마감일 없음). 공구가 열린 책의 '구매하기' = groupbuy_apply_click: 책 정보 from=book_page(via=연 곳) · 책 자료 위쪽 at=study_page · 기록 직후 창 from=after_rec · 다음 책 칸 from=after_read. 쿠팡 쪽 이벤트(buy_click, study_page_click what=buy_head·buy_prep)는 이름 그대로. 공구가 열린 책은 책 자료 화면(book.html)에서 쿠팡 책 칸·빈 곳 누름(at=blank)이 없음.
> 2026-12-23(프로토타입) 운영자: 책 자료 화면(book.html) 아래 '오늘 이 책 읽었어요'·'다음 책' 버튼을 뺌 → study_page_click what=read·other는 더 이상 안 남음. 책 바꾸기는 위 표지 줄(what=switch), 기록은 앱의 '오늘 기록' 버튼.
> 2027-01-02 운영자: 처음 온 엄마 홈의 맨 위 다음 달 띠는 공구가 없는 달에도 숨김 → 처음 온 엄마의 next_preview_open은 from=home_new(공구 칸이 있으면 home_gb)로 봄. 5권이 모두 집에 있으면 창의 공구 버튼을 숨겨 groupbuy_apply_click from=next_preview가 조금 줄 수 있음.
> 2026-12-28 운영자: 이번 달 자료를 책지도·링크(?m=이번 달)로 열어도 홈에서 연 것처럼 다음 달 배너·새 공지 줄을 숨김 → 이 화면의 next_preview_open from=top·groupbuy_apply_click from=next_top·news_open은 줄 수 있음. '‹ 책지도'는 past_month_back 그대로.
> 2026-12-28 운영자: 책지도(challenge.html 앱 안) — 주제 카드(이번 달 5권)를 지도 바로 아래로, 유형 버튼은 그 아래로. 24주제 목록은 한 줄씩 접고 이번 달부터 차례로(다음 달만 펼침). 새 ui_click label: `책지도: 앞뒤 주제`(카드의 ‹ ›)·`책지도: 주제 펼치기`(목록 줄)·`책지도: 스터디 자료`(카드, c120_study_open도 같이 남음). `책지도: 책 자세히`와 앱 안 c120_search(제목 찾기 칸을 뺌, 맨 위 돋보기로)는 더 이상 안 남음. 효과는 `책지도: 책`·c120_book_detail·c120_study_open 폰 비율을 배포 전후로 비교. 목록이 접혀서 이번 달·다음 달이 아닌 책의 c120_book_detail은 줄 수 있음.
> 2026-12-28 운영자: 책 추천(pick.html 앱 안) — 유형 칸은 안 읽은 책 → 집에 있는 책 → 읽은 책 순서, 표지 아래 '+ 읽고 싶어요' = book_shelf_set from=pick_grid. 줄 순서는 유형 → 나이 → 준비물 → 순위(나이로 보기를 위로 올림), 순위는 처음에 5권만(모두 보기 = pick_more row=rank). 쿠팡으로 가는 나이·준비물 칸에는 '가격 보기 ›'를 붙임(buy_click row=age·gear 그대로). 효과는 book_shelf_set from=pick_grid 폰 수, pick_age·buy_click row=age, book_page_open from=pick 폰 비율을 배포 전후로 비교. 준비물은 한 칸 내려가서 buy_click row=gear는 줄 수 있음.
> 2026-12-28 운영자: 내 책장 — 읽은 책이 12권 미만이면 책장 아래에 '집에 있는데 아직 안 읽은 책'(없으면 '표지 보면서 한 권씩 넣기'), '집에 있어요'는 안 읽은 책·읽은 책으로 나눔, 많으면 달별. 효과는 book_page_open from=myshelf_next → book_page_read from=myshelf_next, own_quiz_open from=shelf_few → own_quiz_done, my_shelf_open filter=have 폰 수를 배포 전후로 비교. '집에 있어요'의 '표지 보면서 한 권씩 넣기'는 맨 아래로 옮겨서 own_quiz_open from=shelf는 줄 수 있음(from=add와 같이 볼 것).
> 2026-12-26 운영자: 읽기 기록 탭 — '가장 많이 반복한 책' 한 권 대신 'N월에 읽은 책' 목록. 표지 = book_page_open from=shelf(그대로), 표지 아래 '후기 쓰기' = book_page_open from=shelf_rv(책 정보의 후기 칸이 펼쳐진 채 열림, 그래서 review_expand는 안 남음) → 저장은 review_save via=shelf_rv. 효과는 review_save 폰 수와 study_graduate 폰 수를 배포 전후로 비교. '나이테 공유'가 읽은 책 아래로 내려가서 month_card_open은 줄 수 있음. '오늘 기록'이 동그란 버튼이 되어 today_fab도 같이 봄. 최근 5주는 4주 전 일요일부터 이번 주까지로 요일 줄을 맞춤(공유 이미지도 같음).
> 2026-12-26 운영자: 회원 홈 — 위쪽 알림을 한 줄 높이로, 달력 아래 '오늘 읽은 책 기록하기'(이번 달 기록 0) 또는 '수료까지 남은 것', 공구 구매 버튼은 늘 한 곳(맨 위 띠 next_top → 달이 바뀌면 이번 달 초록 칸 home_month). 그래서 회원의 groupbuy_apply_click from=home(나이테 120 칸)은 맨 위 띠에 공구 버튼이 있는 동안 안 남음. 떠 있는 '오늘 기록'은 홈에서 동그란 버튼 → today_fab 수가 줄어드는지 같이 볼 것. 효과: home_mode mode=member 중 home_click what=first_rec 뒤 기록, what=grad 뒤 후기·study_graduate. 술술 팝업은 닫기만 눌러도 그날 안 떠서 sulsul_open from=popup이 줄어듦.
> 2026-12-28 운영자: 스터디 자료 화면 정리. 준비물 칸을 읽어주기·놀이 탭에만 둠 → study_page_click what=buy_prep은 줄 수 있음(전후 비교는 이 날짜 기준). 책을 바꿔도 보던 탭이 그대로라 책마다 다시 누르던 tab_words·tab_expr 등의 횟수는 줄 수 있음 → 탭은 횟수보다 폰 수로 볼 것. 나이 고르기·활용법·읽는 법을 '이번 달 책 읽는 법'으로 접어 age_change_open도 줄 수 있음. 술술 모집 띠는 홈에만(자료 화면에서는 안 보임).
> 2026-12-26 운영자: 처음 온 엄마 홈에서 '무료 스터디 신청하기'를 첫 화면(소개 글 아래)으로 올림. 효과는 home_mode mode=new 폰 중 home_click what=join → join_open → join_done 비율로 배포 전후를 비교. 맨 위 다음 달 띠를 숨겨서 처음 온 엄마의 next_preview_open from=top·groupbuy_apply_click from=next_top은 줄고 from=home_gb·home으로 옮겨 감.
> 2026-12-23(프로토타입) 운영자: 홈 'N월 스터디 책' 카드에 '스터디 자료 보기 ›' = home_click what=study_go, month_open from=go(아직 안 읽은 첫 책 자료). 표지(what=cover)·영상·단어 등(home_q_*)은 그대로.
> 2026-12-23(프로토타입) 운영자: 책 추천 순위 = 나이테 읽기 기록(recent_reads·book_counts). pick_rank_tab mode=week(최근 7일)·two(최근 두 달)·again(여러 번 읽은 책)·like(👍 추천 많은 책), 예전 best·shop은 더 이상 안 남음. 모두 보기 = pick_more row=rank. 시기별 책·영상의 '대박책' 탭·제목 검색을 뺌 → best_search, pick_tab t=대박책, pick_form_open kind=book은 더 이상 안 남음. 책지도 유형을 누르면 읽은 책 목록, 표지 = ui_click '책지도: 읽은 책'.
> 2026-12-23(프로토타입) 운영자: 책지도에서 책(주제 카드·유형별 읽은 책)을 누르면 그 줄 밑에 책 정보 = c120_book_detail + book_page_open(120 목록에서 펼칠 때와 같음). 주제 보상(새싹·꽃가지·나무·나무집)은 지도·기록 뒤 창에서 뺌.
> 2026-12-23(프로토타입) 운영자: 회원 홈 칸 순서를 다음 달 안내(월말) → 오늘은 이 책 → 스터디 책 → 달력 → 나이테 120 으로 바꿈. 이벤트 이름은 그대로(순서 바뀐 전후를 견줄 때 이 날짜 기준). 읽은 공지는 홈에서 숨기므로 news_open은 줄 수 있음.
> 2027-01-01 운영자: 공지 창은 맨 위 공지만 펼침, '처음 오셨나요'는 신청 → 홈 화면 → 채팅방 → 기록 순서에 신청 버튼. 효과는 welcome_open(from 없음) 폰 중 join_open 비율(12/4~1/1: 854번 중 124번, 12/24~: 73번 중 12번)과 news_open 뒤 groupbuy_apply_click으로 배포 전후를 비교.
> 2027-01-02 운영자: 랭킹 창에 지난달 보기·상마다 내 숫자(supabase/migrate_rank_prev.sql 실행 뒤 보임)·기록 버튼·책 정보 연결. 효과는 rank_open 폰 중 이틀 넘게 연 폰 비율(12/16~1/2: 67대 중 22대)과 rank_click·record_sheet_open from=rank로 봄.
