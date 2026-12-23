/* 공구(0549) 상품: 달마다 여기만 바꾸기 (2026-12-23, app.html GB_BOOKS에서 옮김)
 * 운영자: 1월부터 공구 페이지는 닫지 않음 → until 없이 둠. '구매하기' 버튼은 공구 페이지로만, 쿠팡 링크는 '가격·판본 보기 ›'
 * 테마 key → url(상품 페이지), ids(books.id), titles(책 제목), from(이날부터), until(있으면 이날까지), note(공구 버튼 아래 한 줄) */
(function(){
var BOOKS={
  christmas:{url:'https://www.0549.co.kr/shop/detail.php?pno=3279E1D4C83720ED7E4B99F98B26FEB1',ids:[931,933,934],titles:['Dear Santa','Suzy Goose and the Christmas Star','Olivia Helps with Christmas'],until:'2026-12-08' /* 2026-12-09 품절로 공구 링크 내림 */,note:'3권 함께 담으면 35,100원 · 무료배송 · 12/10까지'},
  food:{url:'https://m.0549.co.kr/shop/detail.php?pno=9CA407BDBD66079103CB4AC128614422',ids:[851,852,853,854,855],titles:['Ketchup on Your Cornflakes?','Jamberry','Today Is Monday','The Watermelon Seed','I Will Not Ever Never Eat a Tomato'] /* 1월 음식 5권 */,from:'2026-12-23'}
};
function today(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function live(k){var g=BOOKS[k];return !!g&&!!g.url&&(!g.from||today()>=g.from)&&(!g.until||today()<=g.until);}
function nk(t){return String(t||'').toLowerCase().replace(/&/g,'and').replace(/^\s*the\s+/,'').replace(/[^0-9a-z가-힣]/g,'');}
// 책 한 권 → 열려 있는 공구 {key,url} 또는 null (id나 제목 중 하나만 맞으면 됨)
function book(id,title){var t=nk(title),r=null;Object.keys(BOOKS).some(function(k){var g=BOOKS[k];if(!live(k))return false;
  if((id&&g.ids.indexOf(+id)>=0)||(t&&g.titles.some(function(x){return nk(x)===t;}))){r={key:k,url:g.url};return true;}return false;});return r;}
window.NaiteGB={BOOKS:BOOKS,today:today,live:live,book:book};
})();
