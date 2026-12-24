/* 테테(2026-12-24 운영자): 통나무를 깎아 만든 꼬마 나무 인형. 최근 7일에 읽은 날(어떤 책이든) 4일↑ dash 전력 질주(먼지) · 2~3일 run 가볍게 달리기 · 1일 walk 책을 안고 걷기 · 0일 read 앉아서 책 읽기.
 * 축 처지거나 우는 모습은 만들지 않음(아이도 엄마도 평가하지 않기). 그림 = c120/tete-*.webp(가로 16장) */
(function(){
var B=((document.currentScript||{}).src||'').replace(/tete\.js.*$/,'c120/tete-'),V='?v=20261224m';
var G={run:[180,291,0.3944,0.9264],dash:[243,297,0.5844,0.9178],walk:[139,273,0.4748,0.9472],read:[142,259,0.4789,0.8663],wave:[190,278,0.3895,0.9589],jump:[191,324,0.4764,0.9648],dance:[193,281,0.4767,0.9594],spin:[237,301,0.5063,0.9621],achoo:[190,280,0.5421,0.9592]}; // [한 장 폭, 높이, 발 닿는 곳 x, y]
function days(){ // 최근 7일(오늘 포함) 가운데 읽은 날 수
  var S={},n=new Date(),L=[],i,st=null;for(i=0;i<7;i++){var d=new Date(n.getFullYear(),n.getMonth(),n.getDate()-i);L.push(d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2));}
  try{st=JSON.parse(localStorage.getItem('naite_reads_v2')||'null');}catch(e){}
  ((st&&st.rows)||[]).forEach(function(r){if(L.indexOf(r.d)>=0)S[r.d]=1;});
  return {n:Object.keys(S).length,today:!!S[L[0]]};}
function mood(){var d=days(),n=d.n;
  return n>=4?{k:'dash',s:.52,n:n}:n>=2||d.today?{k:'run',s:.95,n:n}:n?{k:'walk',s:1.6,n:n}:{k:'read',s:4.4,n:0};} // 오늘 기록하면 쉬었더라도 바로 달림
function css(){if(css.on)return;css.on=1;var s=document.createElement('style');
  s.textContent='.tete{position:absolute;padding:0;border:0;background:none;pointer-events:none}.tete .tf{position:absolute;display:block;background-repeat:no-repeat;background-size:1600% 100%;animation:teteRun 1s steps(16) infinite}.tete::before{content:"";position:absolute;left:-.27em;right:-.27em;top:-.09em;height:.19em;border-radius:50%;background:rgba(74,40,10,.34);filter:blur(1.5px)}'+
    ''+
    '.tete .th{position:absolute;left:calc(var(--h)*-.36);top:calc(var(--h)*-.98);width:calc(var(--h)*.72);height:calc(var(--h)*1.06);padding:0;border:0;background:none;pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent}.tete .ts{position:absolute;bottom:calc(var(--h)*1.03);left:0;z-index:6;padding:8px 13px;border-radius:16px;background:#fff;color:#2B2A26;font:700 13px/1.4 "Noto Sans KR",sans-serif;letter-spacing:-.01em;white-space:nowrap;text-align:center;box-shadow:0 5px 16px rgba(60,40,10,.26);transform-origin:var(--ax) 100%;animation:teteSay .28s cubic-bezier(.3,1.6,.6,1) both}.tete .ts::after{content:"";position:absolute;left:var(--ax);top:100%;margin-left:-7px;border:7px solid transparent;border-top-color:#fff;border-bottom:0}.tete .ts.out{opacity:0;transition:opacity .25s}@keyframes teteSay{from{transform:scale(.6);opacity:0}}'+
    '@keyframes teteRun{from{background-position:0 0}to{background-position:106.6667% 0}}@media (prefers-reduced-motion:reduce){.tete .tf{animation-play-state:paused!important}}';document.head.appendChild(s);}
// h = 테테 키(px, 달리는 그림 기준). 놓는 자리(left·top)가 발 닿는 곳
function html(h,m,tap){css();warm();m=m||mood();var g=G[m.k],z=h/G.run[1],w=g[0]*z,H=g[1]*z;
  return '<span class="tete" style="width:0;height:0;font-size:'+h+'px;--h:'+h+'px"><span class="tf" style="left:'+(-w*g[2]).toFixed(1)+'px;top:'+(-H*g[3]).toFixed(1)+'px;width:'+w.toFixed(1)+'px;height:'+H.toFixed(1)+'px;background-image:url('+B+m.k+'.webp'+V+');--d:'+m.s+'s;animation-duration:'+m.s+'s"></span>'+(tap?'<button type="button" class="th" aria-label="테테 부르기"></button>':'')+'</span>';}
function say(m){m=m||mood();return m.n?'최근 7일 중 '+m.n+'일 읽었습니다':'다음 책을 펴고 있습니다';}
// 공유 그림(canvas)용: 지금 모습 한 장
var IM={};function load(m){m=m||mood();return IM[m.k]||(IM[m.k]=new Promise(function(ok){var x=new Image();x.onload=function(){ok(x);};x.onerror=function(){ok(null);};x.src=B+m.k+'.webp'+V;}));}
function draw(c,im,x,y,h,m){if(!im)return;m=m||mood();var g=G[m.k],z=h/G.run[1],f=m.k==='run'||m.k==='dash'?1:0;c.save();c.fillStyle='rgba(74,40,10,.30)';c.beginPath();c.ellipse(x,y,h*.27,h*.085,0,0,7);c.fill();c.drawImage(im,g[0]*f,0,g[0],g[1],x-g[0]*z*g[2],y-g[1]*z*g[3],g[0]*z,g[1]*z);c.restore();}
// 누르면 다섯 동작 가운데 하나를 하면서 한마디(2026-12-24 운영자). 아이를 평가하는 말은 쓰지 않음
var ACT={wave:1.6,jump:1.15,dance:1.7,spin:1.5,achoo:1.8};
var SAY={wave:['안녕! 나는 테테야.','또 왔네! 반가워.','무슨 책이든 좋아!','Hi! 나랑 책 읽을래?','여기야, 여기!'],
  jump:['야호! 새 책 냄새다.','Again! Again!','나 높이 뛰지?','신난다! 폴짝!'],
  dance:['책 읽으면 춤이 나와.','엉덩이가 저절로 흔들려.','Dance with me!','또각또각, 발소리 좋지?'],
  spin:['빙글빙글… 어지러워!','한 바퀴 돌면 기분이 좋아.','Look at me!','나무못이 간질간질해.'],
  achoo:['에, 에… 에취!','에취! 잎이 날아갈 뻔했어.','Achoo! 책 먼지인가 봐.','에취! 톱밥이 간지러워.']};
// 기록이 뜸하면(최근 7일 1일 이하, 오늘 기록 없음) 읽어 달라고 조름(2026-12-24 운영자). 한 번도 기록 안 한 사람에게는 안 함
var LOW={0:['책 좀 읽어줘…','심심해… 같이 책 읽자!','무슨 책이든 좋아!','한 권만 읽어 주면 달릴 수 있어!','나 달리고 싶어…'],1:['책 좀 읽어줘…','오늘 한 권 어때?','이 책 읽어 줄래?','한 권 더 읽으면 달릴 수 있어!']},lowN=0;
function low(){var d=days(),st=null;if(d.today||d.n>1)return null;try{st=JSON.parse(localStorage.getItem('naite_reads_v2')||'null');}catch(e){}return st&&st.rows&&st.rows.length?LOW[d.n]:null;}
var bag=[],used={},taps=0;
function next(){if(!bag.length){bag=Object.keys(ACT).filter(function(k){return taps||k!=='wave';});for(var i=bag.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),x=bag[i];bag[i]=bag[j];bag[j]=x;}if(!taps)bag.push('wave');}return bag.pop();} // 처음은 인사, 다음부터 섞어서
function line(k){var d=days(),X=[];
  if(taps===2)return d.n?'최근 7일에 '+d.n+'일 읽었어!':'같이 볼 책 골라 줘!';
  if(d.today&&(k==='jump'||k==='dance'))X.push('오늘도 책 읽었구나!');
  X=X.concat(SAY[k]);var n=used[k]=(used[k]||0)+1;return X[(n-1)%X.length];}
