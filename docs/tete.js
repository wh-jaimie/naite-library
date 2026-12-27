/* 테테(2026-12-24 운영자): 통나무를 깎아 만든 꼬마 나무 인형. 최근 7일에 읽은 날(어떤 책이든) 1~7일 = 7단계(아래 LV, 2026-12-28) · 0일 read 앉아서 책 읽기.
 * 2주 넘게 기록이 없으면 rest 기력이 없어 새싹이 처짐(2026-12-24 운영자). 우는 모습은 만들지 않음. 그림 = c120/tete-*.webp(가로 16장) */
(function(){
var B=((document.currentScript||{}).src||'').replace(/tete\.js.*$/,'c120/tete-'),V='?v=20261224t';
var G={run:[180,291,0.3944,0.9264],dash:[243,297,0.5844,0.9178],walk:[139,273,0.4748,0.9472],rest:[160,237,0.4562,0.8539],trip:[189,303,0.5026,0.9062],pop:[174,323,0.4195,0.9646],read:[142,259,0.4789,0.8663],wave:[190,278,0.3895,0.9589],jump:[191,324,0.4764,0.9648],dance:[193,281,0.4767,0.9594],spin:[237,301,0.5063,0.9621],achoo:[190,280,0.5421,0.9592]}; // [한 장 폭, 높이, 발 닿는 곳 x, y]
function days(){ // 최근 7일(오늘 포함) 가운데 읽은 날 수
  var S={},n=new Date(),L=[],i,st=null;for(i=0;i<7;i++){var d=new Date(n.getFullYear(),n.getMonth(),n.getDate()-i);L.push(d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2));}
  try{st=JSON.parse(localStorage.getItem('naite_reads_v2')||'null');}catch(e){}
  ((st&&st.rows)||[]).forEach(function(r){if(L.indexOf(r.d)>=0)S[r.d]=1;});
  var R=(st&&st.rows)||[],z=R.reduce(function(a,r){return r.d>a?r.d:a;},''),q=new Date(n.getFullYear(),n.getMonth(),n.getDate()-13),w=q.getFullYear()+'-'+('0'+(q.getMonth()+1)).slice(-2)+'-'+('0'+q.getDate()).slice(-2);
  return {n:Object.keys(S).length,today:!!S[L[0]],long:!!z&&z<w};} // long = 마지막 기록이 14일 전 이상(한 번도 기록 안 한 사람은 제외)
/* 7단계(2026-12-28 운영자: 최근 7일 기록으로 7단계, 속도만 말고 행동도 다르게). 읽은 날 1~7일 = 1~7단계.
 * k 그림 · s 한 바퀴 초 · bg 배경 흐름(1=그대로, 클수록 느리게) · id 혼자 하는 딴짓 · gap 딴짓 사이(ms) · fx 뒤에 따라오는 것 */
var LV=[null,
  {k:'walk',s:2.0,bg:1.35,id:['read','achoo','wave','read'],gap:9000,nm:'느릿느릿 산책'},
  {k:'walk',s:1.45,bg:1,id:['wave','achoo','jump'],gap:8000,nm:'콧노래 걷기',fx:'note'},
  {k:'run',s:1.15,bg:1.25,id:['jump','wave','achoo'],gap:7000,nm:'살살 뛰기'},
  {k:'run',s:.95,bg:1,id:['jump','jump','spin','wave'],gap:6000,nm:'통통 달리기'},
  {k:'run',s:.75,bg:.8,id:['dance','spin','jump','dance'],gap:5500,nm:'신나게 달리기',fx:'leaf'},
  {k:'dash',s:.6,bg:1.15,id:['spin','trip','pop','jump'],gap:5000,nm:'전력 질주'},
  {k:'dash',s:.48,bg:.85,id:['spin','jump','dance','pop'],gap:4000,nm:'바람처럼 질주',fx:'star'}];
function mood(){var d=days(),n=d.n,v=d.today&&n<3?3:n,L=LV[v]; // 오늘 기록하면 쉬었더라도 바로 달림(3단계부터)
  return L?{k:L.k,s:L.s,n:n,lv:v}:d.long?{k:'rest',s:5,n:0}:{k:'read',s:4.4,n:0};}
function css(){if(css.on)return;css.on=1;var s=document.createElement('style');
  s.textContent='.tete{position:absolute;padding:0;border:0;background:none;pointer-events:none}.tete .tf{position:absolute;display:block;background-repeat:no-repeat;background-size:1600% 100%;animation:teteRun 1s steps(16) infinite}.tete::before{content:"";position:absolute;left:-.27em;right:-.27em;top:-.09em;height:.19em;border-radius:50%;background:rgba(74,40,10,.34);filter:blur(1.5px)}'+
    // 배경(2026-12-24 운영자): 상태마다 다른 그림, 세 겹이 걸음 빠르기에 맞춰 흐름. 테테 바로 뒤에만 작게, 가장자리는 흐리게(운영자: 크게 X). 그림 = c120/scene-*.webp(720x148 세 겹)
    '.tsc{position:absolute;inset:0;overflow:hidden;-webkit-mask-image:radial-gradient(closest-side,#000 74%,transparent);mask-image:radial-gradient(closest-side,#000 74%,transparent);background:linear-gradient(var(--a),var(--b) 71%)}.tsc span{position:absolute;display:block}.tsc .l{left:0;top:0;bottom:0;width:calc(100% + 486px);background-repeat:repeat-x;background-size:486px 300px;animation:teteBg linear infinite;will-change:transform}.tsc .l2{background-position:0 -100px}.tsc .l3{background-position:0 -200px}@keyframes teteBg{to{transform:translate3d(-486px,0,0)}}.act .tsc .l{animation-play-state:paused}'+
    '.tsc .f{width:3px;height:3px;border-radius:50%;background:#FFE9A0;box-shadow:0 0 6px 2px rgba(255,214,110,.75);animation:teteFly 5s ease-in-out infinite alternate}@keyframes teteFly{0%{transform:translate(0,0);opacity:.15}40%{opacity:1}70%{opacity:.35}100%{transform:translate(14px,-12px);opacity:.95}}'+
    '.tsc .r{left:0;right:0;top:-64px;bottom:0;background:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'64\' height=\'64\' stroke=\'%23fff\' stroke-width=\'1.3\' stroke-linecap=\'round\' opacity=\'.8\'%3E%3Cpath d=\'M8 6v9M27 30v8M44 12v10M57 44v8M17 50v8M36 56v7\'/%3E%3C/svg%3E");-webkit-mask-image:linear-gradient(90deg,transparent 80px,#000 100px);mask-image:linear-gradient(90deg,transparent 80px,#000 100px);animation:teteRain .75s linear infinite}@keyframes teteRain{to{transform:translate3d(0,64px,0)}}@media (prefers-reduced-motion:reduce){.tsc span{animation:none!important}}'+
    '.tete .th{position:absolute;left:calc(var(--h)*-.36);top:calc(var(--h)*-.98);width:calc(var(--h)*.72);height:calc(var(--h)*1.06);padding:0;border:0;background:none;pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent}.tete .ts{position:absolute;bottom:calc(var(--h)*1.03);left:0;z-index:6;padding:8px 13px;border-radius:16px;background:#fff;color:#2B2A26;font:700 13px/1.4 "Noto Sans KR",sans-serif;letter-spacing:-.01em;white-space:pre;text-align:center;box-shadow:0 5px 16px rgba(60,40,10,.26);transform-origin:var(--ax) 100%;animation:teteSay .28s cubic-bezier(.3,1.6,.6,1) both}.tete .ts::after{content:"";position:absolute;left:var(--ax);top:100%;margin-left:-7px;border:7px solid transparent;border-top-color:#fff;border-bottom:0}.tete .ts.out{opacity:0;transition:opacity .25s}@keyframes teteSay{from{transform:scale(.6);opacity:0}}'+
    // 단계별로 뒤에 따라오는 것: 2 콧노래 음표 · 5 날리는 잎 · 7 반짝이. 동작 중(data-on)에는 숨김
    '.tete[data-fx]::after{position:absolute;pointer-events:none;line-height:1;animation:teteFx 1.5s ease-out infinite}.tete[data-on]::after{display:none}'+
    '.tete[data-fx=note]::after{content:"♪";left:calc(var(--h)*.16);top:calc(var(--h)*-1.08);color:#8A6AD0;font:700 calc(var(--h)*.2) sans-serif;--fx:translate(calc(var(--h)*.12),calc(var(--h)*-.22)) rotate(14deg);animation-duration:2.2s}'+
    '.tete[data-fx=leaf]::after{content:"";left:calc(var(--h)*-.42);top:calc(var(--h)*-.82);width:calc(var(--h)*.11);height:calc(var(--h)*.06);border-radius:0 100% 0 100%;background:#7CC46B;box-shadow:calc(var(--h)*-.16) calc(var(--h)*.2) 0 #A5D86A;--fx:translate(calc(var(--h)*-.34),calc(var(--h)*.3)) rotate(-160deg);animation-duration:1.3s}'+
    '.tete[data-fx=star]::after{content:"✦  ✧";white-space:pre;left:calc(var(--h)*-.7);top:calc(var(--h)*-.62);color:#FFC93C;font:700 calc(var(--h)*.17) sans-serif;text-shadow:0 0 6px rgba(255,201,60,.9);--fx:translate(calc(var(--h)*-.3),calc(var(--h)*-.08)) scale(.6);animation-duration:.9s}'+
    '@keyframes teteFx{0%{opacity:0;transform:none}25%{opacity:1}100%{opacity:0;transform:var(--fx)}}@media (prefers-reduced-motion:reduce){.tete[data-fx]::after{display:none}}'+
    '@keyframes teteIn{0%{transform:translateX(-170px)}100%{transform:none}}@keyframes teteRun{from{background-position:0 0}to{background-position:106.6667% 0}}@media (prefers-reduced-motion:reduce){.tete .tf{animation-play-state:paused!important}}';document.head.appendChild(s);}
var SC={dash:['#8FD3F2','#E9F8F4',3,11,42],run:['#CDEBDD','#F4FBE4',6.4,21,76],walk:['#FFC48A','#FFEBC8',21,66,210],read:['#27305F','#6A74B0'],rest:['#C3CEDD','#EEF3F2']}; // 하늘 위·아래 색, 땅·가운데·먼 곳이 한 번 도는 초
function scene(m){css();m=m||mood();var c=SC[m.k],h='',i,f=m.lv?LV[m.lv].bg:1;for(i=1;i<4;i++)h+='<span class="l l'+i+'" style="background-image:url('+B.replace('tete-','scene-')+m.k+'.webp'+V+');'+(c[2]?'animation-duration:'+(c[5-i]*f).toFixed(2)+'s':'animation:none')+'"></span>';
  if(m.k==='read')h+='<span class="f" style="left:66%;top:30%"></span><span class="f" style="left:16%;top:62%;animation-delay:-3.6s;animation-duration:5.8s"></span>';
  if(m.k==='rest')h+='<span class="r"></span>';
  return '<div class="tsc" data-k="'+m.k+'"'+(m.lv?' data-lv="'+m.lv+'"':'')+' aria-hidden="true" style="--a:'+c[0]+';--b:'+c[1]+'">'+h+'</div>';}
// h = 테테 키(px, 달리는 그림 기준). 놓는 자리(left·top)가 발 닿는 곳
function html(h,m,tap){css();warm();m=m||mood();var g=G[m.k],z=h/G.run[1],w=g[0]*z,H=g[1]*z;
  var L=m.lv&&LV[m.lv];return '<span class="tete"'+(L?' data-lv="'+m.lv+'"'+(L.fx?' data-fx="'+L.fx+'"':''):'')+' style="'+(tap&&arrives(m)?'animation:teteIn 1s cubic-bezier(.2,.7,.4,1) '+-(Date.now()-T0)+'ms both;':'')+'width:0;height:0;font-size:'+h+'px;--h:'+h+'px"><span class="tf" style="left:'+(-w*g[2]).toFixed(1)+'px;top:'+(-H*g[3]).toFixed(1)+'px;width:'+w.toFixed(1)+'px;height:'+H.toFixed(1)+'px;background-image:url('+B+m.k+'.webp'+V+');--d:'+m.s+'s;animation-duration:'+m.s+'s"></span>'+(tap?'<button type="button" class="th" aria-label="테테 부르기"></button>':'')+'</span>';}
function say(m){m=m||mood();return m.k==='rest'?'기운이 없습니다':m.n?'최근 7일 중 '+m.n+'일 읽었습니다':'다음 책을 펴고 있습니다';}
// 공유 그림(canvas)용: 지금 모습 한 장
var IM={};function share(){var m=mood();return m.k==='rest'?{k:'read',s:4.4,n:0}:m;} // 공유 그림에는 기운 없는 모습을 쓰지 않음
function load(m){m=m||share();return IM[m.k]||(IM[m.k]=new Promise(function(ok){var x=new Image();x.onload=function(){ok(x);};x.onerror=function(){ok(null);};x.src=B+m.k+'.webp'+V;}));}
function draw(c,im,x,y,h,m){if(!im)return;m=m||share();var g=G[m.k],z=h/G.run[1],f=m.k==='run'||m.k==='dash'?1:0;c.save();c.fillStyle='rgba(74,40,10,.30)';c.beginPath();c.ellipse(x,y,h*.27,h*.085,0,0,7);c.fill();c.drawImage(im,g[0]*f,0,g[0],g[1],x-g[0]*z*g[2],y-g[1]*z*g[3],g[0]*z,g[1]*z);c.restore();}
// 누르면 일곱 동작 가운데 하나를 하면서 한마디(2026-12-24 운영자). 아이를 평가하는 말은 쓰지 않음
var ACT={wave:1.6,jump:1.15,dance:1.7,spin:1.5,achoo:1.8,trip:2.4,pop:2};
var SAY={wave:['안녕! 나는 테테야.','또 왔네! 나 보고 싶었구나?','무슨 책이든 좋아! 먹는 거 말고.','Hi! 방금 나 영어 했다, 봤지?'],
  jump:['야호! 새 책 냄새다. 킁킁.','Again! …헉헉, 잠깐만.','나 방금 구름 만졌어.','폴짝! 높이 뛴 거 맞지?'],
  dance:['엉덩이가 저절로 흔들려. 말려 줘!','이 춤 이름은 통나무춤이야.','책 읽으면 춤이 나와. 왜지?','Dance with me! 발 조심해, 나 나무야.'],
  spin:['빙글빙글… 책이 두 권으로 보여!','돌았더니 나이테가 늘었어.','Look at me! …어, 나 어디 봐?','지구가 도는 거야. 난 가만히 있었어.'],
  achoo:['에, 에… 에취!\n톱밥 나왔다.','에취! 잎 날아갈 뻔했네.','Achoo! 책 먼지, 너 이리 와.','에취! 누가 내 얘기 하나 봐.'],
  trip:['꽈당! …아무도 못 봤지?','괜찮아. 엉덩이도 나무야.','Oops! 연습한 거야, 진짜야.','바닥이 나를 좋아하나 봐.'],
  pop:['앗, 머리가 빠졌다! …다시 꼈다.','생각을 너무 많이 했나 봐.','Surprise! 머리만 점프했어.','뚜껑 열린 거 아니야. 신난 거야.']};
// 상태별 대사(2026-12-24 운영자가 준 문장, 말투는 반말로)
var MY={dash:['잎 휘날리는 거 보여? 나 지금 신났어!','오늘 폼 미쳤어. 엄마 덕분이야.','운동화 끈 꽉 묶었어. 한 권 더 가볼까?'],
  run:['이 속도 딱 좋아. 무리하지 않고 오래 가.','나이테가 차곡차곡 쌓이는 중이야.','오늘도 한 겹에 조금 가까워졌어.'],
  walk:['천천히 가도 도착해. 그림책은 원래 음미하는 거야.','한 권만 읽어주면 내 속도 바로 붙어.','걱정 마. 내 잎은 아직 싱싱해.'],
  read:['나 쉬는 거야. 포기한 거 아니야.','물 한 잔 마셨어. 한 권이면 다시 출발해.','적게 읽은 달도 나이테야. 나 안 삐졌어.']},
  // 단계마다 하는 말(2026-12-28). 아이를 평가하는 말은 쓰지 않음
  MYL=[null,['오늘은 산책하는 날. 꽃 냄새 맡는 중이야.','천천히 걸으면 그림이 더 잘 보여.'],
  ['흥얼흥얼~ 걷는 것도 재밌어.','발걸음이 조금 가벼워졌어!'],
  ['어? 나 지금 뛰고 있네!','살살 뛰니까 바람이 시원해.'],
  ['통통! 발이 저절로 튀어.','통통 튀면서 가는 중이야. 재밌다!'],
  ['랄랄라~ 노래가 절로 나와.','잎이 날려! 나 잡아 봐라~'],
  ['전력 질주! 운동화에서 연기 나.','너무 빨라서 가끔 꽈당해. 괜찮아!'],
  ['나 지금 바람이야. 슝~','일주일 내내 책이랑 같이 달렸어!']],TICKLE='간지러워. 잎 떨어져 ㅋㅋ';
// 기록이 뜸하면(최근 7일 1일 이하, 오늘 기록 없음) 읽어 달라고 조름(2026-12-24 운영자). 한 번도 기록 안 한 사람에게는 안 함
var LOW={rest:['책 좀 읽어줘…',MY.read[0],'이러다 의자 되겠어…',MY.read[1],'한 권이면 벌떡 일어날게!',MY.read[2],'눈꺼풀이 통나무야…'],
  read:['책 좀 읽어줘…',MY.read[0],'심심해… 개미랑 세 번 인사했어.',MY.read[1],'나 이러다 뿌리내리겠어…',MY.read[2]],
  walk:['책 좀 읽어줘…',MY.walk[0],'이 책 읽어 줄래? 팔 아파.',MY.walk[1],'오늘 한 권 어때?',MY.walk[2]]},lowN=0;
function low(){var d=days(),st=null;if(d.today||d.n>1)return null;try{st=JSON.parse(localStorage.getItem('naite_reads_v2')||'null');}catch(e){}return st&&st.rows&&st.rows.length?LOW[mood().k]:null;}
var bag=[],used={},taps=0;
function next(){if(!bag.length){bag=Object.keys(ACT).filter(function(k){return taps||k!=='wave';});for(var i=bag.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),x=bag[i];bag[i]=bag[j];bag[j]=x;}if(!taps)bag.push('wave');}return bag.pop();} // 처음은 인사, 다음부터 섞어서
function line(k){var d=days(),X=[];
  if(taps===2)return d.n?'최근 7일에 '+d.n+'일 읽었어! 내가 다 셌어.':'같이 볼 책 골라 줘!';
  if(d.today&&!line.t&&(k==='jump'||k==='dance')){line.t=1;return '오늘도 책 읽었구나! 다 봤어.';}
  X=X.concat(SAY[k]);var n=used[k]=(used[k]||0)+1;return X[(n-1)%X.length];}
