# -*- coding: utf-8 -*-
"""파닉스 전 120권 챌린지 (24주제 × 5유형) + 국내 베스트30 통합 + 표지/인기/대출/수상 -> challenge.json
   5유형: 1 조작북 / 2 라임 / 3 반복 / 4 유머·반전 / 5 스토리"""
import os, json, time, re, urllib.request, urllib.parse
import ar_data  # 조작북 형태(FORMAT) + AR(추정) 데이터

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "output", "challenge.json")
UA = "ChoiEnglishLibrary/1.0 (curation; contact jabbaek@gmail.com)"
DELAY = 0.25
TIER_LABELS = {1: "조작북", 2: "라임·운율", 3: "반복·패턴", 4: "유머·반전", 5: "스토리"}
# 공개 카탈로그에 표지가 없는 책은 여기에 직접 지정(서점 표지 이미지 주소 — 직접 찍은 사진은 쓰지 않음, 2026-11-30)
COVER_OVERRIDE = {
  "fire engine": "https://images-na.ssl-images-amazon.com/images/P/0789434644.01.L.jpg",
  "nee naw and the cowtastrophe": "https://images-na.ssl-images-amazon.com/images/P/1775435172.01.L.jpg",
  # 2026-11-30 운영자: 카탈로그 표지가 도서관 스캔·중국어판·없는 판이라 서점 영어판 표지로
  "dear zoo": "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780230747722.jpg",
  "the wheels on the bus": "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780859537971.jpg",
  "the leaf thief": "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9781407191447.jpg",
  # 카탈로그 표지가 스페인어·독일어판이거나 엉뚱한 책(같은 제목 소설)이던 책
  "are you my mother": "https://images-na.ssl-images-amazon.com/images/P/0394800184.01.L.jpg",
  "the going to bed book": "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780671449025.jpg",
  "the bad seed": "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780062467768.jpg",
  "knuffle bunny": "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780786818709.jpg",
  "the very busy spider": "https://images-na.ssl-images-amazon.com/images/P/0399229191.01.L.jpg",
  "go dog go": "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780394800202.jpg",
  "click clack moo": "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780689832130.jpg",
  "swimmy": "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780394826202.jpg",
  "the gruffalo": "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9781509804757.jpg",
  "do you want to be my friend": "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780399215988.jpg",
  "no david": "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780590930024.jpg",
}

