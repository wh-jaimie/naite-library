/* 관리자 › 💰 수익 (2026-12-16): 들어온 돈 / 들어올 돈 / 나갈 돈.
   내역은 전부 ops_money(관리자 전용)에만 둔다. 저장소가 공개라 금액을 코드에 적지 않는다. */
(function(){
  var TYPE={coupang:'쿠팡',study:'스터디',buy:'책 공구',etc:'기타 수입',expense:'지출'};
  var NAME={coupang:'쿠팡 파트너스',study:'술술 스터디',buy:'스터디책 공구',etc:'',expense:''};
  var client=null,box=null,rows=[],dbErr=null,view='all';
  function esc(s){return (s==null?'':String(s)).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function p2(n){return ('0'+n).slice(-2);}
  function won(n){return Math.round(n).toLocaleString('ko-KR')+'원';}
  function shift(m,n){var d=new Date(+m.slice(0,4),+m.slice(5,7)-1+n,1);return d.getFullYear()+'-'+p2(d.getMonth()+1);}
  function mon(m){return m.slice(0,4)+'년 '+(+m.slice(5,7))+'월';}
  function thisYm(){var d=new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1);}
  // 공구 정산: 12·1·2월 → 3월, 3·4·5월 → 6월, 6·7·8월 → 9월, 9·10·11월 → 12월
  function payOf(m){var k=+m.slice(5,7);return shift(m,3-k%3);}
  function state(r){return r.type==='expense'?(r.done?'paid':'out'):(r.done?'in':'wait');}

  var CSS='.mny{padding-bottom:8px}'+
  '.mny .sum{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:16px}'+
  '.mny .sum div{min-width:0;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:10px 12px;font-size:12.5px;color:var(--soft)}'+
  '.mny .sum b{display:block;font-size:20px;color:#23291F;margin-top:2px;overflow-wrap:anywhere}.mny .sum .in b{color:var(--tealD)}.mny .sum .out b{color:#8A4A1F}'+
  '.mny .seg,.mnym .seg{display:flex;gap:6px;flex-wrap:wrap}.mny .seg{margin-top:14px}'+
  '.mny .seg button,.mnym .seg button{min-height:38px;padding:6px 12px;border-radius:999px;border:1px solid var(--line);background:#fff;font:inherit;font-size:14px;font-weight:700;color:#23291F;cursor:pointer}'+
  '.mny .seg button.on,.mnym .seg button.on{background:var(--tealD);border-color:var(--tealD);color:#fff}'+
  '.mny .mo{font-size:12.5px;font-weight:700;color:var(--soft);margin:18px 2px 6px}'+
  '.mny .row{display:block;width:100%;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:11px 12px;margin-bottom:8px;font:inherit;color:#23291F;text-align:left;cursor:pointer}'+
  '.mny .row .r{display:flex;justify-content:space-between;gap:10px;font-size:14px;font-weight:700}.mny .row .r span:last-child{flex:none}'+
  '.mny .row .d{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12.5px;color:var(--soft);margin-top:6px}'+
  '.mny .row .d span:first-child{min-width:0;overflow-wrap:anywhere}'+
  '.mny .tg{flex:none;font-style:normal;font-size:11px;padding:3px 8px;border-radius:999px}'+
  '.mny .tg.in{background:#E5ECE0;color:var(--tealD)}.mny .tg.wait{background:#F4EAD0;color:#6F5616}.mny .tg.out{background:#F5E2D8;color:#8A4A1F}.mny .tg.paid{background:#EEE;color:#555}'+
  '.mny .big{display:block;width:100%;min-height:46px;border-radius:999px;border:1px solid var(--tealD);background:#fff;color:var(--tealD);font:inherit;font-size:14px;font-weight:700;cursor:pointer;margin:4px 0 8px}'+
  '.mny .big.p{background:var(--tealD);color:#fff;margin-top:16px;font-size:15.5px}'+
  '.mnym{position:fixed;inset:0;z-index:90;background:rgba(35,41,31,.55);display:flex;align-items:flex-end;justify-content:center}'+
  '.mnym .sh{background:var(--surface);width:100%;max-width:520px;max-height:92%;overflow-y:auto;border-radius:16px 16px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom))}'+
  '.mnym h3{font-size:17px;margin-bottom:12px}'+
  '.mnym label{display:block;font-size:12.5px;font-weight:700;color:var(--soft);margin:12px 0 4px}'+
  '.mnym input{width:100%;min-height:44px;border:1px solid var(--line);background:#fff;border-radius:10px;padding:8px 10px;font:inherit;font-size:16px;color:#23291F}'+
  '.mnym [hidden]{display:none}'+
  '.mnym .calc{display:flex;justify-content:space-between;background:#E5ECE0;border-radius:10px;padding:12px;margin-top:12px;font-size:14px}'+
  '.mnym .bt{display:flex;gap:8px;margin-top:16px}.mnym .bt button{flex:1;min-height:44px;border-radius:999px;border:1px solid var(--line);background:#fff;font:inherit;font-size:14px;font-weight:700;color:#23291F;cursor:pointer}'+
  '.mnym .bt button.p{background:var(--tealD);border-color:var(--tealD);color:#fff}.mnym .st{font-size:12.5px;font-weight:700;margin-top:8px}';

  function detail(r){
    var a=[];
    if(r.type==='expense'){
      if(r.people!=null&&r.unit!=null)a.push(r.people+'명 × '+won(r.unit));
      else if(r.amount==null)a.push(r.people!=null?r.people+'명':'인원 미정');
    }else{
      if(r.people!=null)a.push(r.people+'명');
      if(r.type==='buy'&&r.sales!=null)a.push('판매 '+won(r.sales)+' × '+Number(r.rate||0)+'%');
    }
    if(r.memo)a.push(r.memo);
    return a.join(' · ');
  }
  function tag(r){
    var s=state(r);
    if(s==='in')return '입금 완료';
    if(s==='paid')return '지출 완료';
    if(s==='out')return '지출 예정';
    return r.pay_ym?(+r.pay_ym.slice(5,7))+'월 입금 예정':'입금 예정';
  }
  function card(r){
    var amt=r.amount==null?'금액 미정':(r.type==='expense'?'−':'+')+won(r.amount);
    return '<button type="button" class="row" data-id="'+esc(r.id)+'"><span class="r"><span>'+esc(r.title)+'</span><span>'+amt+'</span></span>'+
      '<span class="d"><span>'+esc(detail(r))+'</span><i class="tg '+state(r)+'">'+tag(r)+'</i></span></button>';
  }
  function sumOf(f){return rows.filter(f).reduce(function(s,r){return s+(r.amount||0);},0);}
  function groups(list,keyOf){
    var g={},order=[];
    list.forEach(function(r){var k=keyOf(r);if(!g[k]){g[k]=[];order.push(k);}g[k].push(r);});
    return {g:g,order:order};
  }
  function draw(){
    if(dbErr){box.innerHTML='<div class="mny"><div class="warn" style="margin-top:16px">Supabase에서 <b>supabase/migrate_ops_money.sql</b>을 먼저 실행해 주세요.<br><small>'+esc(dbErr.message||'')+'</small></div></div>';return;}
    var cIn=sumOf(function(r){return state(r)==='in';}),cWait=sumOf(function(r){return state(r)==='wait';}),
        cOut=sumOf(function(r){return state(r)==='out';}),cPaid=sumOf(function(r){return state(r)==='paid';});
    var h='<div class="mny"><div class="sum"><div class="in">들어온 돈<b>'+won(cIn)+'</b></div><div>들어올 돈<b>'+won(cWait)+'</b></div>'+
      '<div class="out">나갈 돈<b>'+won(cOut)+'</b></div><div>다 정산되면 남는 돈<b>'+won(cIn+cWait-cOut-cPaid)+'</b></div></div>'+
      '<div class="seg">'+[['all','전체'],['in','들어온 돈'],['wait','들어올 돈'],['out','나갈 돈']].map(function(x){return '<button type="button" data-view="'+x[0]+'"'+(view===x[0]?' class="on"':'')+'>'+x[1]+'</button>';}).join('')+'</div>';
    var list=rows.filter(function(r){return view==='all'||state(r)===view;});
    if(!list.length)h+='<p class="mo">내역이 없습니다.</p>';
    else if(view==='wait'){
      var w=groups(list,function(r){return r.pay_ym||'';});
      w.order.sort();
      w.order.forEach(function(k){
        var it=w.g[k].sort(function(a,b){return a.ym<b.ym?-1:1;});
        h+='<p class="mo">'+(k?mon(k)+' 입금 예정':'입금 월 미정')+' · 합계 '+won(it.reduce(function(s,r){return s+(r.amount||0);},0))+'</p>'+it.map(card).join('')+
          '<button type="button" class="big" data-settle="'+esc(k)+'">이 정산 입금 완료로 바꾸기</button>';
      });
    }else{
      var m=groups(list,function(r){return r.ym;});
      m.order.sort().reverse();
      m.order.forEach(function(k){h+='<p class="mo">'+mon(k)+'</p>'+m.g[k].map(card).join('');});
    }
    box.innerHTML=h+'<button type="button" class="big p" data-add>＋ 내역 추가</button></div>';
    box.querySelectorAll('[data-view]').forEach(function(b){b.onclick=function(){view=b.dataset.view;draw();};});
    box.querySelectorAll('[data-id]').forEach(function(b){b.onclick=function(){edit(rows.filter(function(r){return String(r.id)===b.dataset.id;})[0]);};});
    box.querySelector('[data-add]').onclick=function(){edit(null);};
    box.querySelectorAll('[data-settle]').forEach(function(b){b.onclick=function(){
      if(!b.dataset.sure){b.dataset.sure='1';b.textContent='한 번 더 누르면 입금 완료';return;}
      b.disabled=true;
      var ids=rows.filter(function(r){return state(r)==='wait'&&(r.pay_ym||'')===b.dataset.settle;}).map(function(r){return r.id;});
      client.from('ops_money').update({done:true,updated_at:new Date().toISOString()}).in('id',ids).then(function(res){
        if(res.error){b.disabled=false;b.textContent='저장하지 못했습니다: '+res.error.message;return;}
        load().then(draw);
      });
    };});
  }

  function edit(e){
    var v=e||{type:'buy',ym:thisYm(),done:false},type=v.type;
    function val(x){return x==null?'':esc(x);}
    function f(key,label,attrs,value,show){return '<div data-show="'+show+'"><label>'+label+'</label><input data-f="'+key+'" '+attrs+' value="'+value+'"></div>';}
    var num='type="number" inputmode="numeric" min="0"';
    var m=document.createElement('div');m.className='mnym';
    m.innerHTML='<div class="sh"><h3>'+(e?'내역 고치기':'내역 추가')+'</h3>'+
      '<div class="seg" data-types>'+Object.keys(TYPE).map(function(k){return '<button type="button" data-t="'+k+'">'+TYPE[k]+'</button>';}).join('')+'</div>'+
      f('title','이름','maxlength="60"',val(v.title||''),'coupang study buy etc expense')+
      f('ym','월','type="month"',val(v.ym),'coupang study buy etc expense')+
      f('people','인원',num,val(v.people),'study buy expense')+
      f('unit','1명당 금액',num,val(v.unit),'expense')+
      f('sales','판매액',num,val(v.sales),'buy')+
      f('rate','커미션율 (%)','type="number" inputmode="decimal" min="0" step="any"',val(v.rate),'buy')+
      f('amount','금액 (모르면 비움)',num,val(v.amount),'coupang study etc expense')+
      '<div class="calc" data-calc><span></span><b></b></div>'+
      f('pay_ym','입금 예정 월','type="month"',val(v.pay_ym||''),'coupang study buy etc')+
      f('memo','메모','maxlength="120"',val(v.memo||''),'coupang study buy etc expense')+
      '<label>상태</label><div class="seg"><button type="button" data-done="0"></button><button type="button" data-done="1"></button></div>'+
      '<div class="bt">'+(e?'<button type="button" data-del>지우기</button>':'')+'<button type="button" data-close>닫기</button><button type="button" class="p" data-ok>저장</button></div><div class="st"></div></div>';
    document.body.appendChild(m);
    var st=m.querySelector('.st'),done=!!v.done,payTouched=!!(e&&e.pay_ym);
    function inp(k){return m.querySelector('[data-f='+k+']');}
    function n(k){var s=inp(k).value.trim();return s===''?null:Number(s);}
    function auto(){
      if(type==='buy')return n('sales')!=null&&n('rate')!=null?Math.round(n('sales')*n('rate')/100):null;
      if(type==='expense'&&n('people')!=null&&n('unit')!=null)return n('people')*n('unit');
      return null;
    }
    function sync(){
      m.querySelectorAll('[data-show]').forEach(function(d){d.hidden=d.dataset.show.split(' ').indexOf(type)<0;});
      m.querySelectorAll('[data-t]').forEach(function(b){b.classList.toggle('on',b.dataset.t===type);});
      var a=auto(),c=m.querySelector('[data-calc]');
      c.style.display=(type==='buy'||a!=null)?'flex':'none';
      c.firstChild.textContent=type==='buy'?'커미션':'지출액';
      c.lastChild.textContent=a==null?'판매액과 커미션율을 넣으세요':won(a);
      if(type==='expense'&&a!=null)m.querySelector('[data-show*=amount],[data-f=amount]').parentNode.hidden=false;
      inp('amount').parentNode.hidden=type==='buy'||(type==='expense'&&a!=null);
      if(type==='buy'&&!payTouched&&inp('ym').value)inp('pay_ym').value=payOf(inp('ym').value);
      inp('title').placeholder=NAME[type]||(type==='expense'?'예: 완주 커피쿠폰':'');
      var L=type==='expense'?['지출 예정','지출 완료']:['입금 예정','입금 완료'];
      m.querySelectorAll('[data-done]').forEach(function(b,i){b.textContent=L[i];b.classList.toggle('on',done===!!i);});
    }
    m.addEventListener('input',function(ev){if(ev.target.dataset.f==='pay_ym')payTouched=true;sync();});
    m.addEventListener('click',function(ev){
      var t=ev.target;
      if(t===m||t.closest('[data-close]')){m.remove();return;}
      if(t.dataset.t){type=t.dataset.t;sync();}
      if(t.dataset.done!=null){done=t.dataset.done==='1';sync();}
    });
    sync();
    function fin(res){if(res.error){st.textContent='저장하지 못했습니다: '+res.error.message;return;}m.remove();load().then(draw);}
    m.querySelector('[data-ok]').onclick=function(){
      var ym=inp('ym').value;
      if(!/^\d{4}-\d{2}$/.test(ym)){st.textContent='월을 넣으세요.';return;}
      var title=inp('title').value.trim()||NAME[type];
      if(!title){st.textContent='이름을 넣으세요.';return;}
      var ex=type==='expense',buy=type==='buy',a=auto();
      var o={type:type,ym:ym,title:title,done:done,memo:inp('memo').value.trim(),
        people:(type==='coupang'||type==='etc')?null:n('people'),
        unit:ex?n('unit'):null,sales:buy?n('sales'):null,rate:buy?n('rate'):null,
        amount:buy||a!=null?a:n('amount'),
        pay_ym:ex?null:(inp('pay_ym').value||null),updated_at:new Date().toISOString()};
      if(done&&o.amount==null){st.textContent='완료로 저장하려면 금액을 넣으세요.';return;}
      var q=client.from('ops_money');
      (e?q.update(o).eq('id',e.id):q.insert(o)).then(fin);
    };
    var del=m.querySelector('[data-del]');
    if(del)del.onclick=function(){
      if(!del.dataset.sure){del.dataset.sure='1';del.textContent='한 번 더 누르면 지웁니다';return;}
      client.from('ops_money').delete().eq('id',e.id).then(fin);
    };
  }

  async function load(){
    var r=await client.from('ops_money').select('*').order('created_at');
    dbErr=r.error||null;rows=r.error?[]:(r.data||[]);
  }
  window.NaiteMoney={render:function(el,c){
    client=c;box=el;
    if(!document.getElementById('mnycss')){var s=document.createElement('style');s.id='mnycss';s.textContent=CSS;document.head.appendChild(s);}
    box.innerHTML='<div class="card"><p class="hint">불러오는 중…</p></div>';
    load().then(draw);
  }};
})();