function put(t,k,s,once){var o=t.querySelector('.tf'),g=G[k],z=parseFloat(t.style.fontSize)/G.run[1],f=o.cloneNode(false),S=f.style;
  S.left=-g[0]*z*g[2]+'px';S.top=-g[1]*z*g[3]+'px';S.width=g[0]*z+'px';S.height=g[1]*z+'px';S.backgroundImage='url('+B+k+'.webp'+V+')';S.animationDuration=s+'s';S.animationIterationCount=once?1:'infinite';o.replaceWith(f);}
function talk(t,x){var o=t.querySelector('.ts');if(o)o.remove();var b=document.createElement('span');b.className='ts';b.setAttribute('role','status');b.textContent=x.length>17&&x.indexOf('\n')<0?x.replace(/([.!?…]) (?=\S)/g,'$1\n'):x;b.style.animation='none';if(mood().k==='rest')b.style.bottom='calc(var(--h)*.82)';t.appendChild(b);
  var w=b.offsetWidth,X=t.getBoundingClientRect().left,l=Math.max(10-X,Math.min(-w/2,document.documentElement.clientWidth-10-w-X));b.style.left=l+'px';b.style.setProperty('--ax',Math.max(16,Math.min(w-16,-l))+'px');void b.offsetWidth;b.style.animation='';
  clearTimeout(t._s);t._s=setTimeout(function(){b.classList.add('out');setTimeout(function(){b.remove();},260);},Math.max(3000,1500+x.length*95));}