# (emoji, en, ko, [(type, title, author, reason)×5])
CURRICULUM = [
("🐻","Animals","동물",[
 (1,"Dear Zoo","Rod Campbell","플랩을 열면 동물원이 보낸 동물이 나오는 국민 플랩북"),
 (2,"Giraffes Can't Dance","Giles Andreae","춤 못 추던 기린의 자신감 라임 이야기"),
 (3,"Brown Bear, Brown Bear, What Do You See?","Bill Martin Jr.","색+동물+\"What do you see?\" 반복의 정석"),
 (4,"Interrupting Chicken","David Ezra Stein","이야기마다 불쑥 끼어드는 꼬마 닭의 엉뚱한 유머·반전"),
 (5,"The Crocodile Who Didn't Like Water","Gemma Merino","물을 싫어하던 아기 악어의 반전 성장 이야기"),
]),
("🚗","Vehicles","탈것",[
 (1,"Fire Engine","Melanie Whittington","소방차 모양으로 잘린 큰 보드북 — 소방관들의 생일 나들이 속 그림 찾기 (Pictory)"),
 (2,"Nee Naw and the Cowtastrophe","Deano Yipadee","할머니네 소가 나무 위에 올라가 버린 소동 — 따라 부르는 노래 그림책(쉬운 후렴)"),
 (3,"Mr Gumpy's Outing","John Burningham","동물마다 태워 달라고 하면 \"좋아, 대신 ~하지 마\" 하는 대답이 반복되는 패턴 — 그리너웨이 메달"),
 (4,"Don't Let the Pigeon Drive the Bus!","Mo Willems","버스 몰고 싶은 비둘기에게 \"No!\" 외치는 참여형 유머"),
 (5,"Goodnight, Goodnight, Construction Site","Sherri Duskey Rinker","공사장 차들이 하루를 마치고 잠드는 이야기"),
]),
("🎄","Christmas","크리스마스",[
 (1,"Dear Santa","Rod Campbell","플랩으로 산타의 선물을 여는 플랩북"),
 (2,"Pick a Pine Tree","Patricia Toht","트리를 고르고 꾸미는 과정을 리듬감 있게 담은 운율책"),
 (3,"Suzy Goose and the Christmas Star","Petr Horáček","트리 꼭대기에 달 별을 찾아 하늘의 별을 향해 길을 떠나는 거위 수지"),  # 2026-11-24 운영자: Little Blue Truck's Christmas → 구하기 힘들어서 교체
 (4,"Olivia Helps with Christmas","Ian Falconer","산타를 기다리다 못해 크리스마스 준비를 \"돕겠다고\" 나서는 돼지 올리비아"),
 (5,"Pip and Posy: The Christmas Tree","Axel Scheffler","트리에 단 과자 장식을 몰래 먹다 배탈 난 핍, 정직과 용서를 담은 크리스마스 이야기"),  # 2026-11-20 운영자: Bear Stays Up for Christmas → 더 수월한 책
]),
("🍎","Food","음식",[
 (1,"Ketchup on Your Cornflakes?","Nick Sharratt","위아래 플랩을 뒤섞어 엉뚱한 조합을 만드는 플랩북"),
 (2,"Jamberry","Bruce Degen","곰과 소년이 베리를 따는 말놀이 라임"),
 (3,"Today Is Monday","Eric Carle","요일마다 음식이 쌓이는 노래 반복"),
 (4,"The Watermelon Seed","Greg Pizzoli","씨를 삼킨 악어의 호들갑 — 웃긴 반전"),
 (5,"I Will Not Ever Never Eat a Tomato","Lauren Child","편식쟁이 롤라를 구슬리는 남매 이야기 (찰리와 롤라)"),
]),
("🌈","Colors","색깔",[
 (1,"Mix It Up!","Hervé Tullet","손가락으로 색을 섞는 에르베 튈레의 참여형 색깔책"),
 (2,"Pete the Cat: I Love My White Shoes","Eric Litwin","신발 색이 바뀌어도 쿨한 고양이의 신나는 노래·찬트"),
 (3,"Where Is the Green Sheep?","Mem Fox","온갖 양이 나오다 초록 양 찾기 — 색+반복"),
 (4,"The Day the Crayons Quit","Drew Daywalt","크레용들이 파업하며 보낸 편지 — 색+유머 명작"),
 (5,"Mouse Paint","Ellen Stoll Walsh","생쥐 셋이 빨강·노랑·파랑 물감으로 색을 섞는 이야기"),
]),
("🔢","Numbers","숫자",[
 (1,"There Were Ten in the Bed","Annie Kubler","구멍(다이컷)으로 하나씩 떨어지는 카운팅 싱어롱 조작북"),
 (2,"Ten Fat Sausages","Michelle Robinson","터지기 싫은 소시지들이 프라이팬을 탈출하는 라임 그림책"),
 (3,"Ten Black Dots","Donald Crews","점 개수로 사물을 만드는 반복 카운팅"),
 (4,"Ten Apples Up on Top!","Dr. Seuss","머리에 사과를 쌓는 좌충우돌 라임"),
 (5,"The Doorbell Rang","Pat Hutchins","손님이 올 때마다 쿠키를 나누는 수 세기 이야기"),
]),
("👨‍👩‍👧","Family","가족",[
 (1,"Where Is Baby's Mommy?","Karen Katz","플랩을 열며 엄마를 찾는 플랩북"),
 (2,"Is Your Mama a Llama?","Deborah Guarino","\"너희 엄마는 라마야?\" 추측하는 라임"),
 (3,"Are You My Mother?","P.D. Eastman","\"Are you my mother?\"를 반복하며 엄마를 찾는 아기 새"),
 (4,"My Mum","Anthony Browne","엄마가 얼마나 대단한지 과장해 그린 따뜻한 유머"),
 (5,"Guess How Much I Love You","Sam McBratney","사랑의 크기를 재보는 토끼의 잠자리 이야기"),
]),
("🌙","Bedtime","잠자리",[
 (1,"Tuck Me In!","Dean Hacohen","이불(플랩)을 덮어주며 동물을 재우는 플랩북"),
 (2,"The Going to Bed Book","Sandra Boynton","잘 준비 순서를 노래하는 라임"),
 (3,"Goodnight Moon","Margaret Wise Brown","방 안 사물에 \"굿나잇\"을 반복하는 잠자리 고전"),
 (4,"Goodnight Already!","Jory John","자려는 곰과 안 재우는 오리 이웃의 티격태격 유머"),
 (5,"A Big Mooncake for Little Star","Grace Lin","달을 조금씩 베어 먹는 아기별 이야기"),
]),
("😊","Feelings","감정",[
 (1,"The Color Monster: A Pop-Up Book of Feelings","Anna Llenas","뒤죽박죽 감정을 색으로 정리하는 팝업북"),
 (2,"The Way I Feel","Janan Cain","다양한 감정을 라임으로 소개"),
 (3,"It's Okay to Be Different","Todd Parr","다름을 긍정하는 토드 파의 반복 메시지"),
 (4,"The Bad Seed","Jory John","삐딱한 씨앗의 변화 — 유머로 배우는 감정"),
 (5,"Knuffle Bunny: A Cautionary Tale","Mo Willems","애착 인형을 잃어버린 아기의 대소동"),
]),
("👣","Body","몸",[
 (1,"Where Is Baby's Belly Button?","Karen Katz","플랩으로 신체 부위를 찾는 플랩북"),
 (2,"Here Are My Hands","Bill Martin Jr.","몸의 각 부분을 소개하는 라임"),
 (3,"From Head to Toe","Eric Carle","\"Can you do it?\" 동작을 따라하는 반복"),
 (4,"Belly Button Book","Sandra Boynton","하마들의 배꼽 노래 유머"),
 (5,"Ten Little Fingers and Ten Little Toes","Mem Fox","세계 아기들의 손발가락 이야기"),
]),
("🐛","Bugs","곤충",[
 (1,"The Very Hungry Caterpillar","Eric Carle","요일·음식이 반복되는 구멍 뚫린 필독서"),
 (2,"There Was an Old Lady Who Swallowed a Fly!","Lucille Colandro","파리부터 하나씩 삼키는 할머니, 쌓여 가는 라임"),
 (3,"Aaaarrgghh, Spider!","Lydia Monks","가족이 되고 싶은 거미, 되풀이되는 \"으악, 거미!\""),
 (4,"The Very Impatient Caterpillar","Ross Burach","번데기에서 2주를 못 기다리는 애벌레"),
 (5,"Inch by Inch","Leo Lionni","새들의 길이를 재 주며 위기를 벗어나는 자벌레"),
]),
("🦖","Dinosaurs","공룡",[
 (1,"That's Not My Dinosaur","Fiona Watt","공룡 촉감을 만지는 촉감북"),
 (2,"Dinosaur Roar!","Paul Stickland","크다/작다 반대말을 공룡 라임으로"),
 (3,"How Do Dinosaurs Say Goodnight?","Jane Yolen","\"How does a dinosaur…?\" 질문이 반복되는 패턴북"),
 (4,"Dinosaur vs. Bedtime","Bob Shea","뭐든 이기는 공룡, 잠자리엔 질까?"),
 (5,"Tyrannosaurus Drip","Julia Donaldson","초식 공룡 무리에서 자란 티라노 이야기"),
]),
("🎃","Halloween","할로윈",[
 (1,"Where Is Baby's Pumpkin?","Karen Katz","플랩으로 할로윈 물건을 찾는 플랩북"),
 (2,"Room on the Broom","Julia Donaldson","마녀 빗자루에 동물이 타는 라임 이야기"),
 (3,"The Little Old Lady Who Was Not Afraid of Anything","Linda Williams","쫓아오는 물건들의 누적 반복"),
 (4,"Creepy Carrots!","Aaron Reynolds","당근이 쫓아온다?! 오싹+반전 유머"),
 (5,"Skeleton Hiccups","Margery Cuyler","딸꾹질 멈추려는 해골의 우스운 소동"),
]),
("🌦️","Weather & Seasons","날씨·계절",[
 (1,"Maisy's Wonderful Weather Book","Lucy Cousins","플랩·바퀴로 날씨를 배우는 메이지 조작북"),
 (2,"Bear Snores On","Karma Wilson","친구들이 모여 놀아도 곰은 쿨쿨, \"But the bear snores on\" 라임"),
 (3,"It Looked Like Spilt Milk","Charles G. Shaw","\"가끔 이렇게 보였어\" 반복하는 구름책"),
 (4,"Snowmen at Night","Caralyn Buehner","밤에 노는 눈사람들의 상상 유머"),
 (5,"The Snowy Day","Ezra Jack Keats","눈 오는 날의 잔잔한 하루"),
]),
("🐶","Pets","반려동물",[
 (1,"Where's Spot?","Eric Hill","플랩으로 강아지 스팟을 찾는 고전 플랩북"),
 (2,"Some Dogs Do","Jez Alborough","하늘을 난 강아지 시드, 통통 튀는 라임"),
 (3,"Go, Dog. Go!","P.D. Eastman","쉬운 단어가 반복되는 개들의 소동"),
 (4,"Oh No, George!","Chris Haughton","착하게 있겠다고 약속한 강아지 조지의 아슬아슬한 유머"),
 (5,"Hot Dog","Doug Salati","무더위를 피해 바닷가로 간 강아지 — 칼데콧 메달"),
]),
("🚜","Farm","농장",[
 (1,"Charlie Chick","Nick Denchfield","배를 누르면 팝업이 튀어나오는 병아리 조작북(Press my tummy!)"),
 (2,"Barnyard Dance","Sandra Boynton","농장 동물들의 흥나는 춤 라임"),
 (3,"Hattie and the Fox","Mem Fox","덤불 속 여우가 조금씩 드러나고, 동물들의 대꾸가 되풀이"),
 (4,"Click, Clack, Moo: Cows That Type","Doreen Cronin","타자기로 요구하는 소들의 유머"),
 (5,"The Little Red Hen","Paul Galdone","\"누가 도와줄래?\" 부지런한 암탉 이야기"),
]),
("🌊","Ocean","바다",[
 (1,"Pop-Up Peekaboo! Ocean","DK","플랩을 열면 바다 동물이 튀어나오는 까꿍 팝업북"),
 (2,"The Pout-Pout Fish","Deborah Diesen","시무룩 물고기의 반전 — 라임"),
 (3,"Hooray for Fish!","Lucy Cousins","온갖 물고기가 이어지는 반복"),
 (4,"This Is Not My Hat","Jon Klassen","모자를 훔친 물고기의 그림 반전"),
 (5,"Swimmy","Leo Lionni","함께의 힘을 배우는 물고기 — 칼데콧 아너"),
]),
("👻","Monsters","괴물",[
 (1,"Go Away, Big Green Monster!","Ed Emberley","페이지를 넘기며 괴물을 없애는 다이컷 참여북"),
 (2,"The Gruffalo","Julia Donaldson","없는 괴물을 지어내다 진짜 만나는 라임 서사"),
 (3,"Not Now, Bernard","David McKee","무슨 말을 해도 \"Not now, Bernard\"만 돌아오는 반복 그림책"),
 (4,"The Monster at the End of This Book","Jon Stone","넘기지 말라는 그로버의 참여형 유머"),
 (5,"Where the Wild Things Are","Maurice Sendak","괴물 나라로 떠나는 상상 이야기"),
]),
("🌱","Nature","자연·정원",[
 (1,"Tap the Magic Tree","Christie Matheson","두드리고 흔들면 나무가 변하는 참여형"),
 (2,"Stick Man","Julia Donaldson","막대 아빠의 사계절 모험 — 라임 서사"),
 (3,"The Carrot Seed","Ruth Krauss","\"안 나올 거야\" 반복 속 믿음의 씨앗"),
 (4,"The Leaf Thief","Alice Hemming","누가 내 잎을 훔쳤지? 가을을 알아가는 이야기"),
 (5,"Jasper's Beanstalk","Nick Butterworth","콩을 심고 요일마다 돌보는 고양이 재스퍼"),
]),
("🎶","Songs & Rhymes","노래·마더구스",[
 (1,"The Wheels on the Bus","Annie Kubler","손유희로 함께 부르는 참여형 노래책"),
 (2,"Walking Through the Jungle","Debbie Harter","정글을 걸으며 동물을 만나는 노래·챈트"),
 (3,"Polar Bear, Polar Bear, What Do You Hear?","Bill Martin Jr.","동물 소리가 이어지는 브라운베어 후속 챈트"),
 (4,"There's a Wocket in My Pocket!","Dr. Seuss","엉터리 라임 단어의 말놀이 유머"),
 (5,"We're Going on a Bear Hunt","Michael Rosen","가족이 곰을 찾아 나서는 챈트 모험 이야기(반전 결말)"),
]),
("🏫","School & Friends","학교·친구",[
 (1,"Spot Goes to School","Eric Hill","플랩으로 학교 하루를 여는 스팟 플랩북"),
 (2,"Llama Llama Misses Mama","Anna Dewdney","첫 등원의 불안을 달래는 라임"),
 (3,"Pete the Cat: Rocking in My School Shoes","Eric Litwin","도서관도 급식실도 걱정 없는 피트, 후렴을 따라 부르는 학교 하루"),
 (4,"We Don't Eat Our Classmates","Ryan T. Higgins","친구를 먹으면 안 돼! 공룡의 유머"),
 (5,"Pip and Posy: The Super Scooter","Axel Scheffler","친구 킥보드를 말없이 가져간 포지, 사과하고 다시 친해지는 이야기"),
]),
("🛁","Daily Routine","생활습관",[
 (1,"Brush Your Teeth, Please","Leslie McGuire","팝업으로 양치를 배우는 생활습관 조작북"),
 (2,"Pajama Time!","Sandra Boynton","잘 준비를 노래하는 라임"),
 (3,"The Napping House","Audrey Wood","잠든 식구가 쌓이는 누적 반복"),
 (4,"No, David!","David Shannon","말썽꾸러기 데이빗의 \"안 돼!\" 유머"),
 (5,"Bathtime for Biscuit","Alyssa Satin Capucilli","목욕 시간 강아지 비스킷 이야기"),
]),
("🔀","Opposites & Concepts","반대말·개념",[
 (1,"Press Here","Hervé Tullet","점을 누르면 변하는 마법 같은 참여형"),
 (2,"Round Is a Mooncake","Roseanne Thong","일상 속 도형을 찾는 라임"),
 (3,"Opposites","Sandra Boynton","반대말을 반복으로 익히는 보드북"),
 (4,"I Want My Hat Back","Jon Klassen","모자를 찾는 곰의 시치미 유머 — 가이젤 아너"),
 (5,"They All Saw a Cat","Brendan Wenzel","같은 고양이를 저마다 다르게 보는 시선 — 칼데콧 아너"),
]),
("🎨","Imagination","상상·놀이",[
 (1,"Don't Push the Button!","Bill Cotter","누르지 말라는 버튼을 누르면?! 참여형"),
 (2,"If I Built a House","Chris Van Dusen","상상의 집을 짓는 라임"),
 (3,"Not a Box","Antoinette Portis","\"상자 아니야!\" 반복하며 상상하기"),
 (4,"Sam & Dave Dig a Hole","Mac Barnett","구멍 파기와 그림의 기막힌 반전"),
 (5,"Harold and the Purple Crayon","Crockett Johnson","크레용으로 세상을 그리는 상상 이야기"),
]),
]

