/* 나이테 스터디 — 읽기 기록 (record/app.html 전용)
 * 2026-11-03부터 비밀번호 없이 누구나 씀(migrate_open_app.sql). 기록 주인 = 기기별 ID(naite_reader).
 * 폰을 바꾸거나 앱을 지워도 이어 보려면 '기록 백업'(닉네임 + 숫자 4자리, backup_reader/restore_reader).
 * 하단 메뉴: 이번 달 책(id study) · 읽기 기록(기록하기+읽기 통계, 2026-11-07) · 독서 로드맵 · 인기 책장.
 * 기록하는 곳: 자료 탭 카드의 '읽었어요'(항상 오늘, 메시지에서 [어제로]) · 기록하기 탭 표지(오늘/어제 선택).
 * 기록하기 탭 위 달 칩으로 지난 달 책도 기록. 기록은 모든 달을 한 저장소(naite_reads_v2)에 모으고,
 * 읽기 통계는 '날짜 기준' — 이번 달에 읽은 기록이면 어느 달 책이든 이번 달로 셈.
 * 다른 책(스터디 책 아님): 기록하기 탭 '📚 다른 책도 읽었어요 +1' → 행 {b:0, o:제목, k:'_other'}, 서버 log_other/my_other_reads.
 *   통계 '총 읽기'·'오늘 N번'·인증 카드에는 포함, 책별 반응에는 넣지 않음(가장 많이 반복한 책에는 2026-11-24부터 포함).
 * 기록: 한 번 탭 = 1회. 화면에 먼저 반영 → 서버(log_read/undo_read)엔 뒤에서 전송,
 *       실패하면 outbox에 남겨 재전송(client_id로 중복 방지).
 * 사용: NaiteReading.mount({client, theme, books, monthLabel, onEvent}) — app.html render() 뒤에 호출.
 */
(function(){
  var CUTOFF_H=0;          // 2026-12-01 운영자: 달력·인증·기록 모두 실제 오늘 날짜 기준(예전 새벽 4시 전 = 전날 규칙 없앰)
  var SHEET_TAP_MS=400;  // 기록 창은 '여러 번 누르세요'라서 짧게(횟수·취소가 바로 보임, 2026-12-24)
  var DOUBLE_TAP_MS=1500;  // 같은 책 1.5초 안 연속 탭은 1회
  var READER_KEY='naite_reader', MEMBER_KEY='naite_member', BACKUP_KEY='naite_backup_name';
  var TAB_IDS=['study','shelf','books','c120','pick'] /* 2026-12-02 운영자: 인기 책장 탭 → 나이테 Pick 안으로, 빈 자리에 내 책장(books, 읽기 인증 안에서 꺼냄). 옛 'shop'은 pick으로 */,TAB_KEY='naite_last_tab'; // 2026-11-07: 기록하기+읽기 통계 → '읽기 기록'(shelf) 하나로. 옛 'stats'는 shelf로
  // c120·shop = 나이테 공개 페이지를 앱 안(iframe)에서 열어 아래 탭을 유지
  // 앱 안 페이지는 서비스워커(record/) 밖이라 폰 캐시가 옛 화면을 줄 수 있음 → 바꿀 때마다 EV 올리기(2026-11-07)
  var EV='20270102zcc',EMBED={c120:'../challenge.html?embed=record&v='+EV,shop:'../domestic.html?embed=record&v='+EV,pick:'../pick.html?embed=record&v='+EV};
  var S=null;              // 현재 마운트 상태

  function esc(s){return (s==null?'':String(s)).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function $(id){return document.getElementById(id);}
  function hex(n){var a=new Uint8Array(n);(window.crypto||window.msCrypto).getRandomValues(a);var s='';for(var i=0;i<a.length;i++)s+=('0'+a[i].toString(16)).slice(-2);return s;}
  function readerId(){try{var r=localStorage.getItem(READER_KEY);if(!r||r.length<16){r=hex(16);localStorage.setItem(READER_KEY,r);}return r;}catch(e){return null;}}
  function pad(n){return (n<10?'0':'')+n;}
  function ymd(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
  function logicalToday(){return ymd(new Date(Date.now()-CUTOFF_H*3600e3));}
  function addDays(s,n){var p=s.split('-');return ymd(new Date(+p[0],+p[1]-1,+p[2]+n));}
  function md(s){var p=s.split('-');return (+p[1])+'/'+(+p[2]);}
  function dayLabel(s,short){var t=logicalToday();if(s===t)return '오늘';if(s===addDays(t,-1))return '어제';var p=s.split('-');return short?md(s):(+p[1])+'월 '+(+p[2])+'일';}
  function dateOf(s){var p=s.split('-');return new Date(+p[0],+p[1]-1,+p[2]);}
  function dayFull(s){var d=dateOf(s);return (d.getMonth()+1)+'월 '+d.getDate()+'일 ('+WD[d.getDay()]+')';}
  function dayWord(s){var t=logicalToday();return s===t?'오늘':s===addDays(t,-1)?'어제':dayFull(s);}
  function shortTitle(t){t=String(t||'');return t.length>22?t.slice(0,20)+'…':t;}

  /* ── 예전 회원 비밀번호(이 기기) — 서버는 더 이상 확인하지 않지만 함수 인자로 그대로 보냄 ── */
  function getCode(){try{return localStorage.getItem(MEMBER_KEY)||sessionStorage.getItem(MEMBER_KEY)||'';}catch(e){return '';}}
  function setCode(code,keep){try{localStorage.removeItem(MEMBER_KEY);sessionStorage.removeItem(MEMBER_KEY);if(code)(keep?localStorage:sessionStorage).setItem(MEMBER_KEY,code);}catch(e){}}

  /* ── 기록 저장소: 모든 달 기록을 한 곳에(행마다 k=주제) ── */
  var STORE_KEY='naite_reads_v2',META_KEY='naite_bookmeta';
  function load(){
    var st={rows:[],outbox:[]};
    try{var j=JSON.parse(localStorage.getItem(STORE_KEY)||'null');if(j&&j.rows&&j.outbox)st=j;}catch(e){}
    // 예전 달별 저장소(naite_reads_<주제>)가 남아 있으면 합치고 지움
    try{
      var old=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('naite_reads_')===0&&k!==STORE_KEY)old.push(k);}
      old.forEach(function(k){
        var theme=k.slice('naite_reads_'.length),j=null;try{j=JSON.parse(localStorage.getItem(k)||'null');}catch(e){}
        if(j&&j.rows){
          j.rows.forEach(function(r){if(!st.rows.some(function(x){return x.c===r.c;})){r.k=r.k||theme;st.rows.push(r);}});
          (j.outbox||[]).forEach(function(o){if(!st.outbox.some(function(x){return x.op===o.op&&x.c===o.c;}))st.outbox.push(o);});
        }
        localStorage.removeItem(k);
      });
      if(old.length)localStorage.setItem(STORE_KEY,JSON.stringify(st));
    }catch(e){}
    return st;
  }
  function save(){try{localStorage.setItem(STORE_KEY,JSON.stringify({rows:S.rows,outbox:S.outbox}));}catch(e){}}
  // 책 정보(제목·표지·유형·주제)를 기억 → 지난 달 책도 통계·최근 기록에 이름이 나옴
  function loadMeta(){try{return JSON.parse(localStorage.getItem(META_KEY)||'{}')||{};}catch(e){return {};}}
  function rememberBooks(key,books){
    var list=(books||[]).map(function(b){var m={id:+b.id,title:b.title,cover:b.cover,type:b.tier_label||b.type||'',tier:b.tier,k:key};S.byId[m.id]=m;return m;});
    try{localStorage.setItem(META_KEY,JSON.stringify(S.byId));}catch(e){}
    return list;
  }

  /* ── 집계 ── */
  function count(bid,day){var n=0;S.rows.forEach(function(r){if(r.b===bid&&(day==null||r.d===day))n++;});return n;}
  function lastDay(bid){var m='';S.rows.forEach(function(r){if(r.b===bid&&r.d>m)m=r.d;});return m;}
  // 스터디 수료·주간 독려용: 이번 달·이번 주(월~일) 기록한 날 수(다른 책 포함, 하루 여러 권은 1번) — 2026-11-18
  function recDays(){
    var t=logicalToday(),pre=t.slice(0,8),d=dateOf(t),wk=addDays(t,-((d.getDay()+6)%7)),m={},w={};
    S.rows.forEach(function(r){if(r.d.indexOf(pre)===0)m[r.d]=1;if(r.d>=wk&&r.d<=t)w[r.d]=1;});
    Object.keys(S.photoList||{}).forEach(function(d){if(!(S.photoList[d]||[]).length)return;if(d.indexOf(pre)===0&&d<=t)m[d]=1;if(d>=wk&&d<=t)w[d]=1;}); // 인증 사진만 올린 날도 기록한 날(2026-12-17)
    return {month:Object.keys(m).length,week:Object.keys(w).length};
  }
  // 스터디 책을 '만났다' = 그 책 읽기 기록이 날짜와 상관없이 하나라도 있음. 달이 시작되기 전에 미리 읽은 기록도 포함하고,
  // 아직 스터디 책으로 등록되기 전에 책 이름으로 적은 기록(_other)도 같은 책으로 센다(2026-12-12 운영자)
  function bookReads(b){var n=count(b.id),k=bkey(b.title);if(k)S.rows.forEach(function(r){if(r.k==='_other'&&bkey(r.o)===k)n++;});return n;}
  function met(books){return books.filter(function(b){return bookReads(b);}).length;}
  function themeTotal(books){var ids={};books.forEach(function(b){ids[b.id]=1;});return S.rows.filter(function(r){return ids[r.b];}).length;}
  // 날짜 기준: 이번 스터디 달(yyyy-mm)에 읽은 기록
  // 기록하기·읽기 통계에서 보는 달: 이번 달(오늘 기준)에서 S.viewOff 만큼 앞(지난 달)으로
  function mkMonth(y,mo){
    var t=logicalToday().split('-'),ty=+t[0],tm=+t[1],td=+t[2],dim=new Date(y,mo,0).getDate(),el=0;
    if(ty===y&&tm===mo)el=td;else if(ty*12+tm>y*12+mo)el=dim;
    return {year:y,month:mo,days:dim,elapsed:el};
  }
  function viewMonth(){
    var b=monthInfo();if(!b)return null;
    var d=new Date(b.year,b.month-1+(S.viewOff||0),1);return mkMonth(d.getFullYear(),d.getMonth()+1);
  }
  // 2026-11-20 운영자 요청: 스터디 달과 상관없이 앞뒤로 넘김(지난 날은 언제든 기록, 앞으로 올 날은 보기만). 한도는 안전장치로 넉넉하게(10년 전 ~ 1년 뒤)
  var MIN_OFF=-120,MAX_OFF=0; // 아직 오지 않은 달은 기록할 수 없으므로 이번 달까지만(2026-12-24)
  function monthNav(label){
    var off=S.viewOff||0;
    return '<span class="mnav"><button type="button" data-mprev aria-label="이전 달"'+(off>MIN_OFF?'':' disabled')+'>‹</button><span class="ml">'+label+'</span>'+
      '<button type="button" data-mnext aria-label="다음 달"'+(off<MAX_OFF?'':' disabled')+'>›</button></span>';
  }
  // 그 달의 스터디 주제와 책(지난 달 책은 처음 볼 때 불러옴)
  function monthTheme(mi){
    if(!mi)return null;var hit=null;
    (S.pubs||[]).forEach(function(t){var m=monthOf(t.month_label);if(m&&m.y===mi.year&&m.m===mi.month)hit=t;});
    if(!hit&&!(S.viewOff||0))hit={key:S.home.key,ko:S.home.ko};
    return hit;
  }
  function viewBooks(mi){var t=monthTheme(mi);if(!t)return [];return shelfBooks(t.key)||[];}
  function monthRows(mi){if(!mi)return S.rows.slice();var pre=mi.year+'-'+pad(mi.month)+'-';return S.rows.filter(function(r){return r.d.indexOf(pre)===0;});}
  // 달력·달 이동·인증 카드 기준 = 오늘이 속한 달(지난 달 자료를 열어도 달력은 현재 기준) — 2026-11-04
  function monthInfo(){var t=logicalToday().split('-');return mkMonth(+t[0],+t[1]);}
  function studyMonth(){ // 열어 둔 자료의 달(month_label "2026년 10월 · 1개월차") — 자료 카드의 '이번 달 n번'용
    var m=/(\d{4})\s*년\s*(\d{1,2})\s*월/.exec(S.monthLabel||'');if(!m)return monthInfo();
    var y=+m[1],mo=+m[2],t=logicalToday().split('-'),ty=+t[0],tm=+t[1],td=+t[2];
    var dim=new Date(y,mo,0).getDate(),el=0;
    if(ty===y&&tm===mo)el=td;else if(ty*12+tm>y*12+mo)el=dim;
    return {year:y,month:mo,days:dim,elapsed:el};
  }

  /* ── 서버 ── */
  function rpc(name,args){return S.client.rpc(name,args).then(function(r){if(r.error)throw r.error;return r.data;});}
  // 서버(PostgREST)는 한 번에 1000줄까지만 줌 → 1000줄씩 이어 받기(2026-11-30: 북모리 기록 1209번 옮기니 7월 뒤가 안 보이던 것)
  function rpcAll(name,args){var all=[],N=1000;
    function page(from){return S.client.rpc(name,args).range(from,from+N-1).then(function(r){if(r.error)throw r.error;var d=r.data||[];all=all.concat(d);return d.length<N?all:page(from+N);});}
    return page(0);}
  function flush(){
    if(!S.reader||S.inflight||!S.outbox.length||!S.member)return;
    var st=S,op=S.outbox[0];st.inflight=op;
    var p=op.op==='add'?(op.k==='_other'?rpc('log_other',{p_reader:st.reader,p_client_id:op.c,p_title:op.o||'',p_read_on:op.d,p_code:st.code})
                                         :rpc('log_read',{p_reader:st.reader,p_client_id:op.c,p_book_id:op.b,p_read_on:op.d,p_code:st.code}))
                       :rpc('undo_read',{p_reader:st.reader,p_client_id:op.c});
    p.then(function(res){
      st.inflight=null;
      if(st!==S)return;
      if(op.op==='add'&&res&&res.error==='member')return; // 서버가 아직 예전 함수(비밀번호 확인)면 outbox에 남겨 두고 다음에 재전송
      S.outbox=S.outbox.filter(function(o){return o!==op;});
      if(op.op==='add'&&res&&res.ok!==false&&S.ft&&S.ft.c===op.c){var fr=S.ft;S.ft=null;loadLive().then(function(L){if(L&&S&&S.rows.some(function(r){return r.c===fr.c;})&&L.t>0)toast('✓ 기록했습니다<br>오늘 '+L.t+'번째로 읽은 집입니다',[['취소',function(){remove(fr.c,true);}]]);});}
      else if(op.op==='add'&&res&&res.ok!==false)loadLive();
      if(op.op==='add'&&res&&res.ok===false){ // 날짜 범위·상한 등으로 거절 → 화면에서도 제거
        S.rows=S.rows.filter(function(r){return r.c!==op.c;});
        toast(res.error==='limit'?'오늘 기록이 너무 많아 더 저장할 수 없습니다.':'이 기록은 저장할 수 없습니다. 날짜를 확인해 주세요.');
        paint();
      }
      save();flush();
    },function(){st.inflight=null;}); // 네트워크 오류 등 → outbox에 남겨 두고 다음 기회에 재시도
  }
  function pull(key){
    key=key||S.home.key;
    if(!S.reader||!S.member||!key)return;
    var since=Date.now();
    rpc('my_reads',{p_reader:S.reader,p_theme:key}).then(function(list){
      if(!S)return;
      var rows=(list||[]).map(function(r){return {c:r.client_id,b:+r.book_id,d:r.read_on,t:Date.parse(r.created_at)||0,k:key};});
      function has(c){return rows.some(function(r){return r.c===c;});}
      var mine=function(r){return r.k===key;};
      // 아직 서버에 못 보낸 변경, 조회 중에 생긴 기록·삭제를 위에 덮어씀(이 주제 것만)
      S.outbox.forEach(function(op){
        var bk=(S.byId[op.b]||{}).k;
        if(op.op==='add'){if((bk===key||op.k===key)&&!has(op.c))rows.push({c:op.c,b:op.b,d:op.d,t:op.t||Date.now(),k:key});}
        else rows=rows.filter(function(r){return r.c!==op.c;});
      });
      S.rows.forEach(function(r){if(mine(r)&&r.t>=since&&!has(r.c))rows.push(r);});
      rows=rows.filter(function(r){return !S.gone[r.c];});
      S.rows=S.rows.filter(function(r){return !mine(r);}).concat(rows);
      S.rows.sort(function(a,b){return a.t-b.t;});
      save();paint();
    },function(){});
  }
  function pullOther(){
    if(!S.reader||!S.member)return;
    var since=Date.now();
    rpcAll('my_other_reads',{p_reader:S.reader}).then(function(list){
      if(!S)return;
      var rows=(list||[]).map(function(r){return {c:r.client_id,b:0,o:r.other_title||'',d:r.read_on,t:Date.parse(r.created_at)||0,k:'_other'};});
      function has(c){return rows.some(function(r){return r.c===c;});}
      var mine=function(r){return r.k==='_other';};
      S.outbox.forEach(function(op){
        if(op.op==='add'){if(op.k==='_other'&&!has(op.c))rows.push({c:op.c,b:0,o:op.o||'',d:op.d,t:op.t||Date.now(),k:'_other'});}
        else rows=rows.filter(function(r){return r.c!==op.c;});
      });
      S.rows.forEach(function(r){if(mine(r)&&r.t>=since&&!has(r.c))rows.push(r);});
      rows=rows.filter(function(r){return !S.gone[r.c];});
      S.rows=S.rows.filter(function(r){return !mine(r);}).concat(rows);
      S.rows.sort(function(a,b){return a.t-b.t;});
      save();paint();
    },function(){}); // DB에 아직 함수가 없거나 오프라인이면 기기 기록 그대로
  }

  /* ── 기록 · 취소 ── */
  function addRow(bid,day){
    var k=(S.byId[bid]||{}).k||S.home.key;
    var row={c:hex(12),b:bid,d:day,t:Date.now(),k:k};
    S.rows.push(row);S.outbox.push({op:'add',c:row.c,b:bid,d:day,t:row.t,k:k});
    return row;
  }
  // 화면에서 빼고, 아직 안 보낸 추가면 outbox에서 지우기만·이미 보냈거나 보내는 중이면 삭제 요청
  function dropRow(c){
    var row=S.rows.filter(function(r){return r.c===c;})[0];if(!row)return null;
    S.rows=S.rows.filter(function(r){return r.c!==c;});
    S.gone[c]=1;
    var pend=S.outbox.filter(function(o){return o.op==='add'&&o.c===c;})[0];
    if(pend&&S.inflight!==pend)S.outbox=S.outbox.filter(function(o){return o!==pend;});
    else S.outbox.push({op:'del',c:c});
    S.lastTap={};
    return row;
  }
  // src: 'card'(자료 탭 '읽었어요' — 항상 오늘) | 'shelf'(기록하기 탭 표지 — 선택한 날짜)
  function record(bid,src){
    if(!S.member)return;
    var now=Date.now(),key=src+bid;
    if(S.lastTap[key]&&now-S.lastTap[key]<DOUBLE_TAP_MS){bump(bid,src);return;}
    S.lastTap[key]=now;
    var today=logicalToday(),first=!S.rows.some(function(r){return r.d===today;}),row=addRow(bid,src==='shelf'?S.recDay:today);
    if(first&&row.d===today)S.ft=row;
    save();paint();bump(bid,src);
    try{if(navigator.vibrate)navigator.vibrate(12);}catch(e){}
    var b=S.byId[bid],acts=[];
    if(row.d===today)acts.push(['어제로',function(){moveToYesterday(row);}]);
    acts.push(['취소',function(){remove(row.c,true);}]);
    toast('<b>'+esc(shortTitle(b.title))+'</b> '+dayLabel(row.d)+' '+count(bid,row.d)+'번째 기록 ✓',acts);
    flush();
    offerBarOnce();
    if(S.onRead)try{S.onRead(bid,src);}catch(e){} // 후기 유도(app.html)
  }
  function addOther(title,day){
    var row={c:hex(12),b:0,o:title||'',d:day,t:Date.now(),k:'_other'};
    S.rows.push(row);S.outbox.push({op:'add',c:row.c,b:0,o:row.o,d:day,t:row.t,k:'_other'});
    return row;
  }
  // 다른 책 기록(제목은 선택). 같은 제목 1.5초 안 연타는 1회
  function recordOther(title){
    if(!S.member)return;
    title=String(title||'').trim().slice(0,80);
    var now=Date.now(),key='other:'+title;
    if(S.lastTap[key]&&now-S.lastTap[key]<DOUBLE_TAP_MS)return;
    S.lastTap[key]=now;
    var today=logicalToday(),first=!S.rows.some(function(r){return r.d===today;}),row=addOther(title,S.recDay);
    if(first&&row.d===today)S.ft=row;
    save();paint();flush();stampOn(document.querySelector('.rk-other'));
    try{if(navigator.vibrate)navigator.vibrate(12);}catch(e){}
    var acts=[];
    if(!title)acts.push(['제목 넣기',function(){askTitle(row);}]);
    else if(row.d===today)acts.push(['어제로',function(){moveToYesterday(row);}]);
    acts.push(['취소',function(){remove(row.c,true);}]);
    toast('<b>📚 '+esc(title?shortTitle(title):'다른 책')+'</b> '+dayLabel(row.d)+' 기록 ✓',acts);
    if(S.onEvent)S.onEvent('other_read',{titled:!!title});
  }
  // 방금 기록에 제목 붙이기(지우고 같은 날짜로 제목 넣어 다시 저장)
  function askTitle(row){
    var sh=openSheet('<h3>어떤 책을 읽었나요?</h3><p class="sub">한 번 넣은 제목은 다음부터 버튼으로 떠서, 같은 책을 또 읽으면 누르기만 하면 됩니다.</p>'+
      '<form id="otForm" autocomplete="off"><input id="otTitle" class="pin" style="letter-spacing:0;font-size:1.05rem;text-align:left" maxlength="80" placeholder="예: 엄마랑 읽은 Goodnight Moon"><button type="submit" class="pri">저장</button></form>'+
      '<button type="button" class="subtle" data-sclose>제목 없이 둘게요</button>');
    var inp=sh.querySelector('#otTitle');setTimeout(function(){try{inp.focus();}catch(e){}},60);
    sh.querySelector('[data-sclose]').onclick=closeSheet;
    sh.querySelector('#otForm').addEventListener('submit',function(e){
      e.preventDefault();var t=String(inp.value||'').trim().slice(0,80);closeSheet();if(!t)return;
      if(!dropRow(row.c))return;
      addOther(t,row.d);save();paint();flush();
      toast('<b>📚 '+esc(shortTitle(t))+'</b> 제목을 넣었습니다 ✓');
    });
  }
  // 지금까지 넣은 다른 책 제목(최근 순, 중복 없이)
  function otherTitles(){
    var seen={},list=[];
    S.rows.slice().sort(function(a,b){return b.t-a.t;}).forEach(function(r){if(r.k==='_other'&&r.o&&!seen[r.o]){seen[r.o]=1;list.push(r.o);}});
    return list.slice(0,8);
  }
  /* ── 책 한 줄 메모(2026-11-13) ── 책마다·읽은 날마다 한 줄. key = dayItems id('b:<책 id>' | 'o:<제목>')
   * 이 기기(naite_notes_v1)에 먼저 저장 → 서버(save_note)에 올리고, 같은 기록 ID를 쓰는 다른 폰(이어보기·아빠와 같이 쓰기)과 맞춤(my_notes).
   * 2026-11-17 운영자 결정: 메모·사진은 모든 사용자 서버에 보관(migrate_notes_server.sql) */
  var NOTE_KEY='naite_notes_v1',NOTE_MAX=100;
  function loadNotes(){try{var j=JSON.parse(localStorage.getItem(NOTE_KEY)||'null');if(j&&j.n&&j.q)return j;}catch(e){}return {n:{},q:[]};}
  function saveNotes(){try{localStorage.setItem(NOTE_KEY,JSON.stringify(S.notes));}catch(e){}}
  function noteGet(key,day){var x=S.notes.n[key+'|'+day];return x?x.v:'';}
  function noteSet(key,day,v){
    v=String(v||'').trim().slice(0,NOTE_MAX);var id=key+'|'+day;if(v===noteGet(key,day))return false;
    if(v)S.notes.n[id]={v:v,t:Date.now()};else delete S.notes.n[id];
    if(S.notes.q.indexOf(id)<0)S.notes.q.push(id);saveNotes();flushNotes();
    if(S.onEvent)S.onEvent('book_note',{other:key.indexOf('o:')===0,del:!v,len:v.length});
    return true;
  }
  function flushNotes(){
    if(!S.reader||S.noteBusy||!S.notes.q.length)return;
    var st=S,id=S.notes.q[0],i=id.lastIndexOf('|'),key=id.slice(0,i),day=id.slice(i+1);st.noteBusy=1;
    rpc('save_note',{p_reader:st.reader,p_book_key:key,p_read_on:day,p_note:noteGet(key,day)}).then(function(res){
      st.noteBusy=0;if(st!==S)return;
      if(res&&res.ok===false&&res.error==='limit')toast('이날 메모가 너무 많아 더 저장할 수 없습니다.');
      S.notes.q=S.notes.q.filter(function(x){return x!==id;});saveNotes();flushNotes();
    },function(){st.noteBusy=0;}); // 오프라인·함수 없음 → 남겨 두고 다음에
  }
  function pullNotes(){ // 다른 폰(같은 기록 ID)에서 쓴 메모를 받아 합침. 이 폰에만 있는 메모는 그대로 둠
    if(!S||!S.reader)return;var st=S;
    rpc('my_notes',{p_reader:st.reader}).then(function(list){
      if(st!==S||!list)return;var ch=0;
      list.forEach(function(r){var id=r.book_key+'|'+r.read_on;if(!r.note||r.note==='1'||S.notes.q.indexOf(id)>=0)return;
        var t=Date.parse(r.updated_at)||0,cur=S.notes.n[id];if(!cur||(cur.v!==r.note&&t>cur.t)){S.notes.n[id]={v:r.note,t:t};ch=1;}});
      if(ch){saveNotes();paint();}
    },function(){});
  }
  function queueAllNotes(){S.notes.q=Object.keys(S.notes.n);saveNotes();flushNotes();}
  function noteBook(key){
    if(key.indexOf('o:')===0)return {title:key.slice(2)||'다른 책',other:true};
    var b=S.byId[+key.slice(2)]||{};return {title:b.title||'(지난 달 책)',cover:b.cover};
  }
  function noteList(key){ // 그 책의 메모(최근 날짜 먼저)
    var out=[];Object.keys(S.notes.n).forEach(function(id){var i=id.lastIndexOf('|');if(id.slice(0,i)===key)out.push({d:id.slice(i+1),v:S.notes.n[id].v});});
    return out.sort(function(a,b){return a.d<b.d?1:-1;});
  }
  var NOTE_PH='예: \'Brown bear\' 따라 했어요 · 그림 보고 깔깔';
  function noteCv(nb){return '<span class="nt-cv'+(nb.other?' o':'')+'">'+(nb.cover?'<img src="'+esc(nb.cover)+'" alt="">':'<i>📚</i>')+'</span>';}
  // 메모 한 개 쓰기·고치기(그 책, 그 날짜). back: 저장·닫기 뒤 돌아갈 화면
  function openNoteEdit(key,day,back){
    var nb=noteBook(key),cur=noteGet(key,day);
    var sh=openSheet('<div class="nt-ed"><div class="nt-hd">'+noteCv(nb)+'<div><h3>'+esc(shortTitle(nb.title))+'</h3><span class="sub">'+esc(dayFull(day))+' 메모</span></div></div>'+
      '<textarea id="ntIn" maxlength="'+NOTE_MAX+'" rows="3" placeholder="'+esc(NOTE_PH)+'">'+esc(cur)+'</textarea>'+
      '<p class="nt-tip">아이가 따라 한 말, 좋아한 장면, 다시 가져온 순간… 짧게 한 줄이면 충분합니다.</p>'+
      '<button type="button" class="pri" data-ntsave>저장</button>'+
      (cur?'<button type="button" class="subtle" data-ntdel>메모 지우기</button>':'<button type="button" class="subtle" data-ntback>닫기</button>')+'</div>');
    var ta=sh.querySelector('#ntIn');setTimeout(function(){try{ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length);}catch(e){}},60);
    function done(msg){if(back)back();else closeSheet();if(msg)toast(msg);}
    sh.querySelector('[data-ntsave]').onclick=function(){var v=ta.value.trim();var ch=noteSet(key,day,v);paint();done(ch?(v?'📝 메모를 남겼습니다':'메모를 지웠습니다'):'');};
    var d=sh.querySelector('[data-ntdel]');if(d)d.onclick=function(){if(!d.dataset.sure){d.dataset.sure='1';d.textContent='한 번 더 누르면 지워집니다';return;}noteSet(key,day,'');paint();done('메모를 지웠습니다');};
    var b=sh.querySelector('[data-ntback]');if(b)b.onclick=function(){done('');};
  }
  // 책 한 권의 메모 모아 보기(날짜순)
  function openNoteBook(key){
    var nb=noteBook(key),list=noteList(key);
    var sh=openSheet('<div class="nt-bk"><div class="nt-hd">'+noteCv(nb)+'<div><h3>'+esc(shortTitle(nb.title))+'</h3><span class="sub">메모 '+list.length+'개</span></div></div>'+
      (list.length?'<ul class="nt-list">'+list.map(function(x){return '<li><button type="button" data-ntd="'+x.d+'"><span class="d">'+esc(md(x.d))+'</span><span class="v">'+esc(x.v)+'</span></button></li>';}).join('')+'</ul>'
        :'<p class="nt-tip">아직 메모가 없습니다. 달력에서 읽은 날을 누르면 남길 수 있습니다.</p>')+
      '<button type="button" class="subtle" data-sclose>닫기</button></div>');
    sh.querySelector('[data-sclose]').onclick=closeSheet;
    [].forEach.call(sh.querySelectorAll('[data-ntd]'),function(el){el.onclick=function(){openNoteEdit(key,el.getAttribute('data-ntd'),function(){openNoteBook(key);});};});
    if(S.onEvent)S.onEvent('note_book_open',{n:list.length});
  }
  function moveToYesterday(row){
    if(!dropRow(row.c))return;
    var y=addDays(logicalToday(),-1),moved=row.k==='_other'?addOther(row.o,y):addRow(row.b,y);
    save();paint();flush();
    toast('어제('+md(y)+') 기록으로 옮겼습니다 ✓',[['취소',function(){remove(moved.c,true);}]]);
  }
  function remove(c,silent){
    var row=dropRow(c);if(!row)return;
    save();paint();flush();
    if(silent)toast('기록을 취소했습니다.');
    else toast('기록을 지웠습니다.','되돌리기',function(){restore(row);});
  }
  function restore(row){
    S.rows.push(row);S.rows.sort(function(a,b){return a.t-b.t;});
    delete S.gone[row.c];
    // 삭제 요청이 아직 대기 중이면 취소만, 이미 보냈거나(보내는 중) 추가 자체를 안 보냈으면 다시 추가
    var del=S.outbox.filter(function(o){return o.op==='del'&&o.c===row.c;})[0];
    if(del&&S.inflight!==del)S.outbox=S.outbox.filter(function(o){return o!==del;});
    else S.outbox.push({op:'add',c:row.c,b:row.b,o:row.o,d:row.d,t:row.t,k:row.k});
    save();paint();flush();toast('기록을 되돌렸습니다.');
  }

  /* ── 토스트 ── */
  var toastEl=null,toastT=null;
  // acts: [[라벨, 함수], ...] 또는 (라벨, 함수)
  function toast(html,acts,act){
    if(typeof acts==='string')acts=[[acts,act]];acts=acts||[];
    if(!toastEl){toastEl=document.createElement('div');toastEl.className='rl-toast';toastEl.setAttribute('role','status');toastEl.setAttribute('aria-live','polite');document.body.appendChild(toastEl);}
    toastEl.innerHTML='<span class="tx">'+html+'</span>'+acts.map(function(a,i){return '<button type="button"'+(i?' class="sub"':'')+'>'+esc(a[0])+'</button>';}).join('');
    toastEl.querySelectorAll('button').forEach(function(btn,i){btn.onclick=function(){hideToast();acts[i][1]();};});
    toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(hideToast,4500);
  }
  function hideToast(){if(toastEl)toastEl.classList.remove('on');}

  /* ── 아래에서 올라오는 창(회원 입장 등) ── */
  var sheetEl=null,sheetReturn=null,sheetBack=null; // sheetBack: 이 창 앞에 있던 화면으로(책 찾기 결과 → 책 정보 → 뒤로 = 찾기 결과)
  function openSheet(html){
    if(!sheetEl){sheetEl=document.createElement('div');sheetEl.className='rl-scrim';sheetEl.hidden=true;
      sheetEl.innerHTML='<div class="rl-sheet" role="dialog" aria-modal="true"></div>';document.body.appendChild(sheetEl);
      sheetEl.addEventListener('click',function(e){if(e.target===sheetEl)closeSheet();});
      document.addEventListener('keydown',function(e){if(e.key==='Escape'&&sheetEl&&!sheetEl.hidden)closeSheet();});}
    sheetBack=null;sheetReturn=document.activeElement;sheetEl.classList.remove('rs-page');
    sheetEl.firstChild.innerHTML='<div class="grab" aria-hidden="true"></div>'+html;sheetEl.hidden=false;
    var pn=document.getElementById('pn');sheetEl.style.zIndex=(pn&&!pn.hidden)||document.querySelector('.next-sheet')?'85':''; // 위 창(처음 오셨나요?·공지)에서 연 창은 그 위에(같은 높이면 뒤에 가려졌음)
    document.documentElement.classList.add('rl-lock');hideToast();
    return sheetEl.firstChild;
  }
  function closeSheet(){if(!sheetEl)return;sheetEl.hidden=true;sheetBack=null;document.documentElement.classList.remove('rl-lock');try{if(sheetReturn)sheetReturn.focus();}catch(e){}if(S&&S.fnPending){S.fnPending=0;setTimeout(firstNudge,700);}if(S&&S.pinPending){var pa=S.pinPending;S.pinPending=0;setTimeout(function(){pinNudge(pa);},700);}}
  /* ── 기록 백업(닉네임 + 숫자 4자리) ── 폰을 바꾸거나 앱을 지워도 이어 보기 */
  function backupName(){try{return localStorage.getItem(BACKUP_KEY)||'';}catch(e){return '';}}
  function setBackupName(n){try{if(n)localStorage.setItem(BACKUP_KEY,n);else localStorage.removeItem(BACKUP_KEY);}catch(e){}}
  function checkBackup(){ // 다른 기기에서 닉네임을 바꾼 경우 등을 맞춤(오프라인·함수 없음이면 그대로)
    rpc('my_backup',{p_reader:S.reader}).then(function(d){if(!S||!d)return;var n=d.ok?d.name:'';if(n!==backupName()){setBackupName(n);paint();}},function(){});
  }
  var BK_ERR={name:'닉네임은 1~20자로 적어 주세요.',pin:'숫자 4자리를 넣어 주세요.',taken:'이미 다른 분이 쓰는 닉네임입니다. 다른 닉네임으로 해 주세요.',
    nomatch:'닉네임이나 숫자가 맞지 않습니다.',locked:'여러 번 틀려서 잠시 막혔습니다. 1시간 뒤 다시 해 주세요.'};
  function openBackup(mode){
    var cur=backupName();mode=mode||(cur?'done':'make');
    var form=function(btn){return '<form id="bkForm" autocomplete="off"><input id="bkName" class="pin" style="letter-spacing:0;font-size:1.05rem" maxlength="20" placeholder="닉네임 (예: 드니맘)" value="'+esc(mode==='make'?(cur||getDN()):'')+'">'+
      '<input id="bkPin" class="pin" style="margin-top:8px" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="숫자 4자리"><p class="err" id="bkErr"></p><button type="submit" class="pri">'+btn+'</button></form>';};
    var html=mode==='done'?'<h3>기록이 백업돼 있습니다</h3><p class="sub">닉네임 <b>'+esc(cur)+'</b>. 새 폰이나 앱을 다시 깔았을 때 <b>이어보기</b>에 닉네임과 숫자 4자리를 넣으면 기록·메모·인증 사진이 그대로 돌아옵니다.</p>'+
        '<button type="button" class="pri" data-sclose>확인</button><button type="button" class="subtle" data-bk="make">닉네임·숫자 바꾸기</button><button type="button" class="subtle" data-bk="restore">다른 백업 이어보기</button>'+fbBlock()
      :mode==='make'?'<h3>기록 백업하기</h3><p class="sub">읽기 기록은 이 폰에 저장됩니다. 닉네임과 숫자 4자리를 정해 두면 폰을 바꾸거나 앱을 지워도 이어서 볼 수 있고, 아빠 폰과 같이 쓸 수도 있습니다. 숫자는 꼭 기억해 주세요.</p>'+form('백업하기')+
        '<button type="button" class="subtle" data-bk="restore">예전에 백업했어요 → 이어보기</button>'+fbBlock()
      :'<h3>백업한 기록 이어보기</h3><p class="sub">예전에 정한 닉네임과 숫자 4자리를 넣어 주세요. 이 폰에 있던 기록도 함께 합쳐집니다.</p>'+form('이어보기')+
        '<button type="button" class="subtle" data-bk="make">처음이에요 → 백업하기</button>';
    var sh=openSheet(html);
    var c=sh.querySelector('[data-sclose]');if(c)c.onclick=closeSheet;
    sh.querySelectorAll('[data-bk]').forEach(function(b){b.onclick=function(){openBackup(b.getAttribute('data-bk'));};});
    fbWire(sh);
    var f=sh.querySelector('#bkForm');if(!f)return;
    var nm=sh.querySelector('#bkName'),pn=sh.querySelector('#bkPin'),er=sh.querySelector('#bkErr'),go=f.querySelector('.pri');
    nm.oninput=pn.oninput=function(){er.textContent='';};
    f.onsubmit=function(e){
      e.preventDefault();
      var name=nm.value.trim(),pin=pn.value.trim();
      if(name.length<1){er.textContent=BK_ERR.name;nm.focus();return;}
      if(!/^[0-9]{4}$/.test(pin)){er.textContent=BK_ERR.pin;pn.focus();return;}
      go.disabled=true;var label=go.textContent;go.textContent='잠시만요…';
      var done=function(){go.disabled=false;go.textContent=label;};
      if(mode==='make'){
        rpc('backup_reader',{p_reader:S.reader,p_name:name,p_pin:pin}).then(function(d){
          done();if(!d||!d.ok){er.textContent=BK_ERR[d&&d.error]||'백업하지 못했습니다. 잠시 뒤 다시 해 주세요.';return;}
          var nn=d.name||name,was=cur;setBackupName(nn);
          if(nn!==was&&window.NaiteNickSync){try{window.NaiteNickSync(nn);}catch(e){}} // 2026-12-14: 닉네임을 바꾸면 스터디 닉네임(수료증·관리자 목록)도 같이
          paint();openBackup('done');toast('기록을 백업했습니다 ✓');
          if(S.onEvent)S.onEvent('backup_made',{});
        },function(){done();er.textContent='연결이 불안정합니다. 잠시 뒤 다시 해 주세요.';});
      }else{
        rpc('restore_reader',{p_name:name,p_pin:pin,p_current:S.reader}).then(function(d){
          if(!d||!d.ok){done();er.textContent=BK_ERR[d&&d.error]||'이어보지 못했습니다. 잠시 뒤 다시 해 주세요.';return;}
          applyRestore(d,name);},function(){done();er.textContent='연결이 불안정합니다. 잠시 뒤 다시 해 주세요.';});
      }
    };
  }
  function applyRestore(d,name){
          if(S.onEvent)S.onEvent('backup_restored',{});
          // 기기 ID를 백업 쪽으로 바꾸고 다시 열면 모든 달 기록을 서버에서 다시 받아옴(안 보낸 기록은 outbox에 남아 새 ID로 전송)
          try{var vo=localStorage.getItem('naite_voice');if(!vo||vo.length<16)localStorage.setItem('naite_voice',S.reader);}catch(e){} // 후기·재밌어요는 이 폰 사람 것 그대로(기록만 공유)
          try{localStorage.setItem(READER_KEY,d.reader);}catch(e){}
          setBackupName(d.name||name);
          S.rows=S.rows.filter(function(r){return S.outbox.some(function(o){return o.c===r.c;});});save();
          S.notes.q=Object.keys(S.notes.n);saveNotes();pqSet([]);try{localStorage.removeItem(PSYNC_KEY);}catch(e){} // 이 폰 메모·사진은 그대로 두고 새 ID(백업 쪽)로 다시 올림(다시 열면 전부 올리고 백업 쪽 것도 받아옴)
          location.reload();
  }
  // 신청 창·숫자 권하는 창에서 쓰는 백업 만들기/이어보기(결과 {ok,error,name}). 이어보기는 성공하면 새로 고침
  function makeBackup(name,pin,src){
    return rpc('backup_reader',{p_reader:S.reader,p_name:name,p_pin:pin}).then(function(d){
      if(!d||!d.ok)return {ok:false,error:(d&&d.error)||'fail'};
      var nn=d.name||name,was=backupName();setBackupName(nn);
      if(nn!==was&&window.NaiteNickSync){try{window.NaiteNickSync(nn);}catch(e){}}
      paint();if(S.onEvent)S.onEvent('backup_made',{src:src||''});return {ok:true,name:nn};
    },function(){return {ok:false,error:'net'};});
  }
  function restoreBackup(name,pin){
    return rpc('restore_reader',{p_name:name,p_pin:pin,p_current:S.reader}).then(function(d){
      if(!d||!d.ok)return {ok:false,error:(d&&d.error)||'fail'};
      applyRestore(d,name);return {ok:true};
    },function(){return {ok:false,error:'net'};});
  }
  var PN_ERR={name:'닉네임을 1~20자로 적어 주세요.',pin:'숫자 4자리를 넣어 주세요.',nomatch:'닉네임이나 숫자가 맞지 않습니다.',locked:'여러 번 틀려서 잠시 막혔습니다. 1시간 뒤 다시 해 주세요.',net:'연결이 불안정합니다. 잠시 뒤 다시 해 주세요.',fail:'저장하지 못했습니다. 잠시 뒤 다시 해 주세요.'};
  function joinNick(){return String(window.NAITE_JOIN_NICK||'').trim();}
  // 스터디는 신청했는데 백업(숫자)이 없는 엄마에게: 닉네임을 채워 두고 숫자만 받음(2026-12-17). at = 1|3|8번째 기록 직후 · cert 수료증 · top 맨 위 '숫자 정하기'
  function pinNudge(at){
    if(!S||backupName()||!joinNick()||location.hash==='#preview')return false;
    if(sheetEl&&!sheetEl.hidden){S.pinPending=at;return true;}
    var taken=false,nick=joinNick(),n=monthBooks();
    var html='<div class="join-sheet"><h3>'+(at==='cert'?'🎓 수료증을 받았습니다':n?'📚 지금까지 '+n+'권을 기록했습니다':'📚 기록을 지켜 두세요')+'</h3><p class="sub">숫자 4자리만 정하면 폰을 바꾸거나 앱을 지워도<br>기록이 남습니다.</p>'+
      '<form id="pnForm" autocomplete="off"><div class="two"><div><label class="q" for="pnNm">닉네임</label><input id="pnNm" class="nm" maxlength="20" value="'+esc(nick)+'"></div><div><label class="q" for="pnPin">숫자 4자리</label><input id="pnPin" class="nm pn4" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="0000"></div></div>'+
      '<div class="same" id="pnSame" hidden>이미 쓰는 닉네임입니다.<br><b>내 닉네임이면</b> 정해 둔 숫자를 넣으세요.<u data-pnother>다른 닉네임으로 정하기 ›</u></div>'+
      '<p class="err" id="pnErr"></p><button type="submit" class="pri">기록 지키기</button><button type="button" class="subtle" data-pnskip>다음에 하기</button></form></div>';
    var sh=openSheet(html),f=sh.querySelector('#pnForm'),nm=sh.querySelector('#pnNm'),pn=sh.querySelector('#pnPin'),er=sh.querySelector('#pnErr'),sm=sh.querySelector('#pnSame'),go=f.querySelector('.pri');
    if(S.onEvent)S.onEvent('pin_nudge_open',{at:at});
    sh.querySelector('[data-pnskip]').onclick=function(){if(S.onEvent)S.onEvent('pin_nudge_skip',{at:at});closeSheet();};
    sh.querySelector('[data-pnother]').onclick=function(){taken=false;sm.hidden=true;go.textContent='기록 지키기';nm.value='';nm.focus();};
    nm.oninput=pn.oninput=function(){er.textContent='';};
    f.onsubmit=function(e){e.preventDefault();
      var name=nm.value.trim(),pin=pn.value.trim();
      if(!name){er.textContent=PN_ERR.name;nm.focus();return;}
      if(!/^[0-9]{4}$/.test(pin)){er.textContent=PN_ERR.pin;pn.focus();return;}
      go.disabled=true;var label=go.textContent;go.textContent='잠시만요…';
      var fin=function(res){go.disabled=false;go.textContent=label;
        if(res&&res.ok){if(S.onEvent)S.onEvent('pin_nudge_done',{at:at,restored:taken?1:0});closeSheet();toast('기록을 지켰습니다 ✓');return;}
        if(res&&res.error==='taken'){taken=true;sm.hidden=false;go.textContent='이어보기';if(S.onEvent)S.onEvent('pin_nick_taken',{src:'nudge'});return;}
        er.textContent=PN_ERR[res&&res.error]||PN_ERR.fail;};
      (taken?restoreBackup(name,pin):makeBackup(name,pin,'nudge')).then(fin);};
    return true;
  }

  /* ── 홈 화면 설치 ──
   * 안드로이드 크롬: 설치 창(beforeinstallprompt). 아이폰: 공유 → 홈 화면에 추가 안내.
   * 카카오톡 등 앱 안 브라우저: 설치가 안 되고 저장소도 따로라 기록이 이어지지 않음 → 다른 브라우저로 열기 안내. */
  var INSTALL_KEY='naite_install_offered',deferredPrompt=null;
  window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferredPrompt=e;});
  window.addEventListener('appinstalled',function(){deferredPrompt=null;document.querySelectorAll('[data-rinstall]').forEach(function(el){el.hidden=true;});var b=document.getElementById('rlInstBar');if(b)b.remove();});
  function isStandalone(){try{return window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;}catch(e){return false;}}
  function isiOS(){var u=navigator.userAgent;return /iphone|ipad|ipod/i.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1);}
  function inAppName(){if(window.NaiteInApp)return NaiteInApp.name||'';var u=navigator.userAgent;if(/KAKAOTALK/i.test(u))return '카카오톡';if(/NAVER\(inapp/i.test(u))return '네이버';if(/Instagram/i.test(u))return '인스타그램';if(/FBAN|FBAV/i.test(u))return '페이스북';if(/\bLine\//i.test(u))return '라인';return '';}
  function externalHref(){if(window.NaiteInApp&&NaiteInApp.kind)return NaiteInApp.externalUrl(location.href);return /KAKAOTALK/i.test(navigator.userAgent)?'kakaotalk://web/openExternal?url='+encodeURIComponent(location.href):'';}
  function inAppHtml(name){
    var ext=externalHref();
    return '<p class="sub"><b>'+name+' 안에서 열려 있습니다.</b> 여기서는 홈 화면에 추가할 수 없고, 기록도 이 창 안에만 따로 저장됩니다. '+(isiOS()?'사파리':'크롬')+'에서 열어 주세요.</p>'+
      (ext?'<a class="pri" href="'+esc(ext)+'">'+(isiOS()?'사파리로':'크롬으로')+' 열기</a>':'')+
      '<ol class="steps"><li>화면 오른쪽 위나 아래의 <b>⋮ / ⋯</b> 버튼을 누르세요</li><li><b>다른 브라우저로 열기</b>를 고르세요</li><li>열린 화면에서 다시 홈 화면에 추가하세요</li></ol>';
  }
  // 2027-01-03: 순서 그림은 설치 방법 페이지와 같은 파일(../install-steps.js). 아이폰은 버전마다 첫 버튼이 다름
  function guideHtml(){
    var app=inAppName();if(app)return inAppHtml(app);
    if(isiOS()){var N=window.NaiteSteps;return (N?N.list(N.ios(N.iosVer())):'<p class="sub">공유 버튼을 누르고 <b>홈 화면에 추가</b>를 고르세요.</p>')+'<a class="joinlink" href="../install.html#other">버튼 모양이 다르면 방법 보기</a>';}
    return '<p class="sub">브라우저 메뉴에서 추가하세요. 이미 설치했으면 홈 화면의 나이테 스터디 아이콘으로 여세요.</p><ol class="steps">'+(/SamsungBrowser/.test(navigator.userAgent)?
      '<li>오른쪽 아래 <b>메뉴</b>를 누르세요</li><li><b>현재 페이지 추가</b>를 누르세요</li><li><b>홈 화면</b>을 고르세요</li>':
      '<li>오른쪽 위 <b>⋮</b>를 누르세요</li><li><b>설치 및 바로가기 만들기</b>(또는 <b>앱 설치</b>)를 누르세요</li><li><b>설치</b>를 누르세요</li>')+'</ol><a class="joinlink" href="../install.html">설치 방법 보기</a>';
  }
  function install(){
    if(deferredPrompt&&!inAppName()){var p=deferredPrompt;deferredPrompt=null;p.prompt();if(p.userChoice)p.userChoice.then(function(c){if(c&&c.outcome==='accepted')toast('앱을 설치했습니다. 다음부터는 홈 화면의 나이테 스터디 앱으로 열어 주세요.');},function(){});return;}
    var sh=openSheet('<h3>앱 설치하기</h3>'+guideHtml()+'<button type="button" class="subtle" data-sclose>닫기</button>');
    sh.querySelector('[data-sclose]').onclick=closeSheet;
  }
  // 설치 방법 페이지에서 온 접속(app.html?install=1): 설치 창을 바로. 아이폰은 순서 그림, 안드로이드는 설치 버튼(설치 창 신호가 늦게 오면 1.5초까지 기다림)
  function installFromLink(){
    if(!S||isStandalone()||inAppName()||document.getElementById('inappBar'))return;
    try{localStorage.setItem(INSTALL_KEY,String(Date.now()));}catch(e){}
    try{history.replaceState(history.state,'',location.pathname+location.search.replace(/([?&])install=1(&|$)/,'$1').replace(/[?&]$/,'')+location.hash);}catch(e){}
    if(S.onEvent)S.onEvent('install_offer',{env:isiOS()?'ios':/Android/i.test(navigator.userAgent)?'android':'etc',from:'link'});
    if(isiOS()){install();return;}
    var sh=openSheet('<h3>앱 설치하기</h3><p class="sub">홈 화면에 나이테 스터디 아이콘이 생깁니다.</p><button type="button" class="pri" id="rlInstall">앱 설치하기</button><button type="button" class="subtle" data-sclose>나중에 하기</button>');
    sh.querySelector('#rlInstall').onclick=function(){var n=0;this.disabled=true;if(S.onEvent)S.onEvent('install_click',{from:'link'});
      (function go(){if(!deferredPrompt&&n++<10){setTimeout(go,150);return;}closeSheet();install();})();};
    sh.querySelector('[data-sclose]').onclick=closeSheet;
  }
  var BAR_KEY='naite_install_bar_hide';
  // 앱 설치 띠: 처음 기록한 직후 한 번만(모든 탭 공통). 닫으면 다시 안 띄움
  // 기록 직후 한 번: 백업이 없으면 백업·아빠와 같이 쓰기·홈 화면 앱을 권함(2026-11-16 운영 리포트 제안 1 — 58%가 하루만 기록, 백업 1/72).
  // 처음 기록한 사람 + 아직 백업 안 한 기존 사용자(다음 기록 때 한 번). 이 안내가 뜨면 설치 띠는 대신 안 띄움
  function firstNudge(){
    if(!S||backupName()||location.hash==='#preview')return false;
    if(joinNick()){var rn=(S.rows||[]).length,pk='naite_pin_n'+rn;
      if(rn!==1&&rn!==3&&rn!==8)return false;
      try{if(localStorage.getItem(pk))return false;localStorage.setItem(pk,'1');}catch(e){return false;}
      return pinNudge(rn);}
    try{if(localStorage.getItem('naite_bk_first'))return false;}catch(e){return false;}
    if(sheetEl&&!sheetEl.hidden){S.fnPending=1;return true;} // 기록 창이 열려 있으면 닫힌 뒤에
    try{localStorage.setItem('naite_bk_first',logicalToday());}catch(e){}
    var st=isStandalone();
    var html='<h3>📚 우리 아이 책장이 쌓이기 시작했습니다</h3><p class="sub">닉네임과 숫자 4자리만 정해 두면 폰을 바꾸거나 앱을 지워도 기록이 그대로입니다. 아빠 폰과 같이 쓸 수도 있습니다.</p>'+
      '<button type="button" class="pri" data-bk="make">기록 백업하기</button>'+
      '<button type="button" class="subtle" data-ffam>아빠와 같이 쓰기</button>'+
      (st?'':'<button type="button" class="subtle" data-finst>홈 화면에 앱 두기</button><p class="bk-note" style="margin:6px 0 0">아이폰은 홈 화면 앱에서 기록해야 사파리와 기록이 갈라지지 않습니다.</p>')+
      '<button type="button" class="subtle" data-sclose>다음에 할게요</button>';
    var sh=openSheet(html);
    sh.querySelectorAll('[data-bk]').forEach(function(b){b.onclick=function(){openBackup(b.getAttribute('data-bk'));};});
    var f=sh.querySelector('[data-ffam]');if(f)f.onclick=openFamily;
    var i=sh.querySelector('[data-finst]');if(i)i.onclick=function(){closeSheet();install();};
    var c=sh.querySelector('[data-sclose]');if(c)c.onclick=closeSheet;
    if(S.onEvent)S.onEvent('backup_first_nudge',{st:st?1:0});
    return true;
  }
  function offerBarOnce(){setTimeout(function(){try{if(localStorage.getItem('naite_stay_day')===logicalToday())return;}catch(e){}if(firstNudge()){try{localStorage.setItem('naite_instbar_shown','1');}catch(e){}return;}try{if(localStorage.getItem('naite_instbar_shown'))return;localStorage.setItem('naite_instbar_shown','1');}catch(e){return;}installBar();},4500);}
  function installBar(){
    if(isStandalone()||document.getElementById('rlInstBar'))return;
    try{var u=+localStorage.getItem(BAR_KEY)||0;if(u>Date.now())return;}catch(e){}
    var bar=document.createElement('div');bar.id='rlInstBar';bar.className='rl-instbar';
    bar.innerHTML=svg(18,'<rect x="6" y="2.5" width="12" height="19" rx="2.6"/><path d="M10.5 18.5h3"/>',2)+'<span class="t">앱으로 설치하면 다음부터 바로 열립니다</span><button type="button" class="go" data-rinstall="bar">앱 설치하기</button><button type="button" class="x" aria-label="닫기">×</button>';
    bar.querySelector('.x').onclick=function(){try{localStorage.setItem(BAR_KEY,String(Date.now()+3650*864e5));}catch(e){}bar.remove();if(S&&S.onEvent)S.onEvent('install_bar_close',{});};
    document.body.appendChild(bar);
  }
  // 처음 입장했을 때 한 번만: 설치 창을 띄울 수 있거나(안드로이드) 안내가 필요한 환경(아이폰·앱 안 브라우저)일 때
  function offerInstallOnce(){
    if(isStandalone())return;
    try{if(localStorage.getItem(INSTALL_KEY))return;}catch(e){return;}
    var waited=0;(function check(){
      if(!S||document.visibilityState!=='visible')return;
      var ok=deferredPrompt||isiOS()||inAppName();
      if(!ok&&waited<3000){waited+=500;setTimeout(check,500);return;}
      if(!ok)return; // 설치를 지원하지 않는 브라우저(데스크톱 등)는 조용히 넘어감
      if(sheetEl&&!sheetEl.hidden)return;
      if(window.NaiteJoinLink||document.querySelector('.join-sheet'))return; // 스터디 신청 창을 덮지 않게(2026-12-14)
      if(document.getElementById('inappBar'))return; // 앱 안 브라우저 안내 바가 떠 있으면 같은 말이라 안 띄움(2026-12-18)
      // '처음 오셨나요?' 안내(#pn)가 열려 있으면 띄우지 않음 — 안내의 시작하기 1번이 이미 앱 설치(다음에 열 때 다시 제안)
      var pn=document.getElementById('pn');if(pn&&!pn.hidden)return;
      try{localStorage.setItem(INSTALL_KEY,String(Date.now()));}catch(e){}
      var app=inAppName();
      var sh=openSheet('<h3>앱으로 설치해 두세요</h3>'+
        (app?inAppHtml(app):'<p class="sub">매일 아이와 책을 읽고 바로 기록할 수 있게, 앱처럼 한 번에 열립니다.</p>'+
          '<button type="button" class="pri" id="rlInstall">📲 앱 설치하기</button>')+
        '<button type="button" class="subtle" data-sclose>나중에 할게요</button>');
      var b=sh.querySelector('#rlInstall');if(b)b.onclick=function(){closeSheet();install();};
      sh.querySelector('[data-sclose]').onclick=closeSheet;
      if(S.onEvent)S.onEvent('install_offer',{env:app||(isiOS()?'ios':'android')});
    })();
  }

  /* ── 인증 카드: 그날 읽은 표지·횟수를 4:5 이미지로 → 공유(카카오톡 등)·저장 ── */
  var WD=['일','월','화','수','목','금','토'];
  function loadImg(src){return new Promise(function(res){if(!src){res(null);return;}var im=new Image();im.crossOrigin='anonymous';im.onload=function(){res(im);};im.onerror=function(){res(null);};im.src=src;});}
  function rrect(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
  function wrapText(c,t,x,y,maxW,lh,maxLines){var words=String(t).split(' '),line='',n=0;for(var i=0;i<words.length;i++){var test=line?line+' '+words[i]:words[i];if(c.measureText(test).width>maxW&&line){c.fillText(line,x,y+n*lh);n++;line=words[i];if(n>=maxLines-1){break;}}else line=test;}if(n<maxLines)c.fillText(line,x,y+n*lh);}
  function drawCard(day,photo){
    var dl=S.rows.filter(function(r){return r.d===day;}),order=[],cnt={},info={};
    dl.slice().sort(function(a,b){return a.t-b.t;}).forEach(function(r){var id=r.k==='_other'?'o:'+(r.o||''):r.b;
      if(!(id in cnt)){cnt[id]=0;order.push(id);info[id]=r.k==='_other'?{title:r.o||'다른 책',other:true}:(S.byId[r.b]||{title:''});}cnt[id]++;});
    var p=day.split('-'),dt=new Date(+p[0],+p[1]-1,+p[2]),mi=monthInfo();
    var pre=p[0]+'-'+p[1]+'-',days={};S.rows.forEach(function(r){if(r.d.indexOf(pre)===0&&r.d<=day)days[r.d]=1;});
    var W=1080,H=1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;var c=cv.getContext('2d');
    var shown=order.slice(0,6),more=order.length-shown.length;
    return Promise.all([document.fonts&&document.fonts.load?Promise.all([document.fonts.load('700 72px "Gowun Batang"'),document.fonts.load('700 36px "Noto Sans KR"')]).catch(function(){}):null]
      .concat(shown.map(function(id){return loadImg(info[id].other?null:info[id].cover);}))).then(function(res){
      var imgs=res.slice(1);
      var dateTxt=(+p[1])+'월 '+(+p[2])+'일 ('+WD[dt.getDay()]+') · 나이테 한달5권 스터디';
      var dw=(day===logicalToday()?'오늘':day===addDays(logicalToday(),-1)?'어제':(+p[1])+'월 '+(+p[2])+'일'),head=dl.length?dw+' 영어책 '+dl.length+'권 읽었어요':'';
      var together=Object.keys(days).length?'이번 달 '+Object.keys(days).length+'일째 함께 읽는 중':'이번 달도 함께 읽는 중';
      if(photo){
        // ── 사진 카드: 엄마가 찍은 사진(가운데 맞춰 자르기)만. 사진 속 권수와 기록이 다를 수 있어 '몇 권' 문구·표지 줄은 넣지 않음
        var PH=1180;
        c.fillStyle='#1D463A';c.fillRect(0,0,W,H);
        var pr=Math.max(W/photo.width,PH/photo.height),pw=photo.width*pr,ph=photo.height*pr;
        c.save();c.beginPath();c.rect(0,0,W,PH);c.clip();c.drawImage(photo,(W-pw)/2,(PH-ph)/2,pw,ph);c.restore();
        var fade=c.createLinearGradient(0,PH-220,0,PH);fade.addColorStop(0,'rgba(29,70,58,0)');fade.addColorStop(1,'rgba(29,70,58,1)');c.fillStyle=fade;c.fillRect(0,PH-220,W,220);
        c.font='700 30px "Noto Sans KR",sans-serif';var tw=c.measureText(dateTxt).width;
        c.fillStyle='rgba(20,30,25,.62)';rrect(c,40,40,tw+48,62,31);c.fill();c.fillStyle='#F6F4EC';c.fillText(dateTxt,64,82);
        c.fillStyle='rgba(246,244,236,.16)';c.fillRect(60,H-130,W-120,2);
        c.fillStyle='#F6F4EC';c.font='700 32px "Noto Sans KR",sans-serif';
        NaiteIcon.text(c,'',S.home.emoji,'  '+(mi?mi.month+'월 ':'')+(S.home.ko||'')+' · '+together,68,H-74,32,1);
        c.font='700 28px "Gowun Batang",Georgia,serif';c.textAlign='right';c.globalAlpha=.85;c.fillText('@naite_library · 나이테',W-60,H-30);c.globalAlpha=1;c.textAlign='left';
        return new Promise(function(r3){try{cv.toBlob(function(bl){r3(bl);},'image/png');}catch(e){r3(null);}});
      }
      var g=c.createLinearGradient(0,0,W,H);g.addColorStop(0,'#2E6B58');g.addColorStop(1,'#1D463A');c.fillStyle=g;c.fillRect(0,0,W,H);
      // 나이테 링(오른쪽 위 장식)
      c.strokeStyle='rgba(246,244,236,.10)';c.lineWidth=10;[300,230,160,90].forEach(function(r){c.beginPath();c.arc(W-60,90,r,0,Math.PI*2);c.stroke();});
      c.fillStyle='#F6F4EC';c.textBaseline='alphabetic';
      c.font='700 34px "Noto Sans KR",sans-serif';c.globalAlpha=.8;
      c.fillText((+p[1])+'월 '+(+p[2])+'일 ('+WD[dt.getDay()]+') · 나이테 한달5권 스터디',80,140);c.globalAlpha=1;
      c.font='700 78px "Gowun Batang",Georgia,serif';
      if(dl.length){c.fillText(dw+' 영어책',80,250);c.fillText(dl.length+'권 읽었어요',80,350);}
      else{c.font='260px sans-serif';c.textAlign='center';c.fillText('📚',W/2,760);c.textAlign='left';}
      // 표지 격자(최대 6권: 3열)
      var n=shown.length,cols=n<=2?n:3,cw=n<=2?300:270,ch=Math.round(cw*4/3),gap=40,gw=cols*cw+(cols-1)*gap,x0=(W-gw)/2,rowsN=Math.ceil(n/cols)||1,gh=rowsN*ch+(rowsN-1)*50,y0=Math.round(400+Math.max(0,(H-200-400-gh)/2));
      shown.forEach(function(id,i){
        var b=info[id],col=i%cols,row=Math.floor(i/cols),x=x0+col*(cw+gap),y=y0+row*(ch+50),im=imgs[i];
        c.save();c.shadowColor='rgba(0,0,0,.35)';c.shadowBlur=24;c.shadowOffsetY=10;rrect(c,x,y,cw,ch,14);c.fillStyle='#EBEDE3';c.fill();c.restore();
        c.save();rrect(c,x,y,cw,ch,14);c.clip();
        if(im){var r=Math.max(cw/im.width,ch/im.height),iw=im.width*r,ih=im.height*r;c.drawImage(im,x+(cw-iw)/2,y+(ch-ih)/2,iw,ih);}
        else if(b.other){c.fillStyle='#F6E6D8';c.fillRect(x,y,cw,ch);c.font='88px sans-serif';c.textAlign='center';c.fillText('📚',x+cw/2,y+ch*0.42);c.textAlign='left';c.fillStyle='#6b4220';c.font='700 30px "Noto Sans KR",sans-serif';wrapText(c,b.title,x+24,y+ch*0.6,cw-48,40,4);}
        else{c.fillStyle='#565E4E';c.font='700 30px "Noto Sans KR",sans-serif';wrapText(c,b.title,x+20,y+60,cw-40,40,5);}
        c.restore();
        if(cnt[id]>1){var bx=x+cw-20,by=y+20;c.fillStyle='#D1965C';c.beginPath();c.arc(bx,by,40,0,Math.PI*2);c.fill();c.fillStyle='#1f1a14';c.font='800 34px "Noto Sans KR",sans-serif';c.textAlign='center';c.fillText('×'+cnt[id],bx,by+12);c.textAlign='left';}
      });
      if(more>0){c.fillStyle='#F6F4EC';c.font='700 34px "Noto Sans KR",sans-serif';c.textAlign='center';c.fillText('+ '+more+'권 더',W/2,H-230);c.textAlign='left';}
      // 아래 줄
      c.fillStyle='rgba(246,244,236,.16)';c.fillRect(80,H-170,W-160,2);
      c.fillStyle='#F6F4EC';c.font='700 36px "Noto Sans KR",sans-serif';
      NaiteIcon.text(c,'',S.home.emoji,'  '+(mi?mi.month+'월 ':'')+(S.home.ko||'')+' · '+together,86,H-100,36,1);
      c.font='700 30px "Gowun Batang",Georgia,serif';c.textAlign='right';c.globalAlpha=.85;c.fillText('@naite_library · 나이테',W-80,H-50);c.globalAlpha=1;c.textAlign='left';
      return new Promise(function(res){try{cv.toBlob(function(bl){res(bl);},'image/png');}catch(e){res(null);}});
    });
  }
  // 이미지 공유·저장 창(인증 카드·달력 공용)
  function fillShare(wrap,blobP,name,kind,meta,title){
    wrap.innerHTML='<p class="rv-empty">이미지를 만드는 중…</p>';
    blobP.then(function(blob){
      if(!blob){wrap.innerHTML='<p class="rv-empty">이미지를 만들지 못했습니다. 이 화면을 캡처해서 올려 주세요.</p>';return;}
      var url=URL.createObjectURL(blob),file=null;
      try{file=new File([blob],name,{type:blob.type||'image/png'});}catch(e){}
      var canShare=!!(file&&navigator.canShare&&navigator.canShare({files:[file]}));
      wrap.innerHTML='<img class="sc-img" src="'+url+'" alt="'+esc(title)+'">'+
        (canShare?'<button type="button" class="pri" data-scshare>공유하기 (인스타·카카오톡 등)</button>':'')+
        '<a class="pri sc-save'+(canShare?' sec':'')+'" href="'+url+'" download="'+name+'">이미지 저장</a>'+
        '<p class="sc-tip">저장이 안 되면 이미지를 길게 눌러 저장하거나, 화면을 캡처해 주세요.</p>'+
        '<button type="button" class="subtle" data-sclose>닫기</button>';
      wrap.querySelector('[data-sclose]').onclick=closeSheet;
      wrap.querySelector('.sc-save').addEventListener('click',function(){if(S.onEvent)S.onEvent(kind+'_save',meta||{});});
      var sb=wrap.querySelector('[data-scshare]');
      if(sb)sb.onclick=function(){navigator.share({files:[file]}).then(function(){if(S.onEvent)S.onEvent(kind+'_share',meta||{});},function(){});};
    });
  }
  // 이미지 공유·저장 창(인증 카드·달력 공용). extra: 이미지 위에 넣을 조작 영역
  function shareSheet(title,sub,blobP,name,kind,meta,extra){
    var sh=openSheet('<h3>'+title+'</h3><p class="sub">'+sub+'</p>'+(extra||'')+'<div class="sc-wrap"></div>');
    if(S.onEvent)S.onEvent(kind+'_open',meta||{});
    fillShare(sh.querySelector('.sc-wrap'),blobP,name,kind,meta,title);
    return sh;
  }
  /* ── 메모·사진 파일로 백업(2026-11-16 운영자 결정, 북모리 방식 참고): 메모·인증 사진·워크북 사진을 파일 하나(.json)로 묶어
   * 폰 공유창(구글 드라이브·카톡 나에게 등)이나 다운로드로 저장하고, '파일에서 불러오기'로 합침. 서버엔 안 올림.
   * 읽기 기록은 닉네임 백업(서버)으로 옮겨짐. 메모·사진 자동 동기화는 나중에 유료 기능 후보 */
  var FB_KEY_RE=/^(wb:[A-Za-z0-9_-]{1,40}:)?\d{4}-\d{2}-\d{2}(#\d{1,15})?$/;
  function fbCounts(){var n=Object.keys((S.notes||{}).n||{}).length,p=0;Object.keys(S.photoList||{}).forEach(function(d){p+=S.photoList[d].length;});p+=(S.wbList||[]).length;return {n:n,p:p};}
  function fbBlock(){var c=fbCounts();
    return '<div class="fb-box"><b>📦 메모·사진 파일로 백업</b><p>메모 '+c.n+'개 · 사진 '+c.p+'장. 나이테에도 보관되지만, 내 파일로도 따로 저장해 둘 수 있습니다(구글 드라이브·카톡 \'나에게 보내기\' 등).</p>'+
      '<div class="fb-btns"><button type="button" class="subtle" data-fbsave'+(c.n||c.p?'':' disabled')+'>파일로 저장</button><button type="button" class="subtle" data-fbload>파일에서 불러오기</button></div></div>';}
  function fbWire(sh){
    var s=sh.querySelector('[data-fbsave]'),l=sh.querySelector('[data-fbload]');
    if(s)s.onclick=function(){fileBackup(s);};
    if(l)l.onclick=function(){fileRestore();};
  }
  function fileBackup(btn){
    if(!S)return;var keys=allPhotoKeys(),label=btn?btn.textContent:'';if(btn){btn.disabled=true;btn.textContent='파일 만드는 중…';}
    var photos=[];
    keys.reduce(function(pr,k){return pr.then(function(){var bl=blobOf(k);if(!bl)return;return blobB64(bl).then(function(d){photos.push({k:k,d:d});});});},Promise.resolve())
    .then(function(){
      var data={app:'naite-study',v:1,made:new Date().toISOString(),name:backupName()||'',notes:(S.notes||{}).n||{},photos:photos};
      var fname='나이테_메모사진_'+logicalToday()+'.json',file=null;
      try{file=new File([JSON.stringify(data)],fname,{type:'application/json'});}catch(e){}
      var done=function(ok){if(btn){btn.disabled=false;btn.textContent=label;}if(ok){toast('메모·사진을 파일로 저장했습니다 ✓');try{localStorage.setItem('naite_fb_last',logicalToday());}catch(e){}if(S.onEvent)S.onEvent('file_backup',{n:Object.keys(data.notes).length,p:photos.length});}};
      if(file&&navigator.canShare&&navigator.canShare({files:[file]})){
        navigator.share({files:[file],title:'나이테 메모·사진 백업'}).then(function(){done(true);},function(e){if(e&&e.name==='AbortError'){done(false);return;}fbDownload(data,fname);done(true);});
      }else{fbDownload(data,fname);done(true);}
    },function(){if(btn){btn.disabled=false;btn.textContent=label;}toast('파일을 만들지 못했습니다. 잠시 뒤 다시 해 주세요.');});
  }
  function fbDownload(data,fname){
    var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download=fname;
    document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},2000);
  }
  function fileRestore(){
    var inp=document.createElement('input');inp.type='file';inp.accept='.json,application/json';
    inp.onchange=function(){var f=inp.files&&inp.files[0];if(!f||!S)return;
      f.text().then(function(t){var d=JSON.parse(t);if(!d||d.app!=='naite-study')throw 0;
        var nn=0,np=0,notes=d.notes||{},pics=(d.photos||[]).filter(function(p){return p&&FB_KEY_RE.test(p.k)&&typeof p.d==='string';});
        Object.keys(notes).forEach(function(id){var x=notes[id],i=id.lastIndexOf('|');
          if(!x||typeof x.v!=='string'||i<0||!/^\d{4}-\d{2}-\d{2}$/.test(id.slice(i+1))||!/^(b:\d{1,18}|o:.{0,80})$/.test(id.slice(0,i)))return;
          var cur=S.notes.n[id];if(cur&&cur.v===x.v)return;if(cur&&(cur.t||0)>=(x.t||0))return;
          S.notes.n[id]={v:String(x.v).slice(0,NOTE_MAX),t:x.t||Date.now()};if(S.notes.q.indexOf(id)<0)S.notes.q.push(id);nn++;});
        saveNotes();flushNotes();
        var have={};allPhotoKeys().forEach(function(k){have[k]=1;});
        var add=pics.filter(function(p){return !have[p.k];}).map(function(p){
          var bin=atob(p.d),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return {k:p.k,b:new Blob([u],{type:'image/jpeg'})};});
        add.forEach(function(p){if(p.k.indexOf('wb:')===0)addWbMem(p.k,p.b);else addPhotoMem(p.k,p.b);np++;});
        add.forEach(function(p){pqAdd(p.k);});
        return (add.length?ptx('readwrite',function(st){add.forEach(function(p){st.put(p.b,p.k);});}):Promise.resolve()).then(function(){
          paint();closeSheet();toast(nn||np?'메모 '+nn+'개 · 사진 '+np+'장을 불러왔습니다 ✓':'새로 불러올 메모·사진이 없어요(이미 다 있어요).');
          if(S.onEvent)S.onEvent('file_restore',{n:nn,p:np});});
      }).catch(function(){toast('나이테 백업 파일이 아니거나 읽을 수 없습니다.');});
    };
    inp.click();
  }
  // 아빠와 같이 쓰기: 같은 닉네임 백업을 이어보기 하면 두 폰이 같은 읽기 기록을 씀(메모·사진은 각자 폰 → 파일로 옮김)
  function openFamily(){
    var cur=backupName();
    var html='<h3>👨‍👩‍👧 아빠와 같이 쓰기</h3><p class="sub">엄마 폰과 아빠 폰이 <b>같은 읽기 기록·메모·사진</b>을 함께 씁니다. 아빠가 읽어 준 날도 한 달력에 쌓입니다.</p>'+
      '<ol class="fam-steps">'+
        (cur?'<li>이 폰은 <b>'+esc(cur)+'</b> 닉네임으로 백업돼 있습니다 ✓</li>':'<li>먼저 <b>이 폰에서 기록 백업</b>을 합니다(닉네임 + 숫자 4자리).</li>')+
        '<li>아빠 폰에서 나이테 스터디 앱을 열고 <b>읽기 기록 › 아빠와 같이 쓰기 › 받는 쪽이에요</b>를 누르세요.</li>'+
        '<li>'+(cur?'닉네임 <b>'+esc(cur)+'</b>'+gwa(cur)+' ':'같은 닉네임과 ')+'숫자 4자리를 넣으면 끝! 그다음부터는 어느 폰에서 기록해도 같이 보입니다.</li></ol>'+
      '<p class="bk-note">같이 보이는 것: 읽기 기록·달력·통계·메모·인증 사진. 어느 폰에서 남겨도 다른 폰에서 앱을 열면 같이 보입니다.</p>'+
      (cur?'<button type="button" class="pri" data-famshare>아빠에게 앱 링크 보내기</button>':'<button type="button" class="pri" data-bk="make">이 폰에서 백업하기</button>')+
      '<button type="button" class="subtle" data-bk="restore">받는 쪽이에요 (엄마가 백업했어요)</button>'+fbBlock();
    var sh=openSheet(html);
    sh.querySelectorAll('[data-bk]').forEach(function(b){b.onclick=function(){openBackup(b.getAttribute('data-bk'));};});
    var fs=sh.querySelector('[data-famshare]');
    if(fs)fs.onclick=function(){var url=location.origin+'/naite-library/record/',txt='나이테 스터디 앱에서 우리 아이 읽기 기록을 같이 써요. 앱을 열고 읽기 기록 › 아빠와 같이 쓰기 › 받는 쪽이에요에서 닉네임 「'+cur+'」'+gwa(cur)+' 숫자 4자리(따로 알려 줄게요)를 넣어 주세요.';
      if(navigator.share)navigator.share({title:'나이테 스터디 같이 쓰기',text:txt,url:url}).catch(function(){});
      else{try{navigator.clipboard.writeText(txt+' '+url);toast('보낼 내용을 복사했습니다. 카톡에 붙여 넣어 주세요.');}catch(e){}}
      if(S.onEvent)S.onEvent('family_share',{});};
    fbWire(sh);
    if(S.onEvent)S.onEvent('family_open',{});
  }
  // 달이 바뀌면 한 번: 지난달 기록이 있는데 백업이 없으면(또는 메모·사진이 있으면) 백업 권하기
  function monthNudge(){
    if(!S||location.hash==='#preview'||window.NaiteInstallLink)return; // 설치하러 온 접속은 다음에
    var mon=logicalToday().slice(0,7),last='';try{last=localStorage.getItem('naite_bk_nudge')||'';}catch(e){}
    if(last===mon)return;
    var hadPrev=S.rows.some(function(r){return r.d<mon;}),c=fbCounts(),need=!backupName();
    try{localStorage.setItem('naite_bk_nudge',mon);}catch(e){}
    if(!last&&!hadPrev)return;            // 처음 쓰는 사람·지난달 기록 없음 → 다음 달부터
    if(!hadPrev||!need)return;
    if(sheetEl&&!sheetEl.hidden)return;
    var m=+mon.slice(5,7),pm=m===1?12:m-1;
    var html='<h3>🌱 '+m+'월이 시작됐습니다</h3><p class="sub">'+pm+'월에 쌓은 기록, 지금 백업해 두면 폰을 바꿔도 그대로 이어서 볼 수 있습니다.</p>'+
      (backupName()?'<p class="bk-note">읽기 기록은 <b>'+esc(backupName())+'</b> 이름으로 백업돼 있습니다 ✓</p>':'<button type="button" class="pri" data-bk="make">기록 백업하기</button>')+'<button type="button" class="subtle" data-sclose>다음에 할게요</button>';
    var sh=openSheet(html);
    sh.querySelectorAll('[data-bk]').forEach(function(b){b.onclick=function(){openBackup(b.getAttribute('data-bk'));};});
    var cl=sh.querySelector('[data-sclose]');if(cl)cl.onclick=closeSheet;
    fbWire(sh);
    if(S.onEvent)S.onEvent('backup_nudge',{bk:backupName()?1:0});
  }
  function allPhotoKeys(){var o=[];Object.keys(S.photoList||{}).forEach(function(d){S.photoList[d].forEach(function(x){o.push(x.k);});});(S.wbList||[]).forEach(function(x){o.push(x.k);});return o;}
  function blobOf(k){var L=k.indexOf('wb:')===0?S.wbList:(S.photoList[pday(k)]||[]);var x=L.filter(function(y){return y.k===k;})[0];return x&&x.b;}
  function blobB64(bl){return new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(){res(String(fr.result).split(',')[1]||'');};fr.onerror=rej;fr.readAsDataURL(bl);});}
  /* ── 인증 사진: 이 폰 안(IndexedDB)에만 날짜별 최대 3장. 서버에는 올리지 않음 ── */
  var PDB=null;
  function pdb(){
    if(!PDB)PDB=new Promise(function(res,rej){try{var r=indexedDB.open('naite_photos',1);r.onupgradeneeded=function(){r.result.createObjectStore('p');};r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};}catch(e){rej(e);}});
    return PDB;
  }
  function ptx(mode,fn){return pdb().then(function(db){return new Promise(function(res,rej){var tx=db.transaction('p',mode);fn(tx.objectStore('p'));tx.oncomplete=function(){res();};tx.onerror=function(){rej(tx.error);};});});}
  /* ── 사진 서버 보관(2026-11-17 운영자 결정): 인증 사진·워크북 사진을 Edge Function photo-backup(비공개 저장소)에 올리고,
   * 같은 기록 ID를 쓰는 다른 폰(이어보기·아빠와 같이 쓰기)은 열 때 받아옴. 함수가 없거나 오프라인이면 줄(naite_photo_q)에 두고 다음에.
   * 처음 한 번은 이 폰에 있던 사진을 전부 올림(naite_photo_synced) */
  var PQ_KEY='naite_photo_q',PSYNC_KEY='naite_photo_synced';
  function photoFn(){var u=(typeof SUPA_URL!=='undefined'&&SUPA_URL)||(S&&S.client&&S.client.supabaseUrl)||'';return u?u+'/functions/v1/photo-backup':'';}
  function pqGet(){try{return JSON.parse(localStorage.getItem(PQ_KEY)||'[]')||[];}catch(e){return [];}}
  function pqSet(q){try{localStorage.setItem(PQ_KEY,JSON.stringify(q));}catch(e){}}
  function opKey(x){return x.charAt(0)==='-'?x.slice(1):x;}
  function pqAdd(op){if(!S)return;var q=pqGet().filter(function(x){return opKey(x)!==opKey(op);});q.push(op);pqSet(q);flushPhotos();}
  function queueAllPhotos(){if(!S)return;var q=pqGet(),has={};q.forEach(function(x){has[opKey(x)]=1;});allPhotoKeys().forEach(function(k){if(!has[k])q.push(k);});pqSet(q);try{localStorage.setItem(PSYNC_KEY,'1');}catch(e){}flushPhotos();}
  function pfetch(body){var u=photoFn();if(!u)return Promise.reject({});
    return fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json().catch(function(){return {};}).then(function(j){if(!r.ok||j.error)throw j;return j;});});}
  function flushPhotos(){
    if(!S||S.pBusy)return;var q=pqGet();if(!q.length)return;
    var st=S,op=q[0],k=opKey(op);st.pBusy=1;
    var go=op!==k?pfetch({a:'del',reader:st.reader,key:k}):(function(){var bl=blobOf(k);if(!bl)return Promise.resolve({});return blobB64(bl).then(function(d){return pfetch({a:'put',reader:st.reader,key:k,data:d});});})();
    go.then(function(){st.pBusy=0;if(st!==S)return;pqSet(pqGet().filter(function(x){return x!==op;}));flushPhotos();},
      function(e){st.pBusy=0;if(st!==S)return;var er=e&&e.error;
        if(er==='key'||er==='data'){pqSet(pqGet().filter(function(x){return x!==op;}));flushPhotos();return;} // 이 한 장만 건너뜀
        if(er==='full'&&!st.pFullTold){st.pFullTold=1;toast('나이테에 보관할 수 있는 사진 수를 넘었습니다. 사진은 이 폰에는 그대로 있습니다.');}
      }); // 그 밖(기록 전·함수 없음·오프라인)은 줄에 두고 다음에
  }
  function pullPhotos(){
    if(!S||S.pPulled&&Date.now()-S.pPulled<3e5)return;var st=S;st.pPulled=Date.now();
    pfetch({a:'list',reader:st.reader}).then(function(j){
      if(st!==S)return;var have={},pend={};allPhotoKeys().forEach(function(k){have[k]=1;});pqGet().forEach(function(x){pend[opKey(x)]=1;});
      var need=(j.files||[]).filter(function(f){return f&&f.key&&f.url&&!have[f.key]&&!pend[f.key];}).slice(0,90);
      need.reduce(function(pr,f){return pr.then(function(){return fetch(f.url).then(function(r){if(!r.ok)throw 0;return r.blob();}).then(function(bl){
          if(st!==S)return;if(f.key.indexOf('wb:')===0)addWbMem(f.key,bl);else addPhotoMem(f.key,bl);
          return ptx('readwrite',function(o){o.put(bl,f.key);});}).catch(function(){});});},Promise.resolve())
        .then(function(){if(st===S&&need.length)paint();});
    },function(){});
  }
  function syncPhotos(){var done='';try{done=localStorage.getItem(PSYNC_KEY)||'';}catch(e){}if(!done)queueAllPhotos();else flushPhotos();pullPhotos();}
  // 하루 여러 장: S.photoList[날짜]=[{k,b,u}] (찍은 순서). S.photoUrls/photoBlobs[날짜]는 그날 마지막 사진(달력 이미지·N일째 계산용)
  var PMAX=3;
  function pday(k){return String(k).slice(0,10);}
  function syncDay(day){
    var L=S.photoList[day];
    if(L&&L.length){S.photoBlobs[day]=L[L.length-1].b;S.photoUrls[day]=L[L.length-1].u;}
    else{delete S.photoList[day];delete S.photoBlobs[day];delete S.photoUrls[day];}
  }
  function addPhotoMem(k,blob){
    var day=pday(k),L=S.photoList[day]||(S.photoList[day]=[]);
    L.push({k:k,b:blob,u:URL.createObjectURL(blob)});L.sort(function(a,b){return a.k<b.k?-1:a.k>b.k?1:0;});syncDay(day);
  }
  function loadPhotos(){
    pdb().then(function(db){return new Promise(function(res){var o={},tx=db.transaction('p','readonly');
      tx.objectStore('p').openCursor().onsuccess=function(e){var c=e.target.result;if(c){o[c.key]=c.value;c.continue();}};
      tx.oncomplete=function(){res(o);};tx.onerror=function(){res(o);};});})
    .then(function(o){if(!S)return;Object.keys(o).forEach(function(k){if(String(k).indexOf('wb:')===0)addWbMem(k,o[k]);else addPhotoMem(k,o[k]);});paint();syncPhotos();setTimeout(monthNudge,1800);},function(){setTimeout(monthNudge,1800);});
  }
  // 긴 변 1080px JPEG로 줄여서 저장(한 장 100~200KB). 하루 PMAX장이 넘으면 그날 가장 먼저 찍은 사진을 지움
  function savePhoto(day,im,cb){
    var r=Math.min(1,1080/Math.max(im.width,im.height)),cv=document.createElement('canvas');
    cv.width=Math.round(im.width*r);cv.height=Math.round(im.height*r);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);
    cv.toBlob(function(bl){if(!bl||!S)return;
      var L=S.photoList[day]||[],k=L.length?day+'#'+Date.now():day,drop=[];
      addPhotoMem(k,bl);
      while(S.photoList[day].length>PMAX){var x=S.photoList[day].shift();URL.revokeObjectURL(x.u);drop.push(x.k);}
      syncDay(day);paint();
      ptx('readwrite',function(st){st.put(bl,k);drop.forEach(function(d){st.delete(d);});}).catch(function(){});
      drop.forEach(function(d){pqAdd('-'+d);});pqAdd(k);
      if(cb)cb(k,drop.length);
    },'image/jpeg',.82);
  }
  function delPhoto(day,k){if(!S)return;
    var L=S.photoList[day]||[],keys=[];
    S.photoList[day]=L.filter(function(x){if(k&&x.k!==k)return true;URL.revokeObjectURL(x.u);keys.push(x.k);return false;});
    syncDay(day);paint();ptx('readwrite',function(st){keys.forEach(function(d){st.delete(d);});}).catch(function(){});
    keys.forEach(function(d){pqAdd('-'+d);});
  }

  // 사진 파일 → 그릴 수 있는 이미지(사진 방향 정보 반영)
  function loadPhoto(f){
    var p=window.createImageBitmap?createImageBitmap(f,{imageOrientation:'from-image'}).catch(function(){return viaImg();}):viaImg();
    return p.then(shrink);
    function viaImg(){return new Promise(function(res,rej){var u=URL.createObjectURL(f),im=new Image();im.onload=function(){res(im);};im.onerror=rej;im.src=u;});}
  }
  function shrink(im){
    var w=im.width||im.naturalWidth,h=im.height||im.naturalHeight,r=2000/Math.max(w,h);
    if(!(r<1))return im;
    var c=document.createElement('canvas');c.width=Math.round(w*r);c.height=Math.round(h*r);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
    if(im.close)im.close();
    return c;
  }
  // 앱 안에서 바로 찍기: 폰 카메라 앱으로 넘어가면 그 사이 안드로이드가 설치 앱을 닫아 사진이 안 들어오는 경우가 있어서
  function canCamera(){return !!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.isSecureContext!==false);}
  // 인증 사진 오버레이(리본·프레임·필름): 찍는 화면에 실시간으로 띄우고, 찍은 사진에 같은 모양으로 그려 넣음
  var TPLS=[['ribbon','리본'],['frame','프레임'],['film','필름']];
  function getTpl(){try{var t=localStorage.getItem('naite_stamp_tpl');return /^(ribbon|frame|film)$/.test(t)?t:'ribbon';}catch(e){return 'ribbon';}}
  function setTpl(t){try{localStorage.setItem('naite_stamp_tpl',t);}catch(e){}}
  function stampLines(day){
    var t=logicalToday(),isT=!day||day===t;day=day||t;
    var d=new Date(),dd=dateOf(day),h=d.getHours(),pre=day.slice(0,8),days={};
    // 'N일째' = 이번 달 1일~그날까지 책을 기록했거나 인증샷을 찍은 날 수(그날 포함). 2026-11-10: 예전엔 책 기록한 날만 세서, 사진만 찍은 날이 끼면 같은 숫자가 반복됐음
    S.rows.forEach(function(r){if(r.d.indexOf(pre)===0&&r.d<=day)days[r.d]=1;});
    Object.keys(S.photoUrls||{}).forEach(function(k){if(k.indexOf(pre)===0&&k<=day)days[k]=1;});days[day]=1;
    return {a:(dd.getMonth()+1)+'월 '+dd.getDate()+'일 ('+WD[dd.getDay()]+')',b:isT?(h<12?'오전 ':'오후 ')+((h%12)||12)+':'+pad(d.getMinutes()):'',
      c:'나이테 한달5권 스터디 · '+(dd.getMonth()+1)+'월 '+cntKeys(days)+'일째',ig:'@naite_library'};
  }
  var OVL_RING='<svg class="ovl-ring" viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="17" stroke="#fff" stroke-width="2"/><circle cx="20" cy="20" r="11" stroke="#fff" stroke-width="2" opacity=".72"/><circle cx="20" cy="20" r="5.5" stroke="#fff" stroke-width="2" opacity=".5"/><circle cx="20" cy="4.5" r="2.4" fill="#E3A869"/></svg>';
  var OVL_IG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>';
  var OVL_LOCK_RING='<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="17" stroke="#fff" stroke-width="2.2"/><circle cx="20" cy="20" r="11" stroke="#fff" stroke-width="2.2" opacity=".72"/><circle cx="20" cy="20" r="5.5" stroke="#fff" stroke-width="2.2" opacity=".5"/><circle cx="20" cy="3.6" r="2.6" fill="#E3A869"/></svg>';
  function ovlHtml(tpl){return '<div class="ovl t-'+tpl+'" aria-hidden="true"><div class="ovl-scrim"></div><div class="ovl-frame"></div><div class="ovl-body">'+OVL_RING+
    '<div class="ovl-lock">'+OVL_LOCK_RING+'<span>나이테</span></div><i class="ovl-rule"></i>'+
    '<div class="ovl-date" data-s1></div><div class="ovl-time" data-s2></div><div class="ovl-sub"><span class="sep"></span><span data-s3></span></div><div class="ovl-ig">'+OVL_IG+'<span>@naite_library</span></div></div></div>';}
  // 캔버스에 같은 오버레이 그리기(디자인 기준 폭 352px → u 배율)
  function stampFonts(){
    if(!document.fonts||!document.fonts.load)return Promise.resolve();
    return Promise.all([document.fonts.load('700 40px "Gowun Batang"','나이테 0123456789월일오전후금토 ()'),document.fonts.load('700 26px "Noto Sans KR"','한달5권 스터디 월일째 @naite_library')]).catch(function(){});
  }
  function drawRibbon(c,W,H,day){
    var L=stampLines(day),k=W/1440,serif='"Gowun Batang",Georgia,serif',sans='"Noto Sans KR",sans-serif',cx=W/2;
    c.save();
    var g=c.createLinearGradient(0,H,0,0);g.addColorStop(0,'rgba(14,20,11,.24)');g.addColorStop(.18,'rgba(14,20,11,.13)');g.addColorStop(.3,'rgba(14,20,11,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
    function sh(){c.shadowColor='rgba(0,0,0,.62)';c.shadowBlur=16*k;c.shadowOffsetX=0;c.shadowOffsetY=2*k;}
    function ls(v){try{c.letterSpacing=v;}catch(e){}}
    c.textAlign='left';c.textBaseline='middle';c.fillStyle='#fff';
    var y=H-H*0.05,f;
    // @naite_library + 아이콘
    f=26*k;c.font='700 '+f+'px '+sans;var ig='@naite_library',iw=f*.9,tw=c.measureText(ig).width,tot=iw+10*k+tw,x0=cx-tot/2,ly=y-f*.7;
    sh();c.globalAlpha=.88;c.strokeStyle='#fff';c.lineWidth=2.4*k;rrect(c,x0+iw*.1,ly-iw*.4,iw*.8,iw*.8,iw*.22);c.stroke();c.beginPath();c.arc(x0+iw/2,ly,iw*.18,0,Math.PI*2);c.stroke();
    c.fillText(ig,x0+iw+10*k,ly);c.globalAlpha=1;
    y=ly-f*.7-16*k;
    // 부제: 꿀색 점 + 한달5권 스터디 · 10월 N일째
    f=26*k;c.font='700 '+f+'px '+sans;ls((f*.04)+'px');var subT=L.c.replace(/^나이테 /,''),sw=c.measureText(subT).width,dot=8*k,st=dot+10*k+sw,sx=cx-st/2,sy=y-f*.7;
    c.globalAlpha=.92;c.fillStyle='#E3A869';c.beginPath();c.arc(sx+dot/2,sy,dot/2,0,Math.PI*2);c.fill();c.fillStyle='#fff';c.fillText(subT,sx+dot+10*k,sy);c.globalAlpha=1;ls('0px');
    y=sy-f*.7-10*k;
    // 날짜(+시간) 한 줄
    f=36*k;c.font='700 '+f+'px '+serif;c.textAlign='center';var dl=L.b?L.a+' '+L.b:L.a,dy=y-f*.7;c.fillText(dl,cx,dy);
    y=dy-f*.7-22*k;
    // 가는 선
    c.shadowColor='transparent';c.fillStyle='rgba(255,255,255,.55)';c.fillRect(cx-140*k,y-1.5*k,280*k,1.5*k);
    y=y-1.5*k-28*k;
    // 락업: 링 마크 112 + 간격 20 + 나이테 96
    var R=112*k,gap=20*k;f=96*k;c.font='700 '+f+'px '+serif;ls((-f*.01)+'px');var nw=c.measureText('나이테').width,lw=R+gap+nw,lx=cx-lw/2,lcy=y-R/2;
    c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=20*k;c.shadowOffsetY=4*k;
    var s2=R/40,rx=lx+R/2;c.strokeStyle='#fff';c.lineWidth=2.2*s2;
    [[17,1],[11,.72],[5.5,.5]].forEach(function(q){c.globalAlpha=q[1];c.beginPath();c.arc(rx,lcy,q[0]*s2,0,Math.PI*2);c.stroke();});
    c.globalAlpha=1;c.fillStyle='#E3A869';c.beginPath();c.arc(rx,lcy-R/2+3.6*s2,2.6*s2,0,Math.PI*2);c.fill();
    c.fillStyle='#fff';c.textAlign='left';c.fillText('나이테',lx+R+gap,lcy+f*.04);ls('0px');
    c.restore();
  }
  function drawOvl(c,W,H,tpl,day){
    if(tpl==='ribbon'){drawRibbon(c,W,H,day);return;}
    var L=stampLines(day),u=W/352,film=tpl==='film',mono='ui-monospace,"Roboto Mono",monospace',serif='"Gowun Batang",Georgia,serif',sans='"Noto Sans KR",sans-serif';
    c.save();
    var g;
    if(tpl==='ribbon'){g=c.createLinearGradient(0,H,0,0);g.addColorStop(.02,'rgba(14,20,11,.78)');g.addColorStop(.30,'rgba(14,20,11,.28)');g.addColorStop(.56,'rgba(14,20,11,0)');c.fillStyle=g;c.fillRect(0,0,W,H);}
    else if(tpl==='frame'){g=c.createLinearGradient(0,H,0,0);g.addColorStop(.01,'rgba(14,20,11,.24)');g.addColorStop(.28,'rgba(14,20,11,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
      c.strokeStyle='rgba(255,248,236,.9)';c.lineWidth=1.6*u;rrect(c,13*u,13*u,W-26*u,H-26*u,9*u);c.stroke();}
    else{g=c.createRadialGradient(W,H,0,W,H,Math.max(W,H)*.75);g.addColorStop(0,'rgba(0,0,0,.36)');g.addColorStop(.5,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,W,H);}
    var fs=film?17:tpl==='frame'?20:23,big=fs*u,lh=big*1.12,sub=(film?11:12.5)*u,igf=11*u,ring=26*u;
    var bottom=(film?16:tpl==='frame'?26:22)*u,cx=W/2,right=W-16*u,align=film?'right':'center';
    var y=H-bottom; // 아래에서 위로 쌓기
    function shadow(col,b){c.shadowColor=col;c.shadowBlur=b*u;c.shadowOffsetY=0;}
    function text(t,font,col,yy,ls){c.font=font;c.fillStyle=col;c.textAlign=align;c.textBaseline='middle';c.fillText(t,film?right:cx,yy);}
    // @handle + 아이콘
    c.font='700 '+igf+'px '+(film?mono:sans);var igw=c.measureText(L.ig).width,iw=12*u,tot=iw+5*u+igw,ix=film?right-tot:cx-tot/2,iy=y-igf*.75;
    shadow(film?'rgba(0,0,0,0)':'rgba(0,0,0,.5)',6);c.globalAlpha=film?.92:.85;
    var igc=film?'#FFD6A8':'#fff';c.strokeStyle=igc;c.lineWidth=2.1*u*.5;rrect(c,ix+iw*.125,iy-iw*.375,iw*.75,iw*.75,iw*.21);c.stroke();c.beginPath();c.arc(ix+iw/2,iy,iw/6,0,Math.PI*2);c.stroke();
    c.fillStyle=igc;c.textAlign='left';c.textBaseline='middle';c.fillText(L.ig,ix+iw+5*u,iy);c.globalAlpha=1;
    y=iy-igf*.75-6*u;
    // 스터디 줄(점 + 글)
    c.font='700 '+sub+'px '+(film?mono:sans);var sw=c.measureText(L.c).width,dot=5*u,stot=dot+8*u+sw,sx=film?right-stot:cx-stot/2,sy=y-sub*.75;
    shadow(film?'rgba(255,150,60,.4)':'rgba(0,0,0,.5)',8);
    c.fillStyle=film?'#FFBE7A':'#B87343';c.beginPath();c.arc(sx+dot/2,sy,dot/2,0,Math.PI*2);c.fill();
    c.fillStyle=film?'#FFD6A8':'#fff';c.textAlign='left';c.fillText(L.c,sx+dot+8*u,sy);
    y=sy-sub*.75-7*u;
    // 시간, 날짜
    var bf=film?'700 '+big+'px '+mono:'700 '+big+'px '+serif,bc=film?'#FFBE7A':'#fff';
    shadow(film?'rgba(255,150,60,.5)':'rgba(0,0,0,.5)',film?12:14);
    if(L.b){text(L.b,bf,bc,y-lh/2);y-=lh;}text(L.a,bf,bc,y-lh/2);y-=lh;
    // 링 마크(리본·프레임)
    if(!film){c.shadowBlur=0;var rr=ring/2,rx=cx,ry=y-(tpl==='frame'?7:9)*u-rr;c.strokeStyle='#fff';c.lineWidth=2*u*26/40;
      [[17,1],[11,.72],[5.5,.5]].forEach(function(k){c.globalAlpha=k[1];c.beginPath();c.arc(rx,ry,rr*k[0]/20,0,Math.PI*2);c.stroke();});
      c.globalAlpha=1;c.fillStyle='#E3A869';c.beginPath();c.arc(rx,ry-rr*15.5/20,rr*2.4/20,0,Math.PI*2);c.fill();}
    c.restore();
  }
  // 밝게(2027-01-02): 앱 안 카메라는 영상을 그대로 저장해 기본 카메라보다 어두움. 평균 밝기를 재서 .62까지 올림(최대 2.4배 곡선).
  // 폰이 노출을 맞춰 어두운 방도 평균 .45쯤으로 들어오므로(운영자 폰: 켜도 똑같음) 켜 두면 아주 밝은 화면(.75 이상)만 빼고 늘 1.2 이상.
  // v → 1-(1-v)^g 곡선이라 밝은 곳이 하얗게 날아가지 않음. k = 미리보기 CSS brightness 배율
  function briOf(src,w,h){
    var c=document.createElement('canvas');c.width=48;c.height=64;var x=c.getContext('2d',{willReadFrequently:true});x.drawImage(src,0,0,w,h,0,0,48,64);
    var d=x.getImageData(0,0,48,64).data,L=[],s=0,i,l;for(i=0;i<d.length;i+=4){l=.299*d[i]+.587*d[i+1]+.114*d[i+2];L.push(l);s+=l;}
    var m=Math.max(s/L.length/255,.02);if(m>=.75)return {g:1,k:1};
    L.sort(function(a,b){return a-b;});var hi=L[Math.floor(L.length*.97)]; // 흰 종이·조명이 있으면 조금 덜
    var g=Math.max(1.2,Math.min(hi>235?1.8:2.4,Math.log(.38)/Math.log(1-m)));return {g:g,k:(1-Math.pow(1-m,g))/m};
  }
  function briDraw(x,W,H,g){if(g<1.03)return;
    var T=new Uint8ClampedArray(256),i;for(i=0;i<256;i++)T[i]=Math.round(255*(1-Math.pow(1-i/255,g)));
    var im=x.getImageData(0,0,W,H),d=im.data,s=1+Math.min(.25,(g-1)*.25),r,e,b,y; // s: 밝히면 색이 옅어져 그만큼 진하게
    for(i=0;i<d.length;i+=4){r=T[d[i]];e=T[d[i+1]];b=T[d[i+2]];y=.299*r+.587*e+.114*b;d[i]=y+(r-y)*s;d[i+1]=y+(e-y)*s;d[i+2]=y+(b-y)*s;}x.putImageData(im,0,0);
  }
  function getBri(){try{return localStorage.getItem('naite_stamp_bri')!=='0';}catch(e){return true;}}
  // opt: stamp(글씨 디자인), day, album(f): '앨범' 버튼. f()를 부르면 카메라가 닫힘(사진을 고른 뒤에만)
  function openCamera(opt){
    opt=opt||{};var facing='environment',tpl=getTpl(),briOn=getBri();
    function getStream(){return navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:1920},height:{ideal:1440}},audio:false});}
    return getStream().then(function(stream){
      return new Promise(function(res){
        var ov=document.createElement('div');ov.className='rl-cam';
        ov.innerHTML='<div class="rl-cam-top"><button type="button" class="cam-x" data-camx aria-label="닫기">'+svg(16,IC.x,2.4)+'</button><span class="lbl">'+(opt.stamp?'인증샷 찍기':'사진 찍기')+'</span><span style="width:34px"></span></div>'+
          '<div class="rl-cam-stage"><div class="rl-frame"><video playsinline autoplay muted></video>'+(opt.stamp?ovlHtml(tpl):'')+'</div></div>'+
          '<div class="rl-cam-bottom">'+(opt.stamp?'<div class="rl-styles" role="group" aria-label="글씨 디자인">'+TPLS.map(function(t){return '<button type="button" class="schip" data-tpl="'+t[0]+'" aria-pressed="'+(t[0]===tpl)+'">'+t[1]+'</button>';}).join('')+'<i class="sdiv" aria-hidden="true"></i><button type="button" class="schip sun" data-cambri aria-pressed="'+briOn+'">☀️ 밝게</button></div>':'')+
          '<div class="cam-row"><button type="button" class="cam-alb" data-camalb>'+svg(20,IC.photo,2)+'<span>앨범</span></button><button type="button" class="shot" data-camshot aria-label="사진 찍기"></button>'+
          '<button type="button" class="flip" data-camflip aria-label="앞뒤 카메라 바꾸기">'+svg(22,IC.flip,2)+'</button></div></div>';
        document.body.appendChild(ov);
        var v=ov.querySelector('video'),frame=ov.querySelector('.rl-frame'),tick=null,btick=null;
        function attach(st){stream=st;v.srcObject=st;try{v.play();}catch(e){}v.classList.toggle('mirror',facing==='user');}
        function fit(){if(!v.videoWidth)return;var ar=v.videoWidth/v.videoHeight;frame.style.aspectRatio=v.videoWidth+' / '+v.videoHeight;frame.style.width='min(100cqw, calc(100cqh * '+ar.toFixed(4)+'))';}
        v.addEventListener('loadedmetadata',fit);v.addEventListener('resize',fit);
        function paintStamp(){if(!opt.stamp)return;var L=stampLines(opt.day),rb=tpl==='ribbon';ov.querySelector('[data-s1]').textContent=rb&&L.b?L.a+' '+L.b:L.a;ov.querySelector('[data-s2]').textContent=rb?'':L.b;ov.querySelector('[data-s3]').textContent=rb?L.c.replace(/^나이테 /,''):L.c;}
        paintStamp();if(opt.stamp)tick=setInterval(paintStamp,10000);
        ov.querySelectorAll('[data-tpl]').forEach(function(b){b.onclick=function(){tpl=b.getAttribute('data-tpl');setTpl(tpl);
          ov.querySelectorAll('[data-tpl]').forEach(function(x){x.setAttribute('aria-pressed',x===b);});
          var o=ov.querySelector('.ovl');o.className='ovl t-'+tpl;paintStamp();};});
        var re=false; // 앨범에 다녀온 사이 폰이 카메라를 껐으면 다시 켬
        function briShow(){var tk=stream.getVideoTracks()[0];if(tk&&tk.readyState==='ended'&&!re&&!document.hidden){re=true;getStream().then(function(st){re=false;if(!ov.isConnected){st.getTracks().forEach(function(x){x.stop();});return;}attach(st);},function(){});return;}
          if(!v.videoWidth)return;var k=briOn?briOf(v,v.videoWidth,v.videoHeight).k:1;v.style.filter=k>1.03?'brightness('+k.toFixed(2)+')':'';}
        btick=setInterval(briShow,500);
        ov.querySelector('[data-cambri]').onclick=function(){briOn=!briOn;this.setAttribute('aria-pressed',briOn);try{localStorage.setItem('naite_stamp_bri',briOn?'1':'0');}catch(e){}briShow();};
        ov.querySelector('[data-camalb]').onclick=function(){opt.album(function(){end(null);});};
        attach(stream);
        function stop(){stream.getTracks().forEach(function(t){t.stop();});}
        function end(r){clearInterval(tick);clearInterval(btick);stop();ov.remove();res(r);}
        ov.querySelectorAll('[data-camx]').forEach(function(b){b.onclick=function(){end(null);};});
        ov.querySelector('[data-camflip]').onclick=function(){facing=facing==='user'?'environment':'user';stop();getStream().then(attach,function(){toast('카메라를 바꾸지 못했습니다.');});};
        ov.querySelector('[data-camshot]').onclick=function(){
          if(!v.videoWidth)return;
          var c=document.createElement('canvas'),W=c.width=v.videoWidth,H=c.height=v.videoHeight,x=c.getContext('2d');
          if(facing==='user'){x.save();x.translate(W,0);x.scale(-1,1);x.drawImage(v,0,0);x.restore();}else x.drawImage(v,0,0);
          var b=briOn?briOf(c,W,H).g:1;briDraw(x,W,H,b);
          var t0=tpl;stampFonts().then(function(){drawOvl(x,W,H,t0,opt.day);c.tpl=t0;c.bri=briOn?+b.toFixed(2):0;end(c);});};
      });
    });
  }
  // 날짜 스탬프 사진: 바로 카메라 → 찍은 사진(오버레이 포함)이 곧 인증 사진, 달력에도 저장
  function openStampCamera(day){
    day=day||logicalToday();
    if(!canCamera()){toast('이 폰에서는 앱 안 카메라를 열 수 없습니다. 앨범 사진으로 넣어 주세요.');openStampAlbum(day);return;}
    if(S.onEvent)S.onEvent('stamp_camera_open',{day:day});
    openCamera({stamp:true,day:day,album:function(f){openStampAlbum(day,f);}}).then(function(c){if(c)showStampResult(day,c);},
      function(e){camDeny(function(){openStampAlbum(day);});if(S.onEvent)S.onEvent('camera_fail',{err:(e&&e.name)||'',from:'stamp'});});
  }
  // 카메라가 안 열릴 때: 앨범으로 바로 이어 주고, 켜는 방법은 그 폰 것만(크롬·애플 공식 안내 경로)
  function camDeny(album){
    var ios=isiOS(),app=inAppName();
    var sh=openSheet('<h3>카메라를 열지 못했습니다</h3><p class="sub">앨범에 있는 사진으로도 인증샷을 만들 수 있습니다.</p><button type="button" class="pri" data-cdalb>앨범에서 고르기</button>'+
      '<div class="cam-how"><b>카메라 켜는 방법</b>'+(app?esc(app)+' 안에서는 카메라가 안 열릴 수 있습니다. '+(ios?'사파리':'크롬')+'에서 열어 주세요.':
        ios?'아이폰 설정 → 앱 → Safari → 카메라 → 허용<br>바꾼 뒤 앱을 닫았다가 다시 여세요.':'크롬 오른쪽 위 ⋮ → 설정 → 사이트 설정 → 카메라 → 차단된 나이테 주소를 눌러 허용<br>바꾼 뒤 앱을 닫았다가 다시 여세요.')+'</div>'+
      '<button type="button" class="subtle" data-sclose>닫기</button>');
    sh.querySelector('[data-sclose]').onclick=closeSheet;
    sh.querySelector('[data-cdalb]').onclick=function(){closeSheet();album();};
  }
  // 앨범 사진 고르기 → 날짜 스탬프를 넣은 캔버스. picked: 사진을 골랐을 때(안 고르면 안 불림)
  function pickStamp(day,done,picked){
    var inp=document.createElement('input');inp.type='file';inp.accept='image/*';
    inp.onchange=function(){clearPick();var f=inp.files&&inp.files[0];if(!f)return;if(picked)picked();
      loadPhoto(f).then(function(im){
        var c=document.createElement('canvas'),W=c.width=im.width||im.naturalWidth,H=c.height=im.height||im.naturalHeight,x=c.getContext('2d'),tpl=getTpl();
        x.drawImage(im,0,0,W,H);stampFonts().then(function(){drawOvl(x,W,H,tpl,day);c.tpl=tpl;done(c);});
      },function(){toast('사진을 열지 못했습니다. 다른 사진으로 해 주세요.');});};
    markPick();inp.click();
  }
  // 앨범 사진에 그날 날짜 스탬프를 넣기
  function openStampAlbum(day,picked){
    pickStamp(day,function(c){showStampResult(day,c);if(S.onEvent)S.onEvent('stamp_album',{day:day});},picked);
  }
  function showStampResult(day,c){
    var savedK=null;
    savePhoto(day,c,function(k,dropped){savedK=k;if(dropped)toast('하루 사진은 '+PMAX+'장까지입니다. 가장 먼저 찍은 사진을 지웠습니다.');});
    var meta={day:day,tpl:c.tpl||''},ov=document.createElement('div'),noRec=!S.rows.some(function(r){return r.d===day;});ov.className='rl-cam rl-after';
    ov.innerHTML='<div class="rl-cam-top"><button type="button" class="cam-x" data-ax aria-label="닫기">'+svg(16,IC.x,2.4)+'</button><span class="at">'+esc(dayWord(day))+' 인증샷</span><span style="width:34px"></span></div>'+
      '<div class="rl-photo"><p class="rv-empty">이미지를 만드는 중…</p></div>'+
      '<div class="rl-saved">'+svg(17,IC.check,2.6)+'달력에 저장했습니다<button type="button" data-agocal>달력에서 보기</button></div>'+
      (noRec?'<div class="rl-ask"><span>이날 읽은 책도 기록할까요?</span><button type="button" data-arec>책 기록하기</button></div>':'')+
      '<div class="rl-after-actions"><div class="row"></div><p class="rl-note" hidden></p><button type="button" class="retake" data-aretake>다시 찍기</button></div>';
    document.body.appendChild(ov);document.documentElement.classList.add('rl-lock');
    function close(){ov.remove();document.documentElement.classList.remove('rl-lock');}
    ov.querySelector('[data-ax]').onclick=close;
    ov.querySelector('[data-agocal]').onclick=function(){close();goCal(day);};
    var ar=ov.querySelector('[data-arec]');if(ar)ar.onclick=function(){close();openRecordSheet(day);};
    ov.querySelector('[data-aretake]').onclick=function(){if(savedK)delPhoto(day,savedK);close();openStampCamera(day);};
    if(S.onEvent)S.onEvent('stamp_photo_open',c.bri===undefined?{day:day,tpl:c.tpl||'',src:'album'}:{day:day,tpl:c.tpl||'',bri:c.bri});
    c.toBlob(function(blob){
      if(!blob){ov.querySelector('.rl-photo').innerHTML='<p class="rv-empty">이미지를 만들지 못했습니다.</p>';return;}
      var url=URL.createObjectURL(blob),name='naite-'+day+'.jpg',file=null;
      try{file=new File([blob],name,{type:'image/jpeg'});}catch(e){}
      var canShare=!!(file&&navigator.canShare&&navigator.canShare({files:[file]}));
      ov.querySelector('.rl-photo').innerHTML='<img src="'+url+'" alt="'+esc(dayWord(day))+' 인증 사진">';
      var row=ov.querySelector('.rl-after-actions .row'),note=ov.querySelector('.rl-note');
      row.innerHTML='<button type="button" class="rk-btn fill" data-ashare>'+svg(17,IC.share)+'인스타·카톡 공유</button>'+
        '<a class="rk-btn out" href="'+url+'" download="'+name+'" data-asave>'+svg(17,IC.save)+'이미지 저장</a>';
      row.querySelector('[data-asave]').addEventListener('click',function(){if(S.onEvent)S.onEvent('stamp_photo_save',meta);});
      row.querySelector('[data-ashare]').onclick=function(){
        if(!canShare){note.hidden=false;note.textContent='이 브라우저에서는 바로 공유가 안 됩니다. 이미지 저장 후 인스타·카카오톡에서 올려 주세요.';return;}
        navigator.share({files:[file]}).then(function(){if(S.onEvent)S.onEvent('stamp_photo_share',meta);},function(){});};
    },'image/jpeg',.9);
  }
  // 사진 고르러 나간 사이 앱이 다시 시작됐는지 알아보기 위한 표시
  function markPick(){try{localStorage.setItem('naite_pick',String(Date.now()));}catch(e){}}
  function clearPick(){try{localStorage.removeItem('naite_pick');}catch(e){}}
  function openShareCard(day){
    shareSheet(dayWord(day)+' 읽은 책 카드','오픈채팅에 올리면 미션 \'매일 읽어주고 인증하기\' 완료!',drawCard(day,null),'naite-'+day+'.png','share_card',{day:day});
  }

  /* ── 이번 달 읽기 달력: 날짜 칸마다 그날 읽은 표지(같은 책은 한 번, ×횟수) ── */
  // 하루 기록 → 책별로 묶기(스터디 책은 표지, 다른 책은 📚 칸)
  function dayItems(day){
    var list=[],at={};
    S.rows.filter(function(r){return r.d===day;}).sort(function(a,b){return a.t-b.t;}).forEach(function(r){
      var id=r.k==='_other'?'o:'+(r.o||''):'b:'+r.b;
      if(!(id in at)){var b=r.k==='_other'?null:S.byId[r.b];at[id]=list.length;list.push({id:id,n:0,other:r.k==='_other',title:r.k==='_other'?(r.o||'다른 책'):((b&&b.title)||''),cover:r.k==='_other'?catCover(r.o):(b&&b.cover)});}
      list[at[id]].n++;
    });
    return list;
  }
  function monthGrid(mi){ // [[null|'yyyy-mm-dd' x7] x 주]
    var first=new Date(mi.year,mi.month-1,1).getDay(),cells=[],w=[];
    for(var i=0;i<first;i++)w.push(null);
    for(var d=1;d<=mi.days;d++){w.push(mi.year+'-'+pad(mi.month)+'-'+pad(d));if(w.length===7){cells.push(w);w=[];}}
    if(w.length){while(w.length<7)w.push(null);cells.push(w);}
    return cells;
  }
  function dayInfo(ds){var it=dayItems(ds);return {it:it,sum:it.reduce(function(a,x){return a+x.n;},0),ph:S.photoUrls[ds],pl:S.photoList[ds]||[]};}
  function calendarHtml(mi,week){ // week: 날짜 7개면 그 한 줄만(홈 '최근 7일')
    var today=logicalToday();
    return '<div class="ncal"><div class="ncal-wd">'+(week?week.map(function(d){return WD[dateOf(d).getDay()];}):['일','월','화','수','목','금','토']).map(function(x,i){return '<span'+((week?x==='일':i===0)?' class="sun"':'')+'>'+x+'</span>';}).join('')+'</div><div class="ncal-grid">'+
      (week?[week]:monthGrid(mi)).map(function(w){return w.map(function(ds,i){
        if(!ds)return '<div class="nc empty"></div>';
        // 그날 사진(최근 것 먼저) + 읽은 책 표지를 한 칸에 섞어서. 장수에 따라 1·2·3·4열로 줄어듦(최대 16칸)
        var D=dayInfo(ds),it=D.it,th='',tl=[];
        D.pl.slice().reverse().forEach(function(x){tl.push('<span class="mc ph"><img src="'+x.u+'" alt=""><i>'+svg(8,IC.cam,2.6)+'</i></span>');});
        it.forEach(function(x){tl.push('<span class="mc'+(x.other?' o':'')+'">'+(x.cover?'<img src="'+esc(x.cover)+'" alt="'+esc(x.title)+'" loading="lazy">':'<i>📚</i>')+(x.n>1?'<b class="rn">'+x.n+'</b>':'')+'</span>');});
        if(tl.length>16){var more=tl.length-15;tl=tl.slice(0,15);tl.push('<span class="mc more">+'+more+'</span>');}
        var cols=tl.length<=1?1:tl.length<=4?2:tl.length<=9?3:4;
        if(tl.length)th='<span class="mg c'+cols+(tl.length===1&&D.pl.length?' p1':'')+'">'+tl.join('')+'</span>';
        var badge='';
        var cls='nc'+(ds===today?' today':'')+(ds>today?' future':'')+(D.ph?' has-p':'')+(it.length||D.ph?' has':'');
        return '<div class="'+cls+'"'+(ds<=today?' data-rcal="'+ds+'" role="button" tabindex="0" aria-label="'+(+ds.slice(5,7))+'월 '+(+ds.slice(8))+'일 '+(it.length||D.ph?'기록 보기':'기록하기')+'"':'')+'>'+
          '<span class="dn'+((week?dateOf(ds).getDay()===0:i===0)?' sun':'')+'">'+(+ds.slice(8))+'</span>'+badge+(th?'<span class="th">'+th+'</span>':'')+'</div>';
      }).join('');}).join('')+'</div></div>';
  }
  function goCal(day){
    showTab('shelf');
    setTimeout(function(){var c=document.querySelector('[data-rcal="'+day+'"]');if(!c)return;
      try{c.scrollIntoView({block:'center',behavior:'smooth'});}catch(e){c.scrollIntoView();}
      c.classList.remove('flash');void c.offsetWidth;c.classList.add('flash');},80);
    if(S.onEvent)S.onEvent('cal_from_card',{day:day});
  }
  // 기록된 날짜: 그날 읽은 책·사진 보기. 기록도 사진도 없으면 바로 기록창
  // 하루 모아 공유 이미지(4:5): 날짜 + 인증 사진(찍은 순서) + 읽은 책 표지. 칸에 맞춰 잘라서 깔끔하게
  function drawDayCard(day){
    var pl=S.photoList[day]||[],it=dayItems(day),dd=dateOf(day);
    var W=1080,H=1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;var c=cv.getContext('2d');
    var serif='"Gowun Batang",Georgia,serif',sans='"Noto Sans KR",sans-serif',title=(dd.getMonth()+1)+'월 '+dd.getDate()+'일 ('+WD[dd.getDay()]+')';
    return Promise.all([document.fonts&&document.fonts.load?Promise.all([document.fonts.load('700 76px "Gowun Batang"',title+' '+stampLines(day).c),document.fonts.load('800 30px "Noto Sans KR"','@naite_library ×0123456789')]).catch(function(){}):null]
      .concat(pl.map(function(x){return loadImg(x.u);})).concat(it.map(function(x){return loadImg(x.cover);}))).then(function(res){
      var photos=res.slice(1,1+pl.length),books=it.map(function(x,i){return {im:res[1+pl.length+i],n:x.n,other:x.other};});
      function tile(im,x,y,w,h,r,other){c.save();c.shadowColor='rgba(0,0,0,.25)';c.shadowBlur=14;c.shadowOffsetY=5;rrect(c,x,y,w,h,r);c.fillStyle=other?'#F3E7DA':'#EBEDE3';c.fill();c.restore();
        c.save();rrect(c,x,y,w,h,r);c.clip();
        if(im){var k=Math.max(w/im.width,h/im.height);c.drawImage(im,x+(w-im.width*k)/2,y+(h-im.height*k)/2,im.width*k,im.height*k);}
        else{c.font=Math.round(w*.4)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';NaiteIcon.draw(c,'books',x+w/2,y+h/2,w*.5);c.textAlign='left';c.textBaseline='alphabetic';}
        c.restore();}
      function badge(n,x,y){var t='×'+n;c.font='800 26px '+sans;var w=c.measureText(t).width+22;rrect(c,x-w+8,y-10,w,38,19);c.fillStyle='#B87343';c.fill();c.fillStyle='#fff';c.textAlign='center';c.fillText(t,x-w/2+8,y+18);c.textAlign='left';}
      var g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#F4F3EC');g.addColorStop(1,'#E8E7DC');c.fillStyle=g;c.fillRect(0,0,W,H);
      c.save();c.strokeStyle='rgba(36,86,72,.2)';c.lineWidth=1.6;
      for(var k=1;k<=8;k++){var R=19*k;c.beginPath();for(var t=0;t<=64;t++){var a=t/64*Math.PI*2,q=R*(1+.09*Math.sin(3*a+k*.7)+.05*Math.sin(5*a+k*1.3));var px=1010+q*Math.cos(a)*1.12,py=96+q*Math.sin(a);t?c.lineTo(px,py):c.moveTo(px,py);}c.closePath();c.stroke();}
      c.restore();
      var mx=90,my=92;c.lineWidth=3.4;c.strokeStyle='#245648';
      [[28,1],[19,.75],[10,.5]].forEach(function(q){c.globalAlpha=q[1];c.beginPath();c.arc(mx,my,q[0],0,Math.PI*2);c.stroke();});c.globalAlpha=1;
      c.fillStyle='#B87343';c.beginPath();c.arc(mx,my-27,4,0,Math.PI*2);c.fill();
      c.fillStyle='#245648';c.font='700 34px '+serif;c.textBaseline='middle';c.fillText('나이테',136,my+2);c.textBaseline='alphabetic';
      c.fillStyle='#23291F';c.font='700 76px '+serif;c.fillText(title,58,222);
      c.fillStyle='#545C4B';c.font='700 36px '+serif;c.fillText(stampLines(day).c,60,280); // '나이테 한달5권 스터디 · 11월 N일째' (인증 사진 스탬프와 같은 계산)
      var top=330,bot=1235,L=58,cw=W-116,n=photos.length,m=books.length;
      var coverH=n&&m?(m>5?190:250):0,gap=28,pBot=bot-(coverH?coverH+gap:0),ph=pBot-top;
      if(n===1){var w=Math.min(cw,ph*.75),h=w/.75;if(h>ph){h=ph;w=h*.75;}tile(photos[0],L+(cw-w)/2,top+(ph-h)/2,w,h,22);}
      else if(n===2){var w2=(cw-20)/2,h2=Math.min(ph,w2/.75);photos.forEach(function(im,i){tile(im,L+i*(w2+20),top+(ph-h2)/2,w2,h2,20);});}
      else if(n>=3){var w3=(cw-20*(n-1))/n,h3=Math.min(ph,w3/.75);photos.forEach(function(im,i){tile(im,L+i*(w3+20),top+(ph-h3)/2,w3,h3,18);});}
      if(m&&!n){ // 표지만: 큰 격자
        var cols=m<=2?m:m<=4?2:m<=9?3:4,rows=Math.ceil(m/cols),gg=30,rowH=bot-top,bh=(rowH-gg*(rows-1))/rows,bw=Math.min(bh*.75,(cw-gg*(cols-1))/cols);bh=bw/.75;
        var x0=L+(cw-(cols*bw+(cols-1)*gg))/2,y0=top+(rowH-(rows*bh+(rows-1)*gg))/2;
        books.forEach(function(b,i){var x=x0+(i%cols)*(bw+gg),y=y0+Math.floor(i/cols)*(bh+gg);tile(b.im,x,y,bw,bh,12,b.other);if(b.n>1)badge(b.n,x+bw,y);});
      }else if(m){ // 사진 아래 표지 한 줄
        var cy=pBot+gap,bh4=coverH,bw4=bh4*.75,g4=m>1?Math.min(24,(cw-m*bw4)/(m-1)):0;
        if(m*bw4+(m-1)*g4>cw){g4=16;bw4=(cw-(m-1)*g4)/m;bh4=bw4/.75;}
        var x4=L+(cw-(m*bw4+(m-1)*g4))/2;
        books.forEach(function(b,i){var x=x4+i*(bw4+g4),y=cy+(coverH-bh4);tile(b.im,x,y,bw4,bh4,10,b.other);if(b.n>1)badge(b.n,x+bw4,y);});
      }
      c.font='700 34px '+sans;var hs='@naite_library',hw=c.measureText(hs).width,ix=(W-(hw+50))/2,iy=1290;
      c.strokeStyle='#245648';c.lineWidth=3;rrect(c,ix,iy-17,34,34,9);c.stroke();c.beginPath();c.arc(ix+17,iy,8,0,Math.PI*2);c.stroke();c.fillStyle='#245648';c.beginPath();c.arc(ix+26.5,iy-8.5,2.2,0,Math.PI*2);c.fill();
      c.textBaseline='middle';c.fillText(hs,ix+50,iy+1);
      return new Promise(function(r2){try{cv.toBlob(function(bl){r2(bl);},'image/jpeg',.9);}catch(e){r2(null);}});
    });
  }
  // 그날 공유: 공유될 이미지를 먼저 크게 보여 주고 공유·저장. 인증샷 1장뿐인 날은 그 사진, 아니면 인증샷+표지를 모은 한 장
  // (날짜 창의 '공유·저장'과 이번 달 자료 '오늘 기록' 메뉴의 '오늘 기록 공유'가 같은 이미지)
  function shareDay(day){
    var pl=S.photoList[day]||[],it=dayItems(day),collage=!(pl.length===1&&!it.length);
    if(!pl.length&&!it.length)return;
    shareSheet(esc(dayFull(day)),collage?'인증샷과 읽은 책 표지를 한 장에 모았습니다. 이 이미지가 공유됩니다.':'이 인증샷이 그대로 공유됩니다.',
      collage?drawDayCard(day):Promise.resolve(pl[0].b),'naite-'+day+'.jpg',collage?'day_card':'day_photo',{day:day});
  }
  function openDay(day){
    var it=dayItems(day),pl=(S.photoList[day]||[]).slice(),ph=pl.length?pl[pl.length-1].u:null,sel=pl.length-1;
    if(!it.length&&!ph){openRecordSheet(day);return;}
    var sum=it.reduce(function(a,x){return a+x.n;},0),collage=!(pl.length===1&&!it.length);
    // 한 화면에 다 들어오게: 작은 갤러리 + 공유·저장·기록하기 + 글자 링크. 인증 사진 찍기는 '기록하기'(표지 누르기 + 날짜 스탬프 사진) 안에
    var sh=openSheet('<div class="cd-day"><div class="cd-head"><h3>'+esc(dayFull(day))+'</h3><span class="sub">'+(sum?'영어책 '+sum+'권':'사진만 있습니다')+'</span></div>'+
      // 사진(최근 것 먼저) + 읽은 책 표지를 옆으로 넘겨 보기
      (pl.length?'<div class="cd-gal'+(pl.length===1?' solo':'')+'">'+
        pl.map(function(x,pi){return {x:x,pi:pi};}).reverse().map(function(o){return '<figure class="gi ph" data-gpi="'+o.pi+'"><img src="'+o.x.u+'" alt="이날 인증 사진"><figcaption>'+svg(11,IC.cam,2.4)+'인증샷</figcaption></figure>';}).join('')+
      '</div>':'')+
      // 2026-12-12 사용성 개편: 책마다 한 줄(표지·제목·N번·한 줄 메모·지우기). 지우기 = 그 책의 그날 마지막 기록 1번
      (it.length?'<div class="nx-rows">'+it.map(function(x){var v=noteGet(x.id,day);
        return '<div class="nx-row"><span class="nx-cv">'+(x.cover?'<img src="'+esc(x.cover)+'" alt="">':'📚')+'</span><span class="nx-tx"><b>'+esc(x.title)+(x.n>1?' <em>'+x.n+'번</em>':'')+'</b>'+
          '<button type="button" data-dnote="'+esc(x.id)+'">'+(v?esc(v):'＋ 한 줄 메모')+'</button></span>'+
          '<button type="button" class="nx-del" data-ddel="'+esc(x.id)+'" aria-label="'+esc(x.title)+' 기록 1번 지우기">지우기</button></div>';}).join('')+'</div>':'')+
      '<div class="cd-acts">'+
        '<button type="button" data-dshare>'+svg(18,IC.share)+'<span>공유·저장</span></button>'+
        '<button type="button" class="fill" data-dadd>'+svg(18,IC.plus,2.4)+'<span>기록하기</span></button>'+
      '</div>'+
      '<div class="cd-links">'+
        (ph?'<button type="button" data-cddel>'+(pl.length>1?'고른 사진 지우기':'사진 지우기')+'</button>':'')+
        '<button type="button" data-sclose>닫기</button></div></div>');
    sh.querySelector('[data-sclose]').onclick=closeSheet;
    sh.querySelector('[data-dadd]').onclick=function(){openRecordSheet(day);};
    [].forEach.call(sh.querySelectorAll('[data-ddel]'),function(el){el.onclick=function(){
      var id=el.getAttribute('data-ddel'),hit=it.filter(function(x){return x.id===id;})[0];
      var r=S.rows.filter(function(r){return r.d===day&&(r.k==='_other'?'o:'+(r.o||''):'b:'+r.b)===id;}).sort(function(a,b){return b.t-a.t;})[0];if(!r)return;
      var row=dropRow(r.c);if(!row)return;save();paint();flush();
      if(S.onEvent)S.onEvent('record_delete',{from:'day',other:hit&&hit.other?1:0});
      if(dayItems(day).length||(S.photoList[day]||[]).length)openDay(day);else closeSheet();
      toast('<b>'+esc(shortTitle(hit?hit.title.split(',')[0]:'책'))+'</b> 기록을 지웠습니다',[['되돌리기',function(){restore(row);if(sheetEl&&!sheetEl.hidden)openDay(day);}]]);};});
    [].forEach.call(sh.querySelectorAll('[data-dnote]'),function(el){el.onclick=function(){openNoteEdit(el.getAttribute('data-dnote'),day,function(){openDay(day);});};});
    var gal=sh.querySelector('.cd-gal'),ds=sh.querySelector('[data-dsave]'),dsh=sh.querySelector('[data-dshare]'),db=sh.querySelector('[data-cddel]');
    // 고른 사진(테두리) = '고른 사진 지우기' 대상. 처음엔 마지막에 찍은 사진
    function pick(pi){sel=pi;
      [].forEach.call(sh.querySelectorAll('[data-gpi]'),function(f){f.classList.toggle('on',pl.length>1&&+f.dataset.gpi===pi);});
      if(db){delete db.dataset.sure;db.textContent=pl.length>1?'고른 사진 지우기':'사진 지우기';}}
    if(pl.length){pick(sel);[].forEach.call(gal.querySelectorAll('[data-gpi]'),function(f){f.onclick=function(){pick(+f.dataset.gpi);};});}
    // 공유·저장: 먼저 어떤 이미지가 나가는지 크게 보여 주고 그 화면에서 공유·저장. 사진 1장뿐인 날은 그 사진, 아니면 사진+표지를 모은 한 장
    dsh.onclick=function(){shareDay(day);};
    if(db)db.onclick=function(){if(!db.dataset.sure){db.dataset.sure='1';db.textContent='한 번 더 누르면 사진이 지워집니다';return;}
      var k=pl[sel].k,left=pl.length-1;delPhoto(day,k);
      if(left>0){openDay(day);toast('사진을 지웠습니다.');}else{closeSheet();toast('사진을 지웠습니다. 읽기 기록은 그대로입니다.');}};
    if(S.onEvent)S.onEvent('cal_day_open',{day:day,photo:!!ph,photos:pl.length});
  }
  // 날짜 기록창: 그 날짜를 고른 뒤 읽은 책을 표지로 누르기 + 다른 책 + 날짜 스탬프 사진
  /* 아이가 좋아한 책이면 같은 시리즈(없으면 같은 작가)의 다음 책 한 권 — 기록 창·책 정보 화면 */
  var nxShown={};
  function nextCard(el,title,reactions,alive){
    if(!(reactions||[]).some(function(x){return x==='laugh'||x==='again'||x==='talk';})){el.innerHTML='';return;}
    Promise.all([loadCat(),bpLinks(),bpShelf()]).then(function(a){
      if(!el.isConnected||(alive&&!alive()))return;
      var links=a[1],sh2=a[2],k=bkey(title),c=CATK[k],hit=null,au=false;
      [c&&c.sr,c&&c.ag].forEach(function(gid){var g=gid&&CATG[gid];if(hit||!g)return;
        g.k.some(function(x){if(x===k||!CATK[x]||!links[x]||bpMine(x).n||(sh2&&sh2.have[x]))return false;hit=x;au=!!g.au;return true;});});
      if(!hit){el.innerHTML='';return;}
      var b=CATK[hit],want=!!(sh2&&sh2.want[hit]),gb=window.NaiteGB&&NaiteGB.book(null,b.t);
      el.innerHTML='<section class="nxb"><h4>아이가 좋아했다면, '+(au?'같은 작가의':'같은 시리즈의')+' 다음 책</h4><div class="r"><span class="cv">'+(b.c?'<img src="'+esc(b.c)+'" alt="" onerror="this.remove()">':'')+'</span><div class="t"><b>'+esc(b.t)+'</b>'+(b.a?'<small>'+esc(b.a)+'</small>':'')+
        '<div class="a">'+(gb?'<a class="buy" href="'+esc(gb.url)+'" target="_blank" rel="noopener" data-gbapply="after_read" data-gbtheme="'+esc(gb.key)+'" data-gbtitle="'+esc(b.t)+'">구매하기 ›</a>':'<a href="'+esc(links[hit])+'" target="_blank" rel="noopener sponsored nofollow" data-nxbuy="'+esc(b.t)+'">가격·판본 보기 ›</a>')+(sh2?'<button type="button" data-nxwant="'+esc(hit)+'" data-nxt="'+esc(b.t)+'" aria-pressed="'+want+'">'+(want?'♥':'♡')+' 읽고 싶어요</button>':'')+'</div></div></div>'+
        (gb?'':'<p class="d">쿠팡 파트너스 활동으로 일정액의 수수료를 제공받습니다.</p>')+'</section>';
      if(!nxShown[k+'>'+hit]){nxShown[k+'>'+hit]=1;if(S.onEvent)S.onEvent('next_book_show',{title:b.t,after:title,kind:au?'author':'series'});}
    },function(){});
  }
  function openRecordSheet(day,onAdded,src){
    S.onFirst=onAdded||null; // 첫 기록 창(app.html)에서 '다른 책'으로 온 경우: 한 권 기록하면 창을 닫고 알려 줌
    // 2026-11-20 운영자 요청: 기록하기 = 따로 한 페이지. 표지는 아주 작게 한 줄 목록, 검색,
    // 이 달 스터디 책 · 내가 적은 다른 책 · 나이테 120권 · 다른 엄마들이 적은 책(2명 이상)까지 한 번에 찾기
    var dt0=monthTheme(mkMonth(+day.slice(0,4),+day.slice(5,7)));
    var key=dt0&&dt0.key||S.home.key,last=null,memo=null,memoT=0,q='',memoOpen=0,adds=[]; // adds = 이 창에서 기록한 순서(취소하면 바로 앞 책으로)
    var sh=openSheet('<div class="rp"><div class="rp-hd"><button type="button" class="bk" data-sdone aria-label="닫기">‹</button><h3>'+esc(dayWord(day))+(dayWord(day)===dayFull(day)?'':' <small>'+esc(dayFull(day))+'</small>')+' 기록</h3></div>'+
      '<div class="rp-q"><input id="rpQ" type="search" placeholder="제목·작가·주제 · 없으면 그대로 기록" autocomplete="off" enterkeyhint="search"></div>'+
      '<div class="rp-bd" data-rsbody></div>'+
      '<div class="rp-ft"><div class="rk-dayacts"><button type="button" class="rk-btn out" data-sstamp>'+svg(17,IC.cam)+'인증샷 찍기'+'</button>'+
        '<button type="button" class="rk-btn fill" data-sdone>완료</button></div>'+
        '<button type="button" class="subtle" data-salbum>앨범 사진에 날짜 스탬프 넣기</button></div></div>');
    if(sheetEl)sheetEl.classList.add('rs-page');
    var root=sh.querySelector('.rp'),box=sh.querySelector('[data-rsbody]');
    S.recSheet={day:day,render:render};
    // 2026-12-09 운영자: 처음엔 스터디 책만. 나이테 책 목록·다른 엄마 책은 검색할 때 불러옴(창이 늦게 뜨던 것)
    var catAsked=false;
    function askCat(){if(catAsked)return;catAsked=true;loadCat().then(function(){render();},function(){});loadShared();}
    function n(bid){var k=0;S.rows.forEach(function(r){if(r.b===bid&&r.d===day&&r.k!=='_other')k++;});return k;}
    function no(t){var x=bkey(t),k=0;S.rows.forEach(function(r){if(r.d===day&&r.k==='_other'&&bkey(r.o)===x)k++;});return k;}
    function cntKey(mk){return mk.indexOf('o:')===0?no(mk.slice(2)):n(+mk.slice(2));}
    // 이번 달 5권은 표지 한 줄(2027-01-01 시안 1번): 기록의 대부분인 다른 책이 첫 화면에 보이게. 찾을 때는 아래 목록과 같은 줄
    function tile(b,k){return '<button type="button" class="rp-tile'+(k?' read':'')+'" data-sb="'+b.id+'" aria-label="'+esc(b.title)+(k?' '+k+'번 기록됨, 한 번 더 기록':' 기록')+'">'+cvHtml(b.cover,b.title)+'<em>'+(k?k+'번':'+1')+'</em><b>'+esc(b.title)+'</b></button>';}
    function idByTitle(t){var x=bkey(t),hit=null;Object.keys(S.byId).forEach(function(k){if(!hit&&bkey(S.byId[k].title)===x)hit=+k;});return hit;}
    function cvHtml(src,t){return '<span class="cv">'+(src?'<img loading="lazy" src="'+esc(src)+'" alt="" onerror="this.remove()">':'')+'<i>'+esc(String(t||'?').replace(/^(the|a|an)\s+/i,'').charAt(0).toUpperCase())+'</i></span>';}
    function row(attr,title,sub,cover,k){
      return '<button type="button" class="rp-row'+(k?' read':'')+'" '+attr+'>'+cvHtml(cover,title)+'<span class="tt"><b>'+esc(title)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+(k?'<span class="cn">'+k+'번</span>':'')+'<span class="pl">+1</span></button>';}
    function render(stampKey){
      if(!document.body.contains(box)){S.recSheet=null;return;}
      var themes=shelfThemes(),books=shelfBooks(key),sum=0;
      S.rows.forEach(function(r){if(r.d===day)sum++;});
      var mi0=box.querySelector('#rsMemo');if(mi0){clearTimeout(memoT);noteSet(mi0.getAttribute('data-mk'),day,mi0.value);} // 쓰던 메모는 그 칸의 책(data-mk)에 저장. memo는 이미 다음 책일 수 있음(2026-12-24)
      var kt=themes.filter(function(t){return t.key===key;})[0],qq=bkey(q),seen={},exact=false,secs=[];
      function ok(t){var x=bkey(t);if(!x||seen[x])return false;if(qq&&x.indexOf(qq)<0&&!catHit(CATK[x],q))return false;seen[x]=1;if(qq&&x===qq)exact=true;return true;}
      var a1=[];(books||[]).forEach(function(b){if(ok(b.title))a1.push(qq?row('data-sb="'+b.id+'"',b.title,b.type||'',b.cover,n(b.id)):tile(b,n(b.id)));});
      if(!qq&&a1.length)a1=['<div class="rp-tiles" style="--n:'+(a1.length===6?6:5)+'">'+a1.join('')+'</div>'];
      secs.push([(kt?themeName(kt):'이번 달')+' 스터디 책',a1,books?'':'<p class="rv-empty">책을 불러오는 중…</p>']);
      var a2=[],mine={};S.rows.slice().sort(function(x,y){return y.t-x.t;}).forEach(function(r){if(r.k==='_other'&&r.o&&!mine[r.o]){mine[r.o]=1;if(ok(r.o))a2.push(row('data-sot="'+esc(r.o)+'"',r.o,(catOf(r.o)&&catSub(catOf(r.o)))||'내가 적은 책',catCover(r.o),no(r.o)));}});
      secs.push(['내가 적은 다른 책',a2]);
      var a3=[];(qq?(CAT||[]).slice().sort(function(a,b){return (a.k.indexOf(qq)<0)-(b.k.indexOf(qq)<0);}):[]).forEach(function(b){if(!ok(b.t))return;var id=idByTitle(b.t);
        a3.push(row(id?'data-sb="'+id+'"':'data-sot="'+esc(b.t)+'"',b.t,catSub(b),b.c,id?n(id):no(b.t)));});
      secs.push(['나이테 책 목록',a3,CAT?'':'<p class="rv-empty">불러오는 중…</p>',1]);
      var a4=[];(qq?(S.shared||[]):[]).forEach(function(x){if(ok(x.title))a4.push(row('data-sot="'+esc(x.title)+'"',x.title,'다른 엄마 '+x.readers+'명','',no(x.title)));});
      secs.push(['다른 엄마들이 읽은 책',a4]);
      var qraw=String(q||'').trim().slice(0,80);
      // 2027-01-01 시안 2·3번: 기록한 책 · 아이 반응 · 메모를 한 칸에. 찾는 동안은 한 줄로 줄여서 찾은 책이 먼저 보이게
      var nk=memo?noteGet(memo.key,day):'',card=!last||!memo?'':'<div class="bp-rc'+(qq?' s':'')+'"><div class="bp-rc-l" role="status"><span>✓ <b>'+esc(shortTitle(memo.title))+'</b> '+cntKey(memo.key)+'번 기록했습니다</span><button type="button" data-sundo>취소</button></div>'+
        (qq?'':(rvMonth(memo.key)&&S.rvSlot?'<div class="rs-rvq" data-rvq="'+esc(memo.key.slice(2))+'"></div>':(rvxOk(memo.key)?'<div class="rs-rvq rvx">'+rvxHTML(memo.key)+'</div>':''))+
          (memoOpen?'<div class="rs-memo rs-inl"><label for="rsMemo">📝 <b>'+esc(shortTitle(memo.title))+'</b> 한 줄 메모 <span>(안 써도 됩니다)</span></label>'+
          '<div class="row"><input id="rsMemo" data-mk="'+esc(memo.key)+'" maxlength="'+NOTE_MAX+'" placeholder="'+esc(NOTE_PH)+'" value="'+esc(noteGet(memo.key,day))+'">'+(noteGet(memo.key,day)?'<button type="button" class="done" data-smemo>✓ 저장됨</button>':'<button type="button" data-smemo>저장</button>')+'</div>'+
          '<p class="ok" aria-live="polite">'+(noteGet(memo.key,day)?'✓ 메모를 남겼습니다':'')+'</p>'+
          (rvMonth(memo.key)?'<button type="button" class="rs-m2r" data-sm2r'+(noteGet(memo.key,day)?'':' hidden')+'>💬 이 메모를 후기로도 올리기 <small>(이름 없이 공개)</small></button>':
            (rvxOk(memo.key)?((rvxMine(memo.key)||{}).body&&rvxMine(memo.key).body===noteGet(memo.key,day).trim()?'<button type="button" class="rs-m2r" disabled>✓ 후기로 올렸습니다</button>':'<button type="button" class="rs-m2r" data-sm2rx'+(noteGet(memo.key,day)?'':' hidden')+'>💬 이 메모를 후기로도 올리기 <small>(이름 없이 공개)</small></button>'):''))+'</div>':'<button type="button" class="bp-rc-m" data-smo><span>📝 '+(nk?esc(nk):'한 줄 메모 쓰기')+'</span><i>'+(nk?'고치기':'›')+'</i></button>')+'<div data-nxb></div>')+'</div>';
      var hits=qq?secs.reduce(function(a,x){return a+x[1].length;},0):0,
        nw=qraw&&!exact?'<button type="button" class="rp-new" data-sonew>📚 <b>'+esc(qraw)+'</b> 그대로 기록하기<small>목록에 없는 책이면 이렇게 적어 두세요</small></button>':'',
        nwTop=!hits&&!!CAT,hd1=nw&&hits>5?'<button type="button" class="rp-hn" data-sonew>목록에 없으면 그대로 기록 ›</button>':''; // 찾은 책이 많으면 맨 아래 버튼까지 멀어서 제목 줄에도
      box.innerHTML=(card||'<p class="rk-status" aria-live="polite">'+(sum?dayWord(day)+' 모두 <b>'+sum+'권</b> 기록했습니다':'읽은 책을 누르면 기록됩니다. 여러 번 읽었으면 여러 번 누르세요.')+'</p>')+
        (nwTop?nw:'')+
        secs.map(function(x){var h1=x[1].length?hd1:'';if(h1)hd1='';return x[1].length||((!qq||x[3])&&x[2]&&(!x[3]||qq))?'<h4 class="rp-h">'+esc(x[0])+(x[1].length&&x[0]!==secs[0][0]?' <span>'+x[1].length+'</span>':'')+h1+'</h4>'+(x[1].join('')||x[2]||''):'';}).join('')+
        (qq&&!secs.some(function(x){return x[1].length;})?'<p class="rv-empty">찾는 책이 목록에 없습니다. 위 버튼으로 제목 그대로 기록하세요.</p>':'')+
        (nwTop?'':nw)+
        ((S.photoList[day]||[]).length>=PMAX?'<p class="cd-max">사진은 하루 '+PMAX+'장까지입니다. 더 찍으면 가장 먼저 찍은 사진이 지워집니다.</p>':'');
      var rq=box.querySelector('[data-rvq]');if(rq)try{S.rvSlot(rq,+rq.getAttribute('data-rvq'),day);}catch(e){}
      nextFill();
      if(stampKey!=null){var se=box.querySelector(stampKey==='o'?'[data-sot="'+(last&&last.o||'').replace(/"/g,'\\"')+'"]':'[data-sb="'+stampKey+'"]');if(se)stampOn(se,day);}
    }
    /* 2026-12-19 운영자: 아이가 좋아한 책(반응 웃었어요·또 읽어 달래요·따라 말했어요)이면 바로 아래에 같은 시리즈(없으면 같은 작가)의 다음 책 한 권.
     * 쿠팡 링크 있는 책만, 이미 기록한 책·집에 있어요 책은 뺌 */
    function nextFill(){
      var el=box.querySelector('[data-nxb]');if(!el||!memo)return;var mk=memo.key,m=null;
      if(rvMonth(mk)){var rq=box.querySelector('[data-rvq]');if(rq&&!rq.hidden&&NaiteRv.mine)m=NaiteRv.mine(+mk.slice(2));}else if(rvxOk(mk))m=rvxMine(mk);
      nextCard(el,mk.indexOf('o:')===0?mk.slice(2):((S.byId[+mk.slice(2)]||{}).title||''),m&&m.reactions,function(){return !!memo&&memo.key===mk;});
    }
    S.recSheet.next=nextFill;
    function added(row,label,id){if(!row)return;
      if(S.onFirst){var f1=S.onFirst;S.onFirst=null;closeSheet();f1(row);return;}last={c:row.c,t:label,o:row.o};
      if(q){var qi=root.querySelector('#rpQ');q='';clearTimeout(qT);if(qi){qi.value='';try{qi.blur();}catch(e){}}} // 기록하면 검색어를 지워 다음 책을 바로 찾게
      var mk=row.k==='_other'?'o:'+(row.o||''):'b:'+row.b;if(!memo||memo.key!==mk){var mi1=box.querySelector('#rsMemo');if(mi1){clearTimeout(memoT);noteSet(mi1.getAttribute('data-mk'),day,mi1.value);}memo={key:mk,title:noteBook(mk).title};memoOpen=0;}
      adds.push({last:last,memo:memo});
      render(id);try{if(navigator.vibrate)navigator.vibrate(12);}catch(e){}
      try{box.scrollTop=0;}catch(e){}}
    root.onclick=function(e){
      var t;
      if((t=e.target.closest('[data-nxbuy]'))){if(S.onEvent)S.onEvent('buy_click',{title:t.getAttribute('data-nxbuy'),from:'after_read'});return;}
      if((t=e.target.closest('[data-nxwant]'))){var on=t.getAttribute('aria-pressed')!=='true';shelfSet(t.getAttribute('data-nxwant'),t.getAttribute('data-nxt'),'want',on,'after_read',nextFill);nextFill();return;}
      if((t=e.target.closest('[data-sb]'))){var bid=+t.getAttribute('data-sb');added(addRead(bid,day,SHEET_TAP_MS),shortTitle((S.byId[bid]||{}).title||''),bid);return;}
      if((t=e.target.closest('[data-sot]'))){var o=t.getAttribute('data-sot');added(addOtherRead(o,day,SHEET_TAP_MS),'📚 '+shortTitle(o),'o');return;}
      if((t=e.target.closest('[data-sonew]'))){var v=String(q||'').trim().slice(0,80);if(!v)return;q='';root.querySelector('#rpQ').value='';added(addOtherRead(v,day),'📚 '+shortTitle(v),'o');if(S.onEvent)S.onEvent('record_new_title',{});
        var nk=bkey(v);if(nk&&!catCover(v))toast('<b>'+esc(shortTitle(v))+'</b> 기록했습니다',[['📷 표지 사진',function(){pickCover(nk,v,'record_new',function(){render();});}]]);return;}
      if((t=e.target.closest('[data-sundo]'))){if(last){dropRow(last.c);save();paint();flush();adds.pop();var pv=adds[adds.length-1],mk0=memo&&memo.key;render();last=pv?pv.last:null;memo=pv?pv.memo:null;if(!memo||memo.key!==mk0)memoOpen=0;render();}return;}
      if(e.target.closest('[data-smo]')){memoOpen=1;render();var mi6=box.querySelector('#rsMemo');if(mi6){mi6.focus();try{mi6.scrollIntoView({block:'center'});}catch(x){}}if(S.onEvent)S.onEvent('record_memo_open',{other:memo&&memo.key.indexOf('o:')===0?1:0});return;}
      if((t=e.target.closest('[data-sstamp]'))){closeSheet();openStampCamera(day);return;}
      if((t=e.target.closest('[data-salbum]'))){closeSheet();openStampAlbum(day);return;}
      if((t=e.target.closest('[data-smemo]'))){var mi2=box.querySelector('#rsMemo');clearTimeout(memoT);noteSet(memo.key,day,mi2.value);try{mi2.blur();}catch(x){}paint();var b3=box.querySelector('[data-smemo]');if(b3&&mi2.value.trim()){b3.classList.add('pop');try{if(navigator.vibrate)navigator.vibrate(12);}catch(x){}}return;}
      if((t=e.target.closest('[data-sm2r]'))){var mi4=box.querySelector('#rsMemo'),v4=String(mi4&&mi4.value||'').trim();if(!v4||!memo)return;clearTimeout(memoT);noteSet(memo.key,day,v4);
        t.disabled=true;t.textContent='올리는 중…';var bk=t;NaiteRv.postBody(+memo.key.slice(2),v4).then(function(ok){if(!document.body.contains(bk))return;
          if(ok){bk.textContent='✓ 후기로 올렸습니다';try{if(navigator.vibrate)navigator.vibrate(12);}catch(x){}}else{bk.disabled=false;bk.innerHTML='💬 이 메모를 후기로도 올리기 <small>(다시 눌러 주세요)</small>';}});return;}
      if((t=e.target.closest('[data-rvxx]'))){if(memo)rvxToggle(memo.key,t.getAttribute('data-rvxx'));return;}
      if((t=e.target.closest('[data-sm2rx]'))){var mi5=box.querySelector('#rsMemo'),v5=String(mi5&&mi5.value||'').trim();if(!v5||!memo)return;clearTimeout(memoT);noteSet(memo.key,day,v5);
        t.disabled=true;t.textContent='올리는 중…';var bk5=t;rvxPost(memo.key,null,v5).then(function(){if(!document.body.contains(bk5))return;bk5.textContent='✓ 후기로 올렸습니다';try{if(navigator.vibrate)navigator.vibrate(12);}catch(x){}},
          function(d){if(!document.body.contains(bk5))return;bk5.disabled=false;bk5.innerHTML=d&&d.error==='limit'?'오늘은 후기를 더 남길 수 없습니다':'💬 이 메모를 후기로도 올리기 <small>(다시 눌러 주세요)</small>';});return;}
      if((t=e.target.closest('[data-sdone]'))){saveMemo();
        // 기록을 마치고 나갈 때: 채워진 달력 + 다음 책(app.html hmAfter). 다른 안내 창이 기다리고 있으면 안 띄움
        var dn=last&&!S.fnPending&&!S.pinPending?{day:day,title:memo&&memo.title||''}:null;closeSheet();
        if(dn)document.dispatchEvent(new CustomEvent('naite-recdone',{detail:dn}));return;}
    };
    function saveMemo(){var mi3=box.querySelector('#rsMemo');if(mi3&&memo){clearTimeout(memoT);noteSet(memo.key,day,mi3.value);}}
    var qT=0;
    root.addEventListener('input',function(e){
      if(e.target.id==='rpQ'){q=e.target.value;if(bkey(q))askCat();clearTimeout(qT);qT=setTimeout(function(){render();try{box.scrollTop=0;}catch(x){}},120);return;}
      if(e.target.id!=='rsMemo'||!memo)return;var m2r=box.querySelector('[data-sm2r],[data-sm2rx]');if(m2r){m2r.hidden=!e.target.value.trim();m2r.disabled=false;m2r.innerHTML='💬 이 메모를 후기로도 올리기 <small>(이름 없이 공개)</small>';}var k0=memo.key,v0=e.target.value,ok=box.querySelector('.rs-memo .ok'),sb=box.querySelector('[data-smemo]');if(ok)ok.textContent='';if(sb){sb.classList.remove('done','pop');sb.textContent='저장';}
      clearTimeout(memoT);memoT=setTimeout(function(){noteSet(k0,day,v0);if(ok&&document.body.contains(ok)&&v0.trim())ok.textContent='자동으로 저장됐습니다';},700);});
    root.addEventListener('keydown',function(e){
      if(e.target.id==='rpQ'&&e.key==='Enter'){e.preventDefault();try{e.target.blur();}catch(x){}return;}
      if(e.target.id==='rsMemo'&&e.key==='Enter'){e.preventDefault();var b2=box.querySelector('[data-smemo]');if(b2)b2.click();}});
    render();
    if(S.onEvent)S.onEvent('record_sheet_open',{day:day,past:day!==logicalToday(),from:src||''});
  }
  // 후기(2026-11-20 운영자 요청: 스터디 책이 아니어도). 이번 달 책 = 기존 후기(app.html), 지난 달 스터디 책 = 책 id 후기, 그 밖 = 제목 후기
  var RVX={},RXL=[['laugh','😆','웃었어요'],['again','🔁','또 읽어 달래요'],['talk','🗣️','따라 말했어요'],['notyet','😴','아직 관심 없어요']];
  /* 아이 반응: 누르는 즉시 표시하고 저장은 뒤에서(2027-01-01 운영자. 전에는 저장·목록이 다 온 뒤에야 초록색이 되어 느린 인터넷에서 안 눌린 줄 앎).
   * 저장하는 동안 또 누르면 마지막에 고른 대로 한 번 더 저장. 저장이 안 되면 저장돼 있던 대로 되돌리고 알림 */
  var RXQ={};
  function rxWant(key){return RXQ[key]?RXQ[key].want:null;}
  function rxTap(key,k,cur,paintFn,save,fail){
    var Q=RXQ[key]||(RXQ[key]={want:cur().slice(),busy:0});
    Q.want=RXL.map(function(x){return x[0];}).filter(function(x){return (Q.want.indexOf(x)>=0)!==(x===k);});
    paintFn(Q.want);try{if(navigator.vibrate)navigator.vibrate(12);}catch(x){}
    if(Q.busy)return;
    (function run(){var sent=Q.want;Q.busy=1;
      save(sent).then(function(){if(Q.want.join()!==sent.join())return run();delete RXQ[key];},function(d){delete RXQ[key];paintFn(cur());fail(d||{});});})();
  }
  function rxPaint(bs,attr,re){[].forEach.call(bs,function(b){b.setAttribute('aria-pressed',String(re.indexOf(b.getAttribute(attr))>=0));});}
  function rxFail(d){toast(d&&d.error==='limit'?'오늘은 후기를 더 남길 수 없습니다.':'반응을 올리지 못했습니다. 잠시 뒤 다시 해 주세요.');}
  window.NaiteRx={tap:rxTap,want:rxWant,paint:rxPaint,fail:rxFail};
  function rvMonth(mk){return mk.indexOf('b:')===0&&!!(window.NaiteRv&&NaiteRv.canPost(+mk.slice(2)));}
  function rvxOk(mk){return !!(window.NaiteRv&&NaiteRv.voice)&&!rvMonth(mk)&&(mk.indexOf('b:')===0||mk.replace(/^o:/,'').trim().length>=2);}
  function rvxLoad(mk){if(RVX[mk])return;RVX[mk]={loading:1,list:[]};var v=NaiteRv.voice(false)||null;
    (mk.indexOf('b:')===0?rpc('list_reviews',{p_book_ids:[+mk.slice(2)],p_reader:v}):rpc('list_title_reviews',{p_titles:[mk.slice(2)],p_reader:v}))
      .then(function(d){RVX[mk]={ok:1,list:d||[]};if(S&&S.recSheet)S.recSheet.render();},function(){RVX[mk]={ok:0,list:[]};});}
  function rvxMine(mk){return ((RVX[mk]||{}).list||[]).filter(function(x){return x.mine;})[0];}
  function rvxHTML(mk){var R=RVX[mk];if(!R){rvxLoad(mk);return '';}if(!R.ok)return '';
    var m=rvxMine(mk),on={},cnt={};(rxWant('x'+mk)||m&&m.reactions||[]).forEach(function(k){on[k]=1;});
    R.list.forEach(function(x){if(!x.mine)(x.reactions||[]).forEach(function(k){cnt[k]=(cnt[k]||0)+1;});});
    var sum=RXL.filter(function(x){return cnt[x[0]];}).map(function(x){return x[1]+' '+cnt[x[0]];}).join(' · '),q=R.list.filter(function(x){return x.body&&!x.mine;})[0];
    return '<div class="rvq" data-rvxk="'+esc(mk)+'"><p class="rvq-h">아이 반응을 골라 주세요. 이름 없이 올라갑니다.</p><div class="rvq-x">'+
      RXL.map(function(x){return '<button type="button" data-rvxx="'+x[0]+'" aria-pressed="'+(!!on[x[0]])+'">'+x[1]+' '+x[2]+'</button>';}).join('')+'</div>'+
      (m?'<p class="rvq-ok">✓ 반응을 남겼습니다. 고맙습니다!</p>':'')+
      (sum||q?'<p class="rvx-sum">엄마들 반응'+(sum?' · '+sum:'')+(q?'<br>“'+esc(q.body)+'”':'')+'</p>':'')+'</div>';}
  function rvxPost(mk,re,body){var m=rvxMine(mk),age=(NaiteRv.age&&NaiteRv.age())||(m&&m.age)||null;
    if(re==null)re=(m&&m.reactions)||[];if(body==null)body=(m&&m.body)||'';
    var a={p_reader:NaiteRv.voice(true),p_age:age,p_reactions:re,p_body:String(body).slice(0,100)},isB=mk.indexOf('b:')===0;
    if(isB)a.p_book_id=+mk.slice(2);else a.p_title=mk.slice(2);
    return rpc(isB?'save_review':'save_title_review',a).then(function(d){if(!d||!d.ok)throw d||{};
      if(S.onEvent)S.onEvent(d.deleted?'review_delete':'review_save',{book_id:isB?+mk.slice(2):null,title:isB?((S.byId[+mk.slice(2)]||{}).title||''):mk.slice(2),n:re.length,body:body?1:0,edit:m?1:0,from:'record_page',kind:isB?'past':'title'});
      if(RVX[mk]&&RVX[mk].ok){RVX[mk].list=RVX[mk].list.filter(function(x){return !x.mine;});if(!d.deleted)RVX[mk].list.unshift({mine:true,reactions:re,body:a.p_body,age:age});if(S&&S.recSheet)S.recSheet.render();}
      else{delete RVX[mk];rvxLoad(mk);}
      return d;});}
  function rvxToggle(mk,k){
    rxTap('x'+mk,k,function(){return (rvxMine(mk)||{}).reactions||[];},
      function(re){[].forEach.call(document.querySelectorAll('[data-rvxk]'),function(q){if(q.getAttribute('data-rvxk')===mk)rxPaint(q.querySelectorAll('[data-rvxx]'),'data-rvxx',re);});},
      function(re){return rvxPost(mk,re,null);},rxFail);}
  // 다른 엄마들이 '다른 책'에 적은 제목(서로 다른 2명 이상이 적은 것만, 서버가 골라 줌)
  function loadShared(){if(S.shared||S.sharedLoading)return;S.sharedLoading=1;
    rpc('shared_other_titles',{}).then(function(d){S.shared=(d||[]).filter(function(x){return x&&x.title;});S.sharedLoading=0;if(S.recSheet)S.recSheet.render();},function(){S.sharedLoading=0;S.shared=[];});}
  // 나이테 120권 목록(기록 페이지 검색용): 스터디 책(DB id가 있는 책)은 책 기록, 나머지는 '다른 책'에 제목으로 — 독서 로드맵 ✓도 그대로 맞춰짐
  // 나이테 책 목록(2026-11-20 운영자 요청: 스터디 달과 끊고 '책 DB'처럼) = docs/books.json(120권·대박책·인기 책장·우리 집 기록 책, build_books_catalog.py)
  // 같은 책 = 같은 책 키(likes.js key()와 같은 규칙: 대소문자·띄어쓰기·기호 무시, 부제가 다르면 다른 책). 기록·메모·후기·재밌어요는 책 키로 모임
  var CAT=null,CATK={},CATG={};
  // 글밥(2026-12-28 운영자): 나이테 120은 단어 수가 다 있음(c120_data.json wc). 책 키 → 단어 수. 기준은 app.html level()과 같음. 단어 수를 모르는 책은 표시하지 않음
  var WC={},LVN=['','🌱 글밥 적음','🌿 글밥 보통','🌳 글밥 많음'];
  function wcLv(w){w=+w||0;return w?(w<250?1:w<450?2:3):0;}
  function wcLoad(){return fetch('../c120_data.json?v='+new Date().toISOString().slice(0,10)).then(function(r){return r.json();}).then(function(d){(d.themes||[]).forEach(function(t){(t.books||[]).forEach(function(b){if(b.wc)WC[bkey(b.title)]=+b.wc;});});}).catch(function(){});}
  function bkey(t){t=String(t||'').toLowerCase().replace(/&/g,'and').replace(/^\s*the\s+/,'');return t.replace(/[^0-9a-z가-힣]/g,'').slice(0,80);}
  function loadCat(){if(CAT)return Promise.resolve(CAT);if(S&&S.catP)return S.catP;
    // + 회원이 등록한 책(2026-11-30 운영자: 엄마들이 적은 책·내 책장에 넣은 책도 다같이 쓰는 책 목록) = 서버 added_books(), 표지는 book_covers
    var added=(S&&S.client)?rpcAll('added_books',{}).then(null,function(){return [];}):Promise.resolve([]);
    var pr=Promise.all([fetch('../books.json?v='+EV).then(function(r){return r.json();}),added,loadUserCovers(),wcLoad()]).then(function(a){var d=a[0];CAT=(d&&d.books)||[];CATK={};CATG=(d&&d.grp)||{};CAT.forEach(function(b){CATK[b.k]=b;});
      (a[1]||[]).forEach(function(x){var k=bkey(x.book_key),b=CATK[k];if(!k||k.length<2)return;
        if(b){if(!b.c&&x.cover)b.c=x.cover;return;}
        b=CATK[k]={k:k,t:String(x.title||'').trim()||k,c:x.cover||'',a:'',s:['added'],r:+x.readers||0};CAT.push(b);});
      Object.keys(UC).forEach(function(k){if(CATK[k]&&!CATK[k].c)CATK[k].c=UC[k];});
      if(S)S.catP=null;return CAT;});
    if(S)S.catP=pr;return pr;}
  function catOf(t){return CATK[bkey(t)]||null;}
  // 책 찾기·기록 창·내 책장 추가가 같은 기준으로 찾음(제목·작가·한 줄 소개·주제, 2026-12-24)
  function catHit(b,q){var k=bkey(q),l=String(q||'').trim().toLowerCase();return !!b&&!!l&&((!!k&&b.k.indexOf(k)>=0)||[b.t,b.a,b.d,b.g].some(function(x){return String(x||'').toLowerCase().indexOf(l)>=0;}));}
  function catCover(t){var b=catOf(t);return (b&&b.c)||UC[bkey(t)]||'';}
  /* 직접 찍은 표지(2026-12-15 운영자: 모두가 같이 봄). 저장 = Edge Function photo-backup의 cover, 주소는 book_covers. 파일 이름 뒤 12자리 = 올린 사람 표시 */
  var UC={},MYTAG='';
  function userCover(u){return String(u||'').indexOf('/book-covers/')>=0;}
  function myCover(u){return !!MYTAG&&userCover(u)&&String(u).indexOf('.'+MYTAG+'.jpg')>=0;}
  function loadUserCovers(){
    if(!S||!S.client)return Promise.resolve();
    var tag=(window.crypto&&crypto.subtle)?crypto.subtle.digest('SHA-256',new TextEncoder().encode(S.reader)).then(function(h){MYTAG=[].map.call(new Uint8Array(h),function(x){return (x<16?'0':'')+x.toString(16);}).join('').slice(0,12);},function(){}):Promise.resolve();
    var list=S.client.from('book_covers').select('book_key,cover').like('cover','%/book-covers/%').then(function(r){(r.data||[]).forEach(function(x){UC[x.book_key]=x.cover;});},function(){});
    return Promise.all([tag,list]);
  }
  function setUserCover(k,url){
    var b=CATK[k];if(url){UC[k]=url;if(b)b.c=url;}else{delete UC[k];if(b&&userCover(b.c))b.c='';}
  }
  // 표지 사진 고르기 → 긴 변 600px JPEG → 올리기. 방금 넣은 책은 서버에 기록이 닿기 전일 수 있어 한 번 다시 시도
  function pickCover(k,title,from,cb){
    var inp=document.createElement('input');inp.type='file';inp.accept='image/*';
    inp.onchange=function(){clearPick();var f=inp.files&&inp.files[0];if(!f)return;
      toast('표지 사진을 올리는 중입니다…');
      loadPhoto(f).then(function(im){
        var w=im.width||im.naturalWidth,h=im.height||im.naturalHeight,r=Math.min(1,600/Math.max(w,h)),c=document.createElement('canvas');
        c.width=Math.round(w*r);c.height=Math.round(h*r);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
        var data=c.toDataURL('image/jpeg',.82).split(',')[1];
        function send(){return pfetch({a:'cover',reader:S.reader,bkey:k,data:data});}
        return send().catch(function(e){if(!e||e.error!=='noreader')throw e;return new Promise(function(res){setTimeout(res,2500);}).then(send);});
      }).then(function(j){
        if(!j||!j.url)throw {};
        setUserCover(k,j.url);toast('표지 사진을 올렸습니다 ✓');paint();if(cb)cb();
        if(S.onEvent)S.onEvent('book_cover_add',{key:k,title:title,from:from||''});
      }).catch(function(e){var er=e&&e.error;
        toast(er==='taken'||er==='official'?'이 책은 이미 표지가 있습니다.':'표지 사진을 올리지 못했습니다. 잠시 뒤 다시 해 주세요.');});
    };
    markPick();inp.click();
  }
  function removeCover(k,title,cb){
    pfetch({a:'cover_del',reader:S.reader,bkey:k}).then(function(){
      setUserCover(k,'');toast('표지 사진을 지웠습니다.');paint();if(cb)cb();
      if(S.onEvent)S.onEvent('book_cover_del',{key:k,title:title});
    },function(){toast('지우지 못했습니다. 잠시 뒤 다시 해 주세요.');});
  }
  var SRC_NM={'120':'120권',added:'엄마들이 등록한 책'};
  function catSub(b){var x=[];if(b.g)x.push(b.g);b.s.forEach(function(k){if((k!=='120'||!b.g)&&SRC_NM[k])x.push(SRC_NM[k]);});if(b.ser)x.push('시리즈');return x.join(' · ');}
  // 기록창에서 쓰는 조용한 기록(토스트 없이). 같은 책 1.5초 안 연타는 1회
  function addRead(bid,day,gap){
    if(!S.member)return null;
    var now=Date.now(),k='s'+bid+day;if(S.lastTap[k]&&now-S.lastTap[k]<(gap||DOUBLE_TAP_MS))return null;S.lastTap[k]=now;
    var row=addRow(bid,day);save();paint();flush();offerBarOnce();return row;
  }
  function addOtherRead(title,day,gap){
    if(!S.member)return null;
    var now=Date.now(),k='so'+title+day;if(S.lastTap[k]&&now-S.lastTap[k]<(gap||DOUBLE_TAP_MS))return null;S.lastTap[k]=now;
    var row=addOther(title,day);save();paint();flush();offerBarOnce();if(S.onEvent)S.onEvent('other_read',{titled:!!title});return row;
  }
  // 최근 5주 날짜 칸(일요일 시작, 마지막 줄 = 이번 주, 오늘 뒤는 빈칸)
  function wk5Grid(){var td=logicalToday(),p=td.split('-'),dw=new Date(+p[0],+p[1]-1,+p[2]).getDay(),st=addDays(td,-dw-28),g=[];
    for(var w=0;w<5;w++){var r=[];for(var i=0;i<7;i++){var d=addDays(st,w*7+i);r.push(d>td?null:d);}g.push(r);}return g;}
  // 최근 5주 공유 이미지(2026-11-19): 앱·KPI와 같은 색 밀도 격자(숫자·표지 없이)
  function drawWk5Card(){
    var W=1080,H=1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;var c=cv.getContext('2d'),D=wk5Data();
    var serif='"Gowun Batang",Georgia,serif',sans='"Noto Sans KR",sans-serif';
    return (document.fonts&&document.fonts.load?Promise.all([document.fonts.load('700 76px "Gowun Batang"','최근 5주 읽기 나이테 동안 일 읽었어요'),document.fonts.load('700 30px "Noto Sans KR"','적게 많이@naite_library')]).catch(function(){}):Promise.resolve()).then(function(){
      var g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#F4F3EC');g.addColorStop(1,'#E8E7DC');c.fillStyle=g;c.fillRect(0,0,W,H);
      c.save();c.strokeStyle='rgba(36,86,72,.22)';c.lineWidth=1.6;
      for(var k=1;k<=8;k++){var R=19*k;c.beginPath();for(var t=0;t<=64;t++){var a=t/64*Math.PI*2,rr=R*(1+.09*Math.sin(3*a+k*.7)+.05*Math.sin(5*a+k*1.3));var x=1010+rr*Math.cos(a)*1.12,y=96+rr*Math.sin(a);t?c.lineTo(x,y):c.moveTo(x,y);}c.closePath();c.stroke();}
      c.restore();
      var mx=90,my=92;c.lineWidth=3.4;c.strokeStyle='#245648';
      [[28,1],[19,.75],[10,.5]].forEach(function(q){c.globalAlpha=q[1];c.beginPath();c.arc(mx,my,q[0],0,Math.PI*2);c.stroke();});c.globalAlpha=1;
      c.fillStyle='#B87343';c.beginPath();c.arc(mx,my-27,4,0,Math.PI*2);c.fill();
      c.fillStyle='#245648';c.font='700 34px '+serif;c.textBaseline='middle';c.fillText('나이테',136,my+2);
      c.textBaseline='alphabetic';c.fillStyle='#23291F';c.font='700 76px '+serif;c.fillText('최근 5주 읽기 나이테',58,212);
      var parts=[['5주 동안 ','#545C4B'],[D.nd+'일','#B87343'],['을 함께 읽었어요','#545C4B']],x0=60;
      c.font='700 42px '+serif;parts.forEach(function(q){c.fillStyle=q[1];c.fillText(q[0],x0,276);x0+=c.measureText(q[0]).width;});
      var COL=['#FBFAF5','#B9D8C6','#6FAE8C','#2F6E58'],gap=18,cs=(962-gap*6)/7,GX=59,top=400;
      D.cells.forEach(function(x,i){if(x.fu)return;var cx=GX+(i%7)*(cs+gap),cy=top+Math.floor(i/7)*(cs+gap);
        rrect(c,cx,cy,cs,cs,22);c.fillStyle=COL[x.lv];c.fill();if(!x.lv){c.strokeStyle='rgba(35,41,31,.08)';c.lineWidth=2;c.stroke();}
        if(x.td){rrect(c,cx-6,cy-6,cs+12,cs+12,26);c.strokeStyle='#B87343';c.lineWidth=5;c.stroke();}});
      var ly=top+5*(cs+gap)+40;c.font='700 28px '+sans;c.fillStyle='#8A917E';c.textAlign='right';
      var lx=W-59;c.fillText('많이',lx,ly+24);lx-=c.measureText('많이').width+14;
      for(var L=3;L>=1;L--){rrect(c,lx-34,ly,34,34,8);c.fillStyle=COL[L];c.fill();lx-=44;}
      c.fillStyle='#8A917E';c.fillText('적게',lx-2,ly+24);c.textAlign='left';
      c.font='700 36px '+sans;var hs='@naite_library',hw=c.measureText(hs).width,ix=(W-(hw+50))/2,iy=1282;
      c.strokeStyle='#245648';c.lineWidth=3;rrect(c,ix,iy-17,34,34,9);c.stroke();c.beginPath();c.arc(ix+17,iy,8,0,Math.PI*2);c.stroke();c.fillStyle='#245648';c.beginPath();c.arc(ix+26.5,iy-8.5,2.2,0,Math.PI*2);c.fill();
      c.textBaseline='middle';c.fillText(hs,ix+50,iy+1);
      return new Promise(function(r2){try{cv.toBlob(function(bl){r2(bl);},'image/png');}catch(e){r2(null);}});
    });
  }
  function drawMonthCard(mi,w5){ // w5: 최근 5주 버전(2026-11-19)
    if(w5)return drawWk5Card();
    var W=1080,H=1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;var c=cv.getContext('2d');
    var grid=w5?wk5Grid():monthGrid(mi),today=logicalToday(),g0=grid[0][0],days={},info={},srcs={};
    var rows=w5?S.rows.filter(function(r){return r.d>=g0&&r.d<=today;}):monthRows(mi);
    rows.forEach(function(r){days[r.d]=1;});
    grid.forEach(function(w){w.forEach(function(ds){if(!ds)return;var D=dayInfo(ds);info[ds]=D;
      D.tiles=D.pl.slice().reverse().map(function(x){return {src:x.u,ph:1};}).concat(D.it.map(function(x){return {src:x.cover,other:x.other,n:x.n};}));
      if(D.tiles.length>16){D.more=D.tiles.length-15;D.tiles=D.tiles.slice(0,15);}
      D.tiles.forEach(function(t){if(t.src)srcs[t.src]=1;});});});
    var list=Object.keys(srcs),serif='"Gowun Batang",Georgia,serif',sans='"Noto Sans KR",sans-serif';
    return Promise.all([document.fonts&&document.fonts.load?Promise.all([document.fonts.load('700 76px "Gowun Batang"','10월 읽기 나이테 한 달 동안 권 일을 함께 읽었어요'),document.fonts.load('700 30px "Noto Sans KR"','일월화수목금토@naite_library 0123456789')]).catch(function(){}):null]
      .concat(list.map(loadImg))).then(function(res){
      var img={};list.forEach(function(k,i){img[k]=res[i+1];});
      var g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#F4F3EC');g.addColorStop(1,'#E8E7DC');c.fillStyle=g;c.fillRect(0,0,W,H);
      // 오른쪽 위 나이테 결 장식
      c.save();c.strokeStyle='rgba(36,86,72,.22)';c.lineWidth=1.6;
      for(var k=1;k<=8;k++){var R=19*k;c.beginPath();for(var t=0;t<=64;t++){var a=t/64*Math.PI*2,rr=R*(1+.09*Math.sin(3*a+k*.7)+.05*Math.sin(5*a+k*1.3));var x=1010+rr*Math.cos(a)*1.12,y=96+rr*Math.sin(a);t?c.lineTo(x,y):c.moveTo(x,y);}c.closePath();c.stroke();}
      c.restore();
      // 링 마크 + 나이테
      var mx=90,my=92;c.lineWidth=3.4;c.strokeStyle='#245648';
      [[28,1],[19,.75],[10,.5]].forEach(function(q){c.globalAlpha=q[1];c.beginPath();c.arc(mx,my,q[0],0,Math.PI*2);c.stroke();});c.globalAlpha=1;
      c.fillStyle='#B87343';c.beginPath();c.arc(mx,my-27,4,0,Math.PI*2);c.fill();
      c.fillStyle='#245648';c.font='700 34px '+serif;c.textBaseline='middle';try{c.letterSpacing='-0.34px';}catch(e){}c.fillText('나이테',136,my+2);try{c.letterSpacing='0px';}catch(e){}
      // 제목·요약
      c.textBaseline='alphabetic';c.fillStyle='#23291F';c.font='700 76px '+serif;c.fillText(w5?'최근 5주 읽기 나이테':mi.month+'월 읽기 나이테',58,212);
      var parts=[[w5?'5주 동안 ':'한 달 동안 ','#545C4B'],[rows.length+'권','#B87343'],[', ','#545C4B'],[cntKeys(days)+'일','#B87343'],['을 함께 읽었어요','#545C4B']],x0=60;
      c.font='700 42px '+serif;parts.forEach(function(q){c.fillStyle=q[1];c.fillText(q[0],x0,276);x0+=c.measureText(q[0]).width;});
      // 요일
      var GX=59,GW=962,gap=10,cw=(GW-gap*6)/7,top=356,bottom=1228,nr=grid.length,ch=(bottom-top-gap*(nr-1))/nr;
      c.font='700 26px '+sans;c.textAlign='center';
      ['일','월','화','수','목','금','토'].forEach(function(d,i){c.fillStyle=i===0?'#B87343':'#8A917E';c.fillText(d,GX+i*(cw+gap)+cw/2,top-22);});
      grid.forEach(function(w,ri){w.forEach(function(ds,ci){
        var x=GX+ci*(cw+gap),y=top+ri*(ch+gap),D=ds?info[ds]:null,has=D&&D.tiles.length;
        if(has){c.save();c.shadowColor='rgba(35,41,31,.10)';c.shadowBlur=14;c.shadowOffsetY=4;rrect(c,x,y,cw,ch,16);c.fillStyle='#FAF9F4';c.fill();c.restore();}
        else{rrect(c,x,y,cw,ch,16);c.fillStyle='rgba(255,255,255,.18)';c.fill();c.save();c.setLineDash([5,5]);c.strokeStyle='rgba(35,41,31,.10)';c.lineWidth=1.5;c.stroke();c.restore();}
        if(ds&&ds===today){rrect(c,x+1.5,y+1.5,cw-3,ch-3,15);c.strokeStyle='#B87343';c.lineWidth=3.5;c.stroke();}
        if(!ds)return;
        c.textAlign='left';c.font='700 26px '+sans;c.fillStyle=ci===0?(has?'#B87343':'rgba(184,115,67,.6)'):(has?'#3A4034':'#A8AD9E');c.fillText(w5&&(+ds.slice(8)===1||ds===g0)?(+ds.slice(5,7))+'/'+(+ds.slice(8)):String(+ds.slice(8)),x+14,y+38);
        if(!has)return;
        var ay=y+52,ah=ch-62;
        function cover(src,bx,by,bw,bh,other){c.save();c.shadowColor='rgba(0,0,0,.22)';c.shadowBlur=6;c.shadowOffsetY=2;rrect(c,bx,by,bw,bh,7);c.fillStyle='#EBEDE3';c.fill();c.restore();
          c.save();rrect(c,bx,by,bw,bh,7);c.clip();var im=src&&img[src];
          if(im){var r=Math.max(bw/im.width,bh/im.height);c.drawImage(im,bx+(bw-im.width*r)/2,by+(bh-im.height*r)/2,im.width*r,im.height*r);}
          else if(other){c.fillStyle='#F3E7DA';c.fillRect(bx,by,bw,bh);c.font=Math.round(bw*.45)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';NaiteIcon.draw(c,'books',bx+bw/2,by+bh/2,bw*.56);c.textBaseline='alphabetic';}
          c.restore();}
        // 달력 칸과 같은 규칙: 사진 + 표지를 섞어 1·2·3·4열 격자
        var T=D.tiles,n=T.length+(D.more?1:0),cols=n<=1?1:n<=4?2:n<=9?3:4,rws=Math.ceil(n/cols),g2=cols>2?4:6,pad=cols===1?12:8;
        var p1=n===1&&T[0].ph,tw=(cw-pad*2-g2*(cols-1))/cols,tr=p1?1:4/3,th=tw*tr;
        if(rws*th+(rws-1)*g2>ah){th=(ah-(rws-1)*g2)/rws;tw=th/tr;}
        if(n===1&&!p1){th=Math.min(ah,(cw-40)/.75);tw=th*.75;}
        var gw2=cols*tw+(cols-1)*g2,gx=x+(cw-gw2)/2,gy=ay+Math.max(0,(ah-(rws*th+(rws-1)*g2))/2)*(n>4?0:1);
        T.forEach(function(t,k){var bx=gx+(k%cols)*(tw+g2),by=gy+Math.floor(k/cols)*(th+g2);cover(t.src,bx,by,tw,th,t.other);
          if(t.n>1){var fs=Math.max(12,Math.round(tw*.32));c.font='800 '+fs+'px '+sans;var bw3=c.measureText(String(t.n)).width+fs*.6;
            c.fillStyle='#B87343';rrect(c,bx+tw-bw3,by,bw3,fs*1.25,5);c.fill();c.fillStyle='#fff';c.textAlign='center';c.fillText(String(t.n),bx+tw-bw3/2,by+fs*1.02);c.textAlign='left';}});
        if(D.more){var mk=T.length,mx2=gx+(mk%cols)*(tw+g2),my2=gy+Math.floor(mk/cols)*(th+g2);c.fillStyle='#545C4B';c.font='800 '+Math.round(tw*.4)+'px '+sans;c.textAlign='center';c.fillText('+'+D.more,mx2+tw/2,my2+th/2+tw*.14);c.textAlign='left';}
      });});
      // 아래: 인스타 아이콘 + @naite_library
      c.textAlign='left';c.font='700 36px '+sans;var hs='@naite_library',hw=c.measureText(hs).width,ix=(W-(hw+50))/2,iy=1282;
      c.strokeStyle='#245648';c.lineWidth=3;rrect(c,ix,iy-17,34,34,9);c.stroke();c.beginPath();c.arc(ix+17,iy,8,0,Math.PI*2);c.stroke();c.fillStyle='#245648';c.beginPath();c.arc(ix+26.5,iy-8.5,2.2,0,Math.PI*2);c.fill();
      c.textBaseline='middle';c.fillText(hs,ix+50,iy+1);
      return new Promise(function(r2){try{cv.toBlob(function(bl){r2(bl);},'image/png');}catch(e){r2(null);}});
    });
  }
  function openMonthCard(w5){
    var mi=viewMonth();if(!mi)return;
    if(w5){shareSheet('최근 5주 읽기 나이테','그동안 쌓은 기록을 한 장에 담아 자랑해 보세요.',drawMonthCard(mi,true),'naite-5w-'+logicalToday()+'.png','month_card',{month:mi.year+'-'+pad(mi.month),ver:'5w'});return;}
    shareSheet(mi.month+'월 읽기 달력','인스타·카카오톡에 올려 이번 달을 자랑해 보세요.',drawMonthCard(mi),'naite-'+mi.year+'-'+pad(mi.month)+'.png','month_card',{month:mi.year+'-'+pad(mi.month),ver:'month'});
  }

  /* ── 그리기 ── */
  function coverImg(b){return b.cover?'<img src="'+esc(b.cover)+'" alt="">':'<span class="nt">'+esc(shortTitle(b.title))+'</span>';}
  function bump(bid,src){
    var el=document.querySelector('[data-rbook="'+bid+'"][data-src="'+src+'"]');if(!el)return;
    el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump');
    if(src==='shelf')stampOn(el);
  }
  // 누른 표지에 '오늘' 도장이 쾅
  function stampOn(el,day){
    var cv=el&&el.querySelector('.rk-cover');if(!cv)return;
    var d=day||S.recDay,w=d===logicalToday()?'오늘':d===addDays(logicalToday(),-1)?'어제':(+d.slice(8))+'일',st=document.createElement('span');st.className='rk-stamp';st.setAttribute('aria-hidden','true');
    st.innerHTML='<svg viewBox="0 0 80 80" fill="none"><circle cx="40" cy="40" r="35" fill="rgba(255,255,255,.82)" stroke="#B87343" stroke-width="3"/><circle cx="40" cy="40" r="27" stroke="#B87343" stroke-width="2" opacity=".6"/><text x="40" y="48" text-anchor="middle" font-family="Gowun Batang,serif" font-weight="700" font-size="22" fill="#B87343">'+w+'</text></svg>';
    cv.appendChild(st);setTimeout(function(){if(st.parentNode)st.remove();},1500);
  }
  function paintCards(){
    var mi=studyMonth();
    document.querySelectorAll('[data-rrow]').forEach(function(el){
      el.hidden=false;
      var bid=+el.getAttribute('data-rrow'),pre=mi?mi.year+'-'+pad(mi.month)+'-':'',n=0,ld=lastDay(bid);
      S.rows.forEach(function(r){if(r.b===bid&&(!pre||r.d.indexOf(pre)===0))n++;});
      el.innerHTML='<span class="st'+(n?' done':'')+'">'+(n?svg(14,IC.check,2.4)+'이번 달 <b>'+n+'번</b> · 마지막 '+dayLabel(ld,true):'아직 안 읽었습니다')+'</span>'+
        '<button type="button" class="rbtn'+(n?' again':'')+'" data-rbook="'+bid+'" data-src="card">'+(n?'한 번 더':'읽었어요')+'</button>';
    });
    // 이번 달 자료 위 진행 점: 5권 중 N권 만났어요(채운 점은 왼쪽부터)
    var pg=document.querySelector('[data-rprog]');
    if(pg&&S.books.length){var m=met(S.books);
      pg.innerHTML='<div class="dots">'+S.books.map(function(b,i){return '<i class="'+(i<m?'on':'')+'"></i>';}).join('')+'</div><span class="pt">'+S.books.length+'권 중 <b>'+m+'권</b> 만났습니다</span>';}
    paintToday();
  }
  // 스터디 탭 오른쪽 아래 떠 있는 '오늘 기록' 버튼 → 누르면 인증샷·책 기록·공유 메뉴 — 2026-11-04
  function paintToday(){
    var el=$('tdFab');
    if(!el){el=document.createElement('div');el.id='tdFab';el.className='td-fab';document.body.appendChild(el);}
    // 모든 메뉴에 항상(2026-12-08 운영자). 지난 달 자료 화면은 CSS(.pastv)로 숨김
    var d=logicalToday(),inf=dayInfo(d),done=inf.sum||inf.ph,open=el.classList.contains('open');
    el.innerHTML='<div class="td-menu" role="menu">'+
        (done?'<button type="button" role="menuitem" data-tshare>'+svg(18,IC.share)+'오늘 기록 공유</button>':'')+
        '<button type="button" role="menuitem" data-tbook>'+svg(18,IC.study)+(inf.sum?'책 더 기록':'읽은 책 기록')+'</button>'+
        '<button type="button" role="menuitem" class="pri" data-tcam>'+svg(18,IC.cam)+'오늘 인증샷'+'</button>'+
      '</div>'+
      '<button type="button" class="td-main'+(done?' done':'')+'" data-tfab aria-expanded="'+open+'">'+
        (open?svg(18,IC.x,2.4)+'닫기':done?svg(18,IC.check,2.6)+'오늘 '+(inf.sum?inf.sum+'권':'사진'):svg(18,IC.shelf)+'오늘 기록')+'</button>';
  }
  function fabToggle(on){var el=$('tdFab');if(!el)return;el.classList.toggle('open',on);paintToday();}
  /* ── 나이테 라인 아이콘 ── */
  function svg(w,inner,sw){return '<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(sw||2.1)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+inner+'</svg>';}
  var IC={
    cam:'<path d="M3 8a2 2 0 0 1 2-2h2l1.2-1.6a1 1 0 0 1 .8-.4h6a1 1 0 0 1 .8.4L19 6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.4"/>',
    card:'<rect x="3" y="5" width="18" height="14" rx="2.4"/><circle cx="8.5" cy="10" r="1.8"/><path d="M4 17l5-4 4 3 3-2 4 3"/>',
    cal:'<rect x="3" y="4.5" width="18" height="16" rx="2.4"/><path d="M3 9h18M8 3v4M16 3v4"/>',
    hand:'<path d="M9 11.5V6a2 2 0 1 1 4 0v5"/><path d="M13 7a2 2 0 0 1 4 0v4M17 9a2 2 0 0 1 4 0v5a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-2.7L5 14"/>',
    map:'<path d="M4 19V7l6-3 6 3 4-2v12l-4 2-6-3-6 3z"/><path d="M10 4v12M16 7v12"/>',
    x:'<path d="M6 6l12 12M18 6L6 18"/>',
    photo:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 17l5-4.5 3.5 3L16 12l4.5 4"/>',
    flip:'<path d="M3 7h3l1.5-2h9L18 7h3v12H3z"/><path d="M9 13a3 3 0 0 0 5 2M15 11a3 3 0 0 0-5-2"/><path d="M8.5 15.5L9 13l2.5.5M15.5 10.5L15 13l-2.5-.5"/>',
    check:'<path d="M5 12l5 5L20 6"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    share:'<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 15V3M8 7l4-4 4 4"/>',
    save:'<path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/><path d="M12 3v12M8 11l4 4 4-4"/>',
    study:'<path d="M4 5.5A2 2 0 0 1 6 4h5v16H6a2 2 0 0 1-2-2z"/><path d="M20 5.5A2 2 0 0 0 18 4h-5v16h5a2 2 0 0 0 2-2z"/>',
    shelf:'<path d="M12 20h8"/><path d="M15.5 4.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/>',
    stats:'<path d="M4 20V10M10 20V5M16 20v-8M22 20H2"/>',
    c120:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    shop:'<path d="M12 4l2.3 4.7 5.2.8-3.7 3.6.9 5.1L12 15.8 7.3 18.3l.9-5.1L4.5 9.5l5.2-.8z"/>',
    pick:'<path d="M12 20.5s-7.2-4.5-9.1-9A5 5 0 0 1 12 6.8a5 5 0 0 1 9.1 4.7c-1.9 4.5-9.1 9-9.1 9z"/>',
    home:'<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
    books:'<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.5-1 2 15.5-3.5 1z"/>'
  };
  var RING='<svg class="rk-mark" viewBox="0 0 48 48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="20" stroke="#245648" stroke-width="2.4"/><circle cx="24" cy="24" r="13.5" stroke="#245648" stroke-width="2.4" opacity=".75"/><circle cx="24" cy="24" r="7" stroke="#245648" stroke-width="2.4" opacity=".5"/><circle cx="24" cy="5" r="2.6" fill="#B87343"/></svg>';
  function paintTabs(anim){
    document.body.classList.toggle('rkt',S.tab==='shelf');document.body.classList.toggle('rkb',S.tab==='books'||S.tab==='pick'||S.tab==='c120'); // 읽기 기록·내 책장도 '오늘 기록'은 동그란 버튼(2026-12-26, 12-28)
    var el=$('rtabs');if(!el)return;
    var T={study:[svg(22,IC.home,1.9),'홈'],shelf:[svg(22,IC.stats,1.9),'읽기 기록'],c120:[svg(22,IC.c120,1.9),'나이테 책지도'],books:[svg(22,IC.books,1.9),'내 책장'],pick:[svg(22,IC.pick,1.9),'책 추천']};
    el.innerHTML='<div class="in" role="tablist">'+TAB_IDS.map(function(id){
      return '<button type="button" role="tab" class="rtab'+(EMBED[id]?' go':'')+'" data-rtab="'+id+'" aria-selected="'+(S.tab===id)+'"><span class="ic" aria-hidden="true">'+T[id][0]+'</span>'+T[id][1]+'</button>';}).join('')+'</div>';
    if(anim){el.classList.remove('enter');void el.offsetWidth;el.classList.add('enter');}
  }
  function stack(n){var s=[],k=Math.min(n-1,5);for(var i=1;i<=k;i++){s.push((i*3)+'px '+(-i*3)+'px 0 -1px #FCFCF8');s.push((i*3)+'px '+(-i*3)+'px 0 0 #CBD0C1');}return s.length?'box-shadow:'+s.join(',')+';':'';}
  function viewHead(title,sub,emoji){
    return '<div class="rv-hd"><div class="em">'+esc(emoji||S.theme.emoji||'📚')+'</div><h2>'+title+'</h2>'+(sub?'<p>'+sub+'</p>':'')+'</div>';
  }
  function gwa(w){var c=String(w||'').trim().slice(-1),n=c.charCodeAt(0);return n>=44032&&n<=55203?((n-44032)%28?'과':'와'):(/[013678lmnr]/i.test(c)?'과':'와');} // 받침 있으면 '과'
  function monthOf(label){var m=/(\d{4})\s*년\s*(\d{1,2})\s*월/.exec(label||'');return m?{y:+m[1],m:+m[2]}:null;}
  function themeName(t){var mo=monthOf(t.month_label);return (mo?mo.m+'월 ':'')+(t.ko||'');}
  // 지난 달 자료 닫힘 표시(2026-12-23): 이번 달·지난달만 열림, 2027-01-01부터. 실제 차단은 서버(study_closed)와 같은 규칙
  window.NaiteClosed=function(label){var mo=monthOf(label);if(!mo)return false;
    var k=new Date(Date.now()+324e5),y=k.getUTCFullYear(),m=k.getUTCMonth()+1;
    if(/[?&]closed=preview/.test(location.search)&&y<2027){y=2027;m=1;}
    return y>=2027&&mo.y*12+mo.m<y*12+m-1;};
  // 공개된 달 목록(최근 달 먼저). 이번 달(home)은 항상 맨 앞
  function shelfThemes(){
    var list=(S.pubs||[]).slice();
    if(!list.some(function(t){return t.key===S.home.key;}))list.push({key:S.home.key,ko:S.home.ko,emoji:S.home.emoji,month_label:S.home.monthLabel});
    list.sort(function(a,b){if(a.key===S.home.key)return -1;if(b.key===S.home.key)return 1;var x=monthOf(a.month_label),y=monthOf(b.month_label);return (y?y.y*12+y.m:-1)-(x?x.y*12+x.m:-1)||((a.sort||0)-(b.sort||0));});
    return list;
  }
  // 고른 달의 책(이번 달은 이미 있음, 지난 달은 처음 고를 때 불러옴)
  function shelfBooks(key){
    if(key===S.home.key)return S.books;
    var t=S.loaded[key];if(t&&t.books)return t.books;
    if(!t||!t.loading){
      S.loaded[key]={loading:true};
      rpc('get_study_member',{p_key:key,p_code:S.code}).then(function(d){
        if(!S)return;
        S.loaded[key]={books:d&&d.ok?rememberBooks(key,d.books):[],failed:!(d&&d.ok)};
        paint();pull(key);
      },function(){if(S){S.loaded[key]={failed:true};paint();}});
    }
    return null;
  }

  /* ── 미니 챌린지(2026-11-12): 기간 동안 읽어주기 인증한 날(책 기록 또는 인증샷이 있는 날) + 워크북 인증 사진 → 완주 보고 이미지 ──
     기간·조건은 관리자 › 🌳 운영 › 🏁 미니 챌린지(DB challenges). 카드는 시작 3일 전 ~ 끝나고 7일까지 보임 */
  var CHALS=[];
  function shiftDay(d,n){var x=dateOf(d);x=new Date(x.getFullYear(),x.getMonth(),x.getDate()+n);return x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate());}
  function loadChals(){
    if(!S||!S.client||!S.client.from)return;
    try{S.client.from('challenges').select('*').eq('active',true).then(function(r){if(!S||r.error||!r.data)return;
      CHALS=r.data.map(function(c){return {id:c.id,title:c.title||'미니 챌린지',start:c.start_date,end:c.end_date,read:c.read_days||3,wb:c.wb_count||1,showFrom:shiftDay(c.start_date,-3),showTo:shiftDay(c.end_date,7)};})
        .sort(function(a,b){return a.start<b.start?-1:1;});
      var c0=curChal();if(c0){paint();loadChalSt(c0);}},function(){});}catch(e){}
  }
  function curChal(){var t=logicalToday();return CHALS.filter(function(c){return t>=c.showFrom&&t<=c.showTo;})[0]||null;}
  function chalDays(ch){var a=[],d=dateOf(ch.start),n=Math.max(1,Math.min(14,Math.round((dateOf(ch.end)-d)/864e5)+1));for(var i=0;i<n;i++){var x=new Date(d.getFullYear(),d.getMonth(),d.getDate()+i);a.push(x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate()));}return a;}
  function addWbMem(k,blob){S.wbList.push({k:k,b:blob,u:URL.createObjectURL(blob)});S.wbList.sort(function(a,b){return a.k<b.k?-1:1;});}
  function chalWb(ch){return S.wbList.filter(function(x){return x.k.indexOf('wb:'+ch.id+':')===0;});}
  function chalInfo(ch){
    var days=chalDays(ch),t=logicalToday();
    var dd=days.map(function(d){var it=dayItems(d),pl=S.photoList[d]||[];return {d:d,read:!!(it.length||pl.length),it:it,pl:pl,wb:chalWb(ch).some(function(x){return x.k.split(':')[2].slice(0,10)===d;}),today:d===t,future:d>t};});
    var rd=dd.filter(function(x){return x.read;}).length,wb=chalWb(ch).length;
    return {days:dd,read:rd,wb:wb,done:rd>=ch.read&&wb>=ch.wb};
  }
  // 신청(2026-12-08): 구글폼 대신 앱 안에서 '준비한 스터디 책 수'를 받고, 신청하면 활동지 파일·완주하면 만들기 키트 파일을 받음
  // 상태는 서버(challenge_state): 신청한 기록 ID에만 파일 주소를 알려 줌. 함수가 없으면(SQL 실행 전) 신청 칸을 숨김
  var CHST={},CHFIN={};
  function loadChalSt(ch){
    if(!S||!S.client||!S.reader)return;
    try{S.client.rpc('challenge_state',{p_id:ch.id,p_reader:S.reader}).then(function(r){if(!S)return;
      CHST[ch.id]=(r.error||!r.data)?'na':r.data;paintShelf();chalAutoOpen(ch);},function(){});}catch(e){}
  }
  function chalAutoOpen(ch){ // 인스타·블로그 링크 app.html?tab=log&chal=1 → 신청 창 바로
    if(S.chalAuto)return;var q='';try{q=new URLSearchParams(location.search).get('chal')||'';}catch(e){}
    if(!q)return;S.chalAuto=1;var st=CHST[ch.id];if(!st||st==='na'||st.joined)return;setTimeout(function(){openJoinSheet('link');},500);
  }
  // 2026-12-12 UX: 누르면 바로 내려받는 버튼. 저장소 주소(?download=)는 내려받기 응답이라 같은 창에서 열어도 화면이 그대로
  // (아이폰은 홈 화면 앱이 파일 화면에 갇히지 않게 예전처럼 새 창)
  var DLSVG='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg>';
  function chalFileLinks(L,kind){var ios=/iP(hone|ad|od)/.test(navigator.userAgent);
    return '<div class="ch-files'+(L.length===1?' one':'')+'">'+L.map(function(f,i){var u=String(f.url||''),direct=!ios&&/[?&]download=/.test(u),pdf=/\.pdf($|[?&#])/i.test(u);
      return '<a href="'+esc(u)+'"'+(direct?' download':' target="_blank"')+' rel="noopener" data-chfile="'+kind+'" data-i="'+i+'" data-label="'+esc(f.label)+'"><span class="ds">'+DLSVG+'</span><span class="dx">'+(kind==='kit'?'🎁 ':'')+esc(f.label)+'<small>'+(pdf?'PDF ':'')+'내려받기</small></span></a>';}).join('')+'</div>';}
  function chalApplyHtml(ch,started,I){
    var st=CHST[ch.id],md=function(d){return (+d.slice(5,7))+'/'+(+d.slice(8));},term=md(ch.start)+'~'+md(ch.end);
    var shot=I.done?'<button type="button" class="fill" data-chshare>📸 완주샷 만들기</button>':'<button type="button" class="lock" data-chshare>🔒 완주샷</button>';
    var acts='<div class="acts"><button type="button" class="fill" data-chwb>✏️ 워크북 인증</button>'+shot+'</div>';
    if(!st||st==='na')return acts+'<p class="ch-nt"><span>'+term+'</span></p>';
    if(!st.joined)return '<button type="button" class="ch-ap-btn" data-chjoin>📝 신청하고 활동지 받기</button>'+(I.done?acts:'')+
      '<p class="ch-nt"><span>'+term+' · 완주하면 만들기 키트 🎁</span></p>';
    if(I.done&&!st.done&&!CHFIN[ch.id]){CHFIN[ch.id]=1;finishChal(ch);}
    var F=st.files||[],K=st.kit||[];
    return (F.length?chalFileLinks(F,'wb'):'<p class="ch-ap-wait">활동지는 곧 올라옵니다.</p>')+
      (K.length?chalFileLinks(K,'kit'):'')+acts+
      '<p class="ch-nt"><span>'+term+(K.length?' · 완주했습니다 🎉':' · 완주하면 만들기 키트 🎁')+'</span><button type="button" data-chjoin data-again="1">신청 고치기</button></p>';
  }
  function finishChal(ch){
    try{S.client.rpc('challenge_finish',{p_id:ch.id,p_reader:S.reader}).then(function(r){if(!S||r.error||!r.data)return;
      CHST[ch.id]=r.data;paintShelf();if(S.onEvent)S.onEvent('chal_done',{id:ch.id,kit:(r.data.kit||[]).length});
      if((r.data.kit||[]).length)toast('완주했습니다 🎉 챌린지 카드에서 만들기 키트를 받으세요.');},function(){});}catch(e){}
  }
  function openJoinSheet(from){
    var ch=curChal();if(!ch)return;var st=CHST[ch.id]||{},sel=st.joined?st.books:-1,yr=st.joined&&st.year?st.year:0;
    // '처음 오셨나요?'·공지 같은 위 창이 열려 있으면 먼저 닫음(겹치지 않게)
    try{var pn=document.getElementById('pn');for(var g=0;pn&&!pn.hidden&&g<6;g++)window.NaiteClosePanel();}catch(e){}
    var Y0=new Date().getFullYear();var YRS=[];for(var y=Y0;y>=Y0-9;y--)YRS.push(y);
    var sh=openSheet('<h3>🏁 '+esc(ch.title)+' 신청</h3><p class="sub">이번 달 스터디 책은 몇 권 준비하셨나요?</p>'+
      '<div class="ch-bk" role="radiogroup" aria-label="준비한 스터디 책 수">'+[1,2,3,4,5,0].map(function(n){return '<button type="button" role="radio" data-bk="'+n+'" aria-checked="'+(n===sel)+'">'+(n?n+'권':'아직 없어요')+'</button>';}).join('')+'</div>'+
      '<p class="ch-bk-note">책이 없어도 신청하실 수 있습니다.</p>'+
      '<p class="ch-q">아이는 몇 년생인가요?</p><select class="ch-yr" data-yr aria-label="아이 태어난 해"><option value="">태어난 해 고르기</option>'+YRS.map(function(y){return '<option value="'+y+'"'+(y===yr?' selected':'')+'>'+y+'년생</option>';}).join('')+'<option value="'+(Y0-10)+'"'+(yr&&yr<=Y0-10?' selected':'')+'>'+(Y0-10)+'년생 이전</option></select>'+
      '<p class="ch-bk-note">아이가 여럿이면 함께하는 아이 한 명 기준으로 고르세요.</p>'+
      '<div class="rk-dayacts"><button type="button" class="rk-btn fill" data-bkgo'+(sel<0||!yr?' disabled':'')+'>'+(st.joined?'고치기':'신청하고 활동지 받기')+'</button></div>'+
      '<button type="button" class="subtle" data-sclose>닫기</button>');
    sh.querySelector('[data-sclose]').onclick=closeSheet;
    var go=sh.querySelector('[data-bkgo]'),ysel=sh.querySelector('[data-yr]');
    function ready(){go.disabled=!(sel>=0&&yr);}
    ysel.onchange=function(){yr=+ysel.value||0;ready();};
    sh.querySelectorAll('[data-bk]').forEach(function(b){b.onclick=function(){sel=+b.getAttribute('data-bk');
      sh.querySelectorAll('[data-bk]').forEach(function(x){x.setAttribute('aria-checked',String(x===b));});ready();};});
    go.onclick=function(){if(sel<0||!yr||go.dataset.busy)return;go.dataset.busy='1';go.textContent='보내는 중…';
      S.client.rpc('challenge_join',{p_id:ch.id,p_reader:S.reader,p_books:sel,p_year:yr}).then(function(r){
        if(r.error||!r.data||!r.data.ok){go.dataset.busy='';go.textContent='다시 보내기';toast(r.data&&r.data.error==='closed'?'신청을 마감했습니다.':'신청을 보내지 못했습니다. 잠시 뒤 다시 해 주세요.');return;}
        var again=!!st.joined;CHST[ch.id]=r.data;closeSheet();
        try{localStorage.removeItem(CHFOLD_KEY);}catch(e){}paintShelf();
        toast(again?'신청 내용을 고쳤습니다.':'신청했습니다 🏁 카드에서 활동지를 받으세요.');
        if(S.onEvent)S.onEvent('chal_apply_save',{id:ch.id,books:sel,year:yr,again:again?1:0});
        if(!again)setTimeout(function(){var el=document.querySelector('.ch-files');if(el&&el.scrollIntoView)el.scrollIntoView({block:'center',behavior:'smooth'});},350);
      },function(){go.dataset.busy='';go.textContent='다시 보내기';toast('신청을 보내지 못했습니다. 잠시 뒤 다시 해 주세요.');});};
    if(S.onEvent)S.onEvent('chal_apply_open',{id:ch.id,again:st.joined?1:0,from:from||'card'});
  }
  // 2026-12-12 사용성 개편: 챌린지 카드는 접힌 게 기본(위 칸이 길어 달력이 밀려남). 펼친 챌린지 id만 기억
  var CHOPEN_KEY='naite_chal_open';
  function chalFolded(ch){try{return (localStorage.getItem(CHOPEN_KEY)||'')!==String(ch.id);}catch(e){return true;}}
  function chalCard(){
    var ch=curChal();if(!ch)return '';
    if(logicalToday()>ch.end&&!(CHST[ch.id]&&CHST[ch.id].joined))return ''; // 2026-12-23: 끝난 챌린지는 신청한 사람에게만(완주 보고용)
    var I=chalInfo(ch),WDS=['일','월','화','수','목','금','토'];
    var started=logicalToday()>=ch.start,fold=chalFolded(ch);
    var needJoin=!!(CHST[ch.id]&&CHST[ch.id]!=='na'&&!CHST[ch.id].joined);
    // 2026-11-19 운영자: 챌린지 안 하는 사람도 있으니 접을 수 있게 · 2026-12-12 UX: 접으면 한 줄
    var top='<div class="ch-h"><button type="button" class="ch-t" data-chfold aria-expanded="'+(!fold)+'"><b>🏁 미니 챌린지</b><span>읽기 <i>'+I.read+'</i>/'+ch.read+(I.read>=ch.read?' ✓':'')+' · 워크북 <i>'+I.wb+'</i>/'+ch.wb+(I.wb>=ch.wb?' ✓':'')+'</span></button>'+
      (fold&&needJoin?'<button type="button" class="ch-join-s" data-chjoin>신청</button>':'')+
      '<button type="button" class="ch-fold" data-chfold aria-label="'+(fold?'챌린지 펼치기':'챌린지 접기')+'">'+(fold?'▾':'▴')+'</button></div>';
    if(fold)return '<div class="ch-card folded">'+top+'</div>';
    return '<div class="ch-card">'+top+
      (started?'':'<p class="pre">'+(+ch.start.slice(5,7))+'월 '+(+ch.start.slice(8))+'일('+WD[dateOf(ch.start).getDay()]+')에 시작합니다.</p>')+
      '<div class="days"'+(I.days.length!==7?' style="grid-template-columns:repeat('+Math.min(7,I.days.length)+',1fr)"':'')+'>'+I.days.map(function(x){return '<div class="d'+(x.read?' ok':'')+(x.today?' today':'')+'"'+(x.future?'':' data-rcal="'+x.d+'" role="button" tabindex="0" aria-label="'+(+x.d.slice(5,7))+'월 '+(+x.d.slice(8))+'일 '+(x.read?'기록 보기':'기록하기')+'"')+'>'+WDS[dateOf(x.d).getDay()]+(x.wb?'<em>✏️</em>':'')+'</div>';}).join('')+'</div>'+
      chalApplyHtml(ch,started,I)+'</div>';
  }
  // 워크북 인증: 찍거나 앨범에서 골라 날짜 스탬프를 넣어 저장(달력 인증샷과 따로)
  function openWbSheet(){
    var ch=curChal();if(!ch)return;var L=chalWb(ch);
    var sh=openSheet('<h3>✏️ 워크북 인증</h3><p class="sub">워크북(활동지)을 한 모습을 사진으로 남기세요. 미니 챌린지 동안 '+ch.wb+'번이면 됩니다.</p>'+
      (L.length?'<div class="ch-wbs">'+L.map(function(x){return '<figure><img src="'+x.u+'" alt="워크북 인증 사진"><button type="button" data-wbdel="'+esc(x.k)+'">지우기</button></figure>';}).join('')+'</div>':'')+
      '<div class="rk-dayacts"><button type="button" class="rk-btn fill" data-wbcam>'+svg(17,IC.cam)+'사진 찍기</button><button type="button" class="rk-btn out" data-wbalb>앨범에서 고르기</button></div>'+
      '<button type="button" class="subtle" data-sclose>닫기</button>');
    sh.querySelector('[data-sclose]').onclick=closeSheet;
    sh.querySelectorAll('[data-wbdel]').forEach(function(b){b.onclick=function(){if(!b.dataset.sure){b.dataset.sure='1';b.textContent='한 번 더 누르면 지워집니다';return;}delWb(b.getAttribute('data-wbdel'));openWbSheet();};});
    var day=logicalToday();
    sh.querySelector('[data-wbcam]').onclick=function(){closeSheet();
      if(!canCamera()){toast('이 폰에서는 앱 안 카메라를 열 수 없습니다. 앨범에서 골라 주세요.');return;}
      openCamera({stamp:true,day:day,album:wbAlb}).then(function(c){if(c)saveWb(ch,day,c);},function(){camDeny(wbAlb);});};
    function wbAlb(f){pickStamp(day,function(c){saveWb(ch,day,c);},f);}
    sh.querySelector('[data-wbalb]').onclick=function(){closeSheet();wbAlb();};
    if(S.onEvent)S.onEvent('chal_wb_open',{id:ch.id});
  }
  function saveWb(ch,day,im){
    var r=Math.min(1,1080/Math.max(im.width,im.height)),cv=document.createElement('canvas');
    cv.width=Math.round(im.width*r);cv.height=Math.round(im.height*r);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);
    cv.toBlob(function(bl){if(!bl||!S)return;var k='wb:'+ch.id+':'+day+'#'+Date.now();addWbMem(k,bl);paint();
      ptx('readwrite',function(st){st.put(bl,k);}).catch(function(){});pqAdd(k);
      toast('워크북 인증을 저장했습니다 ✏️');if(S.onEvent)S.onEvent('chal_wb_save',{id:ch.id});},'image/jpeg',.82);
  }
  function delWb(k){S.wbList=S.wbList.filter(function(x){if(x.k!==k)return true;URL.revokeObjectURL(x.u);return false;});paint();ptx('readwrite',function(st){st.delete(k);}).catch(function(){});pqAdd('-'+k);}
  // 완주 보고 이미지(4:5): 7일 칸(그날 인증샷, 없으면 표지) + 워크북 칸 + 미션 두 줄
  function drawChalCard(ch){
    var I=chalInfo(ch),wbs=chalWb(ch),W=1080,H=1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;var c=cv.getContext('2d');
    var serif='"Gowun Batang",Georgia,serif',sans='"Noto Sans KR",sans-serif',WDS=['일','월','화','수','목','금','토'],N=Math.min(7,I.days.length);
    var srcs=I.days.map(function(x){return x.pl.length?x.pl[x.pl.length-1].u:(x.it.filter(function(y){return y.cover;})[0]||{}).cover||null;});
    var s0=dateOf(ch.start),e0=dateOf(ch.end),rng=(s0.getMonth()+1)+'월 '+s0.getDate()+'일 ('+WD[s0.getDay()]+') ~ '+(e0.getMonth()+1)+'월 '+e0.getDate()+'일 ('+WD[e0.getDay()]+')';
    return Promise.all([document.fonts&&document.fonts.load?Promise.all([document.fonts.load('700 70px "Gowun Batang"',ch.title+rng+'나이테 완주의'+getDN()),document.fonts.load('800 30px "Noto Sans KR"','완주 MINI CHALLENGE 7일 중 함께했어요 읽어주기 인증 워크북 활용 번 @naite_library 월화수목금토일0123456789')]).catch(function(){}):null]
      .concat(srcs.slice(0,7).map(loadImg)).concat([loadImg(wbs.length?wbs[wbs.length-1].u:null)])).then(function(res){
      var ims=res.slice(1,1+N),wim=res[1+N];
      function tile(im,x,y,w,h,r){c.save();c.shadowColor='rgba(0,0,0,.22)';c.shadowBlur=12;c.shadowOffsetY=4;rrect(c,x,y,w,h,r);c.fillStyle='#EBEDE3';c.fill();c.restore();
        c.save();rrect(c,x,y,w,h,r);c.clip();if(im){var k=Math.max(w/im.width,h/im.height);c.drawImage(im,x+(w-im.width*k)/2,y+(h-im.height*k)/2,im.width*k,im.height*k);}c.restore();}
      function empty(x,y,w,h,label){rrect(c,x,y,w,h,16);c.fillStyle='rgba(255,255,255,.35)';c.fill();c.save();c.setLineDash([8,8]);c.strokeStyle='rgba(35,41,31,.18)';c.lineWidth=2;c.stroke();c.restore();
        if(label){c.fillStyle='rgba(35,41,31,.35)';c.font='700 26px '+sans;c.textAlign='center';c.fillText(label,x+w/2,y+h/2+9);c.textAlign='left';}}
      var g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#F4F3EC');g.addColorStop(1,'#E8E7DC');c.fillStyle=g;c.fillRect(0,0,W,H);
      c.save();c.strokeStyle='rgba(36,86,72,.2)';c.lineWidth=1.6;
      for(var k=1;k<=8;k++){var R=19*k;c.beginPath();for(var t=0;t<=64;t++){var a=t/64*Math.PI*2,q=R*(1+.09*Math.sin(3*a+k*.7)+.05*Math.sin(5*a+k*1.3));var px=1010+q*Math.cos(a)*1.12,py=96+q*Math.sin(a);t?c.lineTo(px,py):c.moveTo(px,py);}c.closePath();c.stroke();}c.restore();
      var mx=90,my=92;c.lineWidth=3.4;c.strokeStyle='#245648';[[28,1],[19,.75],[10,.5]].forEach(function(q){c.globalAlpha=q[1];c.beginPath();c.arc(mx,my,q[0],0,Math.PI*2);c.stroke();});c.globalAlpha=1;
      c.fillStyle='#B87343';c.beginPath();c.arc(mx,my-27,4,0,Math.PI*2);c.fill();
      c.fillStyle='#245648';c.font='700 34px '+serif;c.textBaseline='middle';c.fillText('나이테',136,my+2);c.textBaseline='alphabetic';
      var dn=getDN(),wk=I.days.length===7?'1주':I.days.length+'일',ttl=dn?(I.done?dn+' '+wk+' 완주 🎉':dn+'의 '+ch.title):ch.title,fs=70;
      c.fillStyle='#23291F';c.font='700 '+fs+'px '+serif;while(fs>40&&c.measureText(ttl).width>(I.done?740:W-116)){fs-=4;c.font='700 '+fs+'px '+serif;}c.fillText(ttl,58,215);
      c.fillStyle='#545C4B';c.font='700 34px '+serif;c.fillText(rng,60,272);
      if(I.done){c.save();c.translate(905,235);c.rotate(-.18);c.strokeStyle='#B87343';c.lineWidth=6;c.beginPath();c.arc(0,0,82,0,Math.PI*2);c.stroke();c.lineWidth=2;c.beginPath();c.arc(0,0,70,0,Math.PI*2);c.stroke();
        c.fillStyle='#B87343';c.textAlign='center';c.font='800 40px '+sans;c.fillText('완주',0,6);c.font='800 15px '+sans;c.fillText('MINI CHALLENGE',0,34);c.restore();c.textAlign='left';}
      else{c.fillStyle='#B87343';c.font='800 34px '+sans;c.textAlign='right';c.fillText(I.days.length+'일 중 '+I.read+'일 함께했어요',W-58,272);c.textAlign='left';}
      var L=58,cw=W-116,gap=18,tw=(cw-gap*3)/4,th=tw*4/3,top=320;
      for(var i=0;i<=N;i++){var slot=i<N?i:7,row=slot<4?0:1,col=slot%4,x=L+col*(tw+gap),y=top+row*(th+gap+44),ty=y+40;
        if(i<N){var dd=dateOf(I.days[i].d);c.fillStyle='#545C4B';c.font='700 26px '+sans;c.fillText(dd.getDate()+' '+WDS[dd.getDay()],x+4,y+28);
          if(I.days[i].read)tile(ims[i],x,ty,tw,th,16);else empty(x,ty,tw,th,'');}
        else{c.fillStyle='#B87343';c.font='800 26px '+sans;NaiteIcon.text(c,'','✏️',' 워크북',x+4,y+28,26);if(wim)tile(wim,x,ty,tw,th,16);else empty(x,ty,tw,th,'워크북');}}
      var y2=1150;
      function line(label,val,ok,y){c.font='700 34px '+sans;c.fillStyle='#23291F';c.fillText(label,L,y);c.textAlign='right';c.fillStyle=ok?'#245648':'#8A917E';c.fillText(val+(ok?'  ✓':''),W-58,y);c.textAlign='left';}
      line('📖 읽어주기 인증',I.read+'일 / '+ch.read+'일',I.read>=ch.read,y2);line('✏️ 워크북 활용',I.wb+'번 / '+ch.wb+'번',I.wb>=ch.wb,y2+56);
      c.font='700 32px '+sans;var hs='@naite_library',hw=c.measureText(hs).width,ix=(W-(hw+48))/2,iy=1300;
      c.strokeStyle='#245648';c.lineWidth=3;rrect(c,ix,iy-16,32,32,9);c.stroke();c.beginPath();c.arc(ix+16,iy,7.5,0,Math.PI*2);c.stroke();c.fillStyle='#245648';c.beginPath();c.arc(ix+24.5,iy-8,2,0,Math.PI*2);c.fill();
      c.textBaseline='middle';c.fillText(hs,ix+48,iy+1);
      return new Promise(function(r2){try{cv.toBlob(function(bl){r2(bl);},'image/jpeg',.9);}catch(e){r2(null);}});
    });
  }
  // 완주샷에 넣을 이름(선택) — 이 기기에만(naite_display_name). 서버 저장·중복 검사 없음. 백업 닉네임과는 별개
  function getDN(){try{return (localStorage.getItem('naite_display_name')||'').trim();}catch(e){return '';}}
  function setDN(v){try{if(v)localStorage.setItem('naite_display_name',v);else localStorage.removeItem('naite_display_name');}catch(e){}}

  /* 🎓 스터디 수료증(2026-11-18): 그 달 기록한 날 8번 이상인 신청자. 이름·주제·기록 횟수·만난 책 표지
     2026-11-26 운영자: 나이테 수료증 — 나이테 120 링 그림(예전 메인 .ringmap)에 지금까지 수료한 주제는 컬러+수료한 달, 아직 안 한 주제는 흑백.
     수료한 주제 = my_grad_themes RPC(migrate_grad_rings.sql). RPC가 없거나 실패하면 이번 달 주제만 컬러. 주제 목록 = ../c120_data.json */
  var C120T=null;
  function certThemes(){if(C120T)return Promise.resolve(C120T);
    return fetch('../c120_data.json?v='+new Date().toISOString().slice(0,10)).then(function(r){return r.json();}).then(function(d){C120T=(d&&d.themes||[]).map(function(t){return {key:t.key,emoji:t.emoji,ko:t.ko};});return C120T;}).catch(function(){return null;});}
  function certGrads(){if(!S||!S.client||!S.reader)return Promise.resolve([]);
    var a={p_reader:S.reader};try{var vo=localStorage.getItem('naite_voice');if(vo&&vo.length>=16)a.p_voice=vo;}catch(e){}
    try{return Promise.resolve(S.client.rpc('my_grad_themes',a)).then(function(r){return (r&&!r.error&&Array.isArray(r.data))?r.data:[];},function(){return [];});}catch(e){return Promise.resolve([]);}}
  // 흑백 이모지: ctx.filter가 안 되는 브라우저(아이폰 사파리 등)가 있어 픽셀로 직접 회색 처리
  function grayEmoji(em,px){var s=Math.ceil(px*1.5),cv=document.createElement('canvas');cv.width=cv.height=s;var g=cv.getContext('2d');
    g.textAlign='center';g.textBaseline='middle';g.font=px+'px sans-serif';g.fillText(em,s/2,s/2+px*.06);
    try{var im=g.getImageData(0,0,s,s),d=im.data;for(var i=0;i<d.length;i+=4){var y=d[i]*.3+d[i+1]*.59+d[i+2]*.11;d[i]=d[i+1]=d[i+2]=y;}g.putImageData(im,0,0);}catch(e){}
    return cv;}
  // 수료증 내용(2026-12-12): 이번 달이면 이번 달 주제·책, 지난 달(o.ym='2026-11'·o.key)이면 그 달 주제·책·기록한 날. 책은 그 달 전부
  function monthDays(ym){var m={};S.rows.forEach(function(r){if(r.d.indexOf(ym+'-')===0)m[r.d]=1;});Object.keys(S.photoList||{}).forEach(function(d){if(d.indexOf(ym+'-')===0&&(S.photoList[d]||[]).length)m[d]=1;});return Object.keys(m).length;}
  function waitBooks(key,n){var b=shelfBooks(key);if(b)return Promise.resolve(b);if(n<=0)return Promise.resolve([]);
    return new Promise(function(r){setTimeout(r,300);}).then(function(){return waitBooks(key,n-1);});}
  function certCur(o){var mi=monthInfo();return !o.ym||o.ym===mi.year+'-'+pad(mi.month);}
  function certCtx(o){
    if(certCur(o))return Promise.resolve({key:S.home.key||'',ko:S.home.ko||'',emoji:S.home.emoji||'',books:S.books||[],days:recDays().month,mon:o.month||monthInfo().month,cur:true});
    var th=shelfThemes().filter(function(t){return t.key===o.key;})[0]||{key:o.key,ko:'',emoji:''};
    return waitBooks(o.key,14).then(function(bs){return {key:o.key,ko:th.ko||'',emoji:th.emoji||'',books:bs,days:monthDays(o.ym),mon:+o.ym.slice(5,7),cur:false};});}
  function drawCert(o){return certCtx(o).then(function(X){return drawCertX(o,X);});}
  function drawCertX(o,X){
    var W=1080,H=1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;var c=cv.getContext('2d');
    var serif='"Gowun Batang",Georgia,serif',sans='"Noto Sans KR",sans-serif',PINE='#245648',HONEY='#D1965C',CORAL='#B87343',INK='#2E2A22';
    var bks=X.books,rec={month:X.days},mon=X.mon,name=(o.name||'').trim(),curKey=X.key;
    var td=dateOf(logicalToday()),dstr=td.getFullYear()+'년 '+(td.getMonth()+1)+'월 '+td.getDate()+'일';
    var txt='수료증나이테영어그림책스터디님월에서엄마목소리로을일동안읽어주었어요이번달권중만났어요주제개를함께했어요'+name+X.ko+dstr+'0123456789';
    return Promise.all([document.fonts&&document.fonts.load?Promise.all([document.fonts.load('700 90px "Gowun Batang"',txt),document.fonts.load('800 30px "Noto Sans KR"',txt+'@naite_library STUDY CERTIFICATE')]).catch(function(){}):null,certThemes(),certGrads()]
      .concat(bks.map(function(b){return loadImg(b.cover);}))).then(function(res){
      var TH=res[1],GR=res[2]||[],ims=res.slice(3);
      c.fillStyle='#FBF4E6';c.fillRect(0,0,W,H);
      function rings(cx,cy,n,step,al){c.save();c.strokeStyle='rgba(36,86,72,'+al+')';c.lineWidth=2;
        for(var k=1;k<=n;k++){var R=step*k;c.beginPath();for(var t=0;t<=72;t++){var a=t/72*Math.PI*2,q=R*(1+.07*Math.sin(3*a+k*.7)+.04*Math.sin(5*a+k*1.3));t?c.lineTo(cx+q*Math.cos(a),cy+q*Math.sin(a)):c.moveTo(cx+q*Math.cos(a),cy+q*Math.sin(a));}c.closePath();c.stroke();}c.restore();}
      rings(W-40,40,9,26,.09);rings(30,H-30,8,26,.08);
      c.strokeStyle=PINE;c.lineWidth=7;rrect(c,38,38,W-76,H-76,36);c.stroke();
      c.save();c.setLineDash([3,13]);c.lineCap='round';c.strokeStyle=HONEY;c.lineWidth=6;rrect(c,62,62,W-124,H-124,26);c.stroke();c.restore();
      function dot(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
      // 로고
      var cx=W/2;c.lineWidth=3.2;c.strokeStyle=PINE;[[24,1],[16,.75],[8,.5]].forEach(function(q){c.globalAlpha=q[1];c.beginPath();c.arc(cx-128,140,q[0],0,Math.PI*2);c.stroke();});c.globalAlpha=1;
      c.fillStyle=PINE;c.font='700 30px '+serif;c.textBaseline='middle';c.fillText('나이테 영어그림책 스터디',cx-92,142);c.textBaseline='alphabetic';
      // 제목·이름·본문
      c.fillStyle='rgba(209,150,92,.3)';rrect(c,cx-190,248,380,28,14);c.fill();
      c.textAlign='center';c.fillStyle=PINE;c.font='700 100px '+serif;c.fillText('수 료 증',cx,278);
      c.fillStyle=CORAL;c.font='800 22px '+sans;c.fillText('STUDY CERTIFICATE',cx,322);
      var nm=name?name+' 님':'우리 집 엄마 님',fs=60;c.font='700 '+fs+'px '+serif;while(fs>40&&c.measureText(nm).width>760){fs-=4;c.font='700 '+fs+'px '+serif;}
      c.fillStyle=INK;c.fillText(nm,cx,412);var nw=c.measureText(nm).width;c.strokeStyle=HONEY;c.lineWidth=4;c.beginPath();c.moveTo(cx-nw/2-20,438);c.lineTo(cx+nw/2+20,438);c.stroke();
      c.fillStyle='#4A4538';c.font='700 34px '+serif;
      NaiteIcon.text(c,mon+'월 ',X.emoji,' '+X.ko+' 스터디에서',cx,505,34);c.fillText('엄마 목소리로 영어 그림책을 '+rec.month+'일 동안 읽어 주었어요.',cx,557);
      // 나이테 120 링 그림: 바깥 12 + 안쪽 12, 수료한 주제는 컬러 + 수료한 달
      if(TH&&TH.length){
        var done={},M=372,ry=752,cell=M*.12,nd=0,badges=[];
        GR.forEach(function(g){if(g&&g.key)done[g.key]=+String(g.month||'').slice(5,7)||0;});
        if(curKey)done[curKey]=mon;
        c.lineWidth=M*.05;c.strokeStyle='rgba(36,86,72,.12)';c.beginPath();c.arc(cx,ry,M*.44,0,Math.PI*2);c.stroke();
        c.lineWidth=M*.04;c.strokeStyle='rgba(36,86,72,.16)';c.beginPath();c.arc(cx,ry,M*.30,0,Math.PI*2);c.stroke();
        c.lineWidth=M*.03;c.strokeStyle='rgba(209,150,92,.35)';c.beginPath();c.arc(cx,ry,M*.17,0,Math.PI*2);c.stroke();
        TH.slice(0,24).forEach(function(t,i){var outer=i<12,r=(outer?.44:.30)*M,a=(i%12)/12*2*Math.PI-Math.PI/2+(outer?0:Math.PI/12),
            x=cx+r*Math.cos(a),y=ry+r*Math.sin(a),dm=Object.prototype.hasOwnProperty.call(done,t.key),now=t.key===curKey;
          if(dm)nd++;
          if(now)dot(x,y,cell/2+5,'rgba(209,150,92,.55)');
          c.save();c.shadowColor='rgba(0,0,0,'+(dm?.14:.06)+')';c.shadowBlur=dm?8:3;c.shadowOffsetY=dm?3:1;
          dot(x,y,cell/2,dm?'#FFFDF8':'#F1EEE7');c.restore();
          if(dm&&!now){c.strokeStyle='rgba(36,86,72,.55)';c.lineWidth=3;c.beginPath();c.arc(x,y,cell/2+1.5,0,Math.PI*2);c.stroke();}
          var ik=NaiteIcon.key(t.emoji);
          if(ik){c.save();if(!dm)c.globalAlpha=.5;NaiteIcon.draw(c,ik,x,y,30,dm?'':'wood');c.restore();}
          else if(dm){c.save();c.textBaseline='middle';c.font='24px sans-serif';c.fillText(t.emoji,x,y+1);c.restore();}
          else{var gi=grayEmoji(t.emoji,24);c.save();c.globalAlpha=.35;c.drawImage(gi,x-gi.width/2,y-gi.height/2);c.restore();}
          if(dm&&done[t.key])badges.push([x,y+cell/2,done[t.key]+'월',now]);});
        badges.forEach(function(b){c.font='800 12px '+sans;var bw=c.measureText(b[2]).width+14;c.fillStyle=b[3]?CORAL:PINE;rrect(c,b[0]-bw/2,b[1]-8,bw,18,9);c.fill();
          c.fillStyle='#fff';c.textBaseline='middle';c.fillText(b[2],b[0],b[1]+1.5);c.textBaseline='alphabetic';});
        c.fillStyle=PINE;c.font='700 48px '+serif;c.fillText(String(nd),cx,ry+12);
        c.fillStyle='#5E6253';c.font='700 14px '+sans;c.fillText('24주제 중',cx,ry+40);
        c.fillStyle=PINE;c.font='700 30px '+serif;c.fillText('나이테 120 주제 중 '+nd+'개를 함께했어요',cx,986);
      }else{
        c.fillStyle='#6A6C60';c.font='700 28px '+sans;c.fillText('꾸준히 함께한 마음을 칭찬하며 이 수료증을 드려요',cx,800);
      }
      // 만난 책 표지
      var n=bks.length,gap=18,tw=Math.min(104,Math.floor((W-240-(n-1)*gap)/Math.max(n,1))),th=tw*4/3,x0=cx-(n*tw+(n-1)*gap)/2,ty=1018,met=0;
      bks.forEach(function(b,i){var x=x0+i*(tw+gap),im=ims[i],read=bookReads(b)>0;if(read)met++;
        c.save();c.globalAlpha=read?1:.3;c.shadowColor='rgba(0,0,0,.18)';c.shadowBlur=8;c.shadowOffsetY=3;rrect(c,x,ty,tw,th,10);c.fillStyle='#EBE3D2';c.fill();c.restore();
        c.save();c.globalAlpha=read?1:.3;rrect(c,x,ty,tw,th,10);c.clip();if(im){var k=Math.max(tw/im.width,th/im.height);c.drawImage(im,x+(tw-im.width*k)/2,ty+(th-im.height*k)/2,im.width*k,im.height*k);}c.restore();
        if(read){dot(x+tw-6,ty+6,14,PINE);c.strokeStyle='#fff';c.lineWidth=3.5;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(x+tw-12,ty+6);c.lineTo(x+tw-7,ty+11);c.lineTo(x+tw+2,ty+1);c.stroke();}});
      c.fillStyle=PINE;c.font='800 24px '+sans;c.fillText((X.cur?'이번 달 ':mon+'월 ')+n+'권 중 '+met+'권 만났어요'+(met>=n&&n?' 🎉':''),cx,1194);
      // 날짜·도장
      c.textAlign='left';c.fillStyle='#4A4538';c.font='700 28px '+serif;c.fillText(dstr,140,1238);
      c.font='700 32px '+serif;c.fillText('나이테',140,1280);
      c.save();c.translate(880,1222);c.rotate(-.16);c.strokeStyle=CORAL;c.lineWidth=6;c.beginPath();c.arc(0,0,70,0,Math.PI*2);c.stroke();c.lineWidth=2.5;c.beginPath();c.arc(0,0,59,0,Math.PI*2);c.stroke();
        c.fillStyle=CORAL;c.textAlign='center';c.font='800 21px '+sans;c.fillText(mon+'월',0,-18);c.font='800 36px '+sans;c.fillText('수료',0,18);c.font='800 14px '+sans;c.fillText('NAITE STUDY',0,40);c.restore();
      c.textAlign='center';c.fillStyle='rgba(36,86,72,.7)';c.font='700 23px '+sans;c.fillText('@naite_library',cx,1280);c.textAlign='left';
      return new Promise(function(r2){try{cv.toBlob(function(bl){r2(bl);},'image/jpeg',.92);}catch(e){r2(null);}});
    });
  }
  // 수료증 이름(2026-12-14): 맨 위 바 닉네임(기록 백업 이름)이 먼저 — 닉네임을 바꿔도 수료증에 예전 스터디 신청 닉네임이 나오던 문제. 없으면 스터디 신청 닉네임 → 표시 이름
  function certName(){var n=backupName();if(n)return n;try{n=(window.NaiteNick&&window.NaiteNick())||'';}catch(e){}return n||getDN()||'';}
  function openCert(o){if(!S)return;var cur=certCur(o),mon=cur?(o.month||monthInfo().month):+o.ym.slice(5,7),key=cur?(S.home.key||''):o.key,gk='naite_cert_got_'+key,first=1;
    try{first=localStorage.getItem(gk)?0:1;localStorage.setItem(gk,'1');}catch(e){}
    if(first&&!backupName()&&joinNick())S.pinPending='cert';
    shareSheet('🎓 '+mon+'월 스터디 수료증','수료를 축하합니다! 저장해서 간직하거나 채팅방에 자랑해 주세요 :)',drawCert(o),'naite-certificate-'+key+'.jpg','cert',{theme_key:key,days:cur?recDays().month:monthDays(o.ym),first:first,past:cur?0:1});
    setTimeout(function(){if(S&&(S.tab==='shelf'||S.tab==='books'))paint();document.dispatchEvent(new Event('naite-cert'));},300);}
  // 읽기 인증 달력 아래 수료 카드의 작은 수료증 그림: 기록이 바뀌면 새로 그림(같은 내용이면 그린 걸 다시 씀)
  var CZC={};
  function certThumbs(){
    [].forEach.call(document.querySelectorAll('[data-czthumb]'),function(img){
      if(img.dataset.done)return;img.dataset.done='1';var h=img.closest('[data-cert],[data-certpast]');if(!h)return;
      var o={name:h.dataset.cname||'',month:+h.dataset.cmon||0,ym:h.dataset.cym||'',key:h.dataset.ckey||''};
      certCtx(o).then(function(X){var sig=[X.key,X.mon,X.days,met(X.books),X.books.length,o.name].join('|');
        if(CZC[sig]){img.src=CZC[sig];return;}
        drawCertX(o,X).then(function(bl){if(bl){CZC[sig]=URL.createObjectURL(bl);img.src=CZC[sig];}});});});}
  // 지난 달 수료증 다시 보기: 수료한 달(my_grad_themes)에만 한 줄
  function pastCert(mi){
    if(!mi||!S.client)return '';
    if(S._gr===undefined){S._gr=null;certGrads().then(function(r){S._gr=r||[];if(S&&S._gr.length)paint();});}
    var ym=mi.year+'-'+pad(mi.month),g=(S._gr||[]).filter(function(x){return x&&String(x.month||'').slice(0,7)===ym;})[0];
    if(!g)return '';
    return '<div class="nx-st">'+'<button type="button" class="czD" data-certpast data-ckey="'+esc(g.key)+'" data-cym="'+ym+'" data-cname="'+esc(certName())+'"><img alt="" data-czthumb><span>'+mi.month+'월 수료증</span><u>다시 보기 ›</u></button></div>';}
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-certpast]');if(!b||!S)return;
    openCert({name:b.dataset.cname||'',ym:b.dataset.cym,key:b.dataset.ckey});});
  function shareChal(){
    var ch=curChal();if(!ch)return;var I=chalInfo(ch);
    // 2026-11-19 운영자 요청: 완주 조건(읽어주기 인증 일수 + 워크북 활용 횟수)을 채워야 완주샷을 만들 수 있음
    if(!I.done){var need=[];if(I.read<ch.read)need.push('읽어주기 인증 '+(ch.read-I.read)+'일');if(I.wb<ch.wb)need.push('워크북 활용 '+(ch.wb-I.wb)+'번');
      toast('완주하면 완주샷을 만들 수 있습니다 · '+need.join(', ')+' 남았습니다');if(S.onEvent)S.onEvent('chal_card_locked',{id:ch.id,read:I.read,wb:I.wb});return;}
    var meta={id:ch.id,done:I.done,read:I.read,wb:I.wb},fname='naite-'+ch.id+'.jpg';
    var sh=shareSheet(esc(ch.title)+' 완주샷','완주를 축하합니다! 이미지를 저장해서 완주를 보고해 주세요.',drawChalCard(ch),fname,'chal_card',meta,
      '<div class="ch-name"><input id="chName" maxlength="20" placeholder="완주샷에 넣을 이름 (예: 드니맘)" value="'+esc(getDN())+'"><button type="button" id="chNameGo">넣기</button>'+
      '<p>밖에 공유될 수 있으니 아이 실명보다 닉네임을 권합니다. 비워도 괜찮습니다.</p></div>');
    var inp=sh.querySelector('#chName'),go=sh.querySelector('#chNameGo'),last=getDN();
    function apply(){var v=inp.value.trim().slice(0,12);if(v===last)return;last=v;setDN(v);
      // 다시 그리는 동안 창 높이가 줄면(아래에 붙은 창) 누른 자리가 바깥으로 빠져 창이 닫힘 → 높이 유지
      var wr=sh.querySelector('.sc-wrap');wr.style.minHeight=wr.offsetHeight+'px';
      fillShare(wr,drawChalCard(ch),fname,'chal_card',meta,ch.title);if(S.onEvent)S.onEvent('chal_name',{has:!!v});}
    go.onclick=apply;inp.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();inp.blur();apply();}});
  }
  function paintShelf(){
    var el=$('v-shelf');if(!el||!S.member||(S.tab!=='shelf'&&S.tab!=='books'))return;
    if(msView()==='books'){if(S.recSheet)S.recSheet.render();el.innerHTML='<div class="rv rk">'+msSeg()+myShelfHtml()+'</div>';return;}
    var recent=S.rows.slice().sort(function(a,b){return a.d===b.d?b.t-a.t:(a.d<b.d?1:-1);}).slice(0,30);
    var mi=viewMonth(),mrows=mi?monthRows(mi):[],mdays={},off=S.viewOff||0;mrows.forEach(function(r){mdays[r.d]=1;});
    if(S.recSheet)S.recSheet.render();
    // 읽기 기록(2026-11-07): 기록하기 + 읽기 통계를 한 화면으로 — 달 넘기기 하나, 숫자 3개 → 달력 → 통계 카드 → 최근 기록·백업
    el.innerHTML='<div class="rv rk">'+msSeg()+
      '<div class="rk-calhead nx"><h2>'+(mi&&!off&&calMode()==='w'?wk5Range():mi?monthNav((mi.year!==monthInfo().year?mi.year+'년 ':'')+mi.month+'월'):'읽기 기록')+'</h2>'+(mi?(off?'<button type="button" class="nx-now" data-nxnow>이번 달로</button>':calToggle()):'')+'</div>'+
      (mi?(!off&&calMode()==='w'?wk5Html():calendarHtml(mi)):'')+
      // 2026-12-26 운영자: 이번 달 기록이 없으면 홈과 같은 기록 버튼, 기록 없는 지난 달엔 안내
      (!off&&!mrows.length?'<button type="button" class="hmc-go rk-go" data-rcal="'+logicalToday()+'">오늘 읽은 책 기록하기</button>':'')+
      '<div class="rk-hint">'+(off&&!mrows.length?mi.month+'월 기록이 없습니다. 날짜를 누르면 넣을 수 있습니다':'날짜를 누르면 그날 기록을 넣거나 지울 수 있습니다')+'</div>'+
      (off?pastCert(mi):(function(){var b=S.studyBadge?S.studyBadge(met(S.books),S.books.length,recDays()):'',c=chalCard();return b||c?'<div class="nx-st">'+b+c+'</div>':'';})())+
      '<div id="v-statsin"></div>'+
      // 기록이 없을 때는 아래 작은 글씨로만(아빠 폰은 기록 0권이라 받는 쪽 길은 남겨 둠)
      (!S.rows.length?'':'<button type="button" class="fam-cta" data-rfamily><span class="fi">👨‍👩‍👧</span><span class="ft"><b>아빠와 같이 쓰기</b><small>아빠 폰에서도 같은 기록·메모·사진을 함께 씁니다</small></span><span class="fa" aria-hidden="true">›</span></button>')+
      (backupName()?''
        :'<p class="rv-note">기록은 이 폰(브라우저)에 저장됩니다. 폰을 바꾸거나 앱을 지워도 이어 보려면 <b>기록 백업</b>을 해 두세요.</p>')+
      '<div class="rk-footlinks">'+(isStandalone()?'':'<button type="button" class="rv-leave" data-rinstall="shelf">'+svg(14,'<rect x="6" y="2.5" width="12" height="19" rx="2.6"/><path d="M10.5 18.5h3"/>',2)+'앱 설치하기</button><span aria-hidden="true">·</span>')+
        '<button type="button" class="rv-leave" data-rbackup>'+(backupName()?'기록 백업됨 · '+esc(backupName()):'기록 백업 · 이어보기')+'</button>'+(S.rows.length?'':'<button type="button" class="rv-leave" data-rfamily>아빠와 같이 쓰기</button>')+'</div></div>';
    setTimeout(certThumbs,0);
    paintStats(); // 통계 카드는 같은 화면 안(v-statsin)에 — paintShelf만 다시 그려도 함께 그려지게
  }
  // 읽기 기록 맨 위 숫자 3개(이번 달 책 · 총 읽기 · 읽은 날)
  function statsKpi(mi){
    var rows=monthRows(mi),total=rows.length,days={},homeIds={},off=S.viewOff||0,vb=viewBooks(mi);
    rows.forEach(function(r){days[r.d]=1;});
    vb.forEach(function(b){homeIds[b.id]=1;});
    var metM=vb.filter(function(b){return rows.some(function(r){return r.b===b.id;});}).length;
    var others=rows.filter(function(r){return r.k==='_other';}).length,study=total-others;
    var past=rows.filter(function(r){return r.k!=='_other'&&!homeIds[r.b];}).length;
    return '<div class="st-kpi">'+
        '<div class="k"><div class="lb">'+(off?mi.month+'월 책':'이번 달 책')+'</div><div class="v">'+metM+'<s> / '+(vb.length||5)+'권</s></div></div>'+
        '<div class="k"><div class="lb">총 읽기</div><div class="v">'+total+'<s> 번</s></div></div>'+
        '<div class="k"><div class="lb">읽은 날</div><div class="v">'+cntKeys(days)+'<s>'+(mi.elapsed?' / '+mi.elapsed+'일':' 일')+'</s></div></div>'+
      '</div>'+
      (others?'<p class="st-line">스터디 책 <b>'+study+'번</b> · 다른 책 <b>'+others+'번</b></p>':'')+
      '<div class="rk-kpigap"></div>';
  }
  // 통계 탭 공유 카드 썸네일: 기록·사진이 바뀌었을 때만 다시 그림
  function monthThumb(mi,w5){
    var key=w5?'thumb5':'thumb',last=S.rows.reduce(function(a,r){return Math.max(a,r.t||0);},0);
    var sig=(w5?'5w'+logicalToday():mi.year+'-'+mi.month)+'|'+S.rows.length+'|'+last+'|'+Object.keys(S.photoUrls).sort().join(',');
    var T=S[key];if(T&&T.sig===sig)return;
    S[key]={sig:sig,url:T&&T.url};
    drawMonthCard(mi,w5).then(function(bl){
      if(!bl||!S||!S[key]||S[key].sig!==sig)return;
      if(S[key].url)URL.revokeObjectURL(S[key].url);
      S[key].url=URL.createObjectURL(bl);
      var b=document.querySelector('.st-sharecard [data-rmonth="'+(w5?'5w':'m')+'"] .thumb');if(b)b.innerHTML='<img src="'+S[key].url+'" alt="">';
    },function(){});
  }
  // 최근 5주 기록(2026-11-19 운영자: KPI 사람별 5주 달력을 회원에게도 — 달 단위로만 보면 월초엔 늘 비어 보여서)
  // 읽기 인증 맨 위 달력 자리에서 '이번 달 / 최근 5주' 토글로 바꿔 봄. 칸 누르면 달력처럼 그날 기록 열기
  var CALMODE_KEY='naite_cal_mode';
  function calMode(){try{return localStorage.getItem(CALMODE_KEY)==='w'?'w':'m';}catch(e){return 'm';}}
  function calToggle(){var w=calMode()==='w';
    return '<div class="cal-tg" role="tablist"><button type="button" role="tab" data-calmode="m" aria-selected="'+(!w)+'"'+(w?'':' class="on"')+'>달력</button><button type="button" role="tab" data-calmode="w" aria-selected="'+w+'"'+(w?' class="on"':'')+'>최근 5주</button></div>';}
  function wk5Data(){ // 하루 기록 수 1·2·3+ → 색 진하기. 2026-12-26: 요일 줄을 맞추려고 4주 전 일요일부터 이번 주 토요일까지(앞날 fu는 빈 자리)
    var td=logicalToday(),st=wk5Grid()[0][0],cnt={},out=[],nd=0,nr=0;S.rows.forEach(function(r){cnt[r.d]=(cnt[r.d]||0)+1;});
    for(var i=0;i<35;i++){var d=addDays(st,i),fu=d>td,v=fu?0:cnt[d]||((S.photoList[d]||[]).length?1:0);if(v){nd++;nr+=cnt[d]||0;}out.push({d:d,v:v,lv:v>=3?3:v,td:d===td,fu:fu});}
    return {cells:out,nd:nd,nr:nr};}
  function wk5Range(){var f=function(d){var p=d.split('-');return (+p[1])+'.'+(+p[2]);};return f(wk5Grid()[0][0])+' ~ '+f(logicalToday());}
  function wk5Html(){
    var W=wk5Data();
    return '<div class="rk-wk5"><div class="ncal-wd">'+WD.map(function(x,i){return '<span'+(i?'':' class="sun"')+'>'+x+'</span>';}).join('')+'</div><div class="wk-g">'+W.cells.map(function(x){if(x.fu)return '<b></b>';var q=x.d.split('-');
      return '<i class="'+(x.lv?'l'+x.lv:'')+(x.td?' td':'')+'" data-rcal="'+x.d+'" role="button" tabindex="0" aria-label="'+(+q[1])+'월 '+(+q[2])+'일 '+(x.v?x.v+'번 기록':'기록하기')+'">'+(+q[2]===1?(+q[1])+'.1':+q[2])+'</i>';}).join('')+'</div>'+
      '<div class="wk-f"><span>'+(W.nd?'5주 동안 <b>'+W.nd+'일</b> 읽었습니다':'최근 5주는 아직 기록이 없습니다')+'</span><span class="wk-lg">적게<i class="l1"></i><i class="l2"></i><i class="l3"></i>많이</span></div></div>';
  }

  // 읽은 책마다 내 후기가 있는지(책 번호 후기·제목 후기 둘 다). 아직 모르면 undefined → 다 불러오면 다시 그림, 후기를 쓰거나 지우면 rvDirty로 비움
  function rkMine(L){
    var M=S.rvm||(S.rvm={}),need=L.filter(function(b){return M[b.k]===undefined&&!(S.rvw&&S.rvw[b.k]);}),V=window.NaiteRv&&NaiteRv.voice?NaiteRv.voice(false):'';
    if(!need.length)return M;
    if(!V){need.forEach(function(b){M[b.k]=false;});return M;} // 후기를 쓴 적 없는 폰
    var W=S.rvw||(S.rvw={}),ids=need.map(function(b){return +b.id;}).filter(Boolean),st=S;need.forEach(function(b){W[b.k]=1;});
    Promise.all([ids.length?rpc('list_reviews',{p_book_ids:ids,p_reader:V}):[],rpc('list_title_reviews',{p_titles:need.map(function(b){return b.t;}),p_reader:V})]).then(function(r){
      var a={},t={};(r[0]||[]).forEach(function(x){if(x&&x.mine)a[x.book_id]=1;});(r[1]||[]).forEach(function(x){if(x&&x.mine)t[x.title_key]=1;});return [a,t];},function(){return [{},{}];}).then(function(q){
      if(st!==S||S.rvm!==M)return;need.forEach(function(b){M[b.k]=!!(q[0][b.id]||q[1][b.k]);delete W[b.k];});paintStats();});
    return M;}
  function paintStats(){
    // 읽기 기록 화면 안의 통계 카드(제목·숫자 3개는 위 statsKpi, 날짜별 흐름은 달력과 같은 정보라 뺌)
    var el=$('v-statsin');if(!el||!S.member||S.tab!=='shelf')return;
    var mi=viewMonth(),rows=monthRows(mi),total=rows.length,off=S.viewOff||0,vb=viewBooks(mi);
    function cnt(bid){var n=0;rows.forEach(function(r){if(r.b===bid)n++;});return n;}
    var h='<div class="st">',sh='';
    var mPre=mi?mi.year+'-'+pad(mi.month)+'-':'',hasP=!!mi&&Object.keys(S.photoUrls).some(function(d){return d.indexOf(mPre)===0;});
    var has5=!off&&S.rows.some(function(r){return r.d>=wk5Grid()[0][0];});
    if(mi&&(total||hasP||has5)){
      // 공유 이미지: 이번 달 달력 / 최근 5주 중에서 골라 저장·공유(2026-11-19). 지난 달을 볼 땐 그 달 달력만
      function tile(k,lb,T){return '<button type="button" class="sc-tile" data-rmonth="'+k+'"><span class="thumb">'+(T&&T.url?'<img src="'+T.url+'" alt="">':'')+'</span><span class="lb">'+lb+'<small>저장·공유</small></span>'+svg(17,IC.share)+'</button>';}
      sh='<div class="st-card st-sharecard"><h2>나이테 공유</h2><div class="sc-tiles">'+
        ((total||hasP)?tile('m',mi.month+'월 달력',S.thumb):'')+(off||!has5?'':tile('5w','최근 5주',S.thumb5))+'</div></div>';
      if(total||hasP)monthThumb(mi);if(has5&&!off)monthThumb(mi,true);
    }
    if(!total){el.innerHTML=h+sh+'</div>';return;} // 기록이 없으면 통계 카드는 숨김(아래 최근 기록에 안내가 있음)
    // 이번 달에 읽은 책 목록(2026-12-26 운영자, '가장 많이 반복한 책' 한 권 대신): 많이 읽은 순, 표지 = 책 정보, 아래 = 후기
    // 2026-11-24 운영자: 스터디 책뿐 아니라 '다른 책'으로 적은 책도 같이(같은 제목은 책 키로 한 권으로 셈, 제목 없는 기록은 뺌)
    var RB={};rows.forEach(function(r){var b=r.k==='_other'?null:S.byId[r.b],t=r.k==='_other'?String(r.o||'').trim():(b&&b.title||''),k=t?(bkey(t)||t):'';if(!k)return;
      if(!RB[k])RB[k]={k:k,t:t,c:(b&&b.cover)||catCover(t),id:b?r.b:bpIdOf(k),n:0,d:''};
      RB[k].n++;if(r.d>RB[k].d)RB[k].d=r.d;});
    var RL=Object.keys(RB).map(function(k){return RB[k];}).sort(function(x,y){return y.n-x.n||(x.d<y.d?1:x.d>y.d?-1:0);}),ym=mi?mi.year+'-'+mi.month:'',all=S.sbAll===ym;
    if(RL.length){var RM=rkMine(RL);
      h+='<div class="st-card st-books" id="rkBooks"><h2>'+(mi?mi.month+'월에 ':'')+'읽은 책 <small>'+RL.length+'권</small></h2><div class="sb-g">'+(all?RL:RL.slice(0,4)).map(function(b){
        return '<div class="sb"><button type="button" class="cv" data-bpopen="'+esc(b.t)+'" aria-label="'+esc(b.t)+(b.n>1?', '+b.n+'번 읽음':'')+'"><span class="fb">'+esc(shortTitle(b.t))+'</span>'+(b.c?'<img src="'+esc(b.c)+'" alt="" onerror="this.remove()">':'')+(b.n>1?'<b class="n">'+b.n+'번</b>':'')+'</button>'+
          (RM[b.k]===undefined?'<span class="rvd"></span>':RM[b.k]?'<span class="rvd">후기 ✓</span>':'<button type="button" class="rvw" data-bpopen="'+esc(b.t)+'" data-bpfrom="shelf_rv" aria-label="'+esc(b.t)+' 후기 쓰기">후기 쓰기</button>')+'</div>';}).join('')+'</div>'+
        (RL.length>4&&!all?'<button type="button" class="sb-more" data-sball>'+RL.length+'권 모두 보기</button>':'')+
        (RL[0].n>1?'<p class="sb-say">아이가 계속 고르는 책은 표현이 귀에 붙고 있다는 신호입니다.</p>':'')+'</div>';}
    var nm={},pre2=(mi?mi.year+'-'+pad(mi.month)+'-':'');
    Object.keys(S.notes.n).forEach(function(id){var i=id.lastIndexOf('|'),d=id.slice(i+1),k=id.slice(0,i);if(pre2&&d.indexOf(pre2)!==0)return;
      if(!nm[k])nm[k]={k:k,n:0,d:'',v:''};nm[k].n++;if(d>nm[k].d){nm[k].d=d;nm[k].v=S.notes.n[id].v;}});
    var nks=Object.keys(nm).map(function(k){return nm[k];}).sort(function(a,b){return a.d<b.d?1:-1;});
    if(nks.length)h+='<div class="st-card st-notes"><h2>📝 '+(mi&&off?mi.month+'월':'이번 달')+' 메모</h2>'+nks.map(function(x){var nb=noteBook(x.k);
      return '<button type="button" class="nt-row" data-nbook="'+esc(x.k)+'">'+noteCv(nb)+'<span class="tx"><b>'+esc(shortTitle(nb.title))+'</b><span class="v">'+esc(x.v)+'</span></span><span class="m">'+esc(md(x.d))+(x.n>1?'<br>메모 '+x.n+'개':'')+'</span></button>';}).join('')+'</div>';
    h+=sh; // 나이테 공유는 읽은 책·메모 아래로(2026-12-26)
    // 유형별 읽기 횟수 카드는 뺌(2026-11-19 운영자: 스터디 책 아닌 책을 주로 기록해서 의미 없음)
    el.innerHTML=h+'</div>';
  }
  function cntKeys(o){return Object.keys(o).length;}
  function paint(anim){paintCards();paintTabs(anim);paintShelf();paintTop();try{document.dispatchEvent(new Event('naite-rows'));}catch(e){}} // naite-rows: 이번 달 책 표지 줄의 ✓ 갱신(app.html)
  /* ── 맨 위 바(2026-12-01 운영자) ── 모든 메뉴 맨 위: 닉네임 + 이번 달 몇 권 + 🔍 모든 책 검색 + 📢 공지
   * 닉네임 = 기록 백업 닉네임. 없으면 '닉네임 정하기' → 기록 백업 만들기(닉네임과 백업이 한 번에). 권수 = 이번 달 읽은 책(같은 책은 한 권).
   * 일수 = 이번 달 기록한 날(수료 조건과 같은 셈, 인증샷만 찍은 날 포함). 2027-01-02 운영자: 횟수 '번'은 수료 조건과 헷갈려 '일'로 */
  function monthReads(){var mo=logicalToday().slice(0,7),n=0;(S.rows||[]).forEach(function(r){if(String(r.d||'').slice(0,7)===mo)n++;});return n;}
  function monthBooks(en){var mo=logicalToday().slice(0,7),seen={};(S.rows||[]).forEach(function(r){if(String(r.d||'').slice(0,7)!==mo)return;
      var b=r.k==='_other'?null:S.byId[r.b],t=r.k==='_other'?String(r.o||'').trim():(b&&b.title);var k=bkey(t);if(k&&(!en||/[a-z]/.test(k)))seen[k]=1;});
    return Object.keys(seen).length;}
  // 앱 맨 위 '오늘 n명이 읽었습니다'(2026-12-12): 오늘 5명 미만이면 어제 인원. 하루 기준은 앱의 logicalToday를 서버에 보냄. RPC 없거나 실패하면 예전 문구 그대로
  function loadLive(){
    if(!S||!S.client)return Promise.resolve(null);var st=S,day=logicalToday();
    return Promise.resolve(S.client.rpc('today_readers',{p_today:day})).then(function(r){
      if(st!==S||!r||r.error||!r.data||typeof r.data.today!=='number')return null;
      st.live={d:day,t:r.data.today,y:r.data.yesterday||0,sd:r.data.d};paintTop();return st.live;},function(){return null;});}
  function rankBtn(){var L=S.live,ok=L&&L.d===logicalToday()&&L.sd===L.d,n=ok&&L.t>=5?L.t:0;return S.rank?'<button type="button" class="at-ib at-rkb" data-atrank aria-label="이번 달 랭킹'+(n?', 오늘 읽은 엄마 '+n+'명':'')+'"><span class="at-em" aria-hidden="true">🏆</span>'+(n?'<b class="at-bd" aria-hidden="true">'+n+'</b>':'')+'</button>':'';} // 2026-12-21 운영자 안 2: 랭킹은 오른쪽 동그라미 버튼(검색·공지 옆), 오늘 5명 이상이면 인원 배지. 닉네임 줄은 닉네임만
  function liveHtml(){var L=S.live,ok=L&&L.d===logicalToday()&&L.sd===L.d;
    if(S.rank)return '';
    if(!ok)return '';
    if(L.t>=5)return ' · <span class="at-lv"><i></i>오늘 읽은 엄마 <b>'+L.t+'명</b></span>';
    if(L.y>0)return ' · <span class="at-lv">어제 읽은 엄마 <b>'+L.y+'명</b></span>';return '';}
  /* 🏆 이번 달 랭킹(2026-12-16): 수료 선착순 10 · 다독맘 5 · 또 읽어줘 3. 순위는 서버 month_rank(), 함수가 없으면 버튼도 안 보임 */
  function loadRank(){
    if(!S||!S.client)return Promise.resolve(null);var st=S,a={p_reader:S.reader};
    try{var vo=localStorage.getItem('naite_voice');if(vo&&vo.length>=16)a.p_voice=vo;}catch(e){}
    return Promise.resolve(S.client.rpc('month_rank',a)).then(function(r){
      if(st!==S||!r||r.error||!r.data||!r.data.me)return null;st.rank=r.data;paintTop();return r.data;},function(){return null;});}
  // 2027-01-02 시안: 지난달 보기(month_rank_of, SQL 전이면 달 버튼이 안 보임) · 상마다 내 숫자(me.reads 등, 없으면 예전 권수 한 줄) · 첫 수료 전에는 빈 자리 한 줄 · 또 읽어줘 표지 → 책 정보
  var RKP=false,RKY=0; // 지난달을 보는 중 / 책 정보에서 돌아올 자리
  function rankPrev(){var P=S.rankP;return P&&P.month===(S.rank.month+10)%12+1?P:null;} // 켜 둔 채 달이 바뀌면 버림
  function loadRankPrev(force){
    if(!S||!S.client)return Promise.resolve(null);if(!force&&rankPrev())return Promise.resolve(S.rankP);var st=S;
    return Promise.resolve(S.client.rpc('month_rank_of',{p_reader:S.reader,p_ago:1})).then(function(r){
      if(st!==S||!r||r.error||!r.data||!r.data.me||!(r.data.readers||[]).length)return null;st.rankP=r.data;return r.data;},function(){return null;});}
  function rankHtml(){
    var P=rankPrev(),old=!!(RKP&&P),R=old?P:S.rank,me=R.me,has=me.reads!=null,mine=backupName()||joinNick();
    var h='<div class="nrk"><div class="nrk-hd"><h3>🏆 '+(P?'랭킹':S.rank.month+'월 랭킹')+'</h3>'+(P?'<div class="nrk-mt" role="group" aria-label="달 고르기"><button type="button" data-rkm="0" aria-pressed="'+!old+'">'+S.rank.month+'월</button><button type="button" data-rkm="1" aria-pressed="'+old+'">'+P.month+'월</button></div>':'')+'<button type="button" class="x" data-rkx aria-label="닫기">✕</button></div>';
    function nm(x){return esc(x||'나이테맘');}
    if(!old){
      if(!monthReads())h+='<div class="nrk-me z"><span>'+R.month+'월 기록이 없습니다.</span><button type="button" data-rkrec>오늘 읽은 책 기록하기</button></div>';
      else{var l=[];
        if(!has)l.push('나는 이번 달 영어책 <b>'+monthBooks(1)+'권</b> 읽었습니다.');
        if(R.study&&me.joined){var d=Math.max(0,8-(+me.days||0)),v=Math.max(0,3-(+me.reviews||0));
          l.push(d||v?'수료까지 '+[d?'기록 <b>'+d+'일</b>':'',v?'후기 <b>'+v+'건</b>':''].filter(Boolean).join(', ')+' 남았습니다.':'이번 달 수료했습니다 🎓');}
        if(l.length)h+='<div class="nrk-me">'+l.join('<br>')+'</div>';}}
    function row(cls,em,name,v,mx,u){return '<div class="nrk-dd'+cls+'">'+em+'<b>'+nm(name)+'</b><u><s style="width:'+Math.max(v?2:0,Math.round(v*100/mx))+'%"></s></u><span>'+v+u+'</span></div>';}
    // my = 내 숫자: 3등 안에 있으면 그 줄에 색만, 없으면 맨 아래 '나' 한 줄(0이어도 보임, 몇 등인지는 안 적음)
    function bars(L,u,my){L=L||[];var mx=Math.max(L.length?(+L[0].n||+L[0].books||1):1,+my||0);
      return (L.length?L.map(function(x,i){return row(x.me?' mine':'','<em>'+(['🥇','🥈','🥉'][i]||i+1)+'</em>',x.name,+x.n||+x.books||0,mx,u);}).join(''):'<p class="nrk-em">첫 번째 자리가 비어 있습니다</p>')+
        (has&&!L.some(function(x){return x.me;})?row(' mine','<em class="na">나</em>',mine,+my||0,mx,u):'');}
    h+='<div class="nrk-gp f">영어책을 꾸준히 읽어 준 엄마</div>';
    var G=R.grads||[];
    if(R.study&&!G.length&&!old){ // 8일을 기록해야 수료라서 7일까지는 늘 비어 있음
      h+='<h4>🎓 수료 선착순 10 <small>'+(+logicalToday().slice(8)<8?'첫 수료는 8일부터 나옵니다':'첫 번째 자리가 비어 있습니다')+'</small></h4><div class="nrk-mini" aria-hidden="true">';
      for(var q=1;q<11;q++)h+='<i>'+q+'</i>';h+='</div>';}
    else if(R.study&&G.length){
      h+='<h4>🎓 '+(old?'수료한 엄마 '+G.length+'명':'수료 선착순 10')+(G.length>10?' <small>옆으로 밀면 전체'+(old?'가 보입니다':' '+G.length+'명')+' ›</small>':G.length<10&&!old?' <small>'+(10-G.length)+'자리 남았습니다</small>':'')+'</h4><div class="nrk-sw">';
      // 2026-12-19 운영자: 오른쪽으로 밀면 수료자 전원(10명씩 한 장)
      for(var p=0;p<Math.ceil(G.length/10);p++){h+='<div class="nrk-10">';
        for(var i=p*10;i<p*10+10;i++)if(G[i])h+='<div class="on'+(G[i].me?' me':'')+'"><i>'+(i+1)+'</i><b>'+nm(G[i].name)+'</b><small>'+(+G[i].day)+'일</small></div>';else if(!p&&!old)h+='<div><i>'+(i+1)+'</i><small>비어 있음</small></div>';
        h+='</div>';}
      h+='</div>';}
    var w=old?R.month+'월':'이번 달';
    h+='<h4>📚 '+(old?w+'의':'이달의')+' 다독맘 <small>모든 영어책을 읽어 준 횟수</small></h4>'+bars(R.top_reads,'번',me.reads)+
      '<h4>🌈 골고루 읽은 상 <small>서로 다른 영어책을 읽은 권수</small></h4>'+bars((R.readers||[]).slice(0,3),'권',me.books);
    if(R.top_study||R.top_active){
      h+='<div class="nrk-gp">나이테 스터디를 열심히 따라온 엄마</div>';
      if(R.study&&R.top_study){var D5=R.done5||[];
        h+='<h4>📗 스터디 책 열독상 <small>'+w+' 스터디 책을 읽어 준 횟수</small></h4>'+bars(R.top_study,'번',me.study)+
          (D5.length?'<div class="nrk-all5"><b>📗 5권 완독한 엄마 '+D5.length+'명</b><br>'+D5.map(function(x){return nm(x.name);}).join(' · ')+'</div>':'');}
      if(R.top_active)h+='<h4>🌟 적극 참여상 <small>후기·인증 사진·워크북 인증</small></h4>'+bars(R.top_active,'번',me.active);}
    var A=R.again||[];
    if(A.length)h+='<div class="nrk-gp">아이들이 또 찾은 책</div><h4>🔁 또 읽어줘 상 <small>누르면 책 정보가 열립니다</small></h4><div class="nrk-ag">'+A.map(function(x){var c=catCover(x.title);
      return '<button type="button" data-rkb="'+esc(x.title)+'"><span>'+(c?'<img src="'+esc(c)+'" alt="" loading="lazy" onerror="this.remove()">':'')+'</span><b>한 집에서 '+(+x.n)+'번</b>'+esc(x.title)+'</button>';}).join('')+'</div>';
    return h+(old?'':'<button type="button" class="nrk-nk" role="switch" aria-checked="'+(!!me.show)+'" data-rknick><span>내 닉네임 올리기<small>끄면 \'나이테맘\'으로 보입니다.</small></span><i></i></button>')+'</div>';}
  // back: 책 정보에서 돌아올 때(보던 달·자리 그대로, rank_open은 안 남김)
  function openRank(back){
    if(!S||!S.rank)return;
    if(back!==true){RKP=false;RKY=0;}
    var last=rankHtml(),sh=openSheet(last),busy=false;sh.scrollTop=RKY;
    function ev(what,m){if(S.onEvent)S.onEvent('rank_click',Object.assign({what:what},m||{}));}
    function draw(foc){if(!sheetEl||sheetEl.hidden||!sh.querySelector('.nrk'))return;var n=rankHtml();if(n===last)return; // 바뀐 것이 없으면 그대로(밀어 보던 수료 칸이 처음으로 안 돌아감)
      last=n;var y=sh.scrollTop;sh.innerHTML='<div class="grab" aria-hidden="true"></div>'+n;sh.scrollTop=y;var f=typeof foc==='string'&&sh.querySelector(foc);if(f)f.focus({preventScroll:true});}
    sh.onclick=function(e){
      if(!e.target.closest('.nrk'))return;
      if(e.target.closest('[data-rkx]')){closeSheet();return;}
      var m=e.target.closest('[data-rkm]');
      if(m){var on1=m.dataset.rkm==='1';if(on1===RKP)return;RKP=on1;draw('[data-rkm="'+m.dataset.rkm+'"]');sh.scrollTop=0;ev(on1?'month_prev':'month_cur');return;}
      if(e.target.closest('[data-rkrec]')){closeSheet();openRecordSheet(logicalToday(),null,'rank');return;}
      var bk=e.target.closest('[data-rkb]');
      if(bk){var bt=bk.dataset.rkb;ev('book',{title:bt});RKY=sh.scrollTop;closeSheet();setTimeout(function(){openBook(bt,'rank');},60);return;}
      var t=e.target.closest('[data-rknick]');if(!t||busy)return;
      var on=!S.rank.me.show;
      if(on&&!backupName()&&!S.rank.me.joined){toast('닉네임을 먼저 정하세요.');openBackup('make');return;}
      busy=true;
      Promise.resolve(S.client.rpc('set_rank_show',{p_reader:S.reader,p_on:on})).then(function(r){
        if(!r||r.error||!r.data||!r.data.ok){busy=false;toast(r&&r.data&&r.data.error==='empty'?'책을 한 권 기록한 뒤에 켤 수 있습니다.':'저장하지 못했습니다. 잠시 뒤 다시 해 주세요.');return;}
        if(S.onEvent)S.onEvent('rank_name_toggle',{on:on?1:0});
        S.rank.me.show=on;draw('[data-rknick]');
        loadRank().then(function(){busy=false;draw('[data-rknick]');});loadRankPrev(true).then(draw);
      },function(){busy=false;toast('저장하지 못했습니다. 잠시 뒤 다시 해 주세요.');});};
    loadRank().then(draw);loadRankPrev().then(draw);loadCat().then(draw,function(){});
    if(back!==true&&S.onEvent)S.onEvent('rank_open',{tab:S.tab||''});
  }
  function paintTop(){if(!S)return;var el=$('apptop');
    if(!el){el=document.createElement('header');el.id='apptop';el.className='apptop';document.body.insertBefore(el,document.body.firstChild);document.documentElement.classList.add('has-top');
      el.addEventListener('click',function(e){var t=e.target.closest('[data-atnick]');if(t){if(S.onEvent)S.onEvent('top_nick_click',{has:backupName()?1:0,pin:(!backupName()&&joinNick())?1:0});if(!backupName()&&joinNick()){pinNudge('top');return;}openBackup(backupName()?'done':'make');return;}
        if(e.target.closest('[data-atrank]')){openRank();return;}
        if(e.target.closest('[data-atsearch]'))openSearch();});}
    var nm=backupName(),jn=nm?'':joinNick(),mo=+logicalToday().slice(5,7),n=monthBooks(),md=recDays().month,dot=el.querySelector('#atNews.has')?' has':'';
    var h='<div class="at-me"><div class="at-l1">'+(nm?'<button type="button" class="at-nm" data-atnick><span class="nn">'+esc(nm)+'</span><small>님</small></button>':jn?'<button type="button" class="at-nm" data-atnick><span class="nn">'+esc(jn)+'</span><small>님</small></button>':'<button type="button" class="at-nick" data-atnick>✏️ 닉네임 정하기</button>')+'</div>'+
      '<p class="at-cnt">이번 달 <b>'+n+'권</b>'+(md?' · <b>'+md+'일</b>':'')+liveHtml()+(jn?' · <button type="button" class="at-ps" data-atnick>숫자 정하기</button>':'')+'</p></div>'+
      rankBtn()+'<button type="button" class="at-ib" data-atsearch aria-label="책 찾기"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg></button>'+
      '<button type="button" class="at-ib'+dot+'" id="atNews" data-pn="news" aria-label="공지"><span class="at-em" aria-hidden="true">📢</span><i></i></button>';
    if(el._h!==h){el.innerHTML=h;el._h=h;}}
  // 🔍 모든 책 검색: 나이테 책 목록 + 엄마들이 등록한 책(loadCat). 결과를 누르면 책 정보 창
  /* 2027-01-01 시안: 처음엔 글밥·주제로 찾기 / 나이테 목록 책 먼저(그대로)·제목에 그 낱말이 있는 책·많이 읽은 책 순 / 글밥·읽음 표시 /
   * 없으면 비슷한 제목과 '목록에 없는 책' / 책 정보에서 돌아오면 보던 자리. 읽은 집 수는 순서에만 쓰고 화면에 안 보여 줌 */
  var SQ='',SY=0,RDN=null,LVS=['','🌱 적음','🌿 보통','🌳 많음'];
  function loadReadN(){if(RDN)return RDN;RDN={};var ks=CAT.filter(function(b){return !(b.s&&b.s[0]==='added');}).map(function(b){return b.k;}),ps=[]; // 등록한 책은 added_books의 r
    for(var i=0;i<ks.length;i+=200)ps.push(rpc('book_counts',{p_keys:ks.slice(i,i+200)}).then(function(d){(d||[]).forEach(function(x){RDN[x.book_key]=x.readers;});},function(){}));
    RDN._p=Promise.all(ps);return RDN;}
  function srLv(q){return !/글밥/.test(q)?-1:/적/.test(q)?1:/보통/.test(q)?2:/많/.test(q)?3:0;}
  function srFind(q){var l=q.toLowerCase(),qk=bkey(q),re=new RegExp('(^|[^a-z])'+l.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'([^a-z]|$)'),N=loadReadN();
    return CAT.filter(function(b){return catHit(b,q);}).map(function(b){var t=b.t.toLowerCase();
      return {b:b,a:b.s&&b.s[0]==='added'?1:0,m:b.k===qk?0:re.test(t)?1:t.indexOf(l)>=0||String(b.g||'').toLowerCase().indexOf(l)>=0?2:3,n:N[b.k]||b.r||0};})
      .sort(function(x,y){return x.a-y.a||x.m-y.m||y.n-x.n||x.b.t.length-y.b.t.length;}).map(function(x){return x.b;});}
  function srLev(a,b,max){if(Math.abs(a.length-b.length)>max)return 9;var p=[],i,j;for(j=0;j<=b.length;j++)p[j]=j;
    for(i=1;i<=a.length;i++){var c=[i];for(j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c;}return p[b.length];}
  // 한두 글자 틀린 영어 제목: 낱말마다 7글자부터 2글자, 4글자부터 1글자까지 봐 줌. 너무 짧은 검색어는 엉뚱한 책이 나와서 뺌
  function srNear(q){var Q=q.toLowerCase().match(/[a-z0-9]+/g)||[],N=loadReadN(),o=[];if(!Q.some(function(w){return w.length>=5;}))return o;
    CAT.forEach(function(b){var T=(b.t+' '+(b.a||'')).toLowerCase().match(/[a-z0-9]+/g)||[],s=0;
      if(Q.every(function(w){var m=w.length>=7?2:w.length>=4?1:0,d=9;T.forEach(function(t){if(d)d=Math.min(d,srLev(w,t,m));});s+=d;return d<=m;}))o.push({b:b,s:s,n:N[b.k]||b.r||0});});
    return o.sort(function(x,y){return x.s-y.s||y.n-x.n;}).slice(0,8).map(function(x){return x.b;});}
  function openSearch(q0){
    var back=typeof q0==='string';if(!back)SY=0;
    loadCat().then(function(){},function(){});
    var sh=openSheet('<div class="bp asr"><div class="rp-hd"><button type="button" class="bk" data-asx aria-label="닫기">‹</button><h3>책 찾기</h3></div>'+
      '<div class="ms-q"><input type="search" enterkeyhint="search" placeholder="제목·작가·주제로 찾기" autocomplete="off"><button type="button" class="as-x" data-asclr aria-label="지우기" hidden>✕</button></div><div class="bp-bd" data-asbody></div></div>');
    if(sheetEl)sheetEl.classList.add('rs-page');
    var inp=sh.querySelector('input'),box=sh.querySelector('[data-asbody]'),last=null,logged={},qT=0,R=msRead(),near=0;
    function cell(b){var k=bkey(b.t),lv=wcLv(WC[k]);return '<button type="button" class="as-c" data-asopen="'+esc(b.t)+'"><span class="as-cv">'+(b.c?'<img src="'+esc(b.c)+'" alt="" loading="lazy" onerror="this.remove()">':'')+'<i>'+esc(shortTitle(b.t))+'</i>'+(R[k]&&!b.me?'<em>읽음</em>':'')+'</span><span class="as-t">'+esc(b.t)+'</span>'+(b.a?'<span class="as-a">'+esc(b.a)+'</span>':'')+(lv?'<span class="as-lv">'+LVS[lv]+'</span>':'')+'</button>';}
    function grid(L){return '<div class="as-g">'+L.map(cell).join('')+'</div>';}
    function lvRow(on){return '<div class="as-fl">'+[1,2,3].map(function(i){return '<button type="button" data-aslv="'+i+'" aria-pressed="'+(on===i)+'">'+LVS[i]+'</button>';}).join('')+'</div>';}
    function draw(){var q=inp.value.trim(),lv=srLv(q),hit;near=0;clearTimeout(qT);sh.querySelector('[data-asclr]').hidden=!inp.value;
      if(!CAT){box.innerHTML='<p class="ms-empty">책 목록을 불러오는 중입니다…</p>';loadCat().then(draw,function(){box.innerHTML='<p class="ms-empty">책 목록을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.</p>';});return;}
      if(!q){var L=Object.keys(R).map(function(k){return R[k];}).sort(function(a,b){return a.last<b.last?1:-1;}).slice(0,8),G=[];
        CAT.forEach(function(b){if(b.g&&G.indexOf(b.g)<0)G.push(b.g);});
        box.innerHTML='<h4 class="as-h">글밥으로 찾기</h4>'+lvRow(0)+(G.length?'<h4 class="as-h">주제로 찾기</h4><div class="as-ft">'+G.map(function(g){return '<button type="button" data-astp="'+esc(g.replace(/^\S+\s+/,''))+'">'+esc(g)+'</button>';}).join('')+'</div>':'')+
          (L.length?'<h4 class="as-h">최근 읽은 책</h4>'+grid(L.map(function(x){var c=CATK[x.k]||{};return {t:x.t,c:x.c||c.c,a:c.a,me:1};})):'');return;}
      if(lv>=0){var N=loadReadN();hit=lv?CAT.filter(function(b){return wcLv(WC[b.k])===lv;}).sort(function(a,b){return (N[b.k]||0)-(N[a.k]||0);}):[];
        box.innerHTML='<div class="as-top">'+lvRow(lv)+'</div>'+(lv?'<p class="ms-lb">'+hit.length+'권 찾았습니다</p>'+grid(hit):'<p class="ms-empty">글밥을 고르세요.</p>');}
      else{hit=srFind(q);var more=hit.length>120;if(more)hit=hit.slice(0,120);
        if(hit.length)box.innerHTML='<p class="ms-lb">'+hit.length+(more?'권 넘게':'권')+' 찾았습니다</p>'+grid(hit);
        else{var NR=srNear(q);near=NR.length;box.innerHTML=(near?'<p class="ms-lb">혹시 이 책인가요?</p>'+grid(NR):'<p class="ms-empty">찾는 책이 없습니다. 영어 제목으로도 찾아 보세요.</p>')+
          (q.length>=2?'<button type="button" class="as-new" data-asnew>목록에 없는 책입니다 ›<small>적은 제목으로 기록하거나 내 책장에 넣습니다.</small></button>':'');}}
      if(q.length>=2&&!logged[q])qT=setTimeout(function(){logged[q]=1;if(S.onEvent)S.onEvent('book_search',{q:q.slice(0,30),hits:hit.length,near:near});},1200);}
    function go(t,ev,m){if(S.onEvent)S.onEvent(ev,m);SQ=inp.value;SY=box.scrollTop;closeSheet();setTimeout(function(){openBook(t,'search');},60);}
    function chip(v,kind){if(S.onEvent)S.onEvent('book_search_chip',{kind:kind,v:v});logged[v]=1;inp.value=last=v;try{inp.blur();}catch(e){}draw();box.scrollTop=0;}
    inp.addEventListener('input',function(){if(inp.value===last)return;last=inp.value;draw();box.scrollTop=0;});
    inp.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();try{inp.blur();}catch(x){}}});
    sh.onclick=function(e){var t;if(e.target.closest('[data-asx]')){closeSheet();return;}
      if(e.target.closest('[data-asclr]')){inp.value=last='';draw();box.scrollTop=0;return;} // 글밥·주제를 고른 뒤에도 처음 화면으로
      if((t=e.target.closest('[data-aslv]'))){chip('글밥 '+LVS[+t.getAttribute('data-aslv')].slice(-2),'lv');return;}
      if((t=e.target.closest('[data-astp]'))){chip(t.getAttribute('data-astp'),'topic');return;}
      if(e.target.closest('[data-asnew]')){var v=inp.value.trim().slice(0,80);go(v,'book_search_new',{q:v.slice(0,30),near:near});return;}
      if((t=e.target.closest('[data-asopen]'))){var ti=t.getAttribute('data-asopen');go(ti,'book_search_pick',{title:ti,q:inp.value.trim().slice(0,30),near:near?1:0});}};
    if(back){inp.value=last=q0;logged[q0.trim()]=1;}
    draw();
    // 읽은 집 수가 늦게 오면 순서를 한 번 맞춤(목록을 내려 보는 중이면 그대로)
    loadCat().then(function(){return loadReadN()._p;}).then(function(){if(document.body.contains(box)&&inp.value.trim()&&!box.scrollTop&&!back)draw();},function(){});
    if(back){box.scrollTop=SY;return;}setTimeout(function(){try{inp.focus();}catch(e){}},250);
    if(S.onEvent)S.onEvent('book_search_open',{tab:S.tab||''});
  }


  /* ── 탭 ── */
  // 나이테 120(앱 안 iframe): 자료가 공개된 주제에만 '📖 스터디 자료 보기' → 앱 안에서 그 달 자료(?m=키)
  // 공개 사이트 challenge.html 에는 아무것도 안 붙음(회원 앱이 iframe 안에 끼워 넣는 것)
  function studyLinks(f){
    var d;try{d=f.contentDocument;}catch(e){return;}if(!d||!d.body)return;
    if(!d.getElementById('rlStudyCss')){var st=d.createElement('style');st.id='rlStudyCss';
      st.textContent='.rl-study{display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:99px;background:#E4EEE7;color:#245648;font-weight:800;font-size:.74rem;line-height:1.3;text-decoration:none;border:1px solid #CFE0D6;white-space:nowrap}';
      d.head.appendChild(st);}
    function apply(){
      var pub={};(S&&S.pubs||[]).forEach(function(t){pub[t.key]=1;});
      d.querySelectorAll('.theme[data-key]').forEach(function(el){
        var k=el.getAttribute('data-key'),has=el.querySelector('.rl-study');if(el.querySelector('.c120-study'))return; // 사이트판이 이미 붙였으면 또 붙이지 않음;
        if(!pub[k]){if(has)has.remove();return;}
        if(has)return;
        var a=d.createElement('a');a.className='rl-study';a.href='#';a.textContent='📖 스터디 자료';
        a.addEventListener('click',function(ev){ev.preventDefault();if(S&&S.onEvent)S.onEvent('c120_study_open',{theme:k});
          try{localStorage.setItem(TAB_KEY,'study');}catch(e){}
          location.href='app.html?m='+encodeURIComponent(k)+'&from=c120';}); // 2026-12-12: 맨 위 뒤로가기가 '‹ 스터디 과정'(누른 주제 자리로)
        var th=el.querySelector('.th');if(th)th.insertBefore(a,th.querySelector('.done'));else el.insertBefore(a,el.firstChild);
      });
    }
    apply();
    // 책 목록에서 '‹ 스터디 과정'으로 돌아오면 누른 주제를 화면 맨 위로(주제 칸이 그려질 때까지 잠깐 기다림)
    try{var at=localStorage.getItem('naite_c120_at');if(at){localStorage.removeItem('naite_c120_at');var tries=0,iv=setInterval(function(){var el=d.querySelector('.theme[data-key="'+at+'"]');if(el){clearInterval(iv);el.scrollIntoView({block:'start'});}else if(++tries>30)clearInterval(iv);},100);}}catch(e){}
    var body=d.getElementById('course-body')||d.body;
    try{new f.contentWindow.MutationObserver(function(){apply();}).observe(body,{childList:true,subtree:true});}catch(e){}
    if(!(S&&S.pubs&&S.pubs.length))rpc('list_published').then(function(list){if(S){S.pubs=list||S.pubs;apply();}},function(){});
  }
  var studyY=0,T_NAME={c120:'나이테 책지도',shop:'인기 그림책 100권',pick:'책 추천'};
  function showTab(id,init){
    if(id==='stats')id='shelf';if(id==='shop')id='pick';
    if(TAB_IDS.indexOf(id)<0)id='study';
    if(S.tab==='study'&&id!=='study')studyY=window.scrollY;
    if(S.tab!==id&&$('tdFab'))$('tdFab').classList.remove('open');
    document.body.classList.remove('bd-open'); // 스터디 과정 펼침에서 숨겼던 '오늘 기록' 버튼은 탭을 옮기면 다시 보임
    S.tab=id;
    TAB_IDS.forEach(function(t){var v=$('v-'+t);if(v)v.hidden=t!==id;});
    var vs=$('v-shelf');if(vs)vs.hidden=id!=='shelf'&&id!=='books'; // 읽기 인증·내 책장이 같은 칸을 씀
    if(id==='books'&&!init)bpShelf(true).then(function(){paintShelf();});
    if(EMBED[id]){var v=$('v-'+id),tb=$('rtabs');
      if(v){v.style.bottom=(tb?tb.offsetHeight:64)+'px';
        if(!v.firstChild){var f=document.createElement('iframe');f.src=EMBED[id];f.title=T_NAME[id];f.allow='web-share; clipboard-write';f.loading='eager';if(id==='c120')f.addEventListener('load',function(){studyLinks(f);});
          // 인터넷이 끊겨 못 불러오면 브라우저 오류 화면 대신 안내(2026-12-24)
          f.addEventListener('load',function(){var ok=0;try{ok=/^http/.test(f.contentDocument.URL)&&f.contentDocument.body.childNodes.length;}catch(e){}
            var o=v.querySelector('.v-off');if(ok){if(o)o.remove();f.style.visibility='';return;}
            f.style.visibility='hidden';if(o)return;o=document.createElement('div');o.className='v-off';o.innerHTML='<b>인터넷에 연결되어 있지 않습니다</b><p>연결을 확인한 뒤 다시 눌러 주세요.</p><button type="button">다시 불러오기</button>';
            o.querySelector('button').onclick=function(){f.src=EMBED[id];};v.appendChild(o);});
          v.appendChild(f);}
        else if(id==='c120'&&!init){try{var cw=v.firstChild.contentWindow;if(cw&&cw.pvShow)cw.pvShow('about',true);}catch(e){}}}} // 메뉴를 누를 때마다 맨 위로(소개는 처음 한 번만, 그다음은 목록 — challenge.html이 정함, 2026-11-20)
    try{history.replaceState(history.state,'',location.pathname+location.search+(id==='study'?'':'#'+id));}catch(e){} // state 유지(뒤로가기 표시)
    try{localStorage.setItem(TAB_KEY,id);}catch(e){}
    paint();hideToast();
    if(!EMBED[id])window.scrollTo(0,id==='study'?studyY:0);
    if(S.onEvent)S.onEvent('tab_view',init?{tab:id,init:1}:{tab:id});
    document.dispatchEvent(new CustomEvent('naite-tab',{detail:{id:id,init:init?1:0}}));
    if(id==='books'&&!init&&S.onEvent)S.onEvent('my_shelf_open',{filter:S.msf||'read'});
  }

  /* ── 폰 뒤로가기(2026-11-07): 위에 열린 창이나 다른 탭에서는 앱을 나가지 않고 한 단계 전으로 ──
     열린 것(카메라·아래 창·오늘 기록 메뉴·공지/처음 오셨나요?·자료 아닌 탭)이 생기면 기록을 한 칸 쌓고,
     뒤로가기가 오면 맨 위 것 하나만 닫음. 버튼으로 닫으면 쌓아 둔 칸을 조용히 되돌림. */
  // 2026-11-30 고침: 탭 한 칸 + 위에 뜬 창 한 칸을 따로 쌓음(n = 쌓아 둔 칸 수, 기록 state.d에도 적음).
  // 예전엔 한 칸만 쓰고 뒤로가기로 창을 닫은 뒤 탭 칸을 '누르지 않은 채' 다시 쌓았는데, 크롬은 이렇게 쌓인 칸 앞 기록을
  // 건너뛸 수 있다고 표시해서(탭 안 페이지 iframe 클릭은 앱 화면 클릭으로 안 쳐 줌) 인기 책장·Pick에서 책 화면을 닫고 뒤로가면 앱이 나가 버렸음
  var BG={n:0,skip:0};
  // app.html 이 따로 띄우는 창(다음 달 미리보기·신청·나이 등)과 책지도 안 공유 창도 뒤로가기로 닫힘(2026-12-24: 미리보기에서 뒤로 누르면 앱이 닫혔음)
  function extraOv(){return [].filter.call(document.querySelectorAll('.rl-scrim'),function(x){return x!==sheetEl&&!x.hidden;});}
  function frameOv(){try{return S&&S.tab==='c120'&&document.querySelector('#v-c120 iframe').contentDocument.querySelector('#ov.on');}catch(e){return null;}}
  function overN(){var n=extraOv().length+(frameOv()?1:0);
    if(document.querySelector('.rl-cam'))n++;
    if(sheetEl&&!sheetEl.hidden)n+=sheetBack?2:1;
    var f=$('tdFab');if(f&&!f.hidden&&f.classList.contains('open'))n++;
    var pn=document.getElementById('pn');if(pn&&!pn.hidden)n+=1+(window.NaitePanelDepth||0); // + 공지 위에 연 화면(처음 오셨나요?·가이드) 수
    return n;}
  function backWant(){return (S&&S.tab&&(S.tab!=='study'||(window.NaiteHome&&NaiteHome.deep()))?1:0)+overN();}
  function closeTop(){
    var cams=document.querySelectorAll('.rl-cam');
    if(cams.length){var c=cams[cams.length-1],x=c.querySelector('[data-camx],[data-ax]');if(x)x.click();else{c.remove();document.documentElement.classList.remove('rl-lock');}return;}
    var p0=document.getElementById('pn');if(p0&&!p0.hidden&&sheetEl&&!sheetEl.hidden&&!sheetEl.style.zIndex){var c0=p0.querySelector('[data-pnclose]');if(c0){c0.click();return;}} // 책 정보에서 연 자료 창이 위에 있으면 그것부터
    if(sheetEl&&!sheetEl.hidden){if(sheetBack)sheetBack();else closeSheet();return;}
    var X=extraOv();if(X.length){var o=X[X.length-1];o.click();if(o.isConnected)o.remove();return;}
    var fo=frameOv();if(fo){fo.classList.remove('on');return;}
    var f=$('tdFab');if(f&&f.classList.contains('open')){fabToggle(false);return;}
    var pn=document.getElementById('pn');if(pn&&!pn.hidden){var pc=pn.querySelector('[data-pnclose]');if(pc)pc.click();else pn.hidden=true;return;}
    if(S&&S.tab!=='study')showTab('study');else if(window.NaiteHome&&NaiteHome.deep())NaiteHome.show();
  }
  function syncBack(){
    if(BG.skip||window.NaiteLeaving)return; // 되돌리는 중 · 다른 주소로 떠나는 중(history.go가 그 이동을 취소해서 '홈'이 안 눌렸음, 2026-12-28)
    var want=backWant();
    while(BG.n<want){BG.n++;try{history.pushState({naiteBack:1,d:BG.n},'',location.href);}catch(e){BG.n--;break;}}
    if(BG.n>want){var k=BG.n-want;BG.n=want;if(history.state&&history.state.naiteBack){BG.skip++;history.go(-k);}}
  }
  var backWired=false;
  function wireBack(){
    if(backWired)return;backWired=true;
    window.addEventListener('popstate',function(e){
      var d=(e.state&&e.state.naiteBack&&e.state.d)||0;
      if(BG.skip){BG.skip--;BG.n=d;
        // 되돌아간 칸 주소에 예전 탭(#shelf 등)이 남아 있으면 지금 탭으로(다시 열 때 엉뚱한 탭 방지)
        try{var h=S&&S.tab&&S.tab!=='study'?'#'+S.tab:'';if(location.hash!==h)history.replaceState(history.state,'',location.pathname+location.search+h);}catch(x){}
        setTimeout(syncBack,0);return;}
      if(d>=BG.n){BG.n=d;return;} // 앞으로 가기 등: 칸 수만 맞춤
      var steps=Math.min(BG.n-d,2);BG.n=d;
      while(steps--)closeTop(); // 뒤로 간 칸만큼 맨 위부터 닫음
      setTimeout(syncBack,0);
    });
    var q=0;new MutationObserver(function(){if(q)return;q=setTimeout(function(){q=0;syncBack();},0);})
      .observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class']});
    window.addEventListener('naite-ov',function(){syncBack();});
    syncBack();
  }

  /* ── 이벤트(한 번만 등록) ── */
  var wired=false;
  function wire(){
    if(wired)return;wired=true;wireBack();
    document.addEventListener('click',function(e){
      var bpo=e.target.closest&&e.target.closest('[data-bpopen]');if(bpo&&bpo.getAttribute('data-bpopen')){openBook(bpo.getAttribute('data-bpopen'),bpo.getAttribute('data-bpfrom')||'shelf');return;}
      if(!S)return;var t;
      if($('tdFab')&&$('tdFab').classList.contains('open')&&(e.target.id==='tdFab'||!e.target.closest('#tdFab')))fabToggle(false);
      if((t=e.target.closest('[data-nbook]'))){e.preventDefault();e.stopPropagation();openNoteBook(t.getAttribute('data-nbook'));return;}
      if((t=e.target.closest('[data-rbook]'))){e.preventDefault();e.stopPropagation();record(+t.getAttribute('data-rbook'),t.getAttribute('data-src')||'card');return;}
      if((t=e.target.closest('[data-rtab]'))){if(t.tagName==='A')e.preventDefault();showTab(t.getAttribute('data-rtab'));return;} // a href=#… 이 주소 기록을 쌓지 않게(뒤로가기 처리와 엉키지 않도록)
      if((t=e.target.closest('[data-rday]'))){S.recDay=t.getAttribute('data-rday');paintShelf();return;}
      if((t=e.target.closest('[data-rshelf]'))){S.shelfKey=t.getAttribute('data-rshelf');S.shelfScroll=true;paintShelf();if(S.onEvent)S.onEvent('shelf_month',{theme:S.shelfKey});return;}
      if((t=e.target.closest('[data-rbackup]'))){openBackup();return;}
      if((t=e.target.closest('[data-rfamily]'))){openFamily();return;}
      if((t=e.target.closest('[data-rshare]'))){openShareCard(t.getAttribute('data-rshare'));return;}
      if((t=e.target.closest('[data-sball],[data-gorv]'))){var gv=t.hasAttribute('data-gorv'),vm=viewMonth();S.sbAll=vm.year+'-'+vm.month;paintStats();if(S.onEvent)S.onEvent('shelf_click',{what:gv?'review':'all'});
        var rb=$('rkBooks');if(gv&&rb)rb.scrollIntoView({behavior:'smooth',block:'start'});return;}
      if((t=e.target.closest('[data-rmonth]'))){openMonthCard(t.getAttribute('data-rmonth')==='5w');return;}
      if((t=e.target.closest('[data-rstamp]'))){openStampCamera();return;}
      if(e.target.closest('[data-mspick]')){if(S.onEvent)S.onEvent('shelf_to_pick',{});t=document.querySelector('.rtab[data-rtab="pick"]');if(t)t.click();return;}
      if((t=e.target.closest('[data-msrec]'))){openRecordSheet(logicalToday(),null,'shelf_'+t.getAttribute('data-msrec'));return;}
      if((t=e.target.closest('[data-rtoday]'))){openRecordSheet(logicalToday());return;}
      if((t=e.target.closest('[data-tfab]'))){var fo=!$('tdFab').classList.contains('open');fabToggle(fo);if(fo&&S.onEvent)S.onEvent('today_fab',{});return;}
      if((t=e.target.closest('[data-tcam]'))){fabToggle(false);openStampCamera(logicalToday());if(S.onEvent)S.onEvent('today_cam',{});return;}
      if((t=e.target.closest('[data-tbook]'))){fabToggle(false);openRecordSheet(logicalToday());if(S.onEvent)S.onEvent('today_book',{});return;}
      if((t=e.target.closest('[data-tshare]'))){fabToggle(false);shareDay(logicalToday());if(S.onEvent)S.onEvent('today_share',{});return;}
      if((t=e.target.closest('[data-nxnow]'))){S.viewOff=0;paint();if(S.onEvent)S.onEvent('month_nav',{off:0,tab:S.tab,now:1});return;}
      if((t=e.target.closest('[data-mprev]'))){if(!t.disabled){S.viewOff=Math.max(MIN_OFF,(S.viewOff||0)-1);paint();if(S.onEvent)S.onEvent('month_nav',{off:S.viewOff,tab:S.tab});}return;}
      if((t=e.target.closest('[data-mnext]'))){if(!t.disabled){S.viewOff=Math.min(MAX_OFF,(S.viewOff||0)+1);paint();}return;}
      if((t=e.target.closest('[data-msview]'))){var mv=t.getAttribute('data-msview');if(mv!==msView()){try{localStorage.setItem(MSV_KEY,mv);}catch(x){}S.msView=mv;if(mv==='books')bpShelf(true).then(function(){paintShelf();});paintShelf();window.scrollTo(0,0);if(mv==='books'&&S.onEvent)S.onEvent('my_shelf_open',{filter:S.msf||'read'});}return;}
      if((t=e.target.closest('[data-msedit]'))){S.msedit=S.msedit?0:1;paintShelf();if(S.msedit&&S.onEvent)S.onEvent('shelf_edit_open',{status:S.msf||''});return;}
      if((t=e.target.closest('[data-msrm]'))){var rk0=t.getAttribute('data-msrm'),rt0=t.getAttribute('data-msrmt'),rf0=t.getAttribute('data-msrmf');
        shelfSet(rk0,rt0,rf0,false,'edit');
        toast('<b>'+esc(shortTitle(rt0))+'</b> 책장에서 뺐습니다',[['되돌리기',function(){shelfSet(rk0,rt0,rf0,true,'edit_undo');}]]);return;}
      if((t=e.target.closest('[data-msf]'))){S.msf=t.getAttribute('data-msf');S.msedit=0;paintShelf();if(S.onEvent)S.onEvent('my_shelf_open',{filter:S.msf,tap:1,from:t.getAttribute('data-msfrom')||''});return;}
      if((t=e.target.closest('[data-msort]'))){S.msort=S.msort==='many'?'recent':'many';paintShelf();return;}
      if((t=e.target.closest('[data-msadd]'))){if(t.hasAttribute('data-msfirst')){S.msf='have';paintShelf();openOwnQuiz(t.getAttribute('data-msfirst')?'shelf_few':'shelf');return;}openShelfAdd(t.getAttribute('data-msadd'));return;}
      if((t=e.target.closest('[data-chfold]'))){var ch0=curChal();if(ch0){var f0=!chalFolded(ch0);try{if(f0)localStorage.removeItem(CHOPEN_KEY);else localStorage.setItem(CHOPEN_KEY,String(ch0.id));}catch(x){}paintShelf();if(S.onEvent)S.onEvent('chal_fold',{id:ch0.id,fold:f0?1:0});}return;}
      if((t=e.target.closest('[data-chwb]'))){openWbSheet();return;}
      if((t=e.target.closest('[data-chshare]'))){shareChal();return;}
      if((t=e.target.closest('[data-chjoin]'))){openJoinSheet(t.getAttribute('data-again')?'edit':'card');return;}
      if((t=e.target.closest('[data-chfile]'))){var c1=curChal();if(c1&&S.onEvent)S.onEvent('chal_file_click',{id:c1.id,kind:t.getAttribute('data-chfile'),label:(t.getAttribute('data-label')||'').slice(0,40)});return;} // 링크는 그대로 새 창으로 열림
      if((t=e.target.closest('[data-calmode]'))){var cm=t.getAttribute('data-calmode');if(cm!==calMode()){try{localStorage.setItem(CALMODE_KEY,cm);}catch(x){}paintShelf();if(S.onEvent)S.onEvent('cal_mode',{mode:cm==='w'?'5w':'month'});}return;}
      if((t=e.target.closest('[data-rcal]'))){if(t.classList.contains('rk-go')&&S.onEvent)S.onEvent('shelf_click',{what:'first_rec'});openDay(t.getAttribute('data-rcal'));return;}
      if((t=e.target.closest('[data-rother]'))){recordOther(t.getAttribute('data-rother'));return;}
      if((t=e.target.closest('[data-rinstall]'))){install();if(S.onEvent)S.onEvent('install_click',{from:t.getAttribute('data-rinstall')||'shelf'});return;}
    },true); // 캡처 단계: 책 카드의 클릭 집계보다 먼저 처리
    document.addEventListener('keydown',function(e){var t;if(S&&(e.key==='Enter'||e.key===' ')&&(t=e.target.closest&&e.target.closest('[data-rcal]'))){e.preventDefault();openDay(t.getAttribute('data-rcal'));}});
    window.addEventListener('online',function(){if(S)flush();});
    document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')setTimeout(clearPick,1500);if(S&&document.visibilityState==='visible'){S.recDay=logicalToday();paint();flush();pull();pullOther();flushNotes();pullNotes();flushPhotos();pullPhotos();if(S.shelfKey&&S.shelfKey!==S.home.key)pull(S.shelfKey);}});
  }

  /* ── 책 한 권 화면(2026-11-30) ── 어디서 표지를 눌러도 같은 화면: 우리 집 기록·집에 있어요/읽고 싶어요·오늘 읽었어요·
   * 나이테 엄마들 기록 수·반응·한 줄 후기·재밌어요·이 책 자료·쿠팡. 같은 책 = 책 키(bkey). 탭 안 페이지(인기 책장·Pick)는 ../book-link.js가 이걸 부름. 나이테 120은 표지 밑 칸에 NaiteBook.fill로 같은 내용을 그림.
   * 서버: migrate_book_page.sql(book_shelf·set_shelf·my_shelf·book_counts). SQL 전이면 그 칸만 조용히 숨김 */
  var BP={links:null,shelf:null,shelfOk:true};
  // 2026-12-23: 같은 책에 링크가 여럿이면 먼저 온 답이 이겨서 열 때마다 달랐음 → 스터디 → 인기 책장 → 걸어온 길 순
  function bpLinks(){if(BP.links)return BP.links;
    BP.links=Promise.all([
      rpc('list_buy_urls',{}).then(function(d){return (d||[]).map(function(r){return [r.title,r.buy_url];});},function(){return [];}),
      S.client.from('shop_links').select('en,buy_url').then(function(r){return (r.data||[]).map(function(x){return [x.en,x.buy_url];});},function(){return [];}),
      S.client.from('road_links').select('key,buy_url').then(function(r){return (r.data||[]).map(function(x){return [String(x.key||'').replace(/^[a-z]+:/,''),x.buy_url];});},function(){return [];})
    ]).then(function(a){var m={};a[0].concat(a[1],a[2]).forEach(function(x){var k=bkey(x[0]);if(k&&x[1]&&!m[k])m[k]=x[1];});return m;});
    return BP.links;}
  function bpShelf(force){if(BP.shelf&&!force)return Promise.resolve(BP.shelf);if(BP.shelfP)return BP.shelfP;
    BP.shelfP=rpcAll('my_shelf',{p_reader:S.reader}).then(function(d){var s={have:{},want:{},at:{}};(d||[]).forEach(function(r){if(s[r.status]){s[r.status][r.book_key]=r.title||1;s.at[r.status+'|'+r.book_key]=r.created_at||'';}});BP.shelf=s;BP.shelfOk=true;BP.shelfP=null;return s;},
      function(){BP.shelfOk=!!BP.shelf;BP.shelfP=null;return BP.shelf;});
    return BP.shelfP;}
  // 집에 있어요/읽고 싶어요 켜기·끄기(책 화면·내 책장 책 추가 같이 씀). 서버 실패면 되돌리고 cb(false)
  function shelfSet(k,t,st,on,from,cb){var s=BP.shelf;if(!s||!k)return;
    if(on){var ot=st==='have'?'want':'have';if(s[ot][k])shelfSet(k,t,ot,false,from,cb);}
    if(on){s[st][k]=t;s.at[st+'|'+k]=new Date().toISOString();}else{delete s[st][k];delete s.at[st+'|'+k];}
    rpc('set_shelf',{p_reader:S.reader,p_key:k,p_title:t,p_status:st,p_on:on}).then(function(r){if(!r||!r.ok)throw r;}).then(null,function(){
      if(on){delete s[st][k];delete s.at[st+'|'+k];}else{s[st][k]=t;s.at[st+'|'+k]=new Date().toISOString();}
      if(cb)cb(false);toast('저장하지 못했습니다. 잠시 뒤 다시 눌러 주세요.');});
    try{document.dispatchEvent(new Event('naite-shelf'));}catch(e){} // 홈 '집에 있는 책' 칸 갱신
    if(S.onEvent)S.onEvent('book_shelf_set',{key:k,title:t,status:st,on:on?1:0,from:from||''});
    if(S.tab==='books')paintShelf();}
  function bpIdOf(k){var hit=null;Object.keys(S.byId).forEach(function(id){if(!hit&&bkey(S.byId[id].title)===k)hit=+id;});return hit;}
  function bpMine(k){var n=0,last='';S.rows.forEach(function(r){var t=r.k==='_other'?r.o:(S.byId[r.b]||{}).title;if(bkey(t)===k){n++;if(r.d>last)last=r.d;}});return {n:n,last:last};}
  function bpBook(title){var k=bkey(title),c=CATK[k],id=bpIdOf(k),b=id?S.byId[id]:null;
    return {k:k,ty:(b&&b.type)||'',t:(c&&c.t)||(b&&b.title)||String(title||'').trim(),c:(b&&b.cover)||(c&&c.c)||UC[k]||'',a:(c&&c.a)||'',sub:c?catSub(c):((b&&b.type)||''),lv:wcLv(WC[k]),d:(c&&c.d)||'',id:id,theme:b&&b.k};}
  function openBook(title,from){
    if(!S||!title)return;
    loadCat().then(function(){bpRender(title,from);},function(){bpRender(title,from);});
  }
  function bpRender(title,from){
    if(!bkey(title))return;
    var sh=openSheet('<div class="bp"><div class="rp-hd"><button type="button" class="bk" data-bpx aria-label="닫기">‹</button><h3>책 정보</h3></div><div class="bp-bd" data-bpbody></div></div>');
    if(sheetEl)sheetEl.classList.add('rs-page');
    bpFill(sh.querySelector('[data-bpbody]'),title,from,{});
    if(from==='search')sheetBack=function(){openSearch(SQ);};
    if(from==='rank')sheetBack=function(){openRank(true);};
    sh.querySelector('[data-bpx]').onclick=function(){if(sheetBack)sheetBack();else closeSheet();};
  }
  /* 다른 문서(탭 안 페이지)에 그릴 때: .bp 글씨·버튼 규칙과 색 변수를 그 문서에 한 번 복사 */
  function bpCss(doc){if(doc===document||doc.getElementById('naite-bp-css'))return;var out=[],cs=getComputedStyle(document.documentElement),v=[];
    ['--ink','--ink-soft','--muted','--line','--serif','--shadow','--clay','--clay-2','--surface','--pine','--pine-soft'].forEach(function(n){var x=cs.getPropertyValue(n);if(x)v.push(n+':'+x.trim());});
    out.push('.bp-in{'+v.join(';')+'}');
    [].forEach.call(document.styleSheets,function(ss){var rs;try{rs=ss.cssRules;}catch(e){return;}[].forEach.call(rs||[],function(r){if(r.selectorText&&/\.bp[-\s.,:[]|\.bp$|\.rk-btn|\.nxb/.test(r.selectorText))out.push(r.cssText);});});
    var st=doc.createElement('style');st.id='naite-bp-css';st.textContent=out.join('\n');doc.head.appendChild(st);}
  function bpRel(B,all){var c=CATK[B.k],gid=c&&(c.sr||c.ag),g=gid&&CATG[gid];if(!g)return '';
    var L=g.k.filter(function(x){return x!==B.k&&CATK[x];}).map(function(x){return CATK[x];});if(!L.length)return '';
    var sr=!g.au,shown=all?L:L.slice(0,4);
    return '<section class="bp-sec bp-rel"><h4>'+(sr?'같은 시리즈 · '+esc(g.n):esc(g.n)+'의 다른 책')+'</h4><div class="bp-relg">'+shown.map(function(b){
      return '<button type="button" class="bp-relc" data-bprel="'+esc(b.t)+'" data-bprelk="'+(sr?'series':'author')+'"><span class="bp-relcv">'+(b.c?'<img src="'+esc(b.c)+'" alt="" loading="lazy" onerror="this.remove()">':'')+'<i>'+esc(shortTitle(b.t))+'</i></span><span class="bp-relt">'+esc(b.t)+'</span></button>';}).join('')+'</div>'+
      (L.length>4&&!all?'<button type="button" class="bp-more" data-bprelall>'+L.length+'권 모두 보기</button>':'')+'</section>';}
  function tyN(l){return /조작/.test(l)?1:/라임|운율/.test(l)?2:/반복|패턴/.test(l)?3:/유머|반전/.test(l)?4:5;} // 유형 색 번호(app.html .ty.t1~t5)
  function bpFill(box,title,from,o){
    o=o||{};var B=bpBook(title),k=B.k;if(!k)return;
    box.classList.add('bp-in');var tok=box._bpTok=(box._bpTok||0)+1;
    var D={rv:null,like:null,cnt:null,link:undefined,shelf:BP.shelf,my:undefined,busy:0,msg:'',wr:from==='shelf_rv'?1:0};
    var pub=B.theme&&(B.theme===S.home.key||(S.pubs||[]).some(function(t){return t.key===B.theme&&!NaiteClosed(t.month_label);}));
    function likeBtn(){return D.like?'<button type="button" class="bp-like" data-bplike aria-pressed="'+!!D.like.mine+'" aria-label="추천'+(D.like.mine?' 취소':'')+'">👍 추천'+(D.like.n?' <b>'+D.like.n+'</b>':'')+'</button>':'';}
    // 후기 남기기(2026-12-01 운영자: 모든 책에서. 추천과 별개 = 아이 반응 + 한 줄 후기, 이름 없이)
    function rvWrite(){if(!window.NaiteRv||D.my===undefined)return '';var m=D.my,on={};(rxWant('k'+k)||m&&m.reactions||[]).forEach(function(x){on[x]=1;});
      // 2026-12-12 사용성 개편: 평소엔 한 줄, 누르면 펼침(책 화면이 너무 길어서)
      if(!D.wr)return '<button type="button" class="bp-wr1" data-bpwr><span>✍️ '+(m?'우리 아이 후기를 남겼습니다':'우리 아이 후기 남기기')+'</span><i>'+(m?'고치기':'＋')+'</i></button>';
      return '<div class="bp-wr"><p class="bp-wr-h">✍️ 우리 아이 후기 남기기</p><div class="bp-wr-x">'+RXL.map(function(x){return '<button type="button" data-bprx="'+x[0]+'" aria-pressed="'+!!on[x[0]]+'">'+x[1]+' '+x[2]+'</button>';}).join('')+'</div>'+
        '<div class="bp-wr-in"><input type="text" data-bprvin maxlength="100" placeholder="한 줄 후기 (이름 없이 올라갑니다)" value="'+esc(m&&m.body||'')+'"><button type="button" data-bppost>'+(m&&m.body?'고치기':'올리기')+'</button></div>'+
        (D.msg?'<p class="bp-wr-ok">'+D.msg+'</p>':(m?'<p class="bp-wr-ok">✓ 우리 아이 후기를 남겼습니다</p>':''))+'</div>';}
    function rvMineLoad(){var V2=window.NaiteRv&&NaiteRv.voice?NaiteRv.voice(false):null;if(!V2){D.my=null;draw();return;}
      (B.id?rpc('list_reviews',{p_book_ids:[B.id],p_reader:V2}):rpc('list_title_reviews',{p_titles:[B.t],p_reader:V2})).then(function(d){D.my=(d||[]).filter(function(x){return x&&x.mine;})[0]||null;draw();},function(){D.my=null;draw();});}
    function rvSave(re,body,what){if(D.busy||!window.NaiteRv)return Promise.reject({busy:1});var m=D.my,a={p_reader:NaiteRv.voice(true),p_age:(NaiteRv.age&&NaiteRv.age())||(m&&m.age)||null,p_reactions:re,p_body:String(body||'').trim().slice(0,100)};
      if(B.id)a.p_book_id=B.id;else a.p_title=B.t;D.busy=1;
      return rpc(B.id?'save_review':'save_title_review',a).then(function(d){D.busy=0;if(!d||!d.ok)throw d||{};
        D.my=d.deleted?null:{reactions:re,body:a.p_body,age:a.p_age,mine:true};D.msg=d.deleted?'후기를 지웠습니다':(what==='body'?'✓ 한 줄 후기를 올렸습니다':'');
        try{if(navigator.vibrate)navigator.vibrate(12);}catch(x){}
        if(S.onEvent)S.onEvent(d.deleted?'review_delete':'review_save',{book_id:B.id||null,title:B.t,n:re.length,body:a.p_body?1:0,edit:m?1:0,from:'book_page',kind:B.id?'book':'title',via:from||'',after:D.rd?1:0});
        rpc('list_reviews_by_keys',{p_keys:[k]}).then(function(d2){D.rv=(d2||[]).filter(function(r){return r&&(r.body||(r.reactions||[]).length);});draw();},function(){draw();});
      }).then(null,function(d){D.busy=0;throw d||{};});}
    // '오늘 읽었어요' 바로 아래: 기록 창과 같은 칸에서 아이 반응·메모(2027-01-01 시안 4번. 전에는 알림만 떠서 후기로 이어지지 않았음)
    function rdCard(){var R=D.rd;if(!R)return '';var t0=logicalToday(),c=0,on={},nt=noteGet(R.key,R.day);S.rows.forEach(function(r){if(r.d===t0&&bkey(r.k==='_other'?r.o:(S.byId[r.b]||{}).title)===k)c++;});
      (rxWant('k'+k)||D.my&&D.my.reactions||[]).forEach(function(x){on[x]=1;});
      return '<div class="bp-rc"><div class="bp-rc-l" role="status"><span>✓ <b>'+esc(shortTitle(B.t))+'</b> 오늘 '+c+'번 기록했습니다</span><button type="button" data-bpundo>취소</button></div>'+
        (window.NaiteRv&&D.my!==undefined?'<p class="bp-rc-h">아이 반응을 골라 주세요. 이름 없이 올라갑니다.</p><div class="bp-rc-x">'+RXL.map(function(x){return '<button type="button" data-bprx="'+x[0]+'" aria-pressed="'+!!on[x[0]]+'">'+x[1]+' '+x[2]+'</button>';}).join('')+'</div>':'')+
        (D.nt?'<div class="bp-rc-in"><input type="text" data-bpnin maxlength="'+NOTE_MAX+'" placeholder="'+esc(NOTE_PH)+'" value="'+esc(nt)+'" aria-label="한 줄 메모"><button type="button" data-bpnsave>저장</button></div>':
          '<button type="button" class="bp-rc-m" data-bpnote><span>📝 '+(nt?esc(nt):'한 줄 메모 쓰기')+'</span><i>'+(nt?'고치기':'›')+'</i></button>')+'</div>';}
    function ntSave(){var i=box.querySelector('[data-bpnin]');if(i&&D.rd){noteSet(D.rd.key,D.rd.day,i.value);paint();}}
    function draw(){
      if(!box.isConnected||box._bpTok!==tok)return;
      var me=bpMine(k),sh2=BP.shelf,have=!!(sh2&&sh2.have[k]),want=!!(sh2&&sh2.want[k]);
      var cv=B.c?'<img src="'+esc(B.c)+'" alt="" onerror="this.remove()">':'';
      var cnt={},n=0,bodies=[];(D.rv||[]).forEach(function(r){n++;(r.reactions||[]).forEach(function(x){cnt[x]=(cnt[x]||0)+1;});if(r.body)bodies.push(r);});
      var AGE={1:'0~3세',2:'4~6세',3:'7~9세'};
      var buyFirst=from==='shop'||from==='pick'||from==='c120'||from==='want'||from==='home'||from==='next_preview'; // 사러 들어온 곳(인기 책장·Pick·스터디 과정·내 책장 읽고 싶어요). 읽기 인증·내 책장 읽은 책·집에 있어요는 기록 먼저 // 2026-11-30: 사러 들어온 곳은 반응을 보고 바로 구매, 우리 집 기록은 아래로
      var h=(o.noTop?'':'<div class="bp-top"><span class="bp-cv">'+cv+'<i>'+esc(B.t.replace(/^(the|a|an)\s+/i,'').charAt(0).toUpperCase())+'</i></span><div class="bp-ti"><h2>'+esc(B.t)+'</h2>'+
        (B.a?'<p class="au">'+esc(B.a)+'</p>':'')+(B.sub||B.lv||B.ty?'<p class="bp-tg">'+(B.lv?'<span class="lv">'+LVN[B.lv]+'</span>':'')+(B.ty?'<span class="ty t'+tyN(B.ty)+'">'+esc(B.ty)+'</span>':'')+(B.sub&&B.sub!==B.ty?'<small>'+esc(B.sub)+'</small>':'')+'</p>':'')+(o.noLike?'':likeBtn())+'</div></div>')+
        (B.d&&!o.noDesc?'<p class="bp-d">'+esc(B.d)+'</p>':'');
      // 표지가 없는 책만: 사진 넣기. 내가 넣은 사진은 바꾸기·지우기
      if(!o.noTop&&!B.id&&(!B.c||myCover(B.c)))h+=B.c?'<p class="bp-cov2">내가 넣은 표지 · <button type="button" data-bpcov>바꾸기</button> · <button type="button" data-bpcovdel>지우기</button></p>':
        '<button type="button" class="bp-cov" data-bpcov>📷 표지 사진 넣기</button>';
      var mine='<p class="bp-mine">'+(me.n?'우리 집에서 <b>'+me.n+'번</b> 읽었습니다 · 마지막 '+esc(md(me.last)):'아직 우리 집 기록이 없습니다')+'</p>'+
        '<div class="bp-sh">'+(BP.shelfOk?'<button type="button" data-bpsh="have" aria-pressed="'+have+'">'+(have?'✓ ':'')+'집에 있어요</button><button type="button" data-bpsh="want" aria-pressed="'+want+'">'+(want?'✓ ':'')+'읽고 싶어요</button>':'')+
        '<button type="button" class="bp-rd'+(buyFirst?'':' on')+'" data-bpread>오늘 읽었어요</button></div>'+rdCard();
      var moms='<section class="bp-sec'+(buyFirst?' bp-first':'')+'"><div class="bp-hrow"><h4>나이테 엄마들</h4>'+
          (D.cnt&&D.cnt.readers?'<p class="bp-cnt"><b>'+D.cnt.readers+'집</b>에서 <b>'+D.cnt.reads+'번</b> 읽었습니다</p>':'')+'</div>'+
          (n?'<div class="bp-rx">'+[['laugh','😆','웃었어요'],['again','🔁','또 읽어 달래요'],['talk','🗣️','따라 말했어요'],['notyet','😴','아직 관심 없어요']].filter(function(x){return cnt[x[0]];}).map(function(x){return '<span>'+x[1]+' '+x[2]+' <b>'+cnt[x[0]]+'</b></span>';}).join('')+'</div>':'')+
          (bodies.length?'<ul class="bp-rv">'+bodies.slice(0,D.more?50:3).map(function(r){return '<li>“'+esc(r.body)+'”<small>'+(AGE[r.age]?AGE[r.age]+' · ':'')+esc(md(String(r.created_at||'').slice(0,10)))+'</small></li>';}).join('')+'</ul>'+
            (bodies.length>3&&!D.more?'<button type="button" class="bp-more" data-bpmore>후기 '+bodies.length+'개 모두 보기</button>':''):'')+
          (D.rv&&!n&&!(D.cnt&&D.cnt.readers)?'<p class="bp-none">아직 남긴 기록이 없습니다. 읽고 나서 첫 후기를 남겨 주세요.</p>':'')+
          (o.noTop&&!o.noLike?likeBtn():'')+rvWrite()+'<div data-nxb></div>'+
        '</section>';
      var mat=(B.id&&pub&&!o.noMat?'<button type="button" class="bp-mat1" data-bpmat><span>📖 읽어주는 법·영상·영어표현</span><i aria-hidden="true">›</i></button>':'');
      // 2026-12-23 운영자: '구매하기' 버튼 대신 준비물 같은 칸(작은 표지 · 제목 · 가격·판본 보기 ›, 가격은 눌러서 보게 안 보여 줌). 책 추천에서 왔는데 링크가 없으면 쿠팡 검색(예전 🛒와 같게, 파트너스 링크가 아니라 안내 없음)
      var find=!D.link&&D.link!==undefined&&from==='pick',gb=window.NaiteGB&&!o.noBuy?NaiteGB.book(B.id,B.t):null; // gb = 공구 열린 책: '구매하기'는 공구 페이지로
      var buy=(gb?'<a class="bp-gb" href="'+esc(gb.url)+'" target="_blank" rel="noopener" data-bpgb="'+esc(gb.key)+'">공구 구매하기</a>':'')+((D.link||find)&&!o.noBuy?'<a class="bp-buy" href="'+esc(D.link||'https://www.coupang.com/np/search?q='+encodeURIComponent(B.t))+'" target="_blank" rel="noopener'+(find?'':' sponsored nofollow')+'" data-bpbuy="'+(find?'find':'cp')+'" data-ev="가격·판본 보기">'+
        (B.c?'<img src="'+esc(B.c)+'" alt="" onerror="this.remove()">':'')+'<span><b>'+esc(B.t)+'</b>'+'</span><i>가격·판본 보기 ›</i></a>'+
        (find?'':'<p class="bp-disc">쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</p>'):'');
      // 2026-12-01: 같은 시리즈(없으면 같은 작가) 다른 책 한 줄 — 표지 누르면 그 책 화면. 기록 화면은 엄마들 아래, 사러 온 곳은 맨 아래(반응 → 구매하기 흐름 그대로)
      var rel=o.noRel?'':bpRel(B,D.relAll); // 스터디 과정 펼침은 소개 한 줄(noDesc)·같은 시리즈 줄(noRel)을 뺌
      // 사러 온 곳: 엄마들 반응·후기 한 줄 → 구매하기 → 우리 집. 기록하러 온 곳: 우리 집 → 엄마들 → 자료 → 구매하기
      h+=mat+(buyFirst?moms+buy+'<section class="bp-home">'+mine+'</section>'+rel:mine+moms+buy+rel); // 2027-01-01 시안 5번: 스터디 자료 줄은 책 소개 바로 아래
      var inp=box.querySelector('[data-bprvin]'),typed=inp?inp.value:null,foc=inp&&box.ownerDocument.activeElement===inp;
      var in0=box.querySelector('[data-bpnin]'),ntv=in0?in0.value:null,ntf=in0&&box.ownerDocument.activeElement===in0;
      box.innerHTML=h;
      var in1=box.querySelector('[data-bpnin]');if(in1){if(ntv!=null)in1.value=ntv;if(ntf)in1.focus();in1.onchange=ntSave;in1.onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();ntSave();D.nt=0;draw();}};}
      var wr0=from==='shelf_rv'&&!D.sc&&box.querySelector('.bp-wr');if(wr0){D.sc=1;wr0.scrollIntoView({block:'center'});}
      var nx=box.querySelector('[data-nxb]');if(nx)nextCard(nx,B.t,D.my&&D.my.reactions,function(){return box._bpTok===tok;});
      if(typed!=null){var i2=box.querySelector('[data-bprvin]');if(i2){i2.value=typed;if(foc){i2.focus();try{i2.setSelectionRange(typed.length,typed.length);}catch(x){}}}}
    }
    draw();rvMineLoad();
    var V=window.NaiteRv&&NaiteRv.voice?NaiteRv.voice(false):null;
    rpc('list_reviews_by_keys',{p_keys:[k]}).then(function(d){D.rv=(d||[]).filter(function(r){return r&&(r.body||(r.reactions||[]).length);});draw();},function(){D.rv=[];draw();});
    rpc('list_likes',{p_keys:[k],p_reader:V||null}).then(function(d){var r=(d||[])[0];D.like={n:r?r.n:0,mine:!!(r&&r.mine)};draw();},function(){});
    rpc('book_counts',{p_keys:[k]}).then(function(d){D.cnt=(d||[])[0]||null;draw();},function(){});
    bpLinks().then(function(m){D.link=m[k]||null;draw();});
    bpShelf().then(function(s){D.shelf=s;draw();});
    box.onclick=function(e){var t;
      if((t=e.target.closest('[data-nxbuy]'))){if(S.onEvent)S.onEvent('buy_click',{title:t.getAttribute('data-nxbuy'),from:'after_read'});return;}
      if((t=e.target.closest('[data-nxwant]'))){shelfSet(t.getAttribute('data-nxwant'),t.getAttribute('data-nxt'),'want',t.getAttribute('aria-pressed')!=='true','after_read',draw);draw();return;}
      if(e.target.closest('[data-bpcov]')){pickCover(k,B.t,'book_page',function(){B=bpBook(title);draw();});return;}
      if(e.target.closest('[data-bpcovdel]')){removeCover(k,B.t,function(){B=bpBook(title);draw();});return;}
      if((t=e.target.closest('[data-bpwr]'))){D.wr=1;draw();if(S.onEvent)S.onEvent('review_expand',{title:B.t,from:'book_page',via:from||'',edit:D.my?1:0});return;}
      if((t=e.target.closest('[data-bpread]'))){var day=logicalToday(),row=B.id?addRead(B.id,day):addOtherRead(B.t,day);if(!row)return;
        try{if(navigator.vibrate)navigator.vibrate(12);}catch(x){}
        ntSave();D.rd={c:row.c,day:day,key:row.k==='_other'?'o:'+(row.o||''):'b:'+row.b};D.nt=0;draw();
        var rc=box.querySelector('.bp-rc');if(rc)try{rc.scrollIntoView({block:'nearest',behavior:'smooth'});}catch(x){}
        if(S.onEvent)S.onEvent('book_page_read',{key:k,title:B.t,study:B.id?1:0,from:from||''});return;}
      if(e.target.closest('[data-bpundo]')){if(D.rd){var uc=D.rd.c;D.rd=null;D.nt=0;remove(uc,true);draw();}return;}
      if(e.target.closest('[data-bpnote]')){D.nt=1;draw();var ni=box.querySelector('[data-bpnin]');if(ni)ni.focus();if(S.onEvent)S.onEvent('record_memo_open',{other:B.id?0:1,from:'book_page'});return;}
      if(e.target.closest('[data-bpnsave]')){ntSave();D.nt=0;draw();return;}
      if((t=e.target.closest('[data-bpsh]'))){var st=t.getAttribute('data-bpsh'),s=BP.shelf;if(!s)return;
        shelfSet(k,B.t,st,!s[st][k],from,draw);draw();return;}
      if((t=e.target.closest('[data-bplike]'))){if(!D.like||!window.NaiteRv)return;var v=NaiteRv.voice(true),on2=!D.like.mine;D.like.mine=on2;D.like.n=Math.max(0,D.like.n+(on2?1:-1));draw();
        rpc('set_like',{p_reader:v,p_key:k,p_title:B.t,p_page:'책 화면',p_on:on2}).then(null,function(){D.like.mine=!on2;D.like.n=Math.max(0,D.like.n+(on2?-1:1));draw();});
        if(S.onEvent)S.onEvent('book_like',{title:B.t,on:on2?1:0,page:'책 화면',src:'record'});return;}
      if((t=e.target.closest('[data-bprx]'))){if(!window.NaiteRv||(D.busy&&!rxWant('k'+k)))return;D.msg='';
        rxTap('k'+k,t.getAttribute('data-bprx'),function(){return (D.my&&D.my.reactions)||[];},
          function(re){if(box._bpTok===tok)rxPaint(box.querySelectorAll('[data-bprx]'),'data-bprx',re);},
          function(re){var inp2=box._bpTok===tok&&box.querySelector('[data-bprvin]');return rvSave(re,inp2?inp2.value:(D.my&&D.my.body)||'','rx');},rxFail);return;}
      if((t=e.target.closest('[data-bppost]'))){var inp3=box.querySelector('[data-bprvin]'),v3=inp3?inp3.value.trim():'';var m3=D.my;
        if(!v3&&!(m3&&m3.body)){if(inp3)inp3.focus();return;}
        rvSave((m3&&m3.reactions)||[],v3,'body').then(null,function(d){if(!d.busy){toast(d.error==='limit'?'오늘은 후기를 더 남길 수 없습니다.':'후기를 올리지 못했습니다. 잠시 뒤 다시 해 주세요.');draw();}});return;}
      if((t=e.target.closest('[data-bpmore]'))){D.more=1;draw();return;}
      if((t=e.target.closest('[data-bprelall]'))){D.relAll=1;draw();return;}
      if((t=e.target.closest('[data-bprel]'))){var nt=t.getAttribute('data-bprel');if(S.onEvent)S.onEvent('book_related_open',{key:k,title:B.t,to:nt,kind:t.getAttribute('data-bprelk')||'',from:from||''});
        if(o.noTop){openBook(nt,from);return;} // 나이테 120 표지 밑 칸(제목 없이 그림)은 그 칸을 바꾸지 않고 책 화면 창으로
        bpFill(box,nt,from,o);var sc=box.closest('.rl-sheet')||box.closest('.bp-bd');if(sc&&sc.scrollTo)sc.scrollTo(0,0);if(box.scrollIntoView&&!box.closest('.rl-sheet'))box.scrollIntoView({block:'start'});return;}
      if((t=e.target.closest('[data-bpmat]'))){if(S.onEvent)S.onEvent('book_page_material',{key:k,title:B.t});
        // 2026-12-12: 그 책 스터디 자료를 바로 열기(‹ 책 정보로 돌아옴). 열 수 없으면 예전처럼 이번 달 책 탭으로
        if(window.NaiteOpenStudy){window.NaiteOpenStudy(k,'book_page');return;}
        location.href='app.html?tab=month&m='+encodeURIComponent(B.theme);return;}
      if((t=e.target.closest('[data-bpgb]'))){if(S.onEvent)S.onEvent('groupbuy_apply_click',{from:'book_page',theme_key:t.getAttribute('data-bpgb'),book_id:B.id||null,title:B.t,via:from||''});return;}
      if((t=e.target.closest('[data-bpbuy]'))){if(S.onEvent)S.onEvent(t.getAttribute('data-bpbuy')==='find'?'shop_search_click':'buy_click',{title:B.t,from:'book_page',via:from||'',at:'card'});return;}
    };
    if(S.onEvent)S.onEvent('book_page_open',{key:k,title:B.t,from:from||'',study:B.id?1:0});
  }
  /* ── 내 책장(2026-11-30) ── 읽기 인증 맨 위 '읽기 기록 | 내 책장'. 읽은 책(우리 집 기록 전부, 같은 책은 책 키로 한 권)·
   * 집에 있어요·읽고 싶어요(서버 book_shelf). 한 줄 4권 + 책장 선반, 표지 누르면 책 화면. 순위·평균 없이 권수와 우리 집 횟수만 */
  var MSV_KEY='naite_shelf_view';
  function msView(){return S&&S.tab==='books'?'books':'log';} // 2026-12-02: 내 책장은 아래 탭(books)
  function msSeg(){return '';var b=msView()==='books';
    return '<div class="ms-seg" role="tablist"><button type="button" role="tab" data-msview="log" aria-selected="'+!b+'"'+(b?'':' class="on"')+'>읽기 기록</button><button type="button" role="tab" data-msview="books" aria-selected="'+b+'"'+(b?' class="on"':'')+'>내 책장</button></div>';}
  function msRead(){var m={};S.rows.forEach(function(r){var b=r.k==='_other'?null:S.byId[r.b],t=r.k==='_other'?String(r.o||'').trim():(b&&b.title);if(!t)return;var k=bkey(t);if(!k)return;
      var x=m[k];if(!x)x=m[k]={k:k,t:t,c:(b&&b.cover)||'',n:0,last:'',first:'',lt:0};
      x.n++;if(r.d>x.last)x.last=r.d;if(!x.first||r.d<x.first)x.first=r.d;x.lt=Math.max(x.lt,r.t||0);});
    Object.keys(m).forEach(function(k){if(!m[k].c)m[k].c=catCover(m[k].t);});return m;}
  function mdKo(d){var p=String(d||'').split('-');return p.length<3?'':(+p[1])+'월 '+(+p[2])+'일';}
  // 2026-12-28: 표지는 원래 비율대로(정사각형 책은 제목이 잘려서), 선반에 아래 맞춤
  var MSR={};window.NaiteMsFit=function(i){if(i.naturalWidth<10){i.remove();return;}var r=Math.max(.75,Math.min(1.4,i.naturalWidth/i.naturalHeight));MSR[i.getAttribute('src')]=r;var p=i.parentNode;p.style.aspectRatio=r;p.style.marginTop=msGap(r);};
  function msGap(r){return ((4/3-1/r)*100).toFixed(2)+'%';} // 줄 높이는 그대로라 그림이 늦게 떠도 화면이 밀리지 않음
  function msRat(c){return MSR[c]?' style="aspect-ratio:'+MSR[c]+';margin-top:'+msGap(MSR[c])+'"':'';}
  function msCell(x,badge,mode){return '<button type="button" class="ms-cv"'+msRat(x.c)+' data-bpopen="'+esc(x.t)+'" data-bpfrom="'+(mode==='want'?'want':mode==='next'?'myshelf_next':'myshelf')+'" aria-label="'+esc(x.t)+'"><span class="fb">'+esc(shortTitle(x.t))+'</span>'+
    (x.c?'<img src="'+esc(x.c)+'" alt="" loading="lazy" onload="NaiteMsFit(this)" onerror="this.remove()">':'')+(badge||'')+'</button>';}
  // 책장 편집(2026-12-11): 표지에 ×, 누르면 책장에서만 빠짐(읽은 기록은 그대로). 알림의 [되돌리기]로 복구
  function msEditCell(x,f){return '<button type="button" class="ms-cv ms-ed"'+msRat(x.c)+' data-msrm="'+esc(x.k)+'" data-msrmf="'+f+'" data-msrmt="'+esc(x.t)+'" aria-label="'+esc(x.t)+' 책장에서 빼기"><span class="fb">'+esc(shortTitle(x.t))+'</span>'+
    (x.c?'<img src="'+esc(x.c)+'" alt="" loading="lazy" onload="NaiteMsFit(this)" onerror="this.remove()">':'')+'<span class="ms-x" aria-hidden="true">×</span></button>';}
  function msIc(k){var u=window.NaiteIcon&&NaiteIcon.url(k);return u?'<img class="ic" src="'+u+'" alt="">':'';}
  function msGrid(cells){var h='',i;for(i=0;i<cells.length;i++){h+=cells[i];if(i%4===3)h+='<i class="ms-bar"></i>';}if(cells.length%4)h+='<i class="ms-bar"></i>';return '<div class="ms-grid">'+h+'</div>';}
  document.addEventListener('input',function(e){if(e.target.id!=='msQ')return;S.msq=e.target.value;if(S.msq&&!S.msqLog){S.msqLog=1;if(S.onEvent)S.onEvent('shelf_find',{n:Object.keys(msRead()).length});}var d=document.createElement('div');d.innerHTML=myShelfHtml();var a=$('msBody'),b=d.querySelector('#msBody');if(a&&b)a.innerHTML=b.innerHTML;});
  function myShelfHtml(){
    if(!CAT){loadCat().then(function(){if(S.tab==='books')paintShelf();},function(){});}
    if(!BP.shelf&&!BP.shelfP)bpShelf().then(function(){if(S.tab==='books')paintShelf();});
    var R=msRead(),rk=Object.keys(R),f=S.msf||'read',sh=BP.shelf,many=S.msort==='many',tot=0,first='';
    rk.forEach(function(k){tot+=R[k].n;if(R[k].first&&(!first||R[k].first<first))first=R[k].first;});
    if(f!=='read'&&!sh&&!BP.shelfP&&!BP.shelfOk)f='read';
    function cnt(st){return sh?Object.keys(sh[st]).length:'';}
    var h='',few=rk.length<12,line='';
    // 2026-12-28 운영자: 제목 줄은 뺌(권수는 칸 버튼에), 한 줄 설명만
    if(f!=='read'&&sh){var n0=cnt(f),rd=sh?Object.keys(sh[f]).filter(function(k){return R[k];}).length:0;
      line=n0?(rd?n0+'권 중 '+rd+'권을 읽었습니다':'표지를 누르면 책 정보'):'';}
    if(f==='read'&&rk.length)line=(first?(first.slice(0,4)!==logicalToday().slice(0,4)?first.slice(0,4)+'년 ':'')+mdKo(first)+'부터 ':'')+'모두 '+tot+'번 읽었습니다';
    h+='<div class="ms-chips">'+[['read','읽은 책',rk.length],['have','집에 있어요',cnt('have')],['want','읽고 싶어요',cnt('want')]].filter(function(c){return c[0]==='read'||BP.shelfOk;}).map(function(c){
      return '<button type="button" data-msf="'+c[0]+'"'+(f===c[0]?' class="on" aria-pressed="true"':' aria-pressed="false"')+'>'+c[1]+'<b>'+c[2]+'</b></button>';}).join('')+'</div>';
    var srt='<button type="button" class="ms-sort" data-msort>'+(many?'많이 읽은 순':(f==='read'?'최근 읽은 순':'최근 넣은 순'))+' <span aria-hidden="true">⇅</span></button>';
    if(f==='read'){
      // 읽은 책 0권: 기록이 먼저(2026-12-23 운영자). 집에 있는 책이 있으면 그 표지부터(표지 → 책 화면의 '오늘 읽었어요', 바로 기록되지는 않음)
      if(!rk.length){var H0=sh?Object.keys(sh.have).sort(function(a,b){return (sh.at['have|'+a]||'')<(sh.at['have|'+b]||'')?1:-1;}).slice(0,8):[];
        if(H0.length)return h+'<div class="ms-first has"><p>집에 있는 책 중에 오늘 읽어 준 책이 있나요?<br>표지를 누르고 \'오늘 읽었어요\'를 누르세요.</p></div>'+msGrid(H0.map(function(k){var t=typeof sh.have[k]==='string'?sh.have[k]:k;return msCell({k:k,t:t,c:catCover(t)},'','read');}))+
          '<div class="ms-alt"><button type="button" data-msrec="have">다른 책 기록하기 ›</button></div>';
        return h+'<div class="ms-first">'+msIc('books')+'<p>읽어 준 책을 기록하면 여기에 꽂힙니다.</p><button type="button" data-msrec="empty">읽은 책 기록하기</button></div>'+
          (BP.shelfOk?'<div class="ms-alt"><span>오늘 안 읽었다면</span><button type="button" data-msadd="have" data-msfirst>'+(oqResume()?'집에 있는 책 이어서 넣기 ›':'집에 있는 책 넣기 ›')+'</button></div>':'');}
      var L=rk.map(function(k){return R[k];}).sort(many?function(a,b){return b.n-a.n||(a.last<b.last?1:a.last>b.last?-1:b.lt-a.lt);}:function(a,b){return a.last<b.last?1:a.last>b.last?-1:b.lt-a.lt;});
      var cell=function(x){return msCell(x,x.n>1?'<span class="ms-n">'+x.n+'번</span>':'','read');},g='',q=bkey(S.msq||'');
      if(rk.length>=20)g='<div class="ms-find"><input type="search" id="msQ" placeholder="내 책장에서 제목 찾기" autocomplete="off" value="'+esc(S.msq||'')+'"></div>';
      if(q)L=L.filter(function(x){return x.k.indexOf(q)>=0;});
      g+='<div id="msBody">';if(few||many||q)g+=L.length?msGrid(L.map(cell)):'<p class="ms-empty">내 책장에 없는 책입니다.</p>';
      else{var G=[],ym='';L.forEach(function(x){var y=x.last.slice(0,7);if(y!==ym){ym=y;G.push([y,[]]);}G[G.length-1][1].push(x);});var yy=logicalToday().slice(0,4);
        g+=G.map(function(m){return '<h3 class="ms-gh">'+(m[0].slice(0,4)!==yy?m[0].slice(0,4)+'년 ':'')+(+m[0].slice(5))+'월 <small>'+m[1].length+'권</small></h3>'+msGrid(m[1].map(cell));}).join('');}g+='</div>';
      // 책이 적을 때는 책장 아래에 다음에 할 일 하나: 집에 있는데 안 읽은 책 → 없으면 집에 있는 책 넣기
      if(few&&sh){var U=Object.keys(sh.have).filter(function(k){return !R[k];}).sort(function(a,b){return (sh.at['have|'+a]||'')<(sh.at['have|'+b]||'')?1:-1;});
        if(U.length)g+='<h3 class="ms-gh nx">집에 있는데 아직 안 읽은 책 <small>'+U.length+'권</small>'+(U.length>4?'<button type="button" data-msf="have" data-msfrom="next">모두 보기 ›</button>':'')+'</h3>'+msGrid(U.slice(0,4).map(function(k){var t=typeof sh.have[k]==='string'?sh.have[k]:k;return msCell({k:k,t:t,c:catCover(t)},'','next');}));
        else if(!Object.keys(sh.have).length)g+='<div class="ms-first sm"><p>집에 있는 책을 넣어 두면<br>오늘 읽을 책을 골라 드립니다.</p><button type="button" data-msadd="have" data-msfirst="few">'+(oqResume()?'이어서 넣기':'표지 보면서 한 권씩 넣기')+'</button></div>';}
      return h+'<div class="ms-tool"><span>'+line+'</span>'+(rk.length>1?srt:'')+'</div>'+g;}
    if(!sh)return h+'<p class="ms-empty">불러오는 중입니다…</p>';
    var M=Object.keys(sh[f]).map(function(k){var r=R[k],t=typeof sh[f][k]==='string'?sh[f][k]:(r&&r.t)||k;return {k:k,t:t,c:(r&&r.c)||catCover(t),n:r?r.n:0,at:sh.at[f+'|'+k]||''};})
      .sort(many?function(a,b){return b.n-a.n||(a.at<b.at?1:-1);}:function(a,b){return a.at<b.at?1:a.at>b.at?-1:0;});
    if(!M.length)S.msedit=0;
    // 빈 칸: 할 일 하나를 큰 버튼으로(2026-12-23 운영자)
    if(!M.length)return h+(f==='have'
      ?'<div class="ms-first">'+msIc('house')+'<p>집에 있는 책을 넣어 두면 오늘 읽을 책을 골라 드립니다.</p><button type="button" data-msadd="have" data-msfirst>'+(oqResume()?'이어서 넣기':'표지 보면서 한 권씩 넣기')+'</button></div>'
      :'<div class="ms-first">'+msIc('heart')+'<p>읽어 보고 싶은 책을 담아 두는 곳입니다.</p><button type="button" data-mspick>책 추천 보러 가기</button></div>')+
      '<div class="ms-alt"><button type="button" data-msadd="'+f+'">제목으로 찾아 넣기 ›</button></div>';
    var ed=!!S.msedit,add=(ed?[]:['<button type="button" class="ms-cv ms-add" data-msadd="'+f+'"><i aria-hidden="true">+</i>책 추가</button>']),mk=function(x){
      if(ed)return msEditCell(x,f);
      return msCell(x,x.n>1?'<span class="ms-n">'+x.n+'번</span>':'',f==='want'?'want':'read');},un=M.filter(function(x){return !x.n;}),dn=M.filter(function(x){return x.n;});
    var own='';if(f==='have'&&!ed)own='<button type="button" class="ms-own" data-msadd="have" data-msfirst>'+(oqResume()?'<b>이어서 넣기</b> · 지난번에 하던 곳부터 나옵니다 ›':'<b>표지 보면서 한 권씩 넣기</b> ›')+'</button>';
    return h+'<div class="ms-tool"><span>'+(ed?'빼고 싶은 책의 표지를 누르세요':line)+'</span><span>'+(M.length>1&&!ed?srt:'')+
      (M.length?'<button type="button" class="ms-sort" data-msedit>'+(ed?'완료':'편집')+'</button>':'')+'</span></div>'+(f==='have'&&!ed&&un.length&&dn.length?'<h3 class="ms-gh">아직 안 읽은 책 <small>'+un.length+'권</small></h3>'+msGrid(add.concat(un.map(mk)))+'<h3 class="ms-gh">읽은 책 <small>'+dn.length+'권</small></h3>'+msGrid(dn.map(mk)):msGrid(add.concat(M.map(mk))))+own;
  }
  // 책 추가 창: 나이테 책 목록에서 찾아서 바로 넣기(창을 닫지 않고 여러 권). 목록에 없는 책은 적은 제목 그대로. 검색 전엔 읽은 책 중 아직 안 넣은 책
  function openShelfAdd(st){
    if(!BP.shelf){bpShelf().then(function(s){if(s)openShelfAdd(st);else toast('잠시 뒤 다시 눌러 주세요.');});return;}
    var nm=st==='have'?'집에 있어요':'읽고 싶어요';
    var sh=openSheet('<div class="bp ms-addsh"><div class="rp-hd"><button type="button" class="bk" data-msx aria-label="닫기">‹</button><h3>'+(st==='have'?'집에 있는 책 추가':'읽고 싶은 책 추가')+'</h3></div>'+
      '<div class="ms-q"><input type="search" enterkeyhint="search" placeholder="책 제목으로 찾기 (영어 제목)" autocomplete="off"></div><div class="bp-bd" data-msbody></div></div>');
    if(sheetEl)sheetEl.classList.add('rs-page');
    var inp=sh.querySelector('input'),box=sh.querySelector('[data-msbody]'),last='',items={},msg='',noCov=null;
    function row(k,t,a,c){items[k]=t;var on=!!BP.shelf[st][k];
      return '<li><span class="cv">'+(c?'<img src="'+esc(c)+'" alt="" loading="lazy" onerror="this.remove()">':'')+'</span><span class="t"><b>'+esc(t)+'</b>'+(a?'<small>'+esc(a)+'</small>':'')+'</span>'+
        '<button type="button" data-msput="'+esc(k)+'" aria-pressed="'+on+'">'+(on?'✓ '+nm:'+ 추가')+'</button></li>';}
    function draw(){var q=inp.value.trim(),qk=bkey(q),ql=q.toLowerCase(),h='';items={};
      if(!q){if(st==='have')h='<button type="button" class="ms-own" data-msquiz>'+(oqResume()?'표지 보면서 이어서 넣기 ›':'표지 보면서 한 권씩 넣기 ›')+'</button>';var R=msRead(),L=Object.keys(R).map(function(k){return R[k];}).filter(function(x){return !BP.shelf[st][x.k];}).sort(function(a,b){return a.last<b.last?1:-1;}).slice(0,30);
        h+=L.length?'<p class="ms-lb">읽은 책에서 고르기</p><ul class="ms-res">'+L.map(function(x){var c=CATK[x.k];return row(x.k,x.t,c&&c.a,x.c);}).join('')+'</ul>':'';
        // 읽은 책이 적으면 집에 많이 있는 책도 이어서(2026-12-23)
        if(L.length<15){var P=(CAT||[]).filter(function(b){return b.c&&(b.s||[]).indexOf('best')>=0&&!R[b.k]&&!BP.shelf[st][b.k];}).slice(0,30);
          if(P.length)h+='<p class="ms-lb">많이 보는 영어 그림책에서 고르기</p><ul class="ms-res">'+P.map(function(b){return row(b.k,b.t,b.a,b.c);}).join('')+'</ul>';}
        if(!h)h='<p class="ms-empty">책 제목을 적으면 나이테 책 목록에서 찾아 드립니다.</p>';}
      else{var hit=(CAT||[]).filter(function(b){return catHit(b,q);})
          .sort(function(a,b){var x=a.k.indexOf(qk)===0?0:1,y=b.k.indexOf(qk)===0?0:1;return x-y||a.t.length-b.t.length;}).slice(0,30);
        h=(hit.length?'<ul class="ms-res">'+hit.map(function(b){return row(b.k,b.t,b.a,b.c);}).join('')+'</ul>':'<p class="ms-empty">나이테 책 목록에 없는 책입니다.</p>')+
          (qk&&!CATK[qk]?'<button type="button" class="ms-own" data-msown>목록에 없으면 <b>\''+esc(q)+'\' 그대로 추가</b></button>':'');}
      box.innerHTML=h+(msg?'<p class="ms-msg">'+msg+(noCov?' <button type="button" data-mscov>📷 표지 사진 넣기</button>':'')+'</p>':'');}
    inp.addEventListener('input',function(){if(inp.value===last)return;last=inp.value;msg='';noCov=null;draw();});
    box.onclick=function(e){var t,k,ti;
      if(e.target.closest('[data-msquiz]')){openOwnQuiz('add');return;}
      if(e.target.closest('[data-mscov]')){if(noCov)pickCover(noCov.k,noCov.t,'shelf_add',function(){noCov=null;draw();});return;}
      if((t=e.target.closest('[data-msput]'))){noCov=null;k=t.getAttribute('data-msput');ti=items[k]||k;var on=!BP.shelf[st][k];
        shelfSet(k,ti,st,on,'add',draw);msg=on?'<b>'+esc(shortTitle(ti))+'</b> 넣었습니다':'<b>'+esc(shortTitle(ti))+'</b> 뺐습니다';draw();return;}
      if((t=e.target.closest('[data-msown]'))){ti=inp.value.trim().slice(0,120);k=bkey(ti);if(!k)return;
        if(!BP.shelf[st][k])shelfSet(k,ti,st,true,'add_own',draw);noCov=catCover(ti)?null:{k:k,t:ti};msg='<b>'+esc(shortTitle(ti))+'</b> 넣었습니다';inp.value='';last='';draw();return;}
    };
    sh.querySelector('[data-msx]').onclick=closeSheet;
    loadCat().then(draw,draw);draw();
    if(S.onEvent)S.onEvent('shelf_add_open',{status:st});
  }
  /* ── 집에 이 책 있나요?(2026-12-23 운영자) ── 표지를 한 권씩 넘기며 집에 있는 책 넣기.
   * 있다고 한 책이 시리즈·노부영 세트면 그 묶음을 한 화면에서 한 번에, 아니면 그 책이 있는 집에 같이 있는 책(own_pairs, 세 집 이상) → 많이 보는 책 순.
   * 답은 없어요 / 읽고 싶어요(책장 '읽고 싶어요'에 담김) / 있어요. '없어요'는 폰에만 기억(naite_own_no = 책, naite_own_set = 물어본 묶음). 저장은 책장 '집에 있어요' 그대로 */
  var OQ={sets:null,pairs:null};
  function oqMem(n,v){try{if(v)localStorage.setItem(n,JSON.stringify(v));else return JSON.parse(localStorage.getItem(n)||'{}')||{};}catch(e){}return v||{};}
  function oqLoad(){
    var none=function(){return [];};
    return Promise.all([loadCat(),bpShelf(),OQ.sets||fetch('../book-sets.json?v='+EV).then(function(r){return r.json();}).then(function(d){return d.sets||[];}).catch(none),OQ.pairs||rpc('own_pairs',{}).then(function(d){return Array.isArray(d)?d:[];},none)]).then(function(a){
      OQ.sets=a[2];OQ.pairs=a[3];
      OQ.homes={};OQ.near={};a[3].forEach(function(r){if(r.a===r.b)OQ.homes[r.a]=r.n;else(OQ.near[r.a]=OQ.near[r.a]||[]).push([r.b,r.n]);});
      return a[1];});}
  function oqBook(k){var c=CATK[k];if(c&&c.c)return {k:k,t:c.t,a:c.a||'',c:c.c};var h=null;(OQ.sets||[]).forEach(function(s){s.b.forEach(function(b){if(!h&&b.k===k&&b.c)h={k:k,t:b.t,a:(c&&c.a)||'',c:b.c};});});return h;}
  function oqGroups(k){var c=CATK[k],o=[],g=c&&c.sr&&CATG[c.sr];if(g)o.push({id:c.sr,n:g.n+' 시리즈',k:g.k});
    (OQ.sets||[]).forEach(function(s){if(s.b.some(function(b){return b.k===k;}))o.push({id:s.n,n:s.n,k:s.b.map(function(b){return b.k;})});});return o;}
  function oqSeeds(){var G={},late=[],L=(CAT||[]).filter(function(b){return b.c&&(b.s||[]).length&&b.s[0]!=='added';}).map(function(b){var s=b.s,h=function(x){return s.indexOf(x)>=0;},g=oqGroups(b.k)[0];
      return {k:b.k,g:g&&g.id,v:(h('best')?3:0)+(h('shop')?3:0)+(h('120')?2:0)+(h('jy')?1:0)+(g?1:0)+Math.min(6,OQ.homes[b.k]||0)};}).filter(function(x){return x.v>=3;}).sort(function(a,b){return b.v-a.v;});
    L=L.filter(function(x){if(x.g&&G[x.g]){late.push(x);return false;}if(x.g)G[x.g]=1;return true;}).concat(late); // 같은 묶음은 한 권만 앞에
    return L.map(function(x){return x.k;});}
  // 중간에 나가도 다음에 이어서(2026-12-23 운영자): 답은 바로 저장, 묶음에서 고르던 표시는 naite_own_mark, 하던 중인지는 naite_own_state(on/end)
  function oqResume(){return oqMem('naite_own_state').s==='on';}
  function openOwnQuiz(from){
    if(!S)return;
    oqLoad().then(function(shelf){
      if(!shelf||!(CAT||[]).length){toast('잠시 뒤 다시 눌러 주세요.');return;}
      var no=oqMem('naite_own_no'),done=oqMem('naite_own_set'),seeds=oqSeeds(),hist=[],yes=[],wish=[],mark={},setQ=[],seen=0,cur=null,pick={},fin=false,resume=oqResume(),hello=resume;
      var has=function(k){return !!BP.shelf.have[k];};
      var wants=function(k){return !!BP.shelf.want[k];},wished=function(){return wish.filter(wants);};
      var added=function(){return yes.filter(has);}; // 저장에 실패해 되돌려진 책은 빼고 셈
      function wantSets(k){oqGroups(k).forEach(function(g){if(!done[g.id]&&!setQ.some(function(x){return x.id===g.id;}))setQ.push(g);});}
      Object.keys(BP.shelf.have).forEach(wantSets);
      function left(g){return g.k.filter(function(k){return !has(k)&&!no[k]&&oqBook(k);});}
      function next(){var i,j,g,L,k,D,Y;pick={};mark={};
        while(setQ.length){g=setQ.shift();L=left(g);if(!done[g.id]&&L.length>1){cur={set:g,L:L};D=oqMem('naite_own_mark');
          L.forEach(function(x){if(wants(x))mark[x]='want';if(D.id===g.id&&D.m&&D.m[x])mark[x]=D.m[x];});draw();return;}}
        Y=Object.keys(BP.shelf.have).filter(function(x){return yes.indexOf(x)<0;}).concat(yes);
        for(i=Y.length-1;i>=0;i--){L=OQ.near[Y[i]]||[];for(j=0;j<L.length;j++){k=L[j][0];if(has(Y[i])&&oqBook(Y[i])&&!has(k)&&!wants(k)&&!no[k]&&oqBook(k)){cur={k:k,by:Y[i]};draw();return;}}}
        for(i=0;i<seeds.length;i++){k=seeds[i];if(!has(k)&&!wants(k)&&!no[k]&&oqBook(k)){cur={k:k};draw();return;}}
        end('all');}
      function step(on,off,wn){wn=(wn||[]).filter(function(k){return !wants(k);});off=off.filter(function(k){return !wants(k);});
        oqMem('naite_own_state',{s:'on'});oqMem('naite_own_mark',{});hello=false;seen++;hist.push({cur:cur,m:Object.assign({},mark),q:setQ.slice(),on:on,off:off,wn:wn,want:on.filter(wants)});
        off.forEach(function(k){no[k]=1;});oqMem('naite_own_no',no);
        if(cur.set){done[cur.set.id]=1;oqMem('naite_own_set',done);if(S.onEvent)S.onEvent('own_quiz_set',{set:cur.set.n,n:on.length,want:wn.length,of:cur.L.length});}
        on.forEach(function(k){yes.push(k);shelfSet(k,oqBook(k).t,'have',true,cur.set?'quiz_set':'quiz',head);});
        wn.forEach(function(k){wish.push(k);shelfSet(k,oqBook(k).t,'want',true,cur.set?'quiz_set':'quiz',head);});
        on.forEach(wantSets);next();}
      // 묶음에서 고르다 나감: 표시한 책만 저장하고, 나머지는 다음에 다시 물어봄
      function part(){oqMem('naite_own_state',{s:'on'});oqMem('naite_own_mark',{});cur.L.forEach(function(k){if(mark[k]==='have'&&!has(k)){yes.push(k);shelfSet(k,oqBook(k).t,'have',true,'quiz_set',head);}else if(mark[k]==='want'&&!wants(k)){wish.push(k);shelfSet(k,oqBook(k).t,'want',true,'quiz_set',head);}});}
      // 묶음 화면에서 표시해 둔 대로 저장. rest = 표시 안 한 책도 있어요
      function commit(rest){var f=function(v){return cur.L.filter(function(k){return mark[k]===v;});};step(rest?cur.L.filter(function(k){return mark[k]!=='want';}):f('have'),rest?[]:cur.L.filter(function(k){return !mark[k];}),f('want'));}
      function back(){var h=hist.pop();if(!h)return;seen--;
        h.off.forEach(function(k){delete no[k];});oqMem('naite_own_no',no);
        if(h.cur.set){delete done[h.cur.set.id];oqMem('naite_own_set',done);}
        h.on.forEach(function(k){yes.splice(yes.lastIndexOf(k),1);if(has(k))shelfSet(k,oqBook(k).t,'have',false,'quiz_undo',head);});
        h.wn.forEach(function(k){wish.splice(wish.lastIndexOf(k),1);if(wants(k))shelfSet(k,oqBook(k).t,'want',false,'quiz_undo',head);});
        h.want.forEach(function(k){shelfSet(k,oqBook(k).t,'want',true,'quiz_undo');});
        cur=h.cur;setQ=h.q;pick={};mark=h.m;draw();}
      var sh=openSheet('<div class="oq"><div class="rp-hd"><button type="button" class="bk" data-oq="stop" aria-label="나중에 이어서 하기">‹</button><h3>집에 이 책 있나요?</h3><b class="oq-n" aria-live="polite"></b></div><div class="oq-st" aria-hidden="true"></div><div class="oq-bd"></div><div class="oq-ft"></div></div>');
      sheetEl.classList.add('rs-page');
      var bd=sh.querySelector('.oq-bd'),ft=sh.querySelector('.oq-ft');
      function img(b){return '<img src="'+esc(b.c)+'" alt="" onerror="this.remove()">';}
      function btn(w,t,c){return '<button type="button" data-oq="'+w+'"'+(c?' class="'+c+'"':'')+'>'+t+'</button>';}
      function head(){var A=added(),W=wished();sh.querySelector('.oq-n').textContent=[A.length?'있어요 '+A.length:'',W.length?'읽고 싶어요 '+W.length:''].filter(Boolean).join(' · ');
        sh.querySelector('.oq-st').innerHTML=fin?'':A.slice(-9).map(function(k){return '<i>'+img(oqBook(k))+'</i>';}).join('');}
      function foot(){var n=Object.keys(pick).length,m=Object.keys(mark).length;
        ft.innerHTML='<div class="r">'+(!cur.set?btn('no','없어요')+btn('want','읽고 싶어요','w')+btn('yes','있어요','on'):n?btn('mwant',n+'권 읽고 싶어요','w')+btn('mhave',n+'권 있어요','on'):m?(m<cur.L.length?btn('all','나머지 다 있어요'):'')+btn('go','다음','on'):btn('none','다 없어요')+btn('all','다 있어요','on'))+'</div>'+
          '<div class="l">'+(hist.length?btn('back','‹ 이전으로'):'<span></span>')+btn('find','제목으로 찾기')+btn('stop','나중에 이어서')+'</div>';}
      function draw(stay){var b;head();
        if(cur.set)bd.innerHTML='<div class="oq-s"><h4>'+esc(cur.set.n)+'</h4><p>이 책들도 있나요?<br>표지를 고른 뒤 있어요·읽고 싶어요를 누르세요.</p><div class="oq-g">'+cur.L.map(function(k){b=oqBook(k);return '<button type="button" data-oqk="'+esc(k)+'"'+(mark[k]?' data-m="'+(mark[k]==='have'?'있어요':'읽고 싶어요')+'"':'')+' aria-pressed="false" aria-label="'+esc(b.t)+'"><span>'+esc(shortTitle(b.t))+'</span>'+img(b)+'</button>';}).join('')+'</div></div>';
        else{b=oqBook(cur.k);bd.innerHTML='<div class="oq-c"><p>'+(cur.by?'<b>'+esc(shortTitle(oqBook(cur.by).t))+'</b> 있는 집에는 이 책도 있습니다.<br>갖고 계신가요?':'많이 보는 영어 그림책입니다.<br>집에 있나요?')+'</p><span class="cv">'+img(b)+'</span><h4>'+esc(b.t)+'</h4>'+(b.a?'<small>'+esc(b.a)+'</small>':'')+'</div>';}
        if(hello&&resume)bd.insertAdjacentHTML('afterbegin','<p class="oq-re">지난번에 이어서 나옵니다. 답한 책은 저장되어 있습니다.</p>');
        if(!stay)bd.scrollTop=0;foot();}
      function end(how){var A=added(),W=wished();if(how==='all')oqMem('naite_own_state',{s:'end'});if(S.onEvent)S.onEvent('own_quiz_done',{n:A.length,want:W.length,seen:seen,how:how});
        if(!A.length&&!W.length&&how==='stop'){closeSheet();return;}
        fin=true;head();sh.querySelector('.oq-n').textContent='';sh.querySelector('h3').textContent='우리 집 책장';
        bd.innerHTML='<div class="oq-e"><h4>'+(A.length?'집에 있는 책 <b>'+A.length+'권</b>을 넣었습니다':W.length?'읽고 싶은 책 <b>'+W.length+'권</b>을 담았습니다':'많이 보는 책을 모두 확인했습니다')+'</h4><p>'+(A.length?'이제 집에 있는 책 중에 오늘 읽을 책을 골라 드립니다.':W.length?'내 책장의 읽고 싶어요에 모아 두었습니다.':'다른 책은 제목으로 찾아서 넣으세요.')+(how==='stop'?'<br>남은 책은 다음에 이어서 넣을 수 있습니다.':'')+'</p><div class="oq-g">'+A.slice().reverse().map(function(k){return '<span>'+img(oqBook(k))+'</span>';}).join('')+'</div>'+
          (W.length?(A.length?'<h4 class="w">읽고 싶은 책 <b>'+W.length+'권</b></h4>':'')+'<p>표지를 누르면 책 정보가 열립니다.</p><div class="oq-g">'+W.slice().reverse().map(function(k){var b=oqBook(k);return '<button type="button" data-oqw="'+esc(b.t)+'" aria-label="'+esc(b.t)+' 책 정보"><span>'+esc(shortTitle(b.t))+'</span>'+img(b)+'</button>';}).join('')+'</div>':'')+'</div>';
        ft.innerHTML='<div class="r">'+(A.length?btn('rec','오늘 읽은 책 기록하기','on'):W.length?btn('more','이어서 더 넣기','on'):btn('find','제목으로 찾기','on'))+'</div><div class="l">'+(how==='all'||!A.length?'<span></span>':btn('more','이어서 더 넣기'))+btn('close','닫기')+'</div>';}
      sh.querySelector('.oq').onclick=function(e){var t=e.target.closest('[data-oqk]'),w,k;
        if((w=e.target.closest('[data-oqw]'))){openBook(w.getAttribute('data-oqw'),'want');return;}
        if(t){k=t.getAttribute('data-oqk');if(mark[k]){delete mark[k];t.removeAttribute('data-m');}if(pick[k])delete pick[k];else pick[k]=1;t.setAttribute('aria-pressed',!!pick[k]);foot();return;}
        t=e.target.closest('[data-oq]');if(!t)return;w=t.getAttribute('data-oq');
        if(w==='yes')step([cur.k],[]);else if(w==='no')step([],[cur.k]);
        else if(w==='want')step([],[],[cur.k]);
        else if(w==='all')commit(true);else if(w==='none'||w==='go')commit();
        else if(w==='mhave'||w==='mwant'){Object.keys(pick).forEach(function(x){mark[x]=w==='mhave'?'have':'want';});pick={};oqMem('naite_own_mark',{id:cur.set.id,m:mark});oqMem('naite_own_state',{s:'on'});draw(true);}
        else if(w==='back')back();else if(w==='find')openShelfAdd('have');
        else if(w==='stop'){if(fin){closeSheet();return;}if(cur.set)part();end('stop');}
        else if(w==='more'){fin=false;sh.querySelector('h3').textContent='집에 이 책 있나요?';if(cur.set){setQ.unshift(cur.set);next();}else draw();}
        else if(w==='rec'){if(S.onEvent)S.onEvent('own_quiz_rec',{n:added().length});openRecordSheet(logicalToday());}
        else if(w==='close')closeSheet();};
      next();
      if(S.onEvent)S.onEvent('own_quiz_open',{from:from||'',resume:resume?1:0,have:Object.keys(BP.shelf.have).length});
    },function(){toast('잠시 뒤 다시 눌러 주세요.');});
  }
  window.NaiteSheet={open:openSheet,close:closeSheet}; // 책 화면(액자 안) 등에서 앱의 아래에서 올라오는 창을 쓸 때
  window.NaiteBook={open:function(title,from){openBook(title,from);},
    reads:function(){var m={};if(S){var R=msRead();Object.keys(R).forEach(function(k){m[k]=R[k].n;});}return m;}, // 책 추천: 우리 집이 읽은 횟수(책 키 → 번)
    // 2026-12-01: 다음 달 미리 보기 '집에 있어요'(app.html paintHave) — 책장 읽기·켜기만 빌려 씀
    level:wcLv,key:bkey,shelf:function(){return S?bpShelf():Promise.resolve(null);},
    buyUrl:function(title){return S?bpLinks().then(function(m){return m[bkey(title)]||'';}):Promise.resolve('');},
    setShelf:function(title,st,on,from,cb){var k=bkey(title);if(!S||!k||!BP.shelf)return false;shelfSet(k,title,st,on,from,cb);return true;},
    fill:function(el,title,from,o){if(!S||!el||!bkey(title))return false;try{bpCss(el.ownerDocument);}catch(e){}
      loadCat().then(function(){bpFill(el,title,from,o);},function(){bpFill(el,title,from,o);});return true;}};

  /* ── 가지고 있는 책 중에 다음 책(2026-12-23 운영자) ── 순서: 집에 있고 안 읽은 이번 달 책 → 집에 있고 안 읽은 다른 책 →
   * 아이가 또 읽어 달라고 했거나 여러 번 읽었는데 2주 넘게 안 읽은 책. 점수·수준 없이 이유 한 줄만 */
  var OWN_GAP=14,OWN_RX=null;
  function ownAgain(L){ // 우리 아이 반응 '또 읽어 달래요'가 있는 책 키(책 목록이 같으면 다시 안 불러옴. 지난 달 기록은 조금 늦게 들어옴)
    var v=window.NaiteRv&&NaiteRv.voice?NaiteRv.voice(false):null;if(!v||!L.length)return Promise.resolve({});
    var ids=[],ts=[];L.forEach(function(x){var id=bpIdOf(x.k);if(id)ids.push(id);ts.push(x.t);});
    var sig=ids.join()+'|'+ts.join();if(OWN_RX&&OWN_RX.sig===sig)return OWN_RX;
    var none=function(){return [];};
    OWN_RX=Promise.all([ids.length?rpc('list_reviews',{p_book_ids:ids,p_reader:v}).then(null,none):[],rpc('list_title_reviews',{p_titles:ts,p_reader:v}).then(null,none)]).then(function(a){var m={};
      (a[0]||[]).concat(a[1]||[]).forEach(function(r){if(r&&r.mine&&(r.reactions||[]).indexOf('again')>=0)m[r.book_id&&S.byId[r.book_id]?bkey(S.byId[r.book_id].title):bkey(r.title_key)]=1;});return m;});
    OWN_RX.sig=sig;return OWN_RX;}
  function ownAgo(d){var n=Math.round((dateOf(logicalToday())-dateOf(d))/864e5);return n>=60?Math.floor(n/30)+'달 전':Math.floor(n/7)+'주 전';}
  function ownPicks(){
    if(!S)return Promise.resolve(null);
    return Promise.all([bpShelf(),loadCat().then(null,function(){})]).then(function(a){var sh=a[0];if(!sh)return null;
      var R=msRead(),td=logicalToday(),mon=(S.books||[]).map(function(b){return bkey(b.title);}),old=addDays(td,-OWN_GAP),day=+td.replace(/-/g,'');
      var hk=Object.keys(sh.have),un=hk.filter(function(k){return !R[k];});
      function it(k,kind,why){var c=CATK[k],r=R[k],id=bpIdOf(k),b=id&&S.byId[id],t=(b&&b.title)||(c&&c.t)||(r&&r.t)||(typeof sh.have[k]==='string'?sh.have[k]:k);
        return {k:k,t:t,c:(b&&b.cover)||(r&&r.c)||catCover(t)||'',kind:kind,why:why};}
      function mix(k){var h=day%9973;for(var i=0;i<k.length;i++)h=(h*31+k.charCodeAt(i))%99991;return h;} // 날마다 다른 책이 먼저, 하루 동안은 같은 순서
      var A=mon.filter(function(k){return un.indexOf(k)>=0;}).map(function(k){return it(k,'month','집에 있는데 아직 안 읽은 이번 달 책입니다.');});
      var B=un.filter(function(k){return mon.indexOf(k)<0;}).sort(function(x,y){return (CATK[y]?1:0)-(CATK[x]?1:0)||mix(x)-mix(y);}).map(function(k){return it(k,'have','집에 있는데 아직 안 읽은 책입니다.');});
      var O=Object.keys(R).map(function(k){return R[k];}).filter(function(x){return x.last<=old;}).sort(function(x,y){return y.n-x.n||(x.last<y.last?-1:1);}).slice(0,60);
      return ownAgain(O).then(function(ag){
        var C=O.filter(function(x){return ag[x.k]||x.n>=2;}).sort(function(x,y){return (sh.have[y.k]?1:0)-(sh.have[x.k]?1:0)||(ag[y.k]?1:0)-(ag[x.k]?1:0)||y.n-x.n;})
          .map(function(x){return it(x.k,'again',ag[x.k]?'아이가 또 읽어 달라고 한 책입니다. '+ownAgo(x.last)+'에 읽었습니다.':ownAgo(x.last)+'까지 '+x.n+'번 읽은 책입니다.');});
        return {list:A.concat(B,C),have:hk.length,today:Object.keys(R).some(function(k){return R[k].last===td;})};});
    });}
  window.NaiteReading={ownPicks:ownPicks,
    addHave:function(from){openOwnQuiz(from||'home');},
    ownResume:oqResume,
    ownSeeds:function(){return S?oqLoad().then(function(){return oqSeeds().map(oqBook).filter(Boolean);}):Promise.resolve([]);},
    readTitle:function(t,from){if(!S)return null;var k=bkey(t),id=bpIdOf(k),day=logicalToday(),row=id?addRead(id,day):addOtherRead(t,day);if(!row)return null;
      try{if(navigator.vibrate)navigator.vibrate(12);}catch(x){}
      toast('<b>'+esc(shortTitle(t))+'</b> 오늘 기록했습니다 ✓',[['취소',function(){remove(row.c,true);}]]);
      if(S.onEvent)S.onEvent('book_page_read',{key:k,title:t,study:id?1:0,from:from||''});return row;},
    nextBook:function(){if(S&&S.recSheet&&S.recSheet.next)S.recSheet.next();},
    // 신청 직후 첫 기록(app.html, 2026-12-18)
    hasRecords:function(){return !S||S.rows.length>0||Object.keys(S.photoList||{}).some(function(d){return (S.photoList[d]||[]).length;});},
    today:function(){return logicalToday();},shift:function(d,n){return addDays(d,n);},
    monthCount:function(){return S?recDays().month:0;},
    week:function(){if(!S)return '';var a=[],t=logicalToday();for(var i=6;i>=0;i--)a.push(addDays(t,-i));return calendarHtml(monthInfo(),a);}, // 홈: 최근 7일 한 줄(한 달 달력은 읽기 인증에만)
    calendar:function(){return S?calendarHtml(monthInfo()):'';}, // 기록 직후 창의 이번 달 달력(읽기 인증과 같은 달력)
    addFirst:function(bid,title,day){if(!S)return null;return bid&&S.byId[bid]?addRead(+bid,day):addOtherRead(title,day);},
    recordSheet:function(day,onAdded){if(S)openRecordSheet(day,onAdded);},
    titleOf:function(bid){return (S&&S.byId[bid]||{}).title||'';},
    coverOf:function(row){if(!S||!row)return '';return row.b?(S.byId[row.b]||{}).cover||'':catCover(row.o)||'';},
    // 책 id별로 읽은 횟수(이번 달 책 표지 줄 ✓ 표시, 처음 열 책 고르기에 씀. 2026-12-12)
    readCounts:function(){var m={};if(S){(S.rows||[]).forEach(function(r){if(r&&r.k!=='_other'&&r.b)m[r.b]=(m[r.b]||0)+1;});(S.books||[]).forEach(function(b){var n=bookReads(b);if(n)m[b.id]=n;});}return m;},
    // 책 한 권 스터디 자료(book.html, QR) '오늘 이 책 읽었어요' — 이번 달 자료 '읽었어요'와 같은 기록(2026-12-03)
    readBook:function(b){if(!S||!S.member||!b||!+b.id)return null;var id=+b.id;
      if(!S.byId[id]){S.byId[id]={id:id,title:b.title,cover:b.cover,type:b.tier_label||'',tier:b.tier,k:b.theme||S.home.key};try{localStorage.setItem(META_KEY,JSON.stringify(S.byId));}catch(e){}}
      var n=S.rows.length;record(id,'card');return S.rows.length>n?S.rows[S.rows.length-1]:null;},
    getCode:getCode,setCode:setCode,openBackup:function(m){if(S)openBackup(m);},
    repaint:function(){if(S)paint();},rvDirty:function(){if(S){S.rvm=null;S.rvw=null;paintStats();}},certName:function(){return S?certName():'';},grads:function(){return S?certGrads():Promise.resolve([]);},makeBackup:function(n,p,s){return S?makeBackup(n,p,s):Promise.resolve({ok:false,error:'net'});},restoreBackup:function(n,p){return S?restoreBackup(n,p):Promise.resolve({ok:false,error:'net'});},repaintTop:function(){if(S)paintTop();},backupName:backupName,openCert:function(o){openCert(o||{});},install:install,installBar:installBar,isStandalone:isStandalone,inAppName:inAppName,externalHref:externalHref,toast:toast,
    mount:function(o){
      var code=getCode(),theme=o.theme||{};
      S={client:o.client,theme:theme,books:[],byId:loadMeta(),monthLabel:o.monthLabel||'',onEvent:o.onEvent||null,onRead:o.onRead||null,rvSlot:o.rvSlot||null,studyBadge:o.studyBadge||null,
         reader:readerId(),code:code,member:true,recDay:logicalToday(),lastTap:{},inflight:null,gone:{},tab:'study',rows:[],outbox:[],
         home:{key:theme.key,ko:theme.ko,emoji:theme.emoji,monthLabel:o.monthLabel||''},pubs:[],loaded:{},shelfKey:theme.key,photoBlobs:{},photoUrls:{},photoList:{},wbList:[]};
      S.books=rememberBooks(theme.key,o.books);
      var st=load();S.rows=st.rows;S.outbox=st.outbox;S.notes=loadNotes();
      S.rows.forEach(function(r){if(!r.k)r.k=(S.byId[r.b]||{}).k||theme.key;});
      // 공개된 달 목록(기록하기 탭 달 칩)
      rpc('list_published').then(function(list){if(!S)return;S.pubs=list||[];(S.pubs||[]).forEach(function(t){if(t.key!==S.home.key)shelfBooks(t.key);});paint();},function(){});
      wire();
      loadPhotos();loadChals();loadLive();loadRank();
      if(!window.__naiteLive){window.__naiteLive=1;document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'&&S){loadLive();loadRank();}});}
      try{var pk=+localStorage.getItem('naite_pick');clearPick();
        if(pk&&Date.now()-pk<180000){setTimeout(function(){toast('사진을 고르는 사이 앱이 다시 시작됐습니다. 인증 카드에서 📷 바로 찍기로 해 주세요.');},900);if(S.onEvent)S.onEvent('photo_reload',{});}}catch(e){}
      // 주소의 #탭 → 없으면 마지막에 보던 탭(앱을 다시 열 때)
      // ?tab=month|log|stats|c120|shop(메인 버튼) 또는 #study|shelf|stats|c120|shop
      var qt=(new URLSearchParams(location.search)).get('tab')||'',QT={month:'study',log:'shelf',stats:'shelf',books:'books',shop:'pick'};
      var h=QT[qt]||qt||(location.hash||'').slice(1),last='';try{last=localStorage.getItem(TAB_KEY)||'';}catch(e){}
      if(h==='stats')h='shelf';if(last==='stats')last='shelf';if(h==='shop')h='pick';
      // 주소로 바로 온 탭(메인의 나이테 120·인기 책장 버튼 등)은 그대로, 마지막 탭이 앱 안 페이지면 자료 탭으로
      if(TAB_IDS.indexOf(h)<0)h='study'; // 2026-11-17 운영자 결정: 앱을 열면 항상 이번 달 책(마지막 탭 기억 안 함). 주소에 탭이 있을 때만 그 탭
      if(TAB_IDS.indexOf(h)>0)showTab(h,1);else{S.tab='study';paint();if(S.onEvent)S.onEvent('tab_view',{tab:'study',init:1});} // 2026-11-16: 앱을 열 때 처음 보이는 탭도 집계(init:1)
      // 2026-11-17: 11/16~17 사이 서버엔 메모 '표시'만 남았던 것을 폰에 있는 내용으로 한 번 다시 올림
      try{if(!localStorage.getItem('naite_notes_up1')){localStorage.setItem('naite_notes_up1','1');S.notes.q=Object.keys(S.notes.n);saveNotes();}}catch(e){}
      flush();pull();pullOther();checkBackup();flushNotes();pullNotes();loadCat().then(function(){if(S)paint();},function(){});
      if(window.NaiteInstallLink)setTimeout(installFromLink,300);else setTimeout(offerInstallOnce,1200);
    }
  };
})();
