/* 테테(2026-12-24 운영자): 나이테 나무에 사는 꼬마 나무. 최근 7일에 읽은 날이 많으면 신나게 달리고, 뜸하면 걷다가, 기록이 없으면 앉아서 책을 읽음.
 * 축 처지거나 우는 모습은 만들지 않음(아이도 엄마도 평가하지 않기). 그림 = c120/tete-*.webp(가로 16장) */
(function(){
var B=((document.currentScript||{}).src||'').replace(/tete\.js.*$/,'c120/tete-'),V='?v=20261224i';
var G={run:[151,318,0.5563,0.9428],walk:[151,295,0.5099,0.9587],read:[160,274,0.5687,0.9096]}; // [한 장 폭, 높이, 발 닿는 곳 x, y]
function days(){ // 최근 7일(오늘 포함) 가운데 읽은 날 수
  var S={},n=new Date(),L=[],i,st=null;for(i=0;i<7;i++){var d=new Date(n.getFullYear(),n.getMonth(),n.getDate()-i);L.push(d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2));}
  try{st=JSON.parse(localStorage.getItem('naite_reads_v2')||'null');}catch(e){}
  ((st&&st.rows)||[]).forEach(function(r){if(L.indexOf(r.d)>=0)S[r.d]=1;});
  return {n:Object.keys(S).length,today:!!S[L[0]]};}
function mood(){var d=days(),n=d.n;
  return n>=4?{k:'run',s:.62,n:n}:n>=2||d.today?{k:'run',s:.9,n:n}:n?{k:'walk',s:1.2,n:n}:{k:'read',s:4.4,n:0};} // 오늘 기록하면 쉬었더라도 바로 달림
function css(){if(css.on)return;css.on=1;var s=document.createElement('style');
  s.textContent='.tete{position:absolute;padding:0;border:0;background:none;pointer-events:none}.tete .tf{position:absolute;display:block;background-repeat:no-repeat;background-size:1600% 100%;animation:teteRun 1s steps(16) infinite}.tete::before{content:"";position:absolute;left:-.27em;right:-.27em;top:-.09em;height:.19em;border-radius:50%;background:rgba(74,40,10,.34);filter:blur(1.5px)}'+
    '@keyframes teteRun{from{background-position:0 0}to{background-position:106.6667% 0}}@media (prefers-reduced-motion:reduce){.tete .tf{animation-play-state:paused!important}}';document.head.appendChild(s);}
// h = 테테 키(px, 달리는 그림 기준). 놓는 자리(left·top)가 발 닿는 곳
function html(h,m){css();m=m||mood();var g=G[m.k],z=h/G.run[1],w=g[0]*z,H=g[1]*z;
  return '<span class="tete" aria-hidden="true" style="width:0;height:0;font-size:'+h+'px"><span class="tf" style="left:'+(-w*g[2]).toFixed(1)+'px;top:'+(-H*g[3]).toFixed(1)+'px;width:'+w.toFixed(1)+'px;height:'+H.toFixed(1)+'px;background-image:url('+B+m.k+'.webp'+V+');--d:'+m.s+'s;animation-duration:'+m.s+'s"></span></span>';}
function say(m){m=m||mood();return m.n?'최근 7일 중 '+m.n+'일 읽었습니다':'다음 책을 펴고 있습니다';}
// 공유 그림(canvas)용: 지금 모습 한 장
var IM={};function load(m){m=m||mood();return IM[m.k]||(IM[m.k]=new Promise(function(ok){var x=new Image();x.onload=function(){ok(x);};x.onerror=function(){ok(null);};x.src=B+m.k+'.webp'+V;}));}
function draw(c,im,x,y,h,m){if(!im)return;m=m||mood();var g=G[m.k],z=h/G.run[1],f=m.k==='run'?1:0;c.save();c.fillStyle='rgba(74,40,10,.30)';c.beginPath();c.ellipse(x,y,h*.27,h*.085,0,0,7);c.fill();c.drawImage(im,g[0]*f,0,g[0],g[1],x-g[0]*z*g[2],y-g[1]*z*g[3],g[0]*z,g[1]*z);c.restore();}
window.NaiteTete={mood:mood,html:html,say:say,load:load,draw:draw};
})();