# 국내 베스트셀러(통합순위)로 포함된 30권
KR_TITLES = [
"Dear Zoo","Brown Bear, Brown Bear, What Do You See?","The Crocodile Who Didn't Like Water",
"Truck Full of Ducks","Don't Let the Pigeon Drive the Bus!","Ketchup on Your Cornflakes?",
"Today Is Monday","The Watermelon Seed","I Will Not Ever Never Eat a Tomato",
"Pete the Cat: I Love My White Shoes","600 Black Spots","My Mum","Peppa Pig: Peppa Goes Swimming",
"A Big Mooncake for Little Star","The Color Monster: A Pop-Up Book of Feelings","Knuffle Bunny: A Cautionary Tale",
"From Head to Toe","The Grouchy Ladybug","Maisy's Wonderful Weather Book","Shark in the Park",
"This Is Not My Hat","Go Away, Big Green Monster!","Where the Wild Things Are","Creepy Carrots!",
"Skeleton Hiccups","Polar Bear, Polar Bear, What Do You Hear?","No, David!","Press Here",
"Sam & Dave Dig a Hole","Don't Push the Button!","Maisy's Wonderful Weather Book",
]

def norm(t):
    t=t.lower(); t=re.split(r"[:(]",t)[0]; t=t.replace("&","and").replace("'","")
    return re.sub(r"[^a-z0-9]+"," ",t).strip()