function put(t,k,s,once){var o=t.querySelector('.tf'),g=G[k],z=parseFloat(t.style.fontSize)/G.run[1],f=o.cloneNode(false),S=f.style;
  S.left=-g[0]*z*g[2]+'px';S.top=-g[1]*z*g[3]+'px';S.width=g[0]*z+'px';S.height=g[1]*z+'px';S.backgroundImage='url('+B+k+'.webp'+V+')';S.animationDuration=s+'s';S.animationIterationCount=once?1:'infinite';o.replaceWith(f);}
function talk(t,x){var o=t.querySelector('.ts');if(o)o.remove();var b=document.createElement('span');b.className='ts';b.setAttribute('role','status');b.textContent=x;b.style.animation='none';t.appendChild(b);
  var w=b.offsetWidth,X=t.getBoundingClientRect().left,l=Math.max(10-X,Math.min(-w/2,document.documentElement.clientWidth-10-w-X));b.style.left=l+'px';b.style.setProperty('--ax',Math.max(16,Math.min(w-16,-l))+'px');void b.offsetWidth;b.style.animation='';
  clearTimeout(t._s);t._s=setTimeout(function(){b.classList.add('out');setTimeout(function(){b.remove();},260);},3000);}
function play(t){if(!t)return;var n=t._n=(t._n||0)+1,q=low(),ask=q&&taps%2===0,k=ask?'wave':next();taps++;talk(t,ask?q[lowN++%q.length]:line(k));Object.keys(ACT).forEach(function(a){load({k:a});});
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  load({k:k}).then(function(im){if(!im||t._n!==n||!t.isConnected)return;put(t,k,ACT[k],1);clearTimeout(t._t);t._t=setTimeout(function(){if(t._n===n){var m=mood();put(t,m.k,m.s);}},ACT[k]*1000-15);});}
var wm;function warm(){if(!wm)wm=setTimeout(function(){load({k:'wave'});nudge();},3500);}
// 뜸할 때는 누르지 않아도 하루 한 번 먼저 말함: 테테가 화면에 보이고 다른 창에 가려지지 않았을 때
function nudge(){var K='naite_tete_said',iv=setInterval(function(){try{
  var n=new Date(),D=n.getFullYear()+'-'+(n.getMonth()+1)+'-'+n.getDate();if(localStorage.getItem(K)===D||taps){clearInterval(iv);return;}
  if(document.hidden||!low())return;var fe=window.frameElement;if(fe){var R=fe.getBoundingClientRect(),P=fe.ownerDocument,e=R.width&&P.elementFromPoint(R.left+R.width/2,Math.max(R.top,0)+140);if(e!==fe)return;}
  var L=document.querySelectorAll('.tete');for(var i=0;i<L.length;i++){var r=L[i].querySelector('.tf').getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(!r.width||r.top<110||r.bottom>innerHeight-70)continue;var h=document.elementFromPoint(x,y);if(!h||!(L[i].contains(h)||h.contains(L[i])))continue;
    localStorage.setItem(K,D);clearInterval(iv);play(L[i]);return;}}catch(x){clearInterval(iv);}},1200);}
 // 첫 인사 그림만 미리 받고, 나머지는 처음 누를 때
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.tete .th');if(!b)return;e.preventDefault();e.stopPropagation();play(b.parentNode);document.dispatchEvent(new CustomEvent('naite-tete'));},true);
window.NaiteTete={play:play,mood:mood,html:html,say:say,load:load,draw:draw};
})();
