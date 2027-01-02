/* 나이테 앱 설치 순서 그림(2027-01-03): 설치 방법 페이지(install.html)와 앱 안 설치 창(reading-log.js install)이 같이 씀
 * 아이폰 순서는 애플 안내 기준(support.apple.com/ko-kr/guide/iphone/iphea86e5236): iOS 27 = 페이지 메뉴 → 공유, iOS 26 = 더 보기(⋯) → 공유, 그 전·사파리 탭 설정이 하단·상단이면 공유 버튼이 바로 보임
 *   NaiteSteps.iosVer()        사파리 버전(숫자). 모르면 0. 크롬 등 다른 브라우저는 -1
 *   NaiteSteps.ios(v)          [[제목, 그림 html], ...]  공유 → 홈 화면에 추가 → 추가
 *   NaiteSteps.list(arr, n)    번호 목록 html(n번부터)
 *   NaiteSteps.icon(이름)      menu·dots·share */
(function(){
  function sv(p){return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';}
  var I={menu:sv('<path d="M4 7h16M4 12h16M4 17h11"/>'),
    dots:sv('<g fill="currentColor"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></g>'),
    share:sv('<path d="M12 15V3.5M8 7l4-3.8L16 7"/><path d="M8 10.5H6v10h12v-10h-2"/>'),
    add:sv('<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/>')};
  var CSS='.ist{list-style:none;margin:0;padding:0}.ist>li{display:grid;grid-template-columns:28px minmax(0,1fr);gap:0 12px;padding:14px 0;border-bottom:1px solid #E2E5DA}.ist>li:last-child{border-bottom:0}'+
    '.ist .n{width:28px;height:28px;border-radius:50%;background:#E4EEE7;color:#245648;font-size:14px;font-weight:800;display:grid;place-items:center}'+
    '.ist .t{display:block;font-size:15.5px;font-weight:700;line-height:28px;color:#23291F}.ist p{margin:0;font-size:14px;line-height:1.55;color:#545C4B}'+
    '.ist-r{display:flex;align-items:center;gap:8px;margin:8px 4px 2px;font-size:14px;color:#23291F}'+
    '.ist-k{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:#fff;border:1.5px solid #B87343;box-shadow:0 0 0 4px #F3E7DA}'+
    '.ist-b{flex:1;min-width:0;min-height:44px;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:10px;background:#fff;border:1.5px solid #B87343;box-shadow:0 0 0 4px #F3E7DA;font-weight:600}.ist-b svg{margin-left:auto;flex:none}'+
    '.ist-g{margin-left:auto;flex:none;position:relative;width:46px;height:28px;border-radius:99px;background:#34A853}.ist-g:after{content:"";position:absolute;right:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff}'+
    '.ist-a{flex:none;min-height:36px;display:flex;align-items:center;padding:0 14px;border-radius:999px;background:#2C6FDB;color:#fff;font-weight:700}';
  function css(){if(document.getElementById('ist-css'))return;var s=document.createElement('style');s.id='ist-css';s.textContent=CSS;document.head.appendChild(s);}
  function iosVer(){var u=navigator.userAgent||'';if(/CriOS|FxiOS|EdgiOS|Whale|OPiOS/.test(u))return -1;var m=u.match(/Version\/(\d+)/);return m?+m[1]:0;}
  function pic(label,h){return '<div class="ist-r" role="img" aria-label="'+label+'">'+h+'</div>';}
  var key=function(n){return '<span class="ist-k">'+I[n]+'</span>';},box=function(t,x){return '<span class="ist-b">'+t+(x||'')+'</span>';};
  function ios(v){
    var two=v===0||v>=26,ic=v===26?'dots':'menu',a;
    if(two)a=[v===26?'주소창 옆 이 버튼을 누르고 공유':'사파리에서 이 버튼을 누르고 공유',pic((v===26?'점 세 개':'줄 세 개')+' 버튼 다음에 공유',key(ic)+'<span>→</span>'+box('공유',I.share))];
    else a=[v<0?'주소창의 공유 버튼을 누르세요':'화면 아래 공유 버튼을 누르세요',pic('네모에서 화살표가 위로 나온 공유 버튼',key('share')+'<span>네모에서 화살표가 나온 모양</span>')];
    return [a,['목록을 내려 홈 화면에 추가를 누르세요',pic('홈 화면에 추가',box('홈 화면에 추가',I.add))],
      two?['켜진 채로 추가를 누르세요',pic('웹 앱으로 열기를 켠 채로 추가',box('웹 앱으로 열기','<span class="ist-g"></span>')+'<span class="ist-a">추가</span>')]
        :['오른쪽 위 추가를 누르세요',pic('추가','<span class="ist-a">추가</span>')]];
  }
  function list(arr,n){css();n=n||1;return '<ol class="ist">'+arr.map(function(x,i){return '<li><span class="n">'+(n+i)+'</span><div><b class="t">'+x[0]+'</b>'+x[1]+'</div></li>';}).join('')+'</ol>';}
  window.NaiteSteps={iosVer:iosVer,ios:ios,list:list,css:css,icon:function(n){return I[n]||'';}};
})();