# 국내인기 판정 = 국내 서점 통합순위 100 전체 기준
try:
    from data_domestic import DOMESTIC_ALL
    KR_SET = {norm(d[2]) for d in DOMESTIC_ALL} | {norm(t) for t in KR_TITLES}
except Exception:
    KR_SET = {norm(t) for t in KR_TITLES}

# 수상
MEDAL={'where the wild things are':1964,'make way for ducklings':1942,'the snowy day':1963,
'kittens first full moon':2005,'the polar express':1986,'a sick day for amos mcgee':2011,
'the adventures of beekle':2015,'flotsam':2007,'this is not my hat':2013}
HONOR={'madeline':1940,'blueberries for sal':1949,'swimmy':1964,'strega nona':1976,
'freight train':1979,'olivia':2001,'dont let the pigeon drive the bus':2004,'knuffle bunny':2005,
'creepy carrots':2013,'extra yarn':2013,'journey':2014,'sam and dave dig a hole':2015,
'last stop on market street':2016,'click clack moo':2001,'no david':1999,
'when sophie gets angry really really angry':2000,'a big mooncake for little star':2019,
'they all saw a cat':2017,'interrupting chicken':2011,'inch by inch':1961}
MEDAL['hot dog']=2023
NEWBERY={'last stop on market street':2016}
GEISEL={'the watermelon seed':2014}  # 가이젤 메달
GEISEL_HONOR={'i want my hat back':2012,'not a box':2007}  # 가이젤 아너 (ALA 명단·웬디북 수상작 자료로 확인 2026-10-23)
# 영국 케이트 그리너웨이 메달(그림책 일러스트 최고상)
GREENAWAY={'mr gumpys outing':1970,'this is not my hat':2014,'i will not ever never eat a tomato':2000}  # 토마토: 2000년 메달(2026-11-19 확인)
# 노래(CD·세이펜) 전집 시리즈: 노부영(제이와이북스)·픽토리 — 알라딘 상품명으로 같은 책(제목·작가·판본) 확인 2026-11-04
# 제외: Rain!(노부영 Rain은 다른 작가), Opposites(노부영은 Outdoor Opposites), Mrs. Wishy-Washy(노부영 그림책이 아닌 리더스 라인)
NOBU={'theres a wocket in my pocket','dear zoo','giraffes cant dance','brown bear brown bear what do you see','mr gumpys outing','today is monday','where is the green sheep','mouse paint','ten fat sausages','ten apples up on top','the doorbell rang','are you my mother','goodnight moon','here are my hands','the very busy spider','the very hungry caterpillar','the grouchy ladybug','the very quiet cricket','dinosaur roar','the carrot seed','the snail and the whale','the snowy day','go dog go','bark george','hooray for fish','swimmy','go away big green monster','the gruffalo','room on the broom','the wheels on the bus','walking through the jungle','polar bear polar bear what do you hear','were going on a bear hunt','do you want to be my friend','the napping house','not a box'}
PICTORY={'brown bear brown bear what do you see','interrupting chicken','jamberry','today is monday','pete the cat','my mum','guess how much i love you','tuck me in','goodnight moon','goodnight already','knuffle bunny','here are my hands','from head to toe','the very busy spider','the very hungry caterpillar','it looked like spilt milk','charlie chick','click clack moo','one lonely fish','this is not my hat','were going on a bear hunt','i want my hat back','they all saw a cat'}
def series(title):
    n=norm(title); return [x for x,S in (('노부영',NOBU),('픽토리',PICTORY)) if n in S]
