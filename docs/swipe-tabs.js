/* 옆으로 밀어서 위 탭 넘기기(2026-12-02 운영자: 메뉴 안에 또 메뉴가 있으면 다 옆으로 밀어서 넘어가게).
 * 왼쪽으로 밀면 다음 탭, 오른쪽으로 밀면 이전 탭. 탭 버튼을 대신 눌러 줘서 원래 클릭 동작·KPI 이벤트가 그대로 남음.
 * 가로로 넘기는 줄·입력칸·영상에서 시작한 밀기, 위에 창이 열려 있을 때는 무시. 이번 달 책(app.html)은 따로 있음.
 * <script src="swipe-tabs.js" data-tabs="#rtab2" data-btn="button" data-on=".on" data-block=".scrim:not([hidden])"></script> */
(function(){
  var cs=document.currentScript;function at(n,d){return (cs&&cs.getAttribute(n))||d;}
  var TABS=at('data-tabs',''),BTN=at('data-btn','button'),ON=at('data-on','.on,[aria-selected="true"]'),BLOCK=at('data-block','');
  if(!TABS)return;
  var x0=0,y0=0,t0=0,ok=false;
  function hscroll(el){for(;el&&el!==document.body&&el!==document.documentElement;el=el.parentElement){
    if(el.scrollWidth>el.clientWidth+4){var o=getComputedStyle(el).overflowX;if(o==='auto'||o==='scroll')return true;}}return false;}
  document.addEventListener('touchstart',function(e){var t=e.touches[0];
    ok=e.touches.length===1&&!e.target.closest('input,textarea,select,iframe,video,[data-noswipe]')&&!hscroll(e.target);
    x0=t.clientX;y0=t.clientY;t0=Date.now();},{passive:true});
  document.addEventListener('touchend',function(e){
    if(!ok)return;ok=false;
    var t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;
    if(Date.now()-t0>700||Math.abs(dx)<70||Math.abs(dy)>Math.abs(dx)*0.6)return; // 짧고 분명한 가로 밀기만
    if(BLOCK&&document.querySelector(BLOCK))return;
    var box=document.querySelector(TABS);if(!box||!box.offsetParent)return;
    var bs=[].filter.call(box.querySelectorAll(BTN),function(b){return !b.hidden&&b.offsetParent;}),i=-1;
    bs.forEach(function(b,k){if(i<0&&b.matches(ON))i=k;});
    var j=dx<0?i+1:i-1;if(i<0||j<0||j>=bs.length)return;
    bs[j].click();
  },{passive:true});
})();