// 동작 하나 하고 원래 걸음으로(누르기·등장·딴짓이 같이 씀)
var DUR=Object.assign({read:4.4},ACT);
function act(t,k){var A=t.closest('.tl'),n=t._n=(t._n||0)+1;if(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  load({k:k}).then(function(im){if(!im||t._n!==n||!t.isConnected)return;put(t,k,DUR[k],1);t.setAttribute('data-on','');if(A)A.classList.add('act');clearTimeout(t._t);t._t=setTimeout(function(){if(t._n===n){var m=mood();put(t,m.k,m.s);t.removeAttribute('data-on');if(A)A.classList.remove('act');}},DUR[k]*1000-15);});}
var myN=0,streak=0,last=0;
function play(t){if(!t)return;var N=Date.now(),mk=mood().k;streak=N-last<4000?streak+1:1;last=N;
  var tick=streak===5||(streak>5&&Math.random()<.2),q=low(); // 쉬지 않고 계속 누르면 가끔 간지러워함
  if(mk==='rest'){taps++;talk(t,tick?TICKLE:LOW.rest[lowN++%LOW.rest.length]);return;}
  var my=!tick&&taps%2===0&&(q||(taps>1&&MY[mk]&&mk!=='read')),k=tick?'dance':my?(q?'wave':['jump','dance','wave'][myN%3]):next();taps++;
  var mv=mood(),ml=(MYL[mv.lv]||[]).concat(MY[mk]||[]);talk(t,tick?TICKLE:my?(q?q[lowN++%q.length]:ml[myN++%ml.length]):line(k));Object.keys(ACT).forEach(function(a){load({k:a});});
  act(t,k);}
var wm;function warm(){if(!wm)wm=setTimeout(function(){load({k:'wave'});nudge();},3500);live();}
// 뜸할 때는 누르지 않아도 하루 한 번 먼저 말함: 테테가 화면에 보이고 다른 창에 가려지지 않았을 때
function said(){var n=new Date();return n.getFullYear()+'-'+(n.getMonth()+1)+'-'+n.getDate();}
function seen(){ // 지금 화면에 보이고 다른 창에 가려지지 않은 테테
  if(document.hidden)return null;var fe=window.frameElement;if(fe){var R=fe.getBoundingClientRect(),P=fe.ownerDocument,e=R.width&&P.elementFromPoint(R.left+R.width/2,Math.max(R.top,0)+140);if(e!==fe)return null;}
  var L=document.querySelectorAll('.tete');for(var i=0;i<L.length;i++){var r=L[i].querySelector('.tf').getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(!r.width||r.top<110||r.bottom>innerHeight-70)continue;var h=document.elementFromPoint(x,y);if(h&&(L[i].contains(h)||h.contains(L[i])))return L[i];}
  return null;}
function nudge(){var K='naite_tete_said',iv=setInterval(function(){try{
  var D=said();if(localStorage.getItem(K)===D||taps){clearInterval(iv);return;}
  var t=low()&&seen();if(t){localStorage.setItem(K,D);clearInterval(iv);play(t);}}catch(x){clearInterval(iv);}},1200);}
/* 혼자서도 놀기(2026-12-26 운영자: 들어갈 때마다 같은 자세로 뛰기만 하면 재미없음)
 * 1 들어올 때(앱 열기·20초 넘게 안 보이다 다시 보일 때)마다 다른 등장 2 보고 있으면 몇 초마다 딴짓. 기록에 따른 걸음은 그대로. 기운 없는 rest는 말만 함 */
var IN=[['wave',1,'또 왔네! 나 보고 싶었구나?'],['dance',0,'앗, 언제 왔어?\n나 춤 안 췄어.'],['jump',1,'왔다! 기다렸잖아.'],['pop',0,'깜짝이야!\n머리 빠질 뻔했네.'],['trip',1,'꽈당! …아무도 못 봤지?'],['read',0,'쉿, 지금 중요한 장면이야.'],['spin',1,'너무 빨리 왔나… 어지러워.'],['achoo',0,'에취! 누가 내 얘기 하나 봐.']]; // [동작, 달려서 들어오기, 한마디]
var IDLE=['achoo','jump','read','wave','spin','dance','pop','trip'],MUM={achoo:'에취!',read:'잠깐, 한 장만 읽고.',trip:'앗, 돌멩이.',pop:'어, 내 머리 어디 갔지?',dance:'룰루랄라~',jump:'폴짝!',spin:'빙그르르~',wave:'나 여기 있어!'};
var T0=0,inN=-1,ibag=[],lastAct='';
function pick(){if(inN<0){try{inN=(+localStorage.getItem('naite_tete_in')||0)%IN.length;localStorage.setItem('naite_tete_in',(inN+1)%IN.length);}catch(e){inN=Math.floor(Math.random()*IN.length);}}return IN[inN];}
function moves(m){return m.k==='dash'||m.k==='run'||m.k==='walk';}
function arrives(m){if(!T0)T0=Date.now();return Date.now()-T0<1000&&moves(m)&&!!pick()[1];} // 카드가 다시 그려져도 들어오던 자리에서 이어짐
function idle(){var v=mood().lv;if(ibag.lv!==v){ibag=[];ibag.lv=v;}if(!ibag.length){ibag=(v?LV[v].id:IDLE).slice();ibag.lv=v;for(var i=ibag.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),x=ibag[i];ibag[i]=ibag[j];ibag[j]=x;}if(ibag[ibag.length-1]===lastAct)ibag.unshift(ibag.pop());}return ibag.pop();}
function enter(t,again){var m=mood(),e=pick();inN=-1;
  if(m.k==='rest'){talk(t,LOW.rest[lowN++%LOW.rest.length]);return;}
  if(again&&moves(m)&&e[1]&&t.closest('.tl')){t.style.animation='none';void t.offsetWidth;t.style.animation='teteIn 1s cubic-bezier(.2,.7,.4,1) both';}
  setTimeout(function(){if(!t.isConnected||Date.now()-last<3000)return;lastAct=e[0];talk(t,days().n||low()||e[0]!=='wave'?e[2]:'안녕! 나는 테테야.');act(t,e[0]);},again&&e[1]?950:0);}