def award(title):
    n=norm(title); parts=[]
    if n in NEWBERY: parts.append('🎖️ 뉴베리 메달 '+str(NEWBERY[n]))
    if n in GEISEL: parts.append('🎖️ 가이젤상 '+str(GEISEL[n]))
    if n in GEISEL_HONOR: parts.append('🎖️ 가이젤 아너 '+str(GEISEL_HONOR[n]))
    if n in MEDAL: parts.append('🥇 칼데콧 메달 '+str(MEDAL[n]))
    if n in HONOR: parts.append('🏅 칼데콧 아너 '+str(HONOR[n]))
    if n in GREENAWAY: parts.append('🥇 그리너웨이 메달 '+str(GREENAWAY[n]))
    return ' · '.join(parts)

# 세계인기(새 통합순위) + 도서관 대출(gr_master)
try:
    from data_global import GLOBAL_100
    WORLD_SET_C={norm(t) for _,t,_ in GLOBAL_100}
except Exception:
    WORLD_SET_C=set()
try:
    _gm=json.load(open(os.path.join(HERE,"output","gr_master.json"),encoding="utf-8"))["books"]
    LIB={norm(b["title"]):b.get("lib_loans",0) for b in _gm}
except Exception:
    LIB={}

def _search(params):
    q=urllib.parse.urlencode(params)
    req=urllib.request.Request(f"https://openlibrary.org/search.json?{q}",headers={"User-Agent":UA})
    with urllib.request.urlopen(req,timeout=15) as r:
        return json.loads(r.read().decode("utf-8"))
