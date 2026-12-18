// 나이테: 앱 안 브라우저(인스타·쓰레드·당근·카톡 등) 알아보기 + 기본 브라우저로 옮기기 (2026-12-18 운영자)
// 앱 안 브라우저에서 신청·기록하면 그 창 안에만 저장돼서, 나중에 크롬·사파리로 열면 안 보임 → 신청 전에 옮기게 함.
//   window.NaiteInApp = {kind, name, os, pwa, open(url, how), externalUrl(url)}
//   kind: kakao·instagram·threads·daangn·naver·band·facebook·line(이름으로 알아봄) / wv(안드로이드 다른 앱) / ios_app(아이폰 다른 앱) / ''(브라우저)
// <script src="inapp.js" data-page="이름">            : 알아보기 + 이번 탭에서 한 번 browser_kind 이벤트(브라우저 종류 집계)
// <script src="../inapp.js" data-page="이름" data-guard> : 위 + 앱 안이면 안내 바. 안드로이드는 열자마자 기본 브라우저로 한 번 옮겨 봄
(function(){
  var U="https://vvfqrewseibjdwcuscaz.supabase.co",K="sb_publishable_3fPCK8UtW4E8iyxfiCit6w_YJlqBxRi";
  var cs=document.currentScript,page=(cs&&cs.getAttribute('data-page'))||location.pathname;
  var u=navigator.userAgent||'';
  var ios=/iP(hone|ad|od)/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1),and=/Android/i.test(u);
  var pwa=false;try{pwa=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;}catch(e){}
  // 당근 UA 글자는 확인 안 됨(Daangn·Karrot·TOWNET 추정) → 못 알아봐도 아래 wv·ios_app으로 잡힘. browser_kind 이벤트의 ua로 확인
  var L=[['kakao',/KAKAOTALK/i,'카카오톡'],['instagram',/Instagram/i,'인스타그램'],['threads',/Barcelona/,'쓰레드'],['daangn',/Daangn|Karrot|TOWNET/i,'당근'],
    ['naver',/NAVER\(inapp/i,'네이버'],['band',/\bBAND\//,'밴드'],['facebook',/FBAN|FBAV/,'페이스북'],['line',/\bLine\//i,'라인']];
  var kind='',name='';
  for(var i=0;i<L.length;i++)if(L[i][1].test(u)){kind=L[i][0];name=L[i][2];break;}
  if(!kind&&!pwa){
    if(and&&/; wv\)/.test(u)){kind='wv';name='다른 앱';}
    else if(ios&&!/Safari\//.test(u)){kind='ios_app';name='다른 앱';} // 사파리·크롬(CriOS)·파이어폭스·네이버 웨일은 UA에 Safari/가 있음
  }
  if(!ios&&!and&&kind!=='kakao'){kind='';name='';} // PC는 건드리지 않음
  var os=ios?'ios':and?'android':'etc';

  function sid(){var s;try{s=localStorage.getItem('joy_sid');if(!s){s=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('joy_sid',s);}}catch(e){s='anon';}return s;}
  function noTrack(){try{return localStorage.getItem('naite_notrack')==='1';}catch(e){return false;}}
  function src(){try{return sessionStorage.getItem('naite_src')||'';}catch(e){return '';}}
  function ev(type,meta){if(noTrack())return;meta=meta||{};meta.page=page;meta.kind=kind||'browser';meta.os=os;var s=src();if(s)meta.src=s;
    try{fetch(U+'/rest/v1/events',{method:'POST',keepalive:true,headers:{apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json',Prefer:'return=minimal'},
      body:JSON.stringify({type:type,session_id:sid(),path:location.pathname,meta:meta})}).catch(function(){});}catch(e){}}

  function externalUrl(url){
    url=url||location.href;var rest=url.replace(/^https?:\/\//,'');
    if(kind==='kakao')return 'kakaotalk://web/openExternal?url='+encodeURIComponent(url);
    if(kind==='line')return url+(url.indexOf('?')<0?'?':'&')+'openExternalBrowser=1';
    if(and)return 'intent://'+rest+'#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url='+encodeURIComponent(url)+';end';
    if(ios)return 'x-safari-https://'+rest;
    return url;
  }
  // 기본 브라우저로 열기. 1.5초 뒤에도 이 화면이 그대로면(막힘) fallback(없으면 아무것도 안 함)
  function open(url,how,fallback){
    ev('inapp_open_try',{how:how||''});
    var t=setTimeout(function(){if(document.visibilityState==='visible'&&fallback)fallback();},1500);
    function off(){if(document.visibilityState==='hidden'){clearTimeout(t);document.removeEventListener('visibilitychange',off);}}
    document.addEventListener('visibilitychange',off);
    location.href=externalUrl(url);
  }
  window.NaiteInApp={kind:kind,name:name,os:os,pwa:pwa,open:open,externalUrl:externalUrl,ev:ev};

  // 브라우저 종류 집계: 탭(세션)마다 1번. ua는 당근 등 이름 확인용
  try{if(!sessionStorage.getItem('naite_brk')){sessionStorage.setItem('naite_brk','1');ev('browser_kind',{pwa:pwa?1:0,ua:u.slice(0,300)});}}catch(e){}

  if(!cs||!cs.hasAttribute('data-guard')||!kind)return;
  try{if(window.top!==window.self)return;}catch(e){return;}
  if(location.hash==='#preview'||/[?&]embed=/.test(location.search))return;

  var STAY='naite_inapp_stay',TRY='naite_inapp_try';
  function stayed(){try{return +localStorage.getItem(STAY)>Date.now();}catch(e){return false;}}
  function lsGet(k){try{return localStorage.getItem(k)||'';}catch(e){return '';}}
  // 이 창에 이미 기록이 있으면 자동으로 옮기지 않음(옮기면 빈 화면) → 안내 바에 이어보기 방법
  var bk=lsGet('naite_backup_name').trim(),rows=0;try{var j=JSON.parse(lsGet('naite_reads_v2')||'null');rows=j&&j.rows?j.rows.length:0;}catch(e){}
  var tried=false;try{tried=!!sessionStorage.getItem(TRY);}catch(e){}
  // 열자마자 옮기기는 외부 열기가 되는 게 알려진 앱만(카톡·라인 = 전용 주소, 안드로이드 인스타·쓰레드·페이스북·당근 = intent).
  // 당근은 2026-12-18 운영자 폰에서 '브라우저로 열기'가 잘 열림 확인 → 자동에 넣음. 당근 UA 글자를 아직 몰라서 이름 모르는 안드로이드 앱(wv)도 같이 자동
  // (막는 앱이면 오류 화면이 뜰 수 있음 → browser_kind ua로 당근 이름 확인되면 wv는 빼기)
  var AUTO=kind==='kakao'||kind==='line'||(and&&/^(instagram|threads|facebook|daangn|wv)$/.test(kind));
  if(AUTO&&!stayed()&&!tried&&!bk&&!rows){
    try{sessionStorage.setItem(TRY,'1');}catch(e){}
    open(location.href,'auto');
  }

  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  var BR=ios?'Safari':'크롬·삼성 인터넷',BTN=ios?'Safari로 열기':'브라우저로 열기';
  function bar(){
    if(stayed()||document.getElementById('inappBar'))return;
    var st=document.createElement('style');
    st.textContent='#inappBar{position:fixed;left:0;right:0;top:0;z-index:2147483000;background:#FFFDF8;border-bottom:1.5px solid #E6C79C;box-shadow:0 4px 14px rgba(0,0,0,.12);padding:calc(12px + env(safe-area-inset-top)) 16px 12px;font:14px/1.55 "Noto Sans KR",sans-serif;color:#3B2A1A}'+
      '#inappBar b{color:#7A4520}#inappBar p{margin:0 0 4px}#inappBar .s{font-size:12.5px;color:#6A6C60}'+
      '#inappBar .a{display:flex;gap:8px;margin-top:10px}#inappBar button{font:inherit;font-weight:800;border-radius:999px;padding:9px 14px;cursor:pointer;border:1.5px solid #245648;background:#fff;color:#245648}'+
      '#inappBar button.p{background:#245648;color:#fff;flex:1}#inappBar button.x{border:0;background:none;color:#6A6C60;font-weight:700;text-decoration:underline;padding:9px 4px}';
    document.head.appendChild(st);
    var how=ios?'오른쪽 위 <b>⋯</b> 또는 공유 버튼 → <b>Safari로 열기</b>(외부 브라우저로 열기)를 누르세요.':'오른쪽 위 <b>⋮</b> → <b>다른 브라우저로 열기</b>를 누르세요.';
    var note=bk?'이 창의 기록은 '+BR+'에서 <b>이어보기</b>에 닉네임 <b>'+esc(bk)+'</b>과 숫자 4자리를 넣으면 그대로 옵니다.'
      :rows?'옮기기 전에 맨 위 닉네임 → <b>기록 백업</b>을 먼저 만드세요. 백업이 없으면 이 창의 기록은 '+BR+'에서 보이지 않습니다.'
      :'신청과 기록은 '+BR+'에서 하세요. 여기서 하면 '+BR+'에서는 보이지 않습니다.';
    var d=document.createElement('div');d.id='inappBar';d.setAttribute('role','dialog');d.setAttribute('aria-label','브라우저로 열기 안내');
    d.innerHTML='<p><b>'+esc(name)+' 안에서 열려 있습니다.</b></p><p>'+note+'</p><p class="s">'+how+'</p>'+
      '<div class="a"><button type="button" class="p" data-ia="go">'+BTN+'</button><button type="button" data-ia="copy">주소 복사</button><button type="button" class="x" data-ia="stay">여기서 계속</button></div>';
    document.body.appendChild(d);
    ev('inapp_bar_show',{has:bk?'backup':rows?'rows':''});
    d.addEventListener('click',function(e){var b=e.target.closest('[data-ia]');if(!b)return;var a=b.getAttribute('data-ia');
      if(a==='go')open(location.href,'bar',function(){b.textContent='안 열리면 위 방법으로 여세요';});
      else if(a==='copy'){copy(location.href);b.textContent='복사했습니다';ev('inapp_copy',{});}
      else if(a==='stay'){try{localStorage.setItem(STAY,String(Date.now()+864e5));}catch(x){}d.remove();ev('inapp_stay',{});}
    });
  }
  function copy(t){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(old);return;}}catch(e){}old();
    function old(){try{var x=document.createElement('textarea');x.value=t;x.setAttribute('readonly','');x.style.position='fixed';x.style.opacity='0';document.body.appendChild(x);x.select();document.execCommand('copy');x.remove();}catch(e){}}}
  function show(){if(document.body)bar();else document.addEventListener('DOMContentLoaded',bar);}
  // 안드로이드 자동 옮기기를 했으면 1.5초 기다렸다가(옮겨졌으면 이 창은 뒤로 감) 안내 바
  if(AUTO&&tried===false)setTimeout(show,1600);else show();
})();
