/* 관리자 › 🗓️ 일정 (2026-12-16): 월별 운영 일정 + 공지 이미지(1080×1350 PNG).
   기본 일정(매달 반복)은 아래 defaults()가 만들고, 고치거나 지운 것과 새로 넣은 것만 ops_events에 저장한다(migrate_ops_calendar.sql). */
(function(){
  var KIND={free:{name:'무료 스터디',c:'#245648'},sulsul:{name:'술술 스터디',c:'#B87343'},buy:{name:'공구',c:'#5A6B54'},etc:{name:'기타',c:'#7A6A9B'}};
  var client=null,box=null,rows=[],dbErr=null,ym=null,mode='all';
  function esc(s){return (s==null?'':String(s)).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function p2(n){return ('0'+n).slice(-2);}
  function iso(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());}
  function dt(s){return new Date(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10));}
  function shift(m,n){var d=new Date(+m.slice(0,4),+m.slice(5,7)-1+n,1);return d.getFullYear()+'-'+p2(d.getMonth()+1);}
  function mn(m){return +m.slice(5,7);}
  function E(m,key,kind,title,o){o=o||{};return {ym:m,key:key,kind:kind,title:title,short:o.s||'',short_end:o.e||'',start_date:o.a||null,end_date:o.b||null,when_text:o.w||'',certainty:o.c||'확정'};}
  function defaults(m){
    if(m==='2026-12')return [
      E(m,'chal','free','미니 챌린지',{a:'2026-12-11',b:'2026-12-17',s:'챌린지 시작',e:'챌린지 끝'}),
      E(m,'pilot','sulsul','술술 스터디 파일럿 (Olivia Helps with Christmas)',{a:'2026-12-14',b:'2026-12-27',s:'파일럿 시작',e:'파일럿 끝'}),
      E(m,'buy','buy','1월 스터디 책 공구 열기',{a:'2026-12-25',c:'쯤',s:'1월 책 공구'}),
      E(m,'apply','sulsul','술술 1월 신청',{a:'2026-12-25',b:'2027-01-03',c:'쯤',s:'술술 신청',e:'술술 신청 마감'})];
    if(m<'2027-01')return [];
    var y=+m.slice(0,4),k=mn(m),nx=mn(shift(m,1));
    var f=new Date(y,k-1,1);while(f.getDay()!==1)f.setDate(f.getDate()+1);
    var t=new Date(f);t.setDate(t.getDate()+27);
    var out=[
      E(m,'free','free','무료 스터디 자료 오픈 + 신청',{a:m+'-01',s:'자료 오픈 신청'}),
      E(m,'run','sulsul','술술 스터디 4주',{a:iso(f),b:iso(t),s:'술술 시작',e:'술술 끝'}),
      E(m,'nobu','buy','노부영 책 골라담기',{w:k+'월 중간',c:'미정'}),
      E(m,'buy','buy',nx+'월 스터디 책 공구 열기',{a:m+'-25',c:'쯤',s:nx+'월 책 공구'}),
      E(m,'apply','sulsul',nx+'월 술술 스터디 신청',{w:k+'월 말',c:'미정'})];
    return out;
  }
  // 이 달에 보일 일정: 앞뒤 두 달의 기본 일정 + 저장한 것, 날짜가 이 달에 걸치거나 (날짜 없으면) 이 달 것
  function eventsFor(m){
    var all={};
    [-2,-1,0,1].forEach(function(n){defaults(shift(m,n)).forEach(function(e){all[e.ym+'|'+e.key]=e;});});
    rows.forEach(function(r){var k=r.ym+'|'+r.key;if(r.hidden)delete all[k];else all[k]=r;});
    var first=m+'-01',last=iso(new Date(+m.slice(0,4),mn(m),0));
    return Object.keys(all).map(function(k){return all[k];}).filter(function(e){
      if(!e.start_date)return e.ym===m;
      return e.start_date<=last&&(e.end_date||e.start_date)>=first;
    }).sort(function(a,b){return (a.start_date||'9')<(b.start_date||'9')?-1:1;});
  }
  var WD='일월화수목금토';
  function md(s){var d=dt(s);return (d.getMonth()+1)+'/'+d.getDate();}
  function whenOf(e){
    if(!e.start_date)return e.when_text||'날짜 미정';
    var soft=e.certainty==='쯤';
    function one(s,z){return md(s)+(z?'쯤':' ('+WD[dt(s).getDay()]+')');}
    return one(e.start_date,soft)+(e.end_date&&e.end_date!==e.start_date?' ~ '+one(e.end_date,false):'');
  }
  function pinsOf(list,m){
    var pins={},band={};
    function add(s,e,txt,soft){if(!s||s.slice(0,7)!==m||!txt)return;var d=+s.slice(8);(pins[d]=pins[d]||[]).push({kind:e.kind,text:txt,soft:soft});}
    list.forEach(function(e){
      if(!e.start_date)return;
      var soft=e.certainty!=='확정',range=e.end_date&&e.end_date!==e.start_date;
      add(e.start_date,e,e.short||e.title,soft);
      if(range){add(e.end_date,e,e.short_end||((e.short||e.title)+' 끝'),false);
        var days=Math.round((dt(e.end_date)-dt(e.start_date))/864e5)+1;
        if(e.kind==='sulsul'&&days>=14){var d=dt(e.start_date),z=dt(e.end_date);for(;d<=z;d.setDate(d.getDate()+1)){var s=iso(d);if(s.slice(0,7)===m)band[d.getDate()]=1;}}}
    });
    return {pins:pins,band:band};
  }

  var CSS='.cal{padding-bottom:8px}.cal .card{padding:14px}'+
  '.cal .mh{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}.cal .mh h2{font-size:20px}'+
  '.cal .mh button{width:40px;height:40px;border-radius:999px;border:1px solid var(--line);background:#fff;font-size:19px;color:var(--tealD);cursor:pointer}'+
  '.cal .g{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}.cal .g u{text-decoration:none;text-align:center;font-size:11px;color:var(--soft)}'+
  '.cal .g b{min-height:64px;min-width:0;background:#fff;border:1px solid var(--line);border-radius:10px;padding:3px 2px;font-weight:700}'+
  '.cal .g b.band{background:#F4EADF;border-color:#E3C9AA}.cal .g b.today{box-shadow:inset 0 0 0 2px var(--tealD)}'+
  '.cal .g s{display:block;text-decoration:none;font-size:11px;padding-left:2px}.cal .g b.sun s{color:#C0503A}'+
  '.cal .g em{display:block;font-style:normal;font-size:9px;line-height:1.2;background:var(--c);color:#fff;border-radius:6px;padding:2px;margin-top:2px;word-break:keep-all;overflow-wrap:anywhere}'+
  '.cal .g em.ap{background:#fff;color:var(--c);border:1px dashed var(--c)}'+
  '.cal .row{display:flex;gap:10px;align-items:center;width:100%;min-height:52px;padding:8px 0;border:0;border-top:1px solid var(--line);background:none;font:inherit;font-size:14px;color:inherit;text-align:left;cursor:pointer}'+
  '.cal .row small{display:block;font-size:11px;color:var(--soft)}.cal .row>span.tx{flex:1;min-width:0}.cal .row .dot{flex:none;width:10px;height:10px;border-radius:4px}'+
  '.cal .row u{flex:none;text-decoration:none;font-size:11px;border:1px dashed #B87343;color:#8A4A1F;border-radius:999px;padding:3px 8px}.cal .row u.ok{border:1px solid var(--line);color:var(--soft)}'+
  '.cal .add,.cal .save{display:block;width:100%;border-radius:999px;padding:11px;font:inherit;font-weight:700;cursor:pointer}'+
  '.cal .add{margin-top:6px;border:1px solid var(--tealD);color:var(--tealD);background:#fff;font-size:14px}'+
  '.cal .save{border:0;background:var(--tealD);color:#fff;font-size:15.5px}'+
  '.cal h3{font-size:17px;margin-bottom:8px}.cal .ch{display:flex;gap:6px;margin-bottom:10px}'+
  '.cal .ch button{flex:1;min-height:40px;border:1px solid var(--line);border-radius:999px;font:inherit;font-size:14px;font-weight:700;background:#fff;color:inherit;cursor:pointer}.cal .ch button.on{background:var(--tealD);border-color:var(--tealD);color:#fff}'+
  '.calm{position:fixed;inset:0;z-index:90;background:rgba(35,41,31,.55);display:flex;align-items:flex-end;justify-content:center}'+
  '.calm .sh{background:var(--surface);width:100%;max-width:520px;max-height:92%;overflow-y:auto;border-radius:16px 16px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom))}'+
  '.calm label{display:block;font-size:12.5px;font-weight:700;color:var(--soft);margin:12px 0 4px}'+
  '.calm input,.calm select{width:100%;min-height:44px;border:1px solid var(--line);background:#fff;border-radius:10px;padding:8px 10px;font:inherit;font-size:16px;color:#23291F}'+
  '.calm .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.calm .two>div{min-width:0}'+
  '.calm .bt{display:flex;gap:8px;margin-top:16px}.calm .bt button{flex:1;min-height:44px;border-radius:999px;border:1px solid var(--line);background:#fff;font:inherit;font-size:14px;font-weight:700;color:#23291F;cursor:pointer}'+
  '.calm .bt button.p{background:var(--tealD);border-color:var(--tealD);color:#fff}.calm .st{font-size:12.5px;font-weight:700;margin-top:8px}'+
  '.calm img{display:block;width:100%;border:1px solid var(--line);border-radius:12px}';

  function draw(){
    var list=eventsFor(ym),pb=pinsOf(list,ym),y=+ym.slice(0,4),k=mn(ym);
    var off=new Date(y,k-1,1).getDay(),n=new Date(y,k,0).getDate(),today=iso(new Date()),cells='';
    for(var i=0;i<off;i++)cells+='<i></i>';
    for(var d=1;d<=n;d++){
      cells+='<b class="'+(pb.band[d]?'band ':'')+((off+d-1)%7===0?'sun ':'')+(ym+'-'+p2(d)===today?'today':'')+'"><s>'+d+'</s>'+
        (pb.pins[d]||[]).map(function(x){return '<em class="'+(x.soft?'ap':'')+'" style="--c:'+KIND[x.kind].c+'">'+esc(x.text)+'</em>';}).join('')+'</b>';
    }
    box.innerHTML='<div class="cal">'+
      (dbErr?'<div class="warn" style="margin-top:16px">일정을 고치려면 Supabase에서 <b>supabase/migrate_ops_calendar.sql</b>을 먼저 실행해 주세요. 지금은 기본 일정만 보여요.</div>':'')+
      '<div class="card"><div class="mh"><button type="button" data-go="-1" aria-label="이전 달">‹</button><h2>'+y+'년 '+k+'월</h2><button type="button" data-go="1" aria-label="다음 달">›</button></div>'+
      '<div class="g"><u>일</u><u>월</u><u>화</u><u>수</u><u>목</u><u>금</u><u>토</u>'+cells+'</div></div>'+
      '<div class="card"><h3>'+k+'월 일정</h3>'+(list.length?list.map(function(e,i){
        return '<button type="button" class="row" data-ev-i="'+i+'"><span class="dot" style="background:'+KIND[e.kind].c+'"></span><span class="tx"><small>'+esc(whenOf(e))+'</small>'+esc(e.title)+'</span><u'+(e.certainty==='확정'?' class="ok"':'')+'>'+esc(e.certainty)+'</u></button>';
      }).join(''):'<p class="hint">이 달엔 일정이 없어요.</p>')+'<button type="button" class="add" data-add>＋ 일정 추가</button></div>'+
      '<div class="card"><h3>공지 이미지</h3><div class="ch">'+[['all','전체'],['free','무료 스터디'],['sulsul','술술']].map(function(x){return '<button type="button" data-mode="'+x[0]+'"'+(mode===x[0]?' class="on"':'')+'>'+x[1]+'</button>';}).join('')+'</div>'+
      '<button type="button" class="save" data-img>'+k+'월 이미지 만들기</button></div></div>';
    box.querySelectorAll('[data-go]').forEach(function(b){b.onclick=function(){ym=shift(ym,+b.dataset.go);draw();};});
    box.querySelectorAll('[data-mode]').forEach(function(b){b.onclick=function(){mode=b.dataset.mode;draw();};});
    box.querySelectorAll('[data-ev-i]').forEach(function(b){b.onclick=function(){edit(list[+b.dataset.evI]);};});
    box.querySelector('[data-add]').onclick=function(){edit(null);};
    box.querySelector('[data-img]').onclick=preview;
  }

  function sheet(html){
    var m=document.createElement('div');m.className='calm';m.innerHTML='<div class="sh">'+html+'</div>';
    m.addEventListener('click',function(ev){if(ev.target===m||ev.target.closest('[data-close]'))m.remove();});
    document.body.appendChild(m);return m;
  }
  function edit(e){
    var isNew=!e,v=e||{kind:'etc',title:'',certainty:'확정',start_date:'',end_date:'',when_text:'',short:'',short_end:''};
    function opt(list,cur){return list.map(function(o){return '<option value="'+o[0]+'"'+(o[0]===cur?' selected':'')+'>'+o[1]+'</option>';}).join('');}
    var m=sheet('<h3 style="font-size:17px">'+(isNew?'일정 추가':'일정 고치기')+'</h3>'+
      '<label>이름</label><input data-f="title" maxlength="80" value="'+esc(v.title)+'">'+
      '<div class="two"><div><label>종류</label><select data-f="kind">'+opt(Object.keys(KIND).map(function(k){return [k,KIND[k].name];}),v.kind)+'</select></div>'+
      '<div><label>날짜</label><select data-f="certainty">'+opt([['확정','확정'],['쯤','그날쯤'],['미정','미정']],v.certainty)+'</select></div></div>'+
      '<div class="two"><div><label>시작일</label><input type="date" data-f="start_date" value="'+esc(v.start_date||'')+'"></div><div><label>끝나는 날 (하루면 비움)</label><input type="date" data-f="end_date" value="'+esc(v.end_date||'')+'"></div></div>'+
      '<label>날짜 없이 적을 말 (예: '+mn(ym)+'월 중간)</label><input data-f="when_text" maxlength="40" value="'+esc(v.when_text||'')+'">'+
      '<label>달력 칸에 적을 말 (짧게)</label><input data-f="short" maxlength="24" value="'+esc(v.short||'')+'">'+
      '<label>끝나는 날 칸에 적을 말</label><input data-f="short_end" maxlength="24" value="'+esc(v.short_end||'')+'">'+
      '<div class="bt">'+(isNew?'':'<button type="button" data-del>지우기</button>')+'<button type="button" data-close>닫기</button><button type="button" class="p" data-ok>저장</button></div><div class="st"></div>');
    var st=m.querySelector('.st');
    function done(res,after){if(res.error){st.textContent='저장하지 못했어요: '+res.error.message;return;}load().then(function(){if(after)ym=after;m.remove();draw();});}
    m.querySelector('[data-ok]').onclick=function(){
      if(dbErr){st.textContent='migrate_ops_calendar.sql을 먼저 실행해 주세요.';return;}
      var o={};m.querySelectorAll('[data-f]').forEach(function(i){o[i.dataset.f]=i.value.trim();});
      if(!o.title){st.textContent='이름을 넣어 주세요.';return;}
      if(!o.start_date&&o.end_date){st.textContent='시작일을 먼저 넣어 주세요.';return;}
      if(o.end_date&&o.end_date<o.start_date){st.textContent='끝나는 날이 시작일보다 앞이에요.';return;}
      o.start_date=o.start_date||null;o.end_date=o.end_date||null;
      o.ym=isNew?(o.start_date?o.start_date.slice(0,7):ym):e.ym;
      o.key=isNew?'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,6):e.key;
      o.hidden=false;o.updated_at=new Date().toISOString();
      client.from('ops_events').upsert(o,{onConflict:'ym,key'}).then(function(r){done(r,o.start_date&&isNew?o.start_date.slice(0,7):null);});
    };
    var del=m.querySelector('[data-del]');
    if(del)del.onclick=function(){
      if(dbErr){st.textContent='migrate_ops_calendar.sql을 먼저 실행해 주세요.';return;}
      if(!del.dataset.sure){del.dataset.sure='1';del.textContent='한 번 더 누르면 지워요';return;}
      // 기본 일정도 지울 수 있게 지움 표시로 저장
      client.from('ops_events').upsert({ym:e.ym,key:e.key,kind:e.kind,title:e.title,certainty:e.certainty,hidden:true,updated_at:new Date().toISOString()},{onConflict:'ym,key'}).then(function(r){done(r,null);});
    };
  }

  // ---------- 공지 이미지 (canvas, 1080×1350) ----------
  function legend(list){
    var k=mn(ym),L=[],has=function(kind){return list.filter(function(e){return e.kind===kind;});};
    if(mode!=='sulsul'){
      var fr=has('free');
      if(fr.length){var open=fr.filter(function(e){return e.key==='free'&&e.ym===ym;})[0];
        L.push(['free','무료 스터디',(open?'1일 자료 오픈 · ':'')+'기록 8번 + 후기 3건 → '+(ym<'2027-01'?'수료증':'키트 + 수료증')]);}
    }
    if(mode!=='free')has('sulsul').forEach(function(e){
      var run=(e.key==='run'||e.key==='pilot')&&e.start_date;
      L.push(['sulsul',run?e.title.replace(/\s*\(.*\)$/,'').replace(/ 4주$/,''):e.title,run?md(e.start_date)+'~'+md(e.end_date||e.start_date)+(e.key==='run'?' · 쉐도잉 인증 20회 → 커피쿠폰':''):whenOf(e)+(e.certainty==='미정'&&!e.start_date?' (날짜 미정)':'')]);
    });
    if(mode!=='sulsul'){
      var b=has('buy');
      if(b.length)L.push(['buy','공구',b.map(function(e){return e.title.replace(/ 열기$/,'').replace(/책 골라담기/,'골라담기')+' '+whenOf(e);}).join(' · ')]);
      has('etc').forEach(function(e){L.push(['etc',e.title,whenOf(e)]);});
    }
    return L;
  }
  function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
  function wrap(g,txt,max){
    var out=[],cur='';
    txt.split(' ').forEach(function(w){
      var t=cur?cur+' '+w:w;
      if(g.measureText(t).width<=max){cur=t;return;}
      if(cur)out.push(cur);
      cur='';for(var i=0;i<w.length;i++){if(cur&&g.measureText(cur+w[i]).width>max){out.push(cur);cur='';}cur+=w[i];}
    });
    if(cur)out.push(cur);return out;
  }
  function loadLogo(){return new Promise(function(ok){var im=new Image();im.onload=function(){ok(im);};im.onerror=function(){ok(null);};im.src='../naite-ig-logo.png';});}
  async function paint(){
    var list=eventsFor(ym).filter(function(e){return mode==='all'||(mode==='sulsul'?e.kind==='sulsul':e.kind!=='sulsul');});
    var k=mn(ym),y0=+ym.slice(0,4),SANS="'Noto Sans KR',sans-serif",SERIF="'Gowun Batang',serif";
    var L=legend(list),sample=JSON.stringify(list)+JSON.stringify(L)+'나이테 일정 스터디 달력 술술 무료 월 일화수목금토';
    try{await Promise.all([document.fonts.load("500 20px 'Noto Sans KR'",sample),document.fonts.load("700 20px 'Noto Sans KR'",sample),document.fonts.load("700 20px 'Gowun Batang'",sample)]);}catch(e){}
    var logo=await loadLogo();
    var c=document.createElement('canvas');c.width=1080;c.height=1350;var g=c.getContext('2d');
    g.fillStyle='#FCFCF8';g.fillRect(0,0,1080,1350);g.textBaseline='middle';
    var title={all:['나이테','일정'],free:['나이테 무료 스터디','스터디 달력'],sulsul:['나이테 술술 스터디','술술 달력']}[mode];
    g.font='700 28px '+SANS;var tw=g.measureText(title[0]).width+60;
    rr(g,540-tw/2,44,tw,58,29);g.fillStyle='#245648';g.fill();g.fillStyle='#EDF1E7';g.textAlign='center';g.fillText(title[0],540,74);
    g.font='700 58px '+SERIF;g.textAlign='left';
    var a=k+'월 ',wa=g.measureText(a).width,wb=g.measureText(title[1]).width,x0=540-(wa+wb)/2;
    g.fillStyle='#23291F';g.fillText(a,x0,157);g.fillStyle='#B87343';g.fillText(title[1],x0+wa,157);
    var CW=(968-6*8)/7,gx=56,gy=260;
    g.textAlign='center';g.font='700 23px '+SANS;
    for(var i=0;i<7;i++){g.fillStyle=i?'#5A6B54':'#C0503A';g.fillText(WD[i],gx+i*(CW+8)+CW/2,236);}
    var pb=pinsOf(list,ym),off=new Date(y0,k-1,1).getDay(),n=new Date(y0,k,0).getDate(),rows_=Math.ceil((off+n)/7);
    // 설명 줄 높이를 먼저 재고, 남는 높이 안에서 달력 칸 높이를 정한다
    var F='500 23px '+SANS,FB='700 23px '+SANS,items=L.map(function(l){
      g.font=FB;var head=l[1]+'  ',hw=g.measureText(head).width;g.font=F;
      var lines=wrap(g,l[2],968-64-hw);return {k:l[0],head:head,hw:hw,lines:lines,h:Math.max(1,lines.length)*31+26};});
    var lgH=items.reduce(function(s,x){return s+x.h+11;},0);
    var CH=Math.min(116,Math.floor((1350-gy-90-20-lgH-(rows_-1)*8)/rows_));
    for(var d=1;d<=n;d++){
      var idx=off+d-1,x=gx+(idx%7)*(CW+8),y=gy+Math.floor(idx/7)*(CH+8),band=mode!=='free'&&pb.band[d];
      rr(g,x,y,CW,CH,14);g.fillStyle=band?'#F4EADF':'#fff';g.fill();g.lineWidth=2;g.strokeStyle=band?'#E3C9AA':'#E8E1D6';g.stroke();
      g.textAlign='left';g.textBaseline='top';g.font='700 23px '+SANS;g.fillStyle=idx%7?'#23291F':'#C0503A';g.fillText(String(d),x+10,y+8);
      var P=pb.pins[d]||[],py=y+39,room=y+CH-6-py,one=P.length>1,fs=one?15:17,lh=fs+3;
      for(var j=0;j<P.length;j++){
        var pin=P[j];g.font='700 '+fs+'px '+SANS;
        var lines=wrap(g,pin.text+(pin.soft&&!one?' (쯤)':''),CW-26),maxL=one?1:Math.max(1,Math.floor((room-8)/lh));
        if(lines.length>maxL){lines=lines.slice(0,maxL);var t=lines[maxL-1];while(t.length>1&&g.measureText(t+'…').width>CW-26)t=t.slice(0,-1);lines[maxL-1]=t+'…';}
        var ph=lines.length*lh+(one?4:8);
        if(py+ph>y+CH-3)break;
        rr(g,x+7,py,CW-14,ph,8);
        if(pin.soft){g.fillStyle='#fff';g.fill();g.setLineDash([6,4]);g.strokeStyle=KIND[pin.kind].c;g.stroke();g.setLineDash([]);g.fillStyle=KIND[pin.kind].c;}
        else{g.fillStyle=KIND[pin.kind].c;g.fill();g.fillStyle='#fff';}
        for(var q=0;q<lines.length;q++)g.fillText(lines[q],x+13,py+(one?3:5)+q*lh);
        py+=ph+3;
      }
      g.textBaseline='middle';
    }
    var ly=gy+rows_*(CH+8)-8+20;
    items.forEach(function(it){
      rr(g,56,ly,968,it.h,18);g.fillStyle='#fff';g.fill();g.lineWidth=2;g.strokeStyle='#E8E1D6';g.stroke();
      rr(g,78,ly+it.h/2-11,22,22,6);g.fillStyle=KIND[it.k].c;g.fill();
      g.textAlign='left';g.font=FB;g.fillStyle='#245648';var ty=ly+13+16;g.fillText(it.head,114,ty);
      g.font=F;g.fillStyle='#23291F';it.lines.forEach(function(s,i){g.fillText(s,114+it.hw,ty+i*31);});
      ly+=it.h+11;
    });
    g.font='700 28px '+SANS;var nw=g.measureText('나이테').width,fx=540-(46+12+nw)/2;
    if(logo){g.save();rr(g,fx,1278,46,46,11);g.clip();g.drawImage(logo,fx,1278,46,46);g.restore();}
    g.fillStyle='#245648';g.fillText('나이테',fx+58,1302);
    return c;
  }
  async function preview(){
    var btn=box.querySelector('[data-img]');btn.disabled=true;
    var c,blob;
    try{c=await paint();blob=await new Promise(function(ok,no){c.toBlob(function(b){b?ok(b):no(new Error('blob'));},'image/png');});}
    catch(e){btn.disabled=false;btn.textContent='이미지를 만들지 못했어요';return;}
    btn.disabled=false;
    var name='나이테_'+mn(ym)+'월_'+({all:'일정',free:'무료스터디',sulsul:'술술'}[mode])+'.png',url=URL.createObjectURL(blob);
    var m=sheet('<img alt="공지 이미지 미리보기" src="'+url+'"><div class="bt"><button type="button" data-close>닫기</button><button type="button" class="p" data-dl>저장</button></div>');
    m.querySelector('[data-dl]').onclick=function(){
      var f=null;try{f=new File([blob],name,{type:'image/png'});}catch(e){}
      var touch=window.matchMedia&&matchMedia('(pointer: coarse)').matches;
      if(touch&&f&&navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f]}).catch(function(err){if(!err||err.name!=='AbortError')dl();});return;}
      dl();
    };
    function dl(){var a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();}
  }

  async function load(){
    var r=await client.from('ops_events').select('*');
    dbErr=r.error||null;rows=r.error?[]:(r.data||[]);
  }
  window.NaiteCal={render:function(el,c){
    client=c;box=el;
    if(!document.getElementById('calcss')){var s=document.createElement('style');s.id='calcss';s.textContent=CSS;document.head.appendChild(s);}
    if(!ym){var d=new Date();ym=d.getFullYear()+'-'+p2(d.getMonth()+1);}
    box.innerHTML='<div class="card"><p class="hint">불러오는 중…</p></div>';
    load().then(draw);
  },_t:{eventsFor:eventsFor,setRows:function(r){rows=r;}}};
})();