def ol(title, author):
    main=title.split(":")[0].strip()
    tries=[{"title":title,"author":author.split("(")[0].split(",")[0],"limit":1,"fields":"isbn,cover_i,first_publish_year"},
           {"title":title,"limit":1,"fields":"isbn,cover_i,first_publish_year"}]
    if main!=title:
        tries.append({"title":main,"author":author.split("(")[0].split(",")[0],"limit":1,"fields":"isbn,cover_i,first_publish_year"})
        tries.append({"title":main,"limit":1,"fields":"isbn,cover_i,first_publish_year"})
    for params in tries:
        try: doc=(_search(params).get("docs") or [{}])[0]
        except Exception: doc={}
        if doc.get("cover_i"): return f"https://covers.openlibrary.org/b/id/{doc['cover_i']}-L.jpg",(doc.get('isbn') or [''])[0],doc.get("first_publish_year","")
        if doc.get("isbn"): return f"https://covers.openlibrary.org/b/isbn/{doc['isbn'][0]}-L.jpg",doc['isbn'][0],doc.get("first_publish_year","")
        time.sleep(DELAY)
    return None,"",""

# 책 id(c1~c120)는 나이테 120 '봤어요' 체크(localStorage) 키라서 순서를 바꿔도 유지해야 함
# → 기존 challenge.json의 (테마 key, 유형) 자리의 gid를 재사용하고, 새 자리만 새 번호를 붙임
try:
    _prev={(t["key"],b["tier"]):b["gid"] for t in json.load(open(OUT,encoding="utf-8"))["themes"] for b in t["books"]}
