# -*- coding: utf-8 -*-
"""국내 인기 책장 = '책 살 때 참고하는' 구매용 페이지 → docs/domestic.html + docs/shop_data.json

데이터: data_domestic.DOMESTIC_ALL(국내 서점 통합순위 100) + output/shop_prices.json(교보·동방북스 최저가, 구매처조사/shop_prices.py)
      + 표지(기존 domestic.html에서 재사용) + 수상(build_site와 같은 소스) + 나이테 120 포함 여부.
쿠팡 링크는 페이지가 열릴 때 DB에서 읽음: 나이테 120 책 = list_buy_urls(), 그 밖 = shop_links 테이블(관리자 입력).
나이테 철학: AR·레벨 숫자는 화면에 내지 않음(특징 메모의 'AR…'·'쉬움' 표기 제거).
"""
import os, re, json, html
from data_domestic import DOMESTIC_ALL, AWARDS_EXTRA
from data_global import GLOBAL_100

HERE = os.path.dirname(os.path.abspath(__file__)); DOCS = os.path.join(HERE, "docs")
def norm(t):
    # 시리즈 이름 뒤에 부제가 책 제목인 것(Pete the Cat: …, Pip and Posy: …)은 부제까지 봄(2027-01-02)
    t = (t or "").lower(); t = re.split(r"\(" if re.match(r"(pete the cat|pip and posy):", t) else r"[:(]", t)[0]; t = t.replace("&", "and").replace("'", "")
    return re.sub(r"[^a-z0-9]+", " ", t).strip()

# 표지: 기존 국내 책장 페이지에서 순위별로 가져옴(재조회 안 함)
covers = {}
CV = os.path.join(HERE, "output", "shop_covers.json")
old = "" if os.path.exists(CV) else open(os.path.join(DOCS, "domestic.html"), encoding="utf-8").read()
if not os.path.exists(CV):  # 처음 한 번만: 예전 카드형 페이지에서 표지 추출 → shop_covers.json (이후엔 이 파일만 씀)
    for m in re.finditer(r'<article class="card".*?</article>', old, re.S):
        a = m.group(0); rk = re.search(r'class="rk">#(\d+)<', a); im = re.search(r'<img[^>]+src="([^"]+)"', a)
        if rk and im: covers[int(rk.group(1))] = im.group(1)
    json.dump(covers, open(os.path.join(HERE, "output", "shop_covers.json"), "w"), indent=0)
else:
    covers = {int(k): v for k, v in json.load(open(os.path.join(HERE, "output", "shop_covers.json"))).items()}

# 수상·도서관(build_site와 같은 소스)
gm = json.load(open(os.path.join(HERE, "output", "gr_master.json"), encoding="utf-8"))["books"]
ch = json.load(open(os.path.join(HERE, "output", "challenge.json"), encoding="utf-8"))["themes"]
award, lib = {}, {}
for b in gm:
    if b.get("award"): award[norm(b["title"])] = b["award"]
    if b.get("lib_loans"): lib[norm(b["title"])] = b["lib_loans"]
in120 = {}
for i, t in enumerate(ch):
    for b in t["books"]:
        n = norm(b["title"]); in120[n] = {"title": b["title"], "theme": t["ko"], "emoji": t["emoji"], "month": i + 1, "tier": b["tier_label"]}
        if b.get("award"): award.setdefault(n, b["award"])
        if b.get("lib_loans"): lib.setdefault(n, b["lib_loans"])
for k, v in AWARDS_EXTRA.items(): award[k] = v
world = {norm(t) for _, t, _ in GLOBAL_100}
prices = {}
pp = os.path.join(HERE, "output", "shop_prices.json")
if os.path.exists(pp): prices = json.load(open(pp, encoding="utf-8"))
PRICE_DAY = prices.get("checked", "")

AUTHORS = {  # en(검색 제목) → [작가(한글 표기)]
 "Ketchup on Your Cornflakes": ["닉 샤랫"], "Shark in the Park": ["닉 샤랫"],
 "Piggybook": ["앤서니 브라운"], "My Mum": ["앤서니 브라운"],
 "Mo Willems: Pigeon 시리즈": ["모 윌렘스"], "Don't Let the Pigeon Drive the Bus": ["모 윌렘스"], "Elephant & Piggie 시리즈": ["모 윌렘스"],
 "Knuffle Bunny 세트": ["모 윌렘스"], "That Is Not a Good Idea": ["모 윌렘스"], "Time to Pee": ["모 윌렘스"],
 "The Grouchy Ladybug": ["에릭 칼"], "From Head to Toe": ["에릭 칼"], "Today Is Monday": ["에릭 칼"], "The Very Hungry Caterpillar": ["에릭 칼"],
 "Brown Bear Brown Bear What Do You See": ["빌 마틴 주니어", "에릭 칼"], "Polar Bear Polar Bear What Do You Hear": ["빌 마틴 주니어", "에릭 칼"],
 "The Gruffalo": ["줄리아 도널드슨"], "Stick Man": ["줄리아 도널드슨"],
 "This Is Not My Hat": ["존 클라센"], "I Want My Hat Back": ["존 클라센"], "Sam and Dave Dig a Hole": ["맥 바넷", "존 클라센"],
 "Frog and Toad Are Friends": ["아널드 로벨"], "Mouse Soup": ["아널드 로벨"],
 "Press Here": ["에르베 튈레"], "Mix It Up": ["에르베 튈레"],
 "Go Away Big Green Monster": ["에드 엠벌리"], "Glad Monster Sad Monster": ["에드 엠벌리"],
 "Henry and Mudge": ["신시아 라일런트"], "Mr. Putter and Tabby": ["신시아 라일런트"],
 "600 Black Spots": ["데이비드 A. 카터"], "The Happy Little Yellow Box": ["데이비드 A. 카터"],
 "Hi Fly Guy": ["테드 아널드"], "Vincent Paints His House": ["테드 아널드"],
 "Goodnight I Love You": ["캐럴라인 제인 처치"], "Ten Tiny Toes": ["캐럴라인 제인 처치"],
 "Maisy": ["루시 커즌스"], "Miffy": ["딕 브루너"], "Where's Spot": ["에릭 힐"], "Dear Zoo": ["로드 캠벨"],
 "No David": ["데이비드 섀넌"], "How the Grinch Stole Christmas": ["닥터 수스"], "Where the Wild Things Are": ["모리스 샌닥"],
 "Swimmy": ["레오 리오니"], "The Tale of Peter Rabbit": ["베아트릭스 포터"], "The Giving Tree": ["쉘 실버스타인"],
 "The Dot": ["피터 레이놀즈"], "Kitten's First Full Moon": ["케빈 헹크스"], "Where Is the Green Sheep": ["멤 폭스"],
 "It's Okay to Be Different": ["토드 파"], "I Will Not Ever Never Eat a Tomato": ["로렌 차일드"],
 "Where's Wally? 세트": ["마틴 핸드포드"], "Fireworks": ["매슈 버제스", "카티아 치엔"], "Pete the Cat: I Love My White Shoes": ["에릭 리트윈", "제임스 딘"],
}

