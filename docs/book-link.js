/* 책 한 권 화면 열기(2026-11-30) — 스터디 앱 탭 안(?embed=record)에서 표지를 누르면 앱의 '책 한 권 화면'(reading-log.js NaiteBook)을 엶.
 * 웹에서 직접 열었거나 앱 밖이면 아무것도 안 함(원래대로 쿠팡·자세히).
 * <script src="book-link.js" data-sel="a.cvl" data-from="shop"></script>
 * 책 제목: 누른 곳의 data-book → 같은 카드 안 재밌어요 버튼(data-like) → aria-label('… 자세히' 빼고) 순서로 찾음 */
(function(){
  if(!/[?&]embed=record/.test(location.search))return;
  var cs=document.currentScript,SEL=cs&&cs.getAttribute('data-sel'),FROM=(cs&&cs.getAttribute('data-from'))||'';
  if(!SEL)return;
  function nb(){try{return window.parent&&window.parent!==window&&window.parent.NaiteBook||null;}catch(e){return null;}}
  function titleOf(el){
    var t=el.getAttribute('data-book');if(t)return t;
    for(var p=el,i=0;p&&i<5;p=p.parentElement,i++){var lk=p.querySelector&&p.querySelector('[data-like]');if(lk)return lk.getAttribute('data-like');}
    t=el.getAttribute('aria-label')||'';return t.replace(/\s*자세히$/,'').trim();
  }
  document.addEventListener('click',function(e){
    var el=e.target.closest&&e.target.closest(SEL);if(!el)return;
    var B=nb(),t=titleOf(el);if(!B||!t)return;
    e.preventDefault();e.stopPropagation();
    B.open(t,FROM);
  },true);
})();