except Exception:
    _prev={}
_next=max(_prev.values(),default=0)
# 제목은 같지만 국내 인기·노부영으로 잡힌 책과 다른 판인 것(2026-12-22 Ten Fat Sausages: Michelle Robinson 판)
OTHER_EDITION={'tenfatsausages'}
COVER_OVERRIDE['tenfatsausages']='https://image.aladin.co.kr/product/16914/69/cover500/1783447516_2.jpg'
COVER_OVERRIDE['the color monster']='https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9781454917298.jpg'  # 2026-12-31 운영자: 팝업북 판
# 2027-01-01 곤충 교체. Old Lady는 Simms Taback 판(칼데콧 아너·노부영)과 다른 책
OTHER_EDITION.add('there was an old lady who swallowed a fly')
COVER_OVERRIDE.update({
 'there was an old lady who swallowed a fly':'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780545682923.jpg',
 'aaaarrgghh spider':'https://image.aladin.co.kr/product/1373/55/cover500/14052104ff_1.jpg',
 'the very impatient caterpillar':'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9781338289411.jpg',
 'inch by inch':'https://image.aladin.co.kr/product/11217/70/cover500/1524766143_2.jpg',
 'jaspers beanstalk':'https://images-na.ssl-images-amazon.com/images/P/0340945117.01.L.jpg'})