def clean_note(note):
    n = re.sub(r"\(?\s*AR\s*[\d.~\-]+\s*\)?", "", note or "")
    n = re.sub(r"쉬움", "", n)
    n = re.sub(r"\s*·\s*·\s*", "·", n).strip(" ·/")
    return n

def tags(ko, note, n, inn):
    s = ko + " " + (note or "")
    t = []
    if re.search(r"플랩|팝업|조작|인터랙티브|Photicular|움직이는|Press Here|Pop", s, re.I) or (inn and inn["tier"] == "조작북"): t.append("touch")
    if re.search(r"노래|노부영|Sausages|Walking Through", s, re.I) or (inn and inn["tier"] == "라임·운율" and "노래" in s): t.append("song")
    if re.search(r"리더스|얼리리더|I Can Read|파닉스|Readers", s, re.I): t.append("reader")
    if re.search(r"논픽션|Science|Solar|Who Would Win|Magic School", s, re.I): t.append("nonfic")
    if re.search(r"보드북|Baby|츄잉|Peekaboo|Making Faces|Ten Tiny Toes|First 100", s, re.I): t.append("board")
    return t

items = []
for rank, ko, en, age, note in DOMESTIC_ALL:
    n = norm(en); inn = in120.get(n) or in120.get(norm(ko))
    a = re.match(r"(\d+)\s*~\s*(\d+)", age or "")
    aw = award.get(n, "") or award.get(norm(ko), "")
    if not aw and re.search(r"칼데콧|뉴베리|가이젤", note or ""): aw = clean_note(note)
    series = bool(re.search(r"시리즈|세트|\s/\s|12종", ko))
    pr = (prices.get("items") or {}).get(en) or {}
    items.append({"rank": rank, "ko": ko, "en": en, "key": n, "age": [int(a.group(1)), int(a.group(2))] if a else None,
                  "note": clean_note(note), "cover": covers.get(rank, ""), "award": aw, "world": n in world,
                  "lib": lib.get(n, 0), "series": series, "tags": tags(ko, note, n, inn),
                  "in120": inn, "price": pr.get("best"), "price_n": len(pr.get("all") or []),
                  "authors": AUTHORS.get(en) or AUTHORS.get(ko) or []})

# 특징 메모에서 작가 줄과 겹치는 이름은 뺌(예: "에릭 칼·노부영" → "노부영")
for it in items:
    if it["authors"] and it["note"]:
        it["note"] = "·".join(t for t in re.split(r"\s*·\s*", it["note"]) if t.strip() and t.strip() not in it["authors"])

# 노부영 세트(2026-11-30 운영자: 인기 책장 안에 세트 구성만) — nby_sets.json + 책 목록(books.json) 표지
_cat = {b["k"]: b for b in json.load(open(os.path.join(DOCS, "books.json"), encoding="utf-8"))["books"]}
SETS = []
for st in json.load(open(os.path.join(HERE, "nby_sets.json"), encoding="utf-8"))["sets"]:
    bl = []
    for b in st["books"]:
        c = _cat.get(b["k"], {})
        bl.append({"t": c.get("t") or b["t"], "a": c.get("a") or b.get("a", ""), "c": c.get("c") or b.get("c", "")})
    SETS.append({"name": st["name"], "books": bl})
# shop_data.json: 관리자 화면·나이테 Pick(발견형 줄)에서 씀. sets = 노부영 세트 구성(2026-12-02)
json.dump({"checked": PRICE_DAY, "items": items, "sets": SETS}, open(os.path.join(DOCS, "shop_data.json"), "w", encoding="utf-8"), ensure_ascii=False)

