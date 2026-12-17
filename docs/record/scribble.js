/* ✏️ 끄적북 무료 샘플(2026-12-17): 이번 달 책 첫 화면 칸 + 책 화면 버튼이 같은 창을 연다.
   앱 안에서는 앱의 아래에서 올라오는 창(NaiteSheet)을 쓰고, 앱 밖 단독 페이지에서는 이 스크립트의 창을 쓴다. */
(function(){
var U='https://vvfqrewseibjdwcuscaz.supabase.co',K='sb_publishable_3fPCK8UtW4E8iyxfiCit6w_YJlqBxRi';
var LEAD='읽은 그림책으로 끄적끄적 놀다 보면 파닉스, 사이트워드, 수학까지 배워요';
var BOOKS=[{id:'pipposy',key:'pipandposy',name:'Pip and Posy'},{id:'olivia',key:'oliviahelps',name:'Olivia'}]; // 1월 판매 때 sale:{url} 를 넣으면 같은 자리에 구매 버튼
var STAGE=[['1','🌱','새싹','보고, 색칠하고, 붙이기'],['2','🌿','줄기','짧은 단어 읽기 시작'],['3','🌳','나무','문장 읽고 한 줄 쓰기']];
var PAGES={1:[1,2,3,6],2:[1,2,4,6],3:[1,2,4,6]},FAN=['pipposy_1_3','olivia_1_6','pipposy_1_2'];
var VOTE=[[1,'살 것 같아요'],[2,'샘플 써 보고 정할래요'],[3,'안 살 것 같아요']];
var GOT_KEY='naite_scr_got';
var SCR_ROWS=[['연필 잡기','선 따라 긋기, 길 따라가기','그림 반쪽 그려 완성하기','책 속 문장 따라 쓰기'],['파닉스','첫소리 3개 (s, t, p)','짧은 단어 (bed, pig)','긴소리 (tree, snow, pie)'],
  ['사이트워드 5개','찾아서 색칠, 따라 쓰기','따라 쓰고 혼자 쓰기, 단어 길 찾기','혼자 쓰기, 문장 읽고 그림 고르기'],['단어','그림자 짝 찾기','단어 쓰기, 메모리 카드','빈칸에 넣어 문장 완성'],
  ['수학','1~5 세기, 크고 작은 것·더 많은 것','패턴, 숫자 쓰기, 5 만들기','더하기·빼기, 시계, 그래프'],['독후활동','책에서 본 것 찾기','그림 3장 순서대로 붙이기','이야기 순서 1~6 쓰기'],
  ['그리기','트리 꾸미기','장면 상상해서 그리기','그리고 한 줄 쓰기'],['만들기','스티커 붙이기','세워지는 트리, 종이 고리','소리 카드, 미니북 접기']];
function detail(){return ''+
  '<ul class="scl"><li><b>🌱 새싹</b> 보고, 색칠하고, 붙이기<small>아직 글자를 모르거나 이제 관심이 생긴 아이</small></li><li><b>🌿 줄기</b> 짧은 단어 읽기 시작<small>알파벳 소리를 알고 짧은 단어를 읽어 보려는 아이</small></li><li><b>🌳 나무</b> 문장 읽고 한 줄 쓰기<small>짧은 단어를 읽고 문장에 도전하는 아이</small></li></ul>'+
  '<details class="scd"><summary>단계별로 자세히 보기</summary>'+SCR_ROWS.map(function(r){return '<div class="scr3"><b>'+e(r[0])+'</b><span>🌱 '+e(r[1])+'</span><span>🌿 '+e(r[2])+'</span><span>🌳 '+e(r[3])+'</span></div>';}).join('')+
  '<p class="scn"><b>책에서 나온 내용.</b> 사이트워드는 그 책에 실제로 나오는 단어만 씁니다. 수학과 만들기도 책 장면에서 가져옵니다. Pip and Posy에서는 핍이 먹은 간식 수를 빼기로 셉니다.</p>'+
  '<p class="scn"><b>책마다 다른 소리와 단어.</b> 여러 권을 하면 겹치지 않고 쌓이고, 한 권만 사도 그 안에서 끝납니다.</p>'+
  '<p class="scn"><b>부담 줄이기.</b> 점수와 나이·레벨 표시가 없고, 말하기 쪽도 없습니다. 글쓰기는 나무에서만 짧게 합니다.</p></details>';}

var base=(function(){try{var s=document.currentScript&&document.currentScript.src;if(s)return s.replace(/[^\/]*(\?.*)?$/,'');}catch(x){}return '';})();
var COV={},SEL='',FROM='',SV=null,SVOK=false,ASK=null,ASKFROM='',root=null,native=false,host=null;
var ANS_KEY='naite_scr_ans',SVOK_G=false,probed=false;
function ans(){try{return localStorage.getItem(ANS_KEY)==='1';}catch(x){return false;}}
function setAns(){try{localStorage.setItem(ANS_KEY,'1');}catch(x){}}
function e(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function bkey(t){return String(t||'').toLowerCase().replace(/[^a-z0-9]/g,'');}
function rpc(fn,b){return fetch(U+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json'},body:JSON.stringify(b||{})}).then(function(r){return r.ok?r.json():Promise.reject(r.status);});}
function ev(type,meta){try{if(localStorage.getItem('naite_notrack')==='1')return;var sid=localStorage.getItem('joy_sid');if(!sid){sid=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('joy_sid',sid);}
  meta=meta||{};meta.page='scribble';meta.from=FROM;
  fetch(U+'/rest/v1/events',{method:'POST',keepalive:true,headers:{apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({type:type,session_id:sid,path:location.pathname,meta:meta})}).catch(function(){});}catch(x){}}
function reader(){try{var r=localStorage.getItem('naite_reader');return r&&r.length>=16?r:'';}catch(x){return '';}}
function got(){try{return localStorage.getItem(GOT_KEY)==='1';}catch(x){return false;}}
function bookOf(id){return BOOKS.filter(function(b){return b.id===id;})[0]||BOOKS[0];}
var CSS=""+
".skc{display:flex;align-items:center;gap:12px;width:100%;margin-top:8px;padding:8px 12px 8px 10px;background:#FFF6E3;border:1px solid #EBD3A4;border-radius:12px;font:inherit;text-align:left;color:var(--ink);overflow:hidden;height:72px;cursor:pointer}"+
".skc .fan{position:relative;flex:none;width:92px;height:72px}.skc .fan img{position:absolute;width:46px;border:1px solid #E3D8C2;border-radius:4px;background:#fff;box-shadow:0 2px 5px rgba(80,60,20,.16);top:8px}"+
".skc .fan img:nth-child(1){left:0;transform:rotate(-7deg);top:11px}.skc .fan img:nth-child(2){left:44px;transform:rotate(7deg);top:11px}.skc .fan img:nth-child(3){left:22px}"+
".skc .tx{flex:1;min-width:0}.skc b{display:block;font-size:15px;line-height:1.35}.skc small{display:block;font-size:13px;color:var(--ink-soft);line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"+
".skc i{flex:none;font-style:normal;font-size:13px;font-weight:800;color:#fff;background:var(--pine);border-radius:99px;padding:6px 12px}"+
".skc.got{height:auto;gap:9px;margin-top:12px;background:var(--surface);border-color:var(--line);padding:9px 11px;font-size:13px}.skc.got .tx{font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.skc.got i{background:var(--pine-soft);color:var(--pine);padding:3px 10px;font-size:12.5px}"+
".sk{position:relative}.sk h3{margin:0 40px 6px 0;font-size:19px;font-family:var(--serif)}.sk .ld{word-break:keep-all;margin:0 0 2px;font-size:15.5px;font-weight:800;line-height:1.5}.sk .sb{margin:0 0 12px;font-size:14px;color:var(--ink-soft)}"+
".sk .x{position:absolute;top:-4px;right:-6px;width:40px;height:40px;border:0;background:none;font-size:24px;color:var(--ink-soft);cursor:pointer}"+
".sk .bk{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}.sk .bk button{display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:12px;padding:6px 8px;background:var(--surface);font:inherit;font-size:13.5px;font-weight:700;color:var(--ink-soft);cursor:pointer;min-height:48px}"+
".sk .bk img{width:34px;height:40px;object-fit:cover;border-radius:4px}.sk .bk .on{border:2px solid var(--pine);background:var(--pine-soft);color:var(--pine)}"+
".sk .st{border:1px solid var(--line);border-radius:14px;padding:10px 12px 12px;margin-bottom:10px}.sk .hd{display:flex;align-items:center;gap:8px;margin-bottom:8px}.sk .hd div{flex:1;min-width:0}.sk .hd b{font-size:15px;display:block;line-height:1.35}.sk .hd small{font-size:13px;color:var(--ink-soft);display:block;line-height:1.35}"+
".sk .hd a{flex:none;font-size:13px;font-weight:800;color:#fff;background:var(--pine);border-radius:99px;padding:8px 13px;text-decoration:none}"+
".sk .pg{display:flex;gap:8px;margin-right:-12px;overflow-x:auto;padding-bottom:2px}.sk .pg img{width:84px;flex:none;border:1px solid var(--line);border-radius:6px;background:#fff}"+
".sk .buy{display:flex;justify-content:center;align-items:center;min-height:40px;margin-bottom:10px;border-radius:999px;border:1px solid var(--pine);color:var(--pine);font-weight:800;text-decoration:none}"+
".sk .scl{list-style:none;margin:0 0 8px;padding:0;display:flex;flex-direction:column;gap:6px}.sk .scl li{font-size:14px}.sk .scl small{display:block;font-size:12.5px;color:var(--ink-soft)}"+
".sk .scd{margin:0 0 10px}.sk .scd summary{font-size:14px;font-weight:800;color:var(--pine);cursor:pointer;min-height:36px;display:flex;align-items:center}"+
".sk .scr3{padding:8px 0;border-top:1px solid var(--line);font-size:12.5px;display:flex;flex-direction:column;gap:2px}.sk .scr3 b{font-size:14px}.sk .scn{font-size:12.5px;color:var(--ink-soft);margin:8px 0 0}.sk .scn b{color:var(--ink)}"+
".sk .scv{margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}.sk .scv .q{font-size:14px;font-weight:800;margin:0 0 8px}.sk .scv .opt{display:flex;flex-direction:column;gap:8px}"+
".sk .scv button{display:flex;align-items:center;min-height:40px;width:100%;padding:0 14px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;font-size:14px;font-weight:600;cursor:pointer;text-align:left}.sk .scv button.on{border-color:var(--pine);background:var(--pine-soft);color:var(--pine);font-weight:800}.sk .scv .ok{font-size:12.5px;color:var(--ink-soft);margin:8px 0 0}"+
".sk .pg[hidden]{display:none}.sk .st.ask{border-color:#EBD3A4;background:#FFF6E3}.sk .st.ask .scv{margin:0;padding:0;border:0}.sk .st.ask .scv .q{font-size:16px;margin:2px 0 10px}.sk .st.ask .scv .q small{display:block;font-size:13px;font-weight:500;color:var(--ink-soft);margin-bottom:2px}.sk .st.ask .scv button{min-height:44px;font-size:15px}.sk .st.ask .hd a{background:transparent;color:var(--pine);border:1px solid var(--pine)}"+
".skov{position:fixed;inset:0;z-index:80;background:rgba(20,26,18,.5);display:flex;align-items:flex-end;justify-content:center}.skov .skbox{width:100%;max-width:480px;max-height:88vh;overflow-y:auto;background:var(--surface,#FCFCF8);border-radius:22px 22px 0 0;padding:20px 20px calc(24px + env(safe-area-inset-bottom,0px))}";
function css(doc){if(doc.getElementById('skcss'))return;var s=doc.createElement('style');s.id='skcss';s.textContent=CSS;doc.head.appendChild(s);}
function pimg(n){return base+'scribble/p/'+n+'.png';}
function body(){var b=bookOf(SEL);
  var h='<div class="sk"><button type="button" class="x" data-sk-close aria-label="닫기">×</button><h3>✏️ 끄적북 무료 샘플</h3><p class="ld">'+LEAD+'</p><p class="sb">단계마다 15쪽</p>'+
    '<div class="bk">'+BOOKS.map(function(x){var c=COV[x.id];return '<button type="button" data-skb="'+x.id+'"'+(x.id===SEL?' class="on"':'')+'>'+(c?'<img src="'+e(c)+'" alt="">':'')+e(x.name)+'</button>';}).join('')+'</div>';
  STAGE.forEach(function(t){h+='<div class="st" data-st="'+t[0]+'"><div class="hd"><div><b>'+t[1]+' '+t[2]+'</b><small>'+t[3]+'</small></div><a href="'+base+'scribble/'+b.id+'_'+t[0]+'.pdf" target="_blank" rel="noopener" data-scr="'+b.id+':'+t[0]+'">PDF 받기</a></div><div class="pg">'+
    PAGES[t[0]].map(function(i){return '<img loading="lazy" alt="" src="'+pimg(b.id+'_'+t[0]+'_'+i)+'">';}).join('')+'</div>'+(ASK===t[0]?voteHtml('',true):'')+'</div>';});
  if(b.sale)h+='<a class="buy" href="'+e(b.sale.url)+'" target="_blank" rel="noopener" data-scr-buy="'+b.id+'">끄적북 구매하기</a>';
  h+='<details class="scd"><summary>단계별로 자세히 보기</summary>'+detail().replace(/<details class="scd"><summary>[^<]*<\/summary>/,'').replace(/<\/details>$/,'')+'</details>';
  h+=voteHtml('bottom',false)+'</div>';
  return h;}
function voteHtml(id,inplace){return '<div class="scv'+(inplace?' inp':'')+'"'+(id?' id="skv"':'')+' hidden>'+(inplace?'':'')+'<p class="q">'+(inplace?'<small>샘플을 받으셨습니다. 하나만 알려 주세요</small>':'')+'1월 책 끄적북이 단계별 1,000원이면?</p><div class="opt">'+VOTE.map(function(o){return '<button type="button" data-scv="'+o[0]+'">'+e(o[1])+'</button>';}).join('')+'</div>'+(inplace?'':'<p class="ok" id="skok"></p>')+'</div>';}
function q(sel){return root?root.querySelector(sel):null;}
function paintVote(){var all=root?root.querySelectorAll('.scv'):[];if(!all.length)return;
  [].forEach.call(all,function(v){[].forEach.call(v.querySelectorAll('[data-scv]'),function(b){b.classList.toggle('on',+b.dataset.scv===SV);});});
  var bt=q('#skv');if(bt)bt.hidden=false;var o=q('#skok');if(o)o.textContent=SV?'답해 주셔서 감사합니다. 누르면 바꿀 수 있습니다.':'';
  var st=ASK&&SV==null&&!ans()?q('.st[data-st="'+ASK+'"]'):null; // 받았는데 답이 없으면 받은 단계 칸의 그림 자리를 설문으로
  [].forEach.call(root.querySelectorAll('.st'),function(el){var on=el===st,iv=el.querySelector('.scv.inp'),pg=el.querySelector('.pg'),a=el.querySelector('.hd a');
    el.classList.toggle('ask',on);if(pg)pg.hidden=on;if(iv)iv.hidden=!on;if(a)a.textContent=on?'다시 받기':'PDF 받기';});}
function loadVote(){var r=reader();if(!r)return;rpc('my_scribble',{p_reader:r}).then(function(d){SV=d&&d.choice?+d.choice:null;SVOK=true;SVOK_G=true;if(SV)setAns();paintVote();paintCards();},function(){});} // 서버에 함수가 없으면 투표 칸은 숨김
function render(){if(!root)return;root.innerHTML=(native?'<div class="grab" aria-hidden="true"></div>':'')+body();if(SV!=null||reader())loadVote();}
function onClick(x){
  if(x.target.closest('[data-sk-close]')){close();return;}
  var pk=x.target.closest('[data-skb]');if(pk){SEL=pk.dataset.skb;render();return;}
  var a=x.target.closest('[data-scr]');
  if(a){var p=a.dataset.scr.split(':'),r=reader();ev('scribble_sample_open',{book:p[0],stage:+p[1]});try{localStorage.setItem(GOT_KEY,'1');}catch(z){}paintCards();if(r)rpc('scribble_sample',{p_reader:r,p_sample:a.dataset.scr}).then(function(){if(SV==null)loadVote();},function(){});
    if(SVOK&&SV==null&&!ans()){ASK=p[1];ASKFROM='stage';setTimeout(function(){var y=root&&root.scrollTop;paintVote();if(root&&y!=null)root.scrollTop=y;},0);} // PDF는 그대로 열리고, 그 단계 칸 그림 자리가 설문으로 바뀜
    return;}
  var bu=x.target.closest('[data-scr-buy]');if(bu){ev('scribble_buy_click',{book:bu.dataset.scrBuy});return;}
  var v=x.target.closest('[data-scv]');if(v){var c=+v.dataset.scv,r2=reader();if(!r2)return;var had=SV;
    var at=v.closest('.st.ask')?ASKFROM||'stage':'bottom';
    rpc('scribble_vote',{p_reader:r2,p_choice:c}).then(function(ok){if(ok===false)return;SV=c;setAns();ASK=null;paintVote();paintCards();ev('scribble_vote',{choice:c,changed:had?1:0,at:at});},function(){});}
}
function close(){if(native){try{host.close();}catch(x){}}else{var o=document.getElementById('skov');if(o)o.remove();}root=null;}
function open(o){o=o||{};FROM=o.from||'';SEL=o.book||SEL||BOOKS[0].id;SV=null;SVOK=false;ASK=o.ask?'1':null;ASKFROM=o.ask?'card':'';
  var H=null;try{if(window.parent!==window&&window.parent.NaiteSheet)H=window.parent.NaiteSheet;}catch(x){}if(!H&&window.NaiteSheet)H=window.NaiteSheet;
  if(H){host=H;native=true;root=H.open('');css(root.ownerDocument);root.onclick=onClick;}
  else{native=false;var old=document.getElementById('skov');if(old)old.remove();var d=document.createElement('div');d.id='skov';d.className='skov';d.innerHTML='<div class="skbox"></div>';document.body.appendChild(d);css(document);root=d.firstChild;
    d.addEventListener('click',function(x){if(x.target===d)close();});root.onclick=onClick;}
  render();ev('scribble_open',{book:SEL});}
// 이번 달 책 첫 화면 칸(app.html #sdScr)
function cardHtml(){var fan='<span class="fan">'+FAN.map(function(n){return '<img alt="" src="'+pimg(n)+'">';}).join('')+'</span>';
  return got()&&!ans()&&reader()&&SVOK_G?'<button type="button" class="skc got" data-sk-card data-sk-ask>✏️<span class="tx">끄적북 샘플, 어떠셨나요?</span><i>답하기</i></button>'
    :got()?'<button type="button" class="skc got" data-sk-card>✏️<span class="tx">끄적북 무료 샘플</span><i>다시 받기</i></button>'
    :'<button type="button" class="skc" data-sk-card>'+fan+'<span class="tx"><b>끄적북 무료 샘플</b><small>원서기반 활동북</small></span><i>받기</i></button>';}
var AVAIL=false; // 이번 달 책 중 끄적북이 있는 책이 있을 때만 첫 화면 칸을 보임
function probe(){if(probed||!got()||ans()||!reader())return;probed=true;rpc('my_scribble',{p_reader:reader()}).then(function(d){SVOK_G=true;if(d&&d.choice)setAns();paintCards();},function(){});} // 받았는데 답이 없는 폰만, 설문이 되는지·이미 답했는지 한 번 확인
function paintCards(){probe();[].forEach.call(document.querySelectorAll('[data-sk-slot]'),function(el){if(!AVAIL){el.innerHTML='';return;}css(document);el.innerHTML=cardHtml();});}
document.addEventListener('click',function(x){var c=x.target.closest('[data-sk-card]');if(c){open({from:'home',ask:c.hasAttribute('data-sk-ask')});}},false);
window.NaiteScr={open:open,paint:paintCards,
  setBooks:function(list){AVAIL=(list||[]).some(function(b){var k=bkey(b&&b.title);return BOOKS.some(function(m){return k.indexOf(m.key)===0;});});(list||[]).forEach(function(b){var k=bkey(b&&b.title);BOOKS.forEach(function(m){if(k.indexOf(m.key)===0&&b.cover)COV[m.id]=b.cover;});});},
  has:function(title){var k=bkey(title);return BOOKS.some(function(m){return k.indexOf(m.key)===0;});},
  bookId:function(title){var k=bkey(title),r=null;BOOKS.forEach(function(m){if(k.indexOf(m.key)===0)r=m.id;});return r;}};
})();
