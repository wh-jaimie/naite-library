// 🎧 쉐도잉 자료(2026-12-20, migrate_shadow_files.sql): 달별 문장·음성·PDF 올리기, 비밀번호, 닫는 날
// 파일 이름으로 종류를 알아냄: 술술북_<책>_엄마용.pdf · 끄적북_<책>_<새싹|줄기|나무>.pdf · 키트_컬러_*.pdf · content.json · b1.bin
window.wireShadow=async function(client,esc,pick,msg){
  var x=document.getElementById('shBox');if(!x)return;
  var r=await client.from('shadow_months').select('month,close_on,closed').order('month');
  if(r.error){x.innerHTML='⚙️ Supabase에서 <b>supabase/migrate_shadow_files.sql</b>을 먼저 실행해 주세요.<br><small>'+esc(r.error.message||'')+'</small>';return;}
  var now=new Date(Date.now()+9*36e5),ms=[];for(var i=0;i<3;i++){var d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+i,1)).toISOString().slice(0,7);if(d>='2027-01')ms.push(d);}
  r.data.forEach(function(m){if(ms.indexOf(m.month)<0)ms.push(m.month);});ms.sort();
  var mo=pick||(ms.indexOf(now.toISOString().slice(0,7))>=0?now.toISOString().slice(0,7):ms[0]),M=r.data.filter(function(m){return m.month===mo;})[0],
    f=await client.from('shadow_files').select('*').eq('month',mo).order('kind').order('book').order('stage'),F=f.data||[],pw=(await client.rpc('shadow_has_pw',{p_month:mo})).data,
    today=now.toISOString().slice(0,10),shut=M&&(M.closed||(M.close_on&&today>M.close_on));
  var KN={content:'문장·음성',sulsul:'술술북',scribble:'끄적북',kit:'만들기 도안'},kb=function(n){return n>1048576?(n/1048576).toFixed(1)+'MB':Math.round(n/1024)+'KB';},
    C=F.filter(function(q){return q.kind==='content';}),P=F.filter(function(q){return q.kind!=='content';});
  function li(q){return '<div style="display:flex;gap:8px;align-items:center;margin-top:4px"><span style="flex:1">'+KN[q.kind]+(q.book?' · '+esc(q.book):'')+(q.stage?' · '+esc(q.stage):'')+' <small class="hint">'+kb(q.size||0)+'</small></span><button class="btn" data-shdel="'+q.id+'" style="padding:2px 10px;font-size:.78rem">지우기</button></div>';}
  x.innerHTML='<select class="t" data-shm style="width:auto">'+ms.map(function(m){return '<option'+(m===mo?' selected':'')+'>'+m+'</option>';}).join('')+'</select> <b>'+(!pw?'비밀번호를 정해 주세요':shut?'🔒 닫힘':'🟢 열림')+'</b>'+
    '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:12px"><label>닫는 날 <input class="t" type="date" data-shc value="'+esc((M&&M.close_on)||'')+'" style="width:150px"></label><button class="btn" data-shs>저장</button><button class="btn" data-shx>'+(M&&M.closed?'다시 열기':'지금 닫기')+'</button></div>'+
    '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:10px"><input class="t" data-shp placeholder="새 비밀번호(6자 이상)" autocomplete="off" style="flex:1;min-width:160px"><button class="btn" data-shr>🎲 랜덤</button><button class="btn" data-shpb>비밀번호 '+(pw?'바꾸기':'정하기')+'</button></div>'+
    '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:10px"><input type="file" data-shf multiple accept=".pdf,.json,.bin" style="font-size:.8rem;max-width:100%"><button class="btn cor" data-shu>올리기</button></div>'+
    '<div class="status" data-sht style="margin-top:8px">'+esc(msg||'')+'</div><div style="margin-top:8px">'+(C.length?'<div>문장·음성 '+C.length+'개</div>':'')+P.map(li).join('')+(F.length?'':'<div class="hint">올린 파일이 없어요</div>')+'</div>';
  var $=function(s){return x.querySelector('[data-'+s+']');},say=function(t){$('sht').textContent=t;},re=function(t){window.wireShadow(client,esc,mo,t);},bk=client.storage.from('shadow-files');
  async function put(v){v.updated_at=new Date().toISOString();if(M)return client.from('shadow_months').update(v).eq('month',mo);delete v.updated_at;v.month=mo;return client.from('shadow_months').insert(v);}
  $('shm').onchange=function(){window.wireShadow(client,esc,this.value);};
  $('shs').onclick=async function(){var q=await put({close_on:$('shc').value||null});q.error?say('실패: '+q.error.message):re('저장했어요');};
  $('shx').onclick=async function(){var q=await put({closed:!(M&&M.closed)});q.error?say('실패: '+q.error.message):re();};
  // 랜덤: 쉬운 영어 단어 2개 + 숫자 4개. 칸에 채우기만 하고, 저장은 옆 버튼을 눌러야 됨
  $('shr').onclick=function(){
    var W='apple bread candy cloud daisy eagle fairy grape green happy honey jelly juice koala lemon light lucky mango maple melon merry moon mouse olive onion panda peach pearl piano plant puppy river robin smile snow sunny tiger tulip water zebra'.split(' ');
    function rnd(n){var a=new Uint32Array(1),m=4294967296-4294967296%n;do crypto.getRandomValues(a);while(a[0]>=m);return a[0]%n;}
    $('shp').value=W[rnd(W.length)]+W[rnd(W.length)]+(1000+rnd(9000));say('아직 저장 전이에요. 비밀번호 '+(pw?'바꾸기':'정하기')+'를 눌러 주세요.');};
  $('shpb').onclick=async function(){var np=$('shp').value.trim();var q=await client.rpc('shadow_set_pw',{p_month:mo,p_pw:$('shp').value});if(q.error||!q.data.ok){say(q.error?'실패: '+q.error.message:q.data.error==='length'?'6자 이상으로 정해 주세요.':'관리자로 다시 로그인해 주세요.');return;}await window.wireShadow(client,esc,mo,'비밀번호를 저장했어요: '+np+' ');
    var st=x.querySelector('[data-sht]'),cb=document.createElement('button');cb.className='btn';cb.textContent='복사';cb.style.cssText='padding:2px 10px;font-size:.78rem';
    cb.onclick=function(){navigator.clipboard.writeText(np).then(function(){cb.textContent='복사했어요';},function(){cb.textContent='복사하지 못했어요';});};st.appendChild(cb);};
  x.querySelectorAll('[data-shdel]').forEach(function(b){b.onclick=async function(){if(!b.dataset.sure){b.dataset.sure='1';b.textContent='한 번 더';return;}
    var q=F.filter(function(z){return String(z.id)===b.dataset.shdel;})[0],d=await client.from('shadow_files').delete().eq('id',q.id);if(d.error){say('실패: '+d.error.message);return;}await bk.remove([q.path]);re('지웠어요');};});
  function what(n){n=n.normalize('NFC');var m;
    if(n==='content.json'||/^b\d+\.bin$/.test(n))return {kind:'content',book:n,stage:'',name:n};
    if(m=/^술술북_([A-Za-z0-9]+)_엄마용\.pdf$/.exec(n))return {kind:'sulsul',book:m[1].toLowerCase(),stage:'',name:'술술북_'+m[1]+'.pdf'};
    if(m=/^끄적북_([A-Za-z0-9]+)_(새싹|줄기|나무)\.pdf$/.exec(n))return {kind:'scribble',book:m[1].toLowerCase(),stage:m[2],name:n};
    if(m=/^키트_컬러_(.+)\.pdf$/.exec(n))return {kind:'kit',book:'',stage:'',name:'만들기도안_'+m[1]+'.pdf'};
    return null;}
  $('shu').onclick=async function(){
    var L=[].slice.call($('shf').files),bad=L.filter(function(z){return !what(z.name);}),ok=0;if(!L.length){say('파일을 골라 주세요.');return;}
    if(bad.length){say('이름을 알 수 없는 파일이에요: '+bad.map(function(z){return z.name;}).join(', '));return;}
    this.disabled=true;if(!M){var c=await put({});if(c.error){this.disabled=false;say('실패: '+c.error.message);return;}M={};}
    for(var z of L){say('올리는 중 '+(ok+1)+' / '+L.length);var w=what(z.name),ext=/\.[a-z]+$/i.exec(z.name)[0].toLowerCase(),path=mo+'/'+crypto.randomUUID()+ext,
        old=F.filter(function(q){return q.kind===w.kind&&q.book===w.book&&q.stage===w.stage;})[0],
        up=await bk.upload(path,z,{contentType:{'.pdf':'application/pdf','.json':'application/json'}[ext]||'application/octet-stream'});
      if(up.error){re('실패: '+z.name+' '+up.error.message);return;}
      w.month=mo;w.path=path;w.size=z.size;w.updated_at=new Date().toISOString();
      var q=await client.from('shadow_files').upsert(w,{onConflict:'month,kind,book,stage'});
      if(q.error){await bk.remove([path]);re('실패: '+z.name+' '+q.error.message);return;}
      if(old)await bk.remove([old.path]);ok++;}
    re(ok+'개 올렸어요');};
};