PAGE = r"""<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>인기 그림책 100권 — 책 살 때 참고하세요 · 나이테</title>
<meta name="description" content="국내 서점에서 많이 팔린 영어 그림책 100권. 나이·가격과 시리즈·유형 필터로 처음 살 책을 골라 보세요.">
<link rel="icon" href="/naite-library/favicon.svg" type="image/svg+xml"><link rel="icon" href="/naite-library/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/naite-library/apple-touch-icon.png"><link rel="manifest" href="/naite-library/manifest.webmanifest">
<meta name="theme-color" content="#245648">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=Noto+Sans+KR:wght@400;500;700;800&display=swap">
<style>
*{box-sizing:border-box}html,body{margin:0}
body{background:#E4E7DD;color:#23291F;font-family:'Noto Sans KR',system-ui,-apple-system,'Segoe UI','Malgun Gothic',sans-serif;line-height:1.55}
:root{--surface:#FCFCF8;--line:#E2E5DA;--soft:#565E4E;--teal:#2F6E58;--tealD:#245648;--coral:#B87343;--chip:#F1F3EB;--sh:0 1px 2px rgba(43,42,38,.06),0 6px 18px rgba(43,42,38,.07)}
.wrap{max-width:1080px;margin:0 auto;padding:0 16px}
h1,h2,h3{font-family:'Gowun Batang',Georgia,serif;margin:0;line-height:1.2}
a{color:var(--tealD)}
.top{display:flex;align-items:center;gap:10px;padding:12px 0 4px}
.top .brand{display:flex;align-items:center;gap:9px;font-family:'Gowun Batang',serif;font-weight:700;font-size:1.02rem;white-space:nowrap}
.top .brand .mark{width:30px;height:30px;border-radius:9px;background:linear-gradient(135deg,var(--teal),var(--tealD));display:grid;place-items:center;color:#fff;font-size:.82rem;font-family:'Noto Sans KR',sans-serif;font-weight:800}
.top a.back{margin-left:auto;font-size:.85rem;font-weight:700;text-decoration:none;border:1px solid var(--line);background:var(--surface);padding:8px 13px;border-radius:999px;white-space:nowrap}
.sharebtn{border:0;background:linear-gradient(135deg,var(--coral),#D1965C);color:#fff;font:inherit;font-weight:800;font-size:.85rem;padding:9px 14px;border-radius:999px;cursor:pointer;white-space:nowrap;box-shadow:var(--sh)}
@media (max-width:420px){.top .brand span.t{display:none}.top a.back{padding:7px 10px}.sharebtn{padding:8px 11px}}
.more{margin-top:6px}.more summary{cursor:pointer;color:var(--tealD);font-weight:800;font-size:.85rem;list-style:none}.more summary::-webkit-details-marker{display:none}.more[open] summary{margin-bottom:4px}.more .mbody{color:var(--soft);font-size:.88rem;line-height:1.7;max-width:62ch}
.hero{padding:10px 0 6px}
.hero .eyebrow{color:var(--coral);font-weight:800;font-size:.85rem}
.hero h1{font-size:clamp(1.5rem,5vw,2rem);margin-top:2px}
.hero p{color:var(--soft);margin:6px 0 0;font-size:.92rem;max-width:62ch}
.bar{position:sticky;top:0;z-index:20;background:rgba(228,231,221,.95);backdrop-filter:blur(8px);padding:10px 0;border-bottom:1px solid var(--line);margin-bottom:6px}
.search{display:flex;gap:8px}
.search input{flex:1;min-width:0;border:1px solid var(--line);background:#fff;font:inherit;font-size:.95rem;padding:10px 12px;border-radius:11px;color:#23291F}
.search select{flex:none;max-width:104px;border:1px solid var(--line);background:#fff;font:inherit;font-size:.85rem;padding:8px;border-radius:11px;color:#23291F}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.quick{margin-top:8px;gap:5px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
.quick::-webkit-scrollbar{display:none}
.quick .chip{padding:6px 9px}
.fbtn{flex:none;border:1px solid var(--tealD);background:var(--surface);color:var(--tealD);font:inherit;font-size:.85rem;font-weight:800;padding:8px 12px;border-radius:11px;cursor:pointer}
.fbtn b{display:inline-block;min-width:18px;margin-left:4px;background:var(--coral);color:#fff;border-radius:999px;font-size:.72rem;padding:0 5px}
.fbtn b[hidden],.morea[hidden],.chip[hidden]{display:none}
.layout{display:block}
.fp .grp{padding:12px 0;border-bottom:1px solid var(--line)}
.fp .grp:last-of-type{border-bottom:0}
.fp h3{font-family:'Noto Sans KR',sans-serif;font-size:.8rem;font-weight:800;color:var(--soft);margin:0 0 8px}
.fp .morea{border:0;background:none;color:var(--coral);font:inherit;font-size:.78rem;font-weight:800;cursor:pointer;padding:6px 4px}
.fp .sh{display:none}
.fp .done{display:none}
/* 모바일: 필터는 아래에서 올라오는 시트 */
@media (max-width:899px){
  .fp{position:fixed;left:0;right:0;bottom:0;z-index:50;max-height:82vh;overflow:auto;background:var(--surface);border-radius:18px 18px 0 0;box-shadow:0 -10px 30px rgba(0,0,0,.18);padding:6px 18px 18px;transform:translateY(105%);transition:transform .22s;visibility:hidden}
  .fp.open{transform:none;visibility:visible}
  .fp .sh{display:flex;justify-content:space-between;align-items:center;position:sticky;top:0;background:var(--surface);padding:10px 0 6px;z-index:1}
  .fp .sh b{font-size:1rem}
  .fp .sh button{border:0;background:none;font:inherit;color:var(--soft);font-size:1.3rem;cursor:pointer}
  .fp .done{display:block;width:100%;margin-top:12px;border:0;background:var(--tealD);color:#fff;font:inherit;font-weight:800;padding:12px;border-radius:12px;cursor:pointer;position:sticky;bottom:0;z-index:2;box-shadow:0 -12px 0 6px var(--surface)}
  .fp .g-age{display:none}
  .dim{position:fixed;inset:0;background:rgba(0,0,0,.28);z-index:49}
}
/* PC: 왼쪽 사이드바 + 오른쪽 책 목록 */
@media (min-width:900px){
  .layout{display:grid;grid-template-columns:230px minmax(0,1fr);gap:26px;align-items:start}
  .fp{position:sticky;top:76px;max-height:calc(100vh - 90px);overflow:auto;background:var(--surface);border:1px solid var(--line);border-radius:16px;box-shadow:var(--sh);padding:4px 16px 10px}
  .fbtn,.quick,.dim{display:none!important}
}
.chip{flex:none;border:1px solid var(--line);background:var(--surface);color:var(--soft);font:inherit;font-size:.8rem;font-weight:700;padding:6px 11px;border-radius:999px;cursor:pointer;white-space:nowrap}
.chip.on{background:var(--tealD);border-color:var(--tealD);color:#fff}
.chips .lb{flex:none;font-size:.75rem;color:var(--soft);font-weight:800;align-self:center;padding:0 2px 0 4px}
.count{font-size:.85rem;color:var(--soft);margin:8px 2px}
.count button{border:0;background:none;color:var(--coral);font:inherit;font-weight:800;cursor:pointer;padding:0 0 0 6px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:8px 12px;padding-bottom:40px}
/* 2026-11-30 운영자: 책 카드 가로형(나이테 Pick 걸어온 길 카드처럼 표지 왼쪽·글 오른쪽). 오른쪽 › 표시는 운영자 요청으로 뺌 */
.card{position:relative;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:0 1px 2px rgba(35,41,31,.06);display:flex;gap:11px;align-items:flex-start;padding:9px 11px;min-width:0}
.card:has(a.cvl){cursor:pointer;-webkit-tap-highlight-color:transparent;box-shadow:0 1px 2px rgba(35,41,31,.08),0 5px 14px rgba(35,41,31,.12);transition:transform .1s,box-shadow .1s}
.card:has(a.cvl):active{transform:translateY(2px);box-shadow:0 1px 3px rgba(35,41,31,.14)}
.cv{position:relative;flex:0 0 64px;width:64px;aspect-ratio:3/4;background:#EBEDE3;display:block;border-radius:3px 7px 7px 3px;overflow:hidden;box-shadow:0 1px 3px rgba(35,41,31,.24),0 4px 10px rgba(35,41,31,.18)}
.cv img{position:relative;z-index:1;width:100%;height:100%;object-fit:cover;display:block}
.cv .ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:4px;text-align:center;color:#fff;font-family:'Gowun Batang',serif;font-weight:700;font-size:.66rem;line-height:1.25;background:linear-gradient(150deg,var(--teal),var(--tealD))}
.rk{flex:none;display:inline-block;margin-right:5px;min-width:22px;text-align:center;background:rgba(35,41,31,.82);color:#fff;font-size:.66rem;font-weight:800;border-radius:6px;padding:1px 5px;vertical-align:2px}
.bb{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;overflow-wrap:anywhere}
.bt{font-weight:800;font-size:.9rem;line-height:1.35}
.sub{font-size:.76rem;color:#23291F}.sub .age{margin-left:6px}
.age{font-size:.76rem;color:var(--tealD);font-weight:800}
.note{font-size:.74rem;color:var(--soft);line-height:1.4}
.bd{display:flex;flex-wrap:wrap;gap:4px}
.bd span{font-size:.68rem;font-weight:800;border-radius:6px;padding:1px 6px;background:var(--chip);color:var(--tealD)}
.bd .aw{background:#FBF1DC;color:#8A5A12}.bd .n120{background:#E1EEE7;color:#245648}.bd .w{background:#ECEBF5;color:#4B4380}
.acts{display:flex;align-items:center;flex-wrap:wrap;gap:2px 0;min-height:22px}.acts .price{margin-left:auto;padding-left:10px}
.price{font-size:.8rem}
.price b{font-size:.9rem;color:#23291F}
.price small{display:block;color:var(--soft);font-size:.7rem}
.buy{display:block;text-align:center;text-decoration:none;font-weight:800;font-size:.82rem;border-radius:9px;padding:8px 6px;margin-top:6px}
.buy.cp{background:var(--coral);color:#fff}
.buy.find{border:1px solid var(--line);color:var(--soft);background:#fff}
.copy{display:inline-grid;place-items:center;vertical-align:-3px;width:22px;height:22px;margin-left:4px;padding:0;border:1px solid var(--line);border-radius:6px;background:#fff;color:var(--tealD);cursor:pointer}
.cptoast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:60;background:#23291F;color:#fff;font-size:.82rem;padding:9px 14px;border-radius:10px;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.28)}
.copy.ok{color:var(--coral)}
/* 화면 바꾸기(인기 100권 | 노부영 세트) · 세트 카드(2026-11-30) */
.emb-h{display:none;font-size:20px;margin:12px 0 0}
.pkback{display:inline-block;margin:12px 0 0;font-size:14px;font-weight:700;color:var(--pine);text-decoration:none;background:#fff;border:1px solid var(--line);border-radius:999px;padding:7px 13px}
.vt{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:12px 0 4px}
.vt button{border:1px solid var(--line);background:var(--surface);color:var(--soft);font:inherit;font-weight:800;font-size:.95rem;padding:9px 0;border-radius:11px;cursor:pointer}
.vt button.on{background:var(--tealD);border-color:var(--tealD);color:#fff}
#setsv{padding-top:6px;padding-bottom:40px}
#setsv[hidden],#barv[hidden],#topv[hidden]{display:none}
.sets-h{font-size:.82rem;color:var(--soft);margin:4px 2px 10px}
.st{background:var(--surface);border:1px solid var(--line);border-radius:14px;box-shadow:0 1px 2px rgba(35,41,31,.06);margin-bottom:10px;overflow:hidden}
.st-hd{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;font:inherit;text-align:left;padding:12px 12px 12px 14px;cursor:pointer;color:inherit;-webkit-tap-highlight-color:transparent}
.st-tx{flex:1;min-width:0;display:block}
.st-nm{display:block;font-weight:800;font-size:.95rem;line-height:1.3}
.st-n{display:block;font-size:.76rem;color:var(--soft);margin-top:2px}
.st-strip{display:flex;margin-top:8px}
.st-strip i{flex:none;width:38px;aspect-ratio:3/4;border-radius:2px 4px 4px 2px;background:#EBEDE3 center/cover no-repeat;box-shadow:0 1px 3px rgba(35,41,31,.25);margin-right:-8px;border:1.5px solid var(--surface)}
.st-hd::after{content:"";flex:none;width:9px;height:9px;border-right:2.4px solid var(--tealD);border-bottom:2.4px solid var(--tealD);transform:rotate(45deg);margin:-4px 4px 0;transition:transform .15s}
.st.open .st-hd::after{transform:rotate(-135deg);margin-top:4px}
.st-bd{display:none;padding:0 12px 14px;border-top:1px dashed var(--line)}
.st.open .st-bd{display:block}
.st-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px 8px;padding-top:12px}
@media (min-width:700px){.st-g{grid-template-columns:repeat(6,minmax(0,1fr))}}
.sbx{display:flex;flex-direction:column;align-items:flex-start;gap:5px;min-width:0}.sbx .nb-info{font-size:10.5px;padding:3px 7px}
.acts .nb-info{margin-left:10px}
.card{flex-wrap:wrap}
.sb{display:flex;width:100%;flex-direction:column;gap:4px;text-decoration:none;color:inherit;min-width:0;cursor:pointer}
.sb .sc{position:relative;aspect-ratio:3/4;border-radius:2px 5px 5px 2px;overflow:hidden;background:#EBEDE3;box-shadow:0 1px 3px rgba(35,41,31,.22),0 3px 8px rgba(35,41,31,.14)}
.sb .sc img{position:relative;z-index:1;width:100%;height:100%;object-fit:cover;display:block}
.sb .sc .ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:4px;text-align:center;font-size:.6rem;font-weight:800;color:#fff;background:linear-gradient(150deg,var(--teal),var(--tealD))}
.sb .stt{font-size:.68rem;font-weight:700;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.st-cp{display:block;margin-top:14px;text-align:center;text-decoration:none;font-weight:800;font-size:.82rem;border-radius:10px;padding:9px;border:1px solid var(--line);background:#fff;color:var(--soft)}
.empty{padding:40px 0;text-align:center;color:var(--soft)}
.foot{font-size:.76rem;color:var(--soft);padding:0 0 40px}
@media (max-width:520px){.grid{grid-template-columns:minmax(0,1fr)}.cv{flex-basis:58px;width:58px}.bt{font-size:.86rem}}
</style></head><body>
<div class="wrap">
  <div class="top"><span class="brand"><span class="mark">100</span><span class="t">인기 그림책 100권</span></span><a class="back" href="./">← 나이테</a><button class="sharebtn" id="shareBtn" title="이 페이지 공유하기">📤 공유</button></div><script>if(/[?&]embed=/.test(location.search))document.write('<style>.grid{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:14px 8px!important}.card{flex-direction:column;align-items:stretch;gap:5px;padding:0!important;background:none;border:0;box-shadow:none!important;border-radius:0}.card:has(a.cvl):active{transform:none}.card .cv{width:100%!important;flex:none;border-radius:2px 5px 5px 2px}.card .bb{width:100%;gap:3px;align-items:flex-start}.card .bt{font-size:10.5px!important;font-weight:700;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.card .bt .rk,.card .bt .copy,.card .sub,.card .note,.card .bd,.card .price{display:none!important}.card .acts{min-height:0}.card .acts .nl-like{font-size:11px!important}.card .acts .nl-like::before{width:15px;height:15px}.card .nb-info{font-size:10.5px;padding:3px 8px}.card .nl-rv{display:none!important}.top,.hero{display:none}.emb-h{display:block}.vt{margin-top:8px}.vt button{font-size:13.5px;padding:7px 0}.hero h1{font-size:20px}.search input{font-size:14px;padding:7px 10px}.search select{padding:6px}.fbtn{padding:6px 10px}html .fp .sh b{font-size:15px}html .fp .done{font-size:14.5px;padding-top:10px;padding-bottom:10px}</style>')</script>
  <div class="hero"><div class="eyebrow">책 살 때 참고하세요</div><h1>인기 그림책 100권</h1>
    <p>국내 서점에서 많이 팔린 영어 그림책 100권. 나이·가격·종류로 골라 보세요.</p>
    <details class="more"><summary>ⓘ 자세히</summary><div class="mbody">교보·예스24·알라딘 등 국내 서점에서 많이 팔린 영어 그림책 100권이에요. 다들 많이 사는 "기본템"을 나이·가격·종류로 골라 볼 수 있어요. 웬디북·동방북스 같은 다른 서점에서 살 땐 <b>📋 제목 복사</b>로 바로 검색하세요. (🎯 표시는 나이테 스터디에서 매달 같이 읽는 책이에요.)</div></details></div>
</div>
<div class="wrap"><h1 class="emb-h">인기 책장</h1><div class="vt" id="vt"><button type="button" data-v="top" class="on">단행본</button><button type="button" data-v="sets">세트</button></div></div>
<div class="wrap" id="setsv" hidden></div>
<div class="bar" id="barv"><div class="wrap">
  <div class="search"><input id="q" type="search" placeholder="책 제목·작가로 찾기 (영어·한글)" autocomplete="off"><select id="sort" aria-label="정렬"><option value="rank">인기순</option><option value="rec">추천순</option><option value="age">어린 나이순</option></select><button type="button" class="fbtn" id="fopen">필터<b id="fcnt" hidden></b></button></div>
  <div class="chips quick" data-g="age"></div>
</div></div>
<div class="wrap" id="topv"><div class="layout">
<aside class="fp" id="fp" aria-label="필터">
  <div class="sh"><b>필터</b><button type="button" id="fclose" aria-label="닫기">✕</button></div>
  <div class="grp g-age"><h3>나이</h3><div class="chips" data-g="age"></div></div>
  <div class="grp"><h3>종류</h3><div class="chips" data-g="kind"></div></div>
  <div class="grp"><h3>가격</h3><div class="chips" data-g="price"></div></div>
  <div class="grp"><h3>골라 보기</h3><div class="chips" data-g="more"></div></div>
  <div class="grp"><h3>작가</h3><div class="chips" data-g="author"></div><button type="button" class="morea" id="amore"></button></div>
  <button type="button" class="done" id="fdone">책 보기</button>
</aside>
<div class="dim" id="dim" hidden></div>
<main><div class="count" id="count"></div><div class="grid" id="grid"></div>
<p class="foot" id="foot"></p></main></div></div>
<script>
var DATA=__DATA__;
var SETS=__SETS__;
var URL_="https://vvfqrewseibjdwcuscaz.supabase.co",ANON="sb_publishable_3fPCK8UtW4E8iyxfiCit6w_YJlqBxRi";
var CPI='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
function esc(s){return (s==null?'':String(s)).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function norm(t){t=(t||'').toLowerCase();t=t.split(/^(pete the cat|pip and posy):/.test(t)?/\(/:/[:(]/)[0].replace(/&/g,'and').replace(/'/g,'');return t.replace(/[^a-z0-9]+/g,' ').trim();}
var AGES=[['all','전체'],['0-2','0~2세'],['3-4','3~4세'],['5-7','5~7세'],['8-','8세+']];
var KINDS=[['all','전체'],['single','단권'],['series','시리즈·세트'],['touch','만지고 노는 책'],['song','노래책'],['board','보드북'],['reader','리더스·얼리리더'],['nonfic','논픽션']];
var PRICES=[['all','전체'],['p1','1만원 이하'],['p2','1~1.5만원'],['p3','1.5만원 이상']];
var MORE=[['n120','🎯 나이테 120에 있는 책'],['award','🏅 수상작'],['world','🌍 세계에서도 인기']];
var S={age:'all',kind:'all',price:'all',author:'all',more:{},q:'',sort:'rank'},LINKS={},LP={};
// 가격 = 그 책 쿠팡 링크에 관리자가 넣은 가격(link_prices, 2026-11-20). 링크·가격 없으면 표시 안 함
function cpPrice(it){var L=link(it);return L&&LP[L]>0?LP[L]:0;}
// 같은 묶음(data-g)이 여러 곳에 있어도(모바일 빠른 나이 줄 + 필터) 상태는 하나
function chip(g,arr,multi){document.querySelectorAll('[data-g="'+g+'"]').forEach(function(el){arr.forEach(function(a){var b=document.createElement('button');b.type='button';b.className='chip';b.textContent=a[1];b.dataset.v=a[0];
  b.onclick=function(){if(multi)S.more[a[0]]=!S.more[a[0]];else S[g]=a[0];paint();};el.appendChild(b);});});}
// 작가: 100권 안에 2권 이상인 작가(많은 순)
var AC={};DATA.items.forEach(function(it){it.authors.forEach(function(a){AC[a]=(AC[a]||0)+1;});});
var AUTH=[['all','전체']].concat(Object.keys(AC).filter(function(a){return AC[a]>=2;}).sort(function(a,b){return AC[b]-AC[a]||a.localeCompare(b);}).map(function(a){return [a,a+' '+AC[a]];}));
// 나이 칩에 권수(작가 칩처럼 전체 100권 기준, 나이 범위가 겹치는 책)
AGES=AGES.map(function(a){if(a[0]==='all')return a;var p=a[0].split('-'),lo=+p[0],hi=p[1]?+p[1]:99;
  var n=DATA.items.filter(function(it){return it.age&&!(it.age[1]<lo||it.age[0]>hi);}).length;return [a[0],a[1]+' '+n];});
chip('age',AGES);chip('kind',KINDS);chip('price',PRICES);chip('more',MORE,true);chip('author',AUTH);
// 작가는 처음엔 6명(전체 포함 7칸)만, 나머지는 더보기
var AUTH_N=7,authOpen=false;
function paintAuthors(){var bs=document.querySelectorAll('[data-g="author"] .chip');bs.forEach(function(b,i){b.hidden=!authOpen&&i>=AUTH_N&&b.dataset.v!==S.author;});
  var m=document.getElementById('amore');m.hidden=AUTH.length<=AUTH_N;m.textContent=authOpen?'접기':'작가 '+(AUTH.length-AUTH_N)+'명 더보기';}
document.getElementById('amore').onclick=function(){authOpen=!authOpen;paintAuthors();};
// 모바일 필터 시트 열고 닫기
function sheet(open){document.getElementById('fp').classList.toggle('open',open);document.getElementById('dim').hidden=!open;document.body.style.overflow=open?'hidden':'';}
document.getElementById('fopen').onclick=function(){sheet(true);};
['fclose','fdone','dim'].forEach(function(id){document.getElementById(id).onclick=function(){sheet(false);};});
function link(it){return LINKS[it.key]||(it.in120&&LINKS[norm(it.in120.title)])||'';}
function ok(it){
  if(S.q){var q=S.q.toLowerCase();if((it.ko+' '+it.en+' '+it.authors.join(' ')).toLowerCase().indexOf(q)<0&&norm(it.ko+' '+it.en).indexOf(norm(q))<0)return false;}
  if(S.age!=='all'&&it.age){var p=S.age.split('-'),lo=+p[0],hi=p[1]?+p[1]:99;if(it.age[1]<lo||it.age[0]>hi)return false;}
  if(S.age!=='all'&&!it.age)return false;
  if(S.author!=='all'&&it.authors.indexOf(S.author)<0)return false;
  if(S.kind==='single'&&it.series)return false;if(S.kind==='series'&&!it.series)return false;
  if(['touch','song','board','reader','nonfic'].indexOf(S.kind)>=0&&it.tags.indexOf(S.kind)<0)return false;
  var m=S.more,pr=cpPrice(it);
  if(m.n120&&!it.in120)return false;if(m.award&&!it.award)return false;if(m.world&&!it.world)return false;
  if(S.price==='p1'&&!(pr&&pr<=10000))return false;if(S.price==='p2'&&!(pr&&pr>10000&&pr<=15000))return false;if(S.price==='p3'&&!(pr&&pr>15000))return false;
  return true;}
function won(n){return n.toLocaleString('ko-KR')+'원';}
function md(d){var p=(d||'').split('-');return p.length===3?(+p[1])+'/'+(+p[2]):'';}
function card(it){
  var L=link(it),pr=it.price,cq=encodeURIComponent(it.en);
  var bd=it.series?'<span>시리즈</span>':'';if(it.in120)bd+='<span class="n120">🎯 나이테 120 · '+esc(it.in120.month+'개월차 '+it.in120.theme)+'</span>';
  if(it.award)bd+='<span class="aw">'+esc(it.award)+'</span>';if(it.world)bd+='<span class="w">🌍 세계 인기</span>';
  var cp=cpPrice(it),price=cp?'<div class="price"><b>'+won(cp)+'</b></div>':'';
  var href=L||('https://www.coupang.com/np/search?q='+cq);
  // 표지를 누르면 쿠팡(링크 있으면 상품, 없으면 검색) — 나이테 120·스터디 앱과 같은 동작
  return '<article class="card"><a class="cv cvl" href="'+esc(href)+'" target="_blank" rel="noopener'+(L?' sponsored nofollow':'')+'" data-t="'+esc(it.en)+'" data-k="'+(L?'cp':'find')+'" aria-label="'+esc(it.ko)+'">'+(it.cover?'<img loading="lazy" src="'+esc(it.cover)+'" alt="'+esc(it.ko)+'" onerror="this.remove()">':'')+'<div class="ph">'+esc(it.ko)+'</div>'+
    '</a>'+
    '<div class="bb"><div class="bt"><span class="rk">'+it.rank+'</span>'+esc(it.ko)+'<button type="button" class="copy" data-copy="'+esc(it.en)+'" aria-label="제목 복사" title="제목 복사">'+CPI+'</button></div>'+((it.authors.length||it.age)?'<div class="sub">'+esc(it.authors.join(' · '))+(it.age?'<span class="age"'+(it.authors.length?'':' style="margin-left:0"')+'>권장 '+it.age[0]+'~'+it.age[1]+'세</span>':'')+'</div>':'')+(it.note?'<div class="note">'+esc(it.note)+'</div>':'')+
    (bd?'<div class="bd">'+bd+'</div>':'')+'<div class="acts"><button type="button" data-like="'+esc(it.in120?it.in120.title:it.en)+'" hidden></button>'+price+'</div>'+
    '</div></article>';}
function paint(){
  ['age','kind','price','author'].forEach(function(g){document.querySelectorAll('[data-g="'+g+'"] .chip').forEach(function(b){b.classList.toggle('on',b.dataset.v===S[g]);});});
  document.querySelectorAll('[data-g="more"] .chip').forEach(function(b){b.classList.toggle('on',!!S.more[b.dataset.v]);});
  paintAuthors();
  // 필터 버튼의 숫자: 나이 빼고 고른 필터 수(나이는 바깥 줄에 보임)
  var n=(S.kind!=='all')+(S.price!=='all')+(S.author!=='all')+Object.keys(S.more).filter(function(k){return S.more[k];}).length;
  var fc=document.getElementById('fcnt');fc.hidden=!n;fc.textContent=n;
  var list=DATA.items.filter(ok);
  if(S.sort==='rec'){var NL=window.NaiteLikes;function rn(it){return NL&&NL.n?NL.n(it.in120?it.in120.title:it.en):0;}list.sort(function(a,b){return rn(b)-rn(a)||a.rank-b.rank;});} // 2026-12-01 운영자: 👍 추천 많은 순
  else if(S.sort==='age')list.sort(function(a,b){return ((a.age||[99])[0]-(b.age||[99])[0])||a.rank-b.rank;});
  else list.sort(function(a,b){return a.rank-b.rank;});
  var filtered=S.q||S.age!=='all'||S.kind!=='all'||S.price!=='all'||S.author!=='all'||Object.keys(S.more).some(function(k){return S.more[k];});
  document.getElementById('fdone').textContent=list.length+'권 보기';
  document.getElementById('count').innerHTML=list.length+'권'+(filtered?' <button id="reset">필터 지우기</button>':'');
  var r=document.getElementById('reset');if(r)r.onclick=function(){S={age:'all',kind:'all',price:'all',author:'all',more:{},q:'',sort:S.sort};document.getElementById('q').value='';paint();};
  var cards=list.map(card);
  document.getElementById('grid').innerHTML=list.length?cards.join(''):'<div class="empty">조건에 맞는 책이 없어요. 필터를 줄여 보세요.</div>';}
document.getElementById('q').addEventListener('input',function(){S.q=this.value.trim();paint();});
document.getElementById('sort').addEventListener('change',function(){S.sort=this.value;paint();});
document.addEventListener('naite-likes',function(){if(S.sort==='rec')paint();});

// 노부영 세트 화면(2026-11-30) — 세트를 누르면 구성 책이 펼쳐짐. 표지는 쿠팡 검색, 앱 안에서는 책 정보 버튼(book-link.js)
// 세트 상품 쿠팡 파트너스 링크(2026-12-01)
var SET_CP={"노부영 베이비 베스트 15":"https://link.coupang.com/a/i7siCPNLxc","노부영 베스트 15":"https://link.coupang.com/a/i7siCJ1x8u","노부영 스테디 베스트 15":"https://link.coupang.com/a/i7siCVE6s8","노부영 마더구스 23":"https://link.coupang.com/a/i7siDO20XI"};
function cpq(q){return 'https://www.coupang.com/np/search?q='+encodeURIComponent(q);}
function setsHtml(){return '<p class="sets-h">세트를 누르면 들어 있는 책이 보입니다.</p>'+SETS.map(function(st,i){
  var strip=st.books.slice(0,7).map(function(b){return '<i'+(b.c?' style="background-image:url(&quot;'+esc(b.c)+'&quot;)"':'')+'></i>';}).join('');
  var g=st.books.map(function(b){var L=LINKS[norm(b.t)];return '<div class="sbx"><a class="sb cvl" href="'+esc(L||cpq(b.t))+'" target="_blank" rel="noopener'+(L?' sponsored nofollow':'')+'" data-book="'+esc(b.t)+'" data-t="'+esc(b.t)+'" data-k="'+(L?'cp':'find')+'" aria-label="'+esc(b.t)+'"><span class="sc"><span class="ph">'+esc(b.t)+'</span>'+(b.c?'<img loading="lazy" src="'+esc(b.c)+'" alt="" onerror="this.remove()">':'')+'</span><span class="stt">'+esc(b.t)+'</span></a></div>';}).join('');
  return '<section class="st"><button type="button" class="st-hd" data-sopen="'+i+'"><span class="st-tx"><span class="st-nm">'+esc(st.name)+'</span><span class="st-n">'+st.books.length+'권</span><span class="st-strip">'+strip+'</span></span></button>'+
    '<div class="st-bd"><div class="st-g">'+g+'</div>'+(SET_CP[st.name]?'<a class="buy cp st-cp" href="'+esc(SET_CP[st.name])+'" target="_blank" rel="noopener sponsored nofollow" data-t="'+esc(st.name)+'">'+(/[?&]embed=record/.test(location.search)?'세트 가격·구성 보기 ›':'쿠팡에서 세트 사기')+'</a>':'<a class="buy find st-cp" href="'+cpq(st.name)+'" target="_blank" rel="noopener" data-t="'+esc(st.name)+'">쿠팡에서 세트 찾기</a>')+'</div></section>';}).join('');}
var VIEW_KEY='naite_shop_view';
function setView(v,tap){var sets=v==='sets';
  document.querySelectorAll('#vt button').forEach(function(b){b.classList.toggle('on',b.dataset.v===v);});
  var sv=document.getElementById('setsv');if(sets&&!sv.innerHTML)sv.innerHTML=setsHtml();
  sv.hidden=!sets;document.getElementById('barv').hidden=sets;document.getElementById('topv').hidden=sets;
  try{localStorage.setItem(VIEW_KEY,v);}catch(e){}
  if(tap)ev('shop_view_switch',{v:v,page:'국내 인기 책장',src:window.NAITE_SRC||'direct'});}
document.getElementById('vt').addEventListener('click',function(e){var b=e.target.closest('button[data-v]');if(b)setView(b.dataset.v,1);});
document.getElementById('setsv').addEventListener('click',function(e){var h=e.target.closest('[data-sopen]');if(!h)return;var st=h.closest('.st'),op=!st.classList.contains('open');st.classList.toggle('open',op);
  if(op)ev('shop_set_open',{set:SETS[+h.dataset.sopen].name,page:'국내 인기 책장',src:window.NAITE_SRC||'direct'});});
document.getElementById('foot').innerHTML='🛒 쿠팡 링크는 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받을 수 있어요.';
paint();
(function(){var v='top';try{v=localStorage.getItem(VIEW_KEY)||'top';}catch(e){}if(/[?&]view=sets/.test(location.search))v='sets';if(/[?&]view=top/.test(location.search))v='top';if(v==='sets')setView('sets');else setView('top');
  // 나이테 Pick 세트 줄에서 왔으면(?set=번호) 그 세트를 펼침(2026-12-02)
  var m=/[?&]set=(\d+)/.exec(location.search),h=m&&document.querySelector('#setsv [data-sopen="'+m[1]+'"]');if(h&&v==='sets'){h.closest('.st').classList.add('open');if(+m[1]>0)setTimeout(function(){h.scrollIntoView({block:'start'});},50);}})();
// 나이테 Pick에서 '더 보기'로 왔으면(?back=pick) 맨 위에 '← 나이테 Pick'(2026-12-02)
if(/[?&]embed=/.test(location.search)){document.write('<style>html .wrap{max-width:560px}html .fp{max-width:560px;margin:0 auto;box-sizing:border-box}</style>'); // 앱 안: 컴퓨터에서도 다른 탭과 같은 너비 + 휴대폰 배치(필터는 버튼으로)
  [].forEach.call(document.styleSheets,function(s){try{[].forEach.call(s.cssRules,function(r){if(!r.media)return;var m=r.media.mediaText.replace(/\s/g,'');if(m==='(max-width:899px)')r.media.mediaText='all';else if(m==='(min-width:900px)'||m==='(min-width:700px)')r.media.mediaText='not all';});}catch(e){}});}
(function(){if(!/[?&]back=pick/.test(location.search))return;var m=/[?&]embed=([^&]*)/.exec(location.search),a=document.createElement('a');a.className='pkback';a.href='pick.html?embed='+(m?m[1]:'record');a.textContent='← 책 추천';var w=document.getElementById('vt');if(w)w.parentNode.insertBefore(a,w);var eh=document.querySelector('.emb-h');if(eh)eh.style.setProperty('display','none','important');})();
// 📤 페이지 공유 — 모바일은 공유시트, 아니면 링크 복사
document.getElementById('shareBtn').addEventListener('click',function(){var btn=this,url=location.origin+location.pathname;
  ev('share_click',{page:'국내 인기 책장',how:'link'});
  if(navigator.share){navigator.share({title:'인기 그림책 100권 — 나이테',text:'국내에서 많이 팔린 영어 그림책 100권 · 나이·가격·종류로 골라 보기',url:url}).catch(function(){});return;}
  function done(){btn.textContent='✓ 링크 복사됨';clearTimeout(btn._t);btn._t=setTimeout(function(){btn.textContent='📤 공유';},1600);}
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(url).then(done,done);else done();});
// 쿠팡 링크: 나이테 120 책(list_buy_urls) + 그 밖(shop_links)
(async function(){var h={apikey:ANON,Authorization:'Bearer '+ANON,'Content-Type':'application/json'};
  try{var a=await fetch(URL_+'/rest/v1/rpc/list_buy_urls',{method:'POST',headers:h,body:'{}'});if(a.ok)(await a.json()).forEach(function(r){if(r.buy_url)LINKS[norm(r.title)]=r.buy_url;});}catch(e){}
  try{var b=await fetch(URL_+'/rest/v1/shop_links?select=en,buy_url',{headers:h});if(b.ok)(await b.json()).forEach(function(r){if(r.buy_url)LINKS[norm(r.en)]=r.buy_url;});}catch(e){}
  // 나이테 Pick·로드맵 책 링크(road_links)도 세트 책 표지에 씀(없는 것만 채움)
  try{var d=await fetch(URL_+'/rest/v1/road_links?select=title,buy_url',{headers:h});if(d.ok)(await d.json()).forEach(function(r){var n=norm(r.title);if(r.buy_url&&n&&!LINKS[n])LINKS[n]=r.buy_url;});}catch(e){}
  try{var c=await fetch(URL_+'/rest/v1/link_prices?select=url,price',{headers:h});if(c.ok)(await c.json()).forEach(function(r){if(r.price>0)LP[r.url]=r.price;});}catch(e){}
  paint();
  // 세트 화면이 링크보다 먼저 열렸으면 표지 링크만 바꿔 줌
  document.querySelectorAll('#setsv a.sb[data-book]').forEach(function(x){var L=LINKS[norm(x.dataset.book)];if(L){x.href=L;x.rel='noopener sponsored nofollow';x.dataset.k='cp';}});})();
// 쿠팡 클릭 집계(관리자·notrack 기기 제외)
// 카드 어디를 눌러도 쿠팡(표지 링크). 제목 복사 버튼은 그대로
document.addEventListener('click',function(e){if(!e.target.closest('a,button')){var c=e.target.closest('.card');if(c){var v=c.querySelector('a.cvl');if(v){v.click();return;}}}});
document.addEventListener('click',function(e){var a=e.target.closest('a.buy,a.cvl');if(!a)return;try{if(localStorage.getItem('naite_notrack')==='1')return;var sid=localStorage.getItem('joy_sid')||'anon';
  fetch(URL_+'/rest/v1/events',{method:'POST',headers:{apikey:ANON,Authorization:'Bearer '+ANON,'Content-Type':'application/json',Prefer:'return=minimal'},
    body:JSON.stringify({type:(a.classList.contains('cp')||a.dataset.k==='cp')?'buy_click':'shop_search_click',session_id:sid,path:location.pathname,meta:{title:a.dataset.t,page:'국내 인기 책장',src:window.NAITE_SRC||'direct'}}),keepalive:true}).catch(function(){});}catch(x){}});
</script>
<script>
// 📋 제목 복사(영어 원제) — 웬디북·동방북스 등 다른 서점 검색용
function copyText(t){if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(t);
  return new Promise(function(ok,no){try{var x=document.createElement('textarea');x.value=t;x.setAttribute('readonly','');x.style.position='fixed';x.style.opacity='0';document.body.appendChild(x);x.select();var r=document.execCommand('copy');x.remove();r?ok():no();}catch(e){no(e);}});}
function ev(type,meta){try{if(localStorage.getItem('naite_notrack')==='1')return;var sid=localStorage.getItem('joy_sid')||'anon';
  fetch(URL_+'/rest/v1/events',{method:'POST',headers:{apikey:ANON,Authorization:'Bearer '+ANON,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({type:type,session_id:sid,path:location.pathname,meta:meta}),keepalive:true}).catch(function(){});}catch(x){}}
document.addEventListener('click',function(e){var b=e.target.closest('button.copy');if(!b)return;var t=b.dataset.copy;
  function say(m){var x=document.querySelector('.cptoast');if(!x){x=document.createElement('div');x.className='cptoast';document.body.appendChild(x);}x.textContent=m;clearTimeout(x._t);x._t=setTimeout(function(){x.remove();},1800);}
  copyText(t).then(function(){b.innerHTML='✓';b.classList.add('ok');setTimeout(function(){b.innerHTML=CPI;b.classList.remove('ok');},1800);say('제목을 복사했어요. 서점에서 붙여넣기 하세요');},
    function(){say(t);});
  ev('title_copy',{title:t,page:'국내 인기 책장',src:window.NAITE_SRC||'direct'});});
</script>
<script src="c120-icons.js?v=20261224t"></script><script>if(/[?&]embed=/.test(location.search))NaiteIcon.auto();</script><script src="track.js?v=20261224t" data-page="국내 인기 책장"></script>
<script src="likes.js?v=20261201b" data-page="국내 인기 책장"></script>
<script src="swipe-tabs.js?v=20261202a" data-tabs="#vt" data-on=".on"></script>
<script src="reviews.js?v=20261120b" data-page="국내 인기 책장"></script>
<script src="book-link.js?v=20261211a" data-sel="a.cvl" data-box=".card,.sbx" data-in=".bb" data-from="shop"></script>
</body></html>"""

open(os.path.join(DOCS, "domestic.html"), "w", encoding="utf-8").write(PAGE.replace("__DATA__", json.dumps({"checked": PRICE_DAY, "items": items}, ensure_ascii=False)).replace("__SETS__", json.dumps(SETS, ensure_ascii=False)))
print("생성: docs/domestic.html, docs/shop_data.json ·", len(items), "권 · 가격", sum(1 for i in items if i["price"]), "· 표지", sum(1 for i in items if i["cover"]),
      "· 시리즈", sum(1 for i in items if i["series"]), "· 120포함", sum(1 for i in items if i["in120"]))