function live(){if(live.on)return;live.on=1;var vis=0,at=0,num=0;
  setInterval(function(){try{var N=Date.now(),t=seen();if(!t)return;var fresh=!vis||N-vis>20000,first=!vis;
    if(fresh&&first&&T0&&N-T0<1500)return; // 처음엔 카드가 몇 번 다시 그려지므로 자리 잡은 뒤에
    vis=N;if(fresh){num=0;at=N+6500+Math.random()*2500;if(low()&&!taps&&localStorage.getItem('naite_tete_said')!==said())return;enter(t,!first);return;} // 조르는 날은 조르기가 먼저
    if(N<at||mood().k==='rest')return;var gp=mood().lv?LV[mood().lv].gap:6000;at=N+(num>7?gp*2.5:gp)+Math.random()*4000;if(N-last<6000||t.querySelector('.ts'))return;
    var k=idle();if(k==='read'&&mood().k==='read')k='wave';num++;lastAct=k;act(t,k);if(num%2)talk(t,MUM[k]);}catch(x){}},400);}
 // 첫 인사 그림만 미리 받고, 나머지는 처음 누를 때
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.tete .th');if(!b)return;e.preventDefault();e.stopPropagation();play(b.parentNode);document.dispatchEvent(new CustomEvent('naite-tete'));},true);
window.NaiteTete={levels:LV,play:play,mood:mood,html:html,say:say,load:load,draw:draw,scene:scene};
})();
