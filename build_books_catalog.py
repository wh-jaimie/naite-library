# 나이테 책 목록(책 DB) 만들기 → docs/books.json
# 나이테 120권(c120_data.json) · 대박책(road-data.js BEST) · 국내 인기 책장(shop_data.json) · 우리 집 기록 책(my_books.json, 북모리·ORT 뺌)을 한 목록으로 합침.
# 같은 책은 '책 키'(likes.js key()와 같은 규칙: 소문자, &→and, 맨 앞 the 빼고, 영문·숫자·한글만 — 부제도 포함, 부제가 다르면 다른 책)로 한 줄.
# 기록·메모·후기·재밌어요는 이 책 키로 모임(스터디 달과 상관없이). 스터디 책(DB)은 앱에서 같은 키로 합쳐 씀.
# 목록을 바꾸면(120권·대박책·인기 책장) 이 스크립트를 다시 돌리면 됨:  python build_books_catalog.py
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(HERE, "docs")
SITE = "https://wh-jaimie.github.io/naite-library/"


def key(t):
    t = str(t or "").lower().replace("&", "and")
    t = re.sub(r"^\s*the\s+", "", t)
    return re.sub(r"[^0-9a-z가-힣]", "", t)[:80]


def cover_of(c):
    c = c or ""
    if c.startswith("http"):
        return c
    if c.startswith("id/"):
        return "https://covers.openlibrary.org/b/id/%s-M.jpg" % c[3:]
    if c.startswith("isbn/"):
        return "https://covers.openlibrary.org/b/isbn/%s-M.jpg" % c[5:]
    return SITE + c if c else ""


books, order = {}, []
# 같은 책인데 제목이 다르게 들어온 것(2026-12-23 운영자: 한 책은 한 줄) — book_alias.json {남길 제목: [다른 제목]}
# 같은 목록으로 supabase/migrate_book_alias.sql을 만듦(build_book_alias.py)
ALIAS = {key(v): c for c, vs in json.load(open(os.path.join(HERE, "book_alias.json"), encoding="utf-8")).items() for v in vs}


def add(title, cover, src, author="", sub="", series=False):
    title = ALIAS.get(key(title), title)
    k = key(title)
    if len(k) < 2:
        return
    b = books.get(k)
    if not b:
        b = books[k] = {"k": k, "t": title.strip(), "c": "", "a": "", "s": []}
        order.append(k)
    if not b["c"] and cover:
        b["c"] = cover_of(cover)
    if not b["a"] and author:
        b["a"] = author
    if src not in b["s"]:
        b["s"].append(src)
    if sub and not b.get("g"):
        b["g"] = sub
    if series:
        b["ser"] = 1


# 1) 나이테 120권(주제 이름을 같이)
c120 = json.load(open(os.path.join(DOCS, "c120_data.json"), encoding="utf-8"))
for th in c120["themes"]:
    for b in th["books"]:
        add(b["title"], b.get("cover"), "120", b.get("author", ""), ((th.get("emoji") or "") + " " + th.get("ko", "")).strip())

# 2) 대박책(드니네 책장 ★5~6)
road = open(os.path.join(DOCS, "road-data.js"), encoding="utf-8").read()
m = re.search(r"var BEST=(\[.*?\]);", road, re.S)
for t, c in json.loads(m.group(1)):
    add(t, c, "best")

# 3) 국내 인기 책장(시리즈는 시리즈 이름으로)
shop = json.load(open(os.path.join(DOCS, "shop_data.json"), encoding="utf-8"))
for it in shop["items"]:
    t = (it.get("in120") or {}).get("title") or it.get("en") or it.get("ko")
    add(t, it.get("cover"), "shop", ", ".join(it.get("authors") or []), "", bool(it.get("series")))

# 4) 우리 집 기록 책(2026-11-20 운영자: 북모리 기록, ORT 뺌) — 기록할 때 제목 검색용
mine = json.load(open(os.path.join(HERE, "my_books.json"), encoding="utf-8"))
for b in mine["books"]:
    add(b["t"], b.get("c"), "mine", b.get("a", ""))

# 5) 노부영 세트 구성 책(2026-11-30 운영자: 세트 안 책만 먼저, 노부영 표시는 붙이지 않음 — 앱에 이름 없는 출처 'jy')
nby = json.load(open(os.path.join(HERE, "nby_sets.json"), encoding="utf-8"))
for st in nby["sets"]:
    for b in st["books"]:
        add(b["t"], b.get("c"), "jy", b.get("a", ""))

