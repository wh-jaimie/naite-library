// 나이테 회원 기록 PWA 서비스워커(record/)
// 홈 화면 앱이 예전 화면·스크립트를 계속 쓰지 않도록, 우리 사이트 파일(같은 출처 GET)은
// 매번 서버에 바뀌었는지 확인하고 가져옴(cache:'no-cache' → 안 바뀌었으면 304로 가볍게 끝남).
// 표지 이미지·Supabase·글꼴 같은 다른 사이트 요청은 건드리지 않음. 오프라인 캐시는 두지 않음.
var OFF='<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>나이테 스터디</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#EFF1EA;color:#23291F;font:15.5px/1.6 -apple-system,\'Noto Sans KR\',sans-serif;text-align:center"><div style="padding:24px"><svg width="72" height="72" viewBox="0 0 72 72" fill="none" stroke="#245648" stroke-width="3"><circle cx="36" cy="36" r="31"/><circle cx="36" cy="36" r="20" opacity=".7"/><circle cx="36" cy="36" r="9" opacity=".45"/></svg><h1 style="margin:16px 0 4px;font-size:20px">인터넷에 연결되어 있지 않습니다</h1><p style="margin:0 0 20px;color:#545C4B">연결을 확인한 뒤 다시 눌러 주세요.<br>읽기 기록은 그대로 있습니다.</p><button onclick="location.reload()" style="min-height:48px;padding:0 28px;border:0;border-radius:999px;background:#245648;color:#fff;font:inherit;font-weight:700">다시 불러오기</button></div></body></html>';
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function(e){
  var req=e.request;
  if(req.method!=='GET')return;
  var url=new URL(req.url);
  if(url.origin!==self.location.origin)return;
  // 페이지 이동(navigate) 요청은 옵션을 붙여 다시 만들 수 없어 주소로 새로 요청(리디렉트는 브라우저가 처리)
  var p=req.mode==='navigate'
    ?fetch(req.url,{cache:'no-cache',credentials:'same-origin',redirect:'manual'})
    :fetch(req,{cache:'no-cache'});
  // 인터넷이 끊긴 채 앱을 열면 브라우저 오류 화면 대신 안내(2026-12-24)
  e.respondWith(p.catch(function(){return fetch(req);}).catch(function(x){if(req.mode!=='navigate')throw x;return new Response(OFF,{status:503,headers:{'content-type':'text/html; charset=utf-8'}});}));
});

// 푸시 알림(2026-11-08): 관리자가 보낸 알림을 띄우고, 누르면 그 화면을 엶(이미 열린 앱 창이 있으면 그 창으로)
self.addEventListener('push', function(e){
  var d={};try{d=e.data?e.data.json():{};}catch(x){d={title:'나이테 스터디',body:e.data?e.data.text():''};}
  e.waitUntil(self.registration.showNotification(d.title||'나이테 스터디',{
    body:d.body||'',icon:'/naite-library/icon-192.png',badge:'/naite-library/icon-192.png',
    tag:d.tag||'naite',data:{url:d.url||'/naite-library/record/app.html'}
  }));
});
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var u0=new URL((e.notification.data&&e.notification.data.url)||'/naite-library/record/app.html',self.location.origin);if(!u0.searchParams.has('src'))u0.searchParams.set('src','push');var url=u0.href; // 알림으로 들어온 방문을 page_view에서 구분(2026-12-22)
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(cs){
    for(var i=0;i<cs.length;i++){var c=cs[i];if(c.url.indexOf('/naite-library/record/')>=0&&'focus' in c){return c.navigate(url).then(function(w){return (w||c).focus();}).catch(function(){return c.focus();});}}
    return self.clients.openWindow(url);
  }));
});