NOBU.add('jaspers beanstalk')  # 2027-01-01 알라딘 상품명 '노부영 세이펜 Jaspers Beanstalk'
COVER_OVERRIDE['bear snores on']='https://image.aladin.co.kr/product/22466/42/cover500/1471194736_1.jpg'
COVER_OVERRIDE.update({'some dogs do':'https://image.aladin.co.kr/product/16819/71/cover500/1406383023_1.jpg',
 'oh no george':'https://image.aladin.co.kr/product/2473/80/cover500/140634476d_1.jpg',
 'go dog go':'https://image.aladin.co.kr/product/29882/11/cover500/9919195332_1.jpg'})
COVER_OVERRIDE['hattie and the fox']='https://image.aladin.co.kr/product/109/43/cover500/068971611d_1.jpg'
COVER_OVERRIDE['pop up peekaboo ocean']='https://image.aladin.co.kr/product/28305/82/cover500/024153691x_1.jpg'
COVER_OVERRIDE['not now bernard']='https://image.aladin.co.kr/product/36589/67/cover500/1839135352_1.jpg'
COVER_OVERRIDE[norm("There's a Wocket in My Pocket!")]='https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780679882831.jpg'  # 2027-01-02 보드북 판
COVER_OVERRIDE[norm("Pete the Cat: Rocking in My School Shoes")]='https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780061910241.jpg'
COVER_OVERRIDE[norm("Pip and Posy: The Super Scooter")]='https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9780857634429.jpg'
themes,misses,gid=[],[],0
for emoji,en,ko,books in CURRICULUM:
    tb=[]
    tkey=re.sub(r"[^a-z0-9]+","-",en.lower()).strip("-")
    for tier,title,author,reason in books:
        if (tkey,tier) in _prev: gid=_prev[(tkey,tier)]
        else: _next+=1; gid=_next
        cover,isbn,year=ol(title,author)
        n=norm(title)
        if n in COVER_OVERRIDE: cover=COVER_OVERRIDE[n]
        if not cover: misses.append(f"{ko}/{title}")
        tb.append({"gid":gid,"tier":tier,"tier_label":TIER_LABELS[tier],"title":title,"author":author,
                   "reason":reason,"cover":cover,"isbn":isbn,"year":year,"id":"c"+str(gid),
                   "pop_rank":(1 if n in WORLD_SET_C else 0),"lib_loans":LIB.get(n,0),"award":award(title),
                   "kr_popular":(n in KR_SET and n not in OTHER_EDITION),"series":([] if n in OTHER_EDITION else series(title)),
                   "format":(ar_data.FORMAT.get(n) if tier==1 else None),
                   "ar":(None if tier==1 else ar_data.AR.get(n))})
        time.sleep(DELAY)
    themes.append({"emoji":emoji,"en":en,"ko":ko,"key":tkey,"books":tb})
    print(f"  {emoji} {ko} — 표지 {sum(1 for b in tb if b['cover'])}/5 · 국내인기 {sum(1 for b in tb if b['kr_popular'])}")

json.dump({"themes":themes,"tier_labels":TIER_LABELS,"total":sum(len(t["books"]) for t in themes)},open(OUT,"w",encoding="utf-8"),ensure_ascii=False,indent=1)
kr=sum(1 for t in themes for b in t['books'] if b['kr_popular'])
print(f"\n총 {sum(len(t['books']) for t in themes)}권 · 국내인기 {kr}권 · 표지미확보 {len(misses)}권")
for m in misses: print("  -",m)
