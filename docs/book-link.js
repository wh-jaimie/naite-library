/* 책 정보 버튼(2026-11-30) — 스터디 앱 탭 안(?embed=record)에서만, 카드마다 작은 '책 정보' 버튼을 붙이고 누르면 앱의 '책 한 권 화면'(reading-log.js NaiteBook)을 엶.
 * 카드·표지를 누르는 건 원래대로(쿠팡). 인기 책장·나이테 Pick은 사러 들어오는 곳이라 책 화면은 버튼으로만(운영자 결정).
 * 웹에서 직접 열었거나 앱 밖이면 아무것도 안 함.
 * <script src="book-link.js" data-sel="a.cvl" data-box=".card" data-in=".acts" data-from="shop"></script>
 *   data-sel: 제목을 읽을 표지 요소 · data-box: 버튼을 붙일 카드(표지에서 가장 가까운 것) · data-in: 카드 안에서 버튼을 넣을 칸(없으면 카드 맨 끝)
 * 책 제목: 표지의 data-book → 같은 카드 안 재밌어요 버튼(data-like) → aria-label('… 자세히' 빼고) 순서로 찾음 */
(function(){
  if(!/[?&]embed=record/.test(location.search))return;
  var cs=document.currentScript;function at(n){return cs&&cs.getAttribute(n)||'';}
  var SEL=at('data-sel'),BOX=at('data-box'),IN=at('data-in'),FROM=at('data-from');
  if(!SEL)return;
  function nb(){try{return window.parent&&window.parent!==window&&window.parent.NaiteBook||null;}catch(e){return null;}}
  if(!nb())return;
  function titleOf(el){
    var t=el.getAttribute('data-book');if(t)return t;
    for(var p=el,i=0;p&&i<5;p=p.parentElement,i++){var lk=p.querySelector&&p.querySelector('[data-like]');if(lk)return lk.getAttribute('data-like');}
    t=el.getAttribute('aria-label')||'';return t.replace(/\s*자세히$/,'').trim();
  }
  var css=document.createElement('style');
  css.textContent='.nb-info{flex:none;display:inline-flex;align-items:center;gap:3px;border:1px solid #CFD6C6;background:#fff;color:#245648;font:inherit;font-size:11.5px;font-weight:800;line-height:1.2;border-radius:999px;padding:4px 9px;cursor:pointer;white-space:nowrap;-webkit-tap-highlight-color:transparent}.nb-info:active{background:#EEF2EA}';
  document.head.appendChild(css);
  function add(){
    var els=document.querySelectorAll(SEL);
    for(var i=0;i<els.length;i++){
      var el=els[i],box=BOX?el.closest(BOX):el.parentElement;if(!box||box.querySelector('.nb-info'))continue;
      var t=titleOf(el);if(!t)continue;
      var b=document.createElement('button');b.type='button';b.className='nb-info';b.textContent='책 정보';b.setAttribute('data-book',t);
      ((IN&&box.querySelector(IN))||box).appendChild(b);
    }
  }
  var tm=0;function later(){clearTimeout(tm);tm=setTimeout(add,60);}
  add();new MutationObserver(later).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('.nb-info');if(!b)return;
    var B=nb(),t=b.getAttribute('data-book');if(!B||!t)return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    B.open(t,FROM);
  },true);
})();
