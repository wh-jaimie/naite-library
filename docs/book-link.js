/* 책 정보(2026-11-30) — 스터디 앱 탭 안(?embed=record)에서만. 카드·표지를 누르는 건 원래대로(쿠팡).
 * 인기 책장·나이테 Pick은 사러 들어오는 곳이라 책 화면은 따로(운영자 결정):
 *  - data-expand 에 맞는 카드: 카드 아래 꺽쇠(⌄)를 누르면 그 줄 밑에 책 정보가 펼쳐짐(앱의 NaiteBook.fill — 스터디 과정 120과 같은 방식)
 *  - 나머지 카드: 작은 '책 정보' 버튼 → 앱의 책 한 권 화면(NaiteBook.open)
 * 웹에서 직접 열었거나 앱 밖이면 아무것도 안 함.
 * <script src="book-link.js" data-sel="a.cvl" data-box=".card,.sbx" data-in=".acts" data-expand=".card" data-fill='{"noTop":1}' data-from="shop"></script>
 *   data-sel: 제목을 읽을 표지 요소 · data-box: 카드(표지에서 가장 가까운 것) · data-in: '책 정보' 버튼을 넣을 칸(없으면 카드 맨 끝)
 *   data-expand: 꺽쇠로 펼칠 카드 · data-fill: 펼친 칸 옵션(noTop 제목줄 빼기, noLike 재밌어요 빼기, noBuy 구매하기 빼기)
 * 펼친 칸 옵션 더: noDesc 책 소개 한 줄 빼기, noRel 같은 시리즈 줄 빼기(스터디 과정)
 * 책 제목: 표지의 data-book → 같은 카드 안 재밌어요 버튼(data-like) → aria-label('… 자세히' 빼고) 순서로 찾음 */
(function(){
  if(!/[?&]embed=record/.test(location.search))return;
  var cs=document.currentScript;function at(n){return cs&&cs.getAttribute(n)||'';}
  var SEL=at('data-sel'),BOX=at('data-box'),IN=at('data-in'),EXP=at('data-expand'),FROM=at('data-from'),FO={};
  try{FO=JSON.parse(at('data-fill')||'{}');}catch(e){}
  if(!SEL)return;
  function nb(){try{return window.parent&&window.parent!==window&&window.parent.NaiteBook||null;}catch(e){return null;}}
  if(!nb())return;
  // 재밌어요 버튼은 그 카드 안에서만 찾음(카드 밖까지 올라가면 화면 첫 책 제목이 잡힘, 2026-12-11)
  function titleOf(el,box){
    var t=el.getAttribute('data-book');if(t)return t;
    var lk=box.querySelector('[data-like]');if(lk)return lk.getAttribute('data-like');
    t=el.getAttribute('aria-label')||'';return t.replace(/\s*자세히$/,'').trim();
  }
  var css=document.createElement('style');
  css.textContent='.nb-info{flex:none;display:inline-flex;align-items:center;gap:3px;border:1px solid #CFD6C6;background:#fff;color:#245648;font:inherit;font-size:11.5px;font-weight:800;line-height:1.2;border-radius:999px;padding:4px 9px;cursor:pointer;white-space:nowrap;-webkit-tap-highlight-color:transparent}.nb-info:active{background:#EEF2EA}'+
    '.nb-more{flex:0 0 100%;width:100%;display:flex;align-items:center;justify-content:center;gap:4px;margin:6px 0 -4px;padding:4px 0 2px;border:0;border-top:1px dashed #DDE1D4;background:none;color:#245648;font:inherit;font-size:11px;font-weight:800;cursor:pointer;-webkit-tap-highlight-color:transparent}'+
    '.nb-more i{display:block;width:8px;height:8px;border-right:2.2px solid currentColor;border-bottom:2.2px solid currentColor;transform:rotate(45deg);margin-top:-4px;transition:transform .15s}'+
    '.nb-more[aria-expanded=true] i{transform:rotate(-135deg);margin-top:4px}'+
    '.nb-panel{grid-column:1/-1;flex:0 0 100%;background:#FCFCF8;border:1.5px solid #245648;border-radius:14px;padding:12px 14px 14px;margin:0 0 4px;box-shadow:0 4px 14px rgba(35,41,31,.12)}';
  document.head.appendChild(css);
  function add(){
    var els=document.querySelectorAll(SEL);
    for(var i=0;i<els.length;i++){
      var el=els[i],box=BOX?el.closest(BOX):el.parentElement;if(!box||box.querySelector('.nb-info,.nb-more'))continue;
      var t=titleOf(el,box);if(!t)continue;
      var b=document.createElement('button');b.type='button';b.setAttribute('data-book',t);
      if(EXP&&box.matches(EXP)){b.className='nb-more';b.setAttribute('aria-expanded','false');b.setAttribute('aria-label','책 정보 펼치기');b.innerHTML='책 정보 <i></i>';box.appendChild(b);}
      else{b.className='nb-info';b.textContent='책 정보';((IN&&box.querySelector(IN))||box).appendChild(b);}
    }
  }
  var tm=0;function later(){clearTimeout(tm);tm=setTimeout(add,60);}
  add();new MutationObserver(later).observe(document.body,{childList:true,subtree:true});
  // 펼친 칸은 그 카드가 있는 줄(그리드 한 줄) 바로 밑에 — 한 번에 하나만
  var open=null;
  function closeOpen(){if(!open)return;open.panel.remove();open.btn.setAttribute('aria-expanded','false');open=null;}
  function rowEnd(box){var top=box.offsetTop,last=box;for(var n=box.nextElementSibling;n;n=n.nextElementSibling){if(n.classList.contains('nb-panel')||n.hidden||n.offsetParent===null)continue;if(n.offsetTop!==top)break;last=n;}return last;}
  function expand(btn){
    var box=btn.closest(EXP),same=open&&open.btn===btn;closeOpen();if(same||!box)return;
    var B=nb(),t=btn.getAttribute('data-book');if(!B||!B.fill)return;
    var p=document.createElement('div');p.className='nb-panel';
    var host=box.parentElement,cs2=host&&getComputedStyle(host),grid=cs2&&cs2.display.indexOf('grid')>=0;
    (grid?rowEnd(box):box).insertAdjacentElement(grid?'afterend':'beforeend',p);
    if(!B.fill(p,t,FROM,FO)){p.remove();return;}
    btn.setAttribute('aria-expanded','true');open={btn:btn,panel:p};
    setTimeout(function(){var r=p.getBoundingClientRect();if(r.bottom>innerHeight)p.scrollIntoView({block:'nearest',behavior:'smooth'});},350);
  }
  document.addEventListener('click',function(e){
    var m=e.target.closest&&e.target.closest('.nb-more');
    if(m){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();expand(m);return;}
    var b=e.target.closest&&e.target.closest('.nb-info');if(!b)return;
    var B=nb(),t=b.getAttribute('data-book');if(!B||!t)return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    B.open(t,FROM);
  },true);
})();