# 5.5) 시리즈 채우기(2026-12-01 운영자: 피죤처럼 시리즈가 있는 책은 시리즈 책도 목록에) — 로컬 조사 파일, 앱에 이름 없는 출처 'sr'
SB = os.path.join(os.path.expanduser("~"), ".naite", "series_books.json")
if os.path.exists(SB):
    for b in json.load(open(SB, encoding="utf-8")).get("books", []):
        add(b["t"], b.get("c"), "sr", b.get("a", ""))
else:
    print("⚠️ 시리즈 책 파일 없음:", SB, "— 시리즈로 더한 책이 빠짐")

# 5.6) 엄마들이 제목으로 기록했는데 목록에 없던 책(2026-12-23 운영자: 순위에 표지가 비어 보여서) — 앱에 이름 없는 출처 'rec'
KB = "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/%s.jpg"
for t, isbn, a in [("Little Beauty", "9780763649678", "Anthony Browne"), ("Dump Truck Disco", "9781782854081", "Skye Silver")]:
    add(t, KB % isbn, "rec", a)

# 6) 한 줄 소개(책 정보 화면, 2026-12-01): 120권은 c120_data reason, 나머지는 마케팅 세션이 조사해 쓴 로컬 파일
#    C:\Users\user1\.naite\book_desc.json (운영자: 조사 데이터는 저장소에 올리지 않음 — 결과인 books.json의 "d"만 커밋)
for th in c120["themes"]:
    for b in th["books"]:
        k = key(b["title"])
        if k in books and b.get("reason") and not books[k].get("d"):
            books[k]["d"] = b["reason"].strip()
DESC = os.path.join(os.path.expanduser("~"), ".naite", "book_desc.json")
if os.path.exists(DESC):
    for x in json.load(open(DESC, encoding="utf-8")).get("books", []):
        k = x.get("k")
        if k in books and (x.get("d") or "").strip() and not books[k].get("d"):
            books[k]["d"] = x["d"].strip()
else:
    print("⚠️ 한 줄 소개 파일 없음:", DESC, "— 이 컴퓨터가 아니면 소개가 빠짐(120 reason만 들어감)")

# 7) 같은 시리즈·같은 작가(책 화면 아래 한 줄, 2026-12-01): 시리즈 묶음은 로컬 조사 파일 C:/Users/user1/.naite/book_series.json
#    (조사 데이터는 저장소에 올리지 않음 — 결과 books.json의 "grp"와 책별 "sr"(시리즈)·"ag"(작가)만 커밋).
#    시리즈가 있으면 시리즈, 없으면 같은 작가 다른 책(2권 이상일 때만). 출판사·모름은 작가로 안 묶음.
grp = {}
SER = os.path.join(os.path.expanduser("~"), ".naite", "book_series.json")
if os.path.exists(SER):
    for i, g in enumerate(json.load(open(SER, encoding="utf-8")).get("groups", [])):
        ks = [k for k in g.get("k", []) if k in books]
        if len(ks) < 2:
            continue
        gid = "s%d" % i
        grp[gid] = {"n": g["n"], "k": ks}
        for k in ks + [a for a in g.get("alias", []) if a in books]:
            books[k]["sr"] = gid
else:
    print("⚠️ 시리즈 파일 없음:", SER, "— 같은 시리즈 칸이 빠짐(같은 작가만)")
AU_SAME = {"모 윌렘스": "Mo Willems", "루시 커즌스": "Lucy Cousins", "앤서니 브라운": "Anthony Browne", "케빈 헹크스": "Kevin Henkes",
           "에드 엠벌리": "Ed Emberley", "닉 샤랫": "Nick Sharratt", "닥터 수스": "Dr. Seuss", "테드 아널드": "Tedd Arnold", "annie-kubler": "Annie Kubler"}
AU_SKIP = {"", "?", "child's play", "dk", "ladybird books", "unknown author", "unknown", "전래동요 (traditional)"}
by_au = {}
for k in order:
    a = (books[k].get("a") or "").split(",")[0].strip()
    a = AU_SAME.get(a, a)
    if a.lower() in AU_SKIP or books[k].get("ser"):
        continue
    by_au.setdefault(a, []).append(k)
for a, ks in by_au.items():
    if len(ks) < 2:
        continue
    gid = "a" + key(a)
    grp[gid] = {"n": a, "k": ks, "au": 1}
    for k in ks:
        books[k]["ag"] = gid

out = [books[k] for k in order]
json.dump({"v": 1, "n": len(out), "books": out, "grp": grp}, open(os.path.join(DOCS, "books.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("books.json:", len(out), "권 (120:", sum("120" in b["s"] for b in out), "· 대박책:", sum("best" in b["s"] for b in out), "· 인기 책장:", sum("shop" in b["s"] for b in out), "· 기록 책:", sum("mine" in b["s"] for b in out), ")")
