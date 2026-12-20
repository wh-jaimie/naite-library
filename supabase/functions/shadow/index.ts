// 나이테 쉐도잉: 달별 비밀번호를 확인하고 잠깐 쓰는 파일 주소를 줌 (Supabase Edge Function) — 2026-12-20
// POST { a:'open', month, pw }      → { ok, files:[{id,kind,book,stage}], content:{파일 이름: 6시간짜리 주소}, close_on }
// POST { a:'get',  month, pw, id }  → { ok, url }  (PDF 하나, 2분짜리 주소)
// 실패: { error: 'pw' | 'closed' | 'none' | 'many' }. 비밀번호 확인·닫힘 판단은 SQL 함수 shadow_check 가 함.
// Verify JWT 는 끔(회원은 로그인 없이 씀). SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 는 Supabase가 자동으로 넣어 줌.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const st = db.storage.from("shadow-files");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let p: { a?: string; month?: string; pw?: string; id?: number };
  try { p = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  const month = String(p.month ?? ""), pw = String(p.pw ?? "").slice(0, 100);
  if (!/^\d{4}-\d{2}$/.test(month) || !pw) return json({ error: "pw" });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim().slice(0, 64) || "unknown";

  const c = await db.rpc("shadow_check", { p_month: month, p_pw: pw, p_ip: ip });
  if (c.error) { console.error(c.error.message); return json({ error: "server" }, 500); }
  if (c.data !== "ok") return json({ error: c.data });

  if (p.a === "get") {
    const f = await db.from("shadow_files").select("path,name").eq("month", month).eq("id", Number(p.id) || 0).neq("kind", "content").maybeSingle();
    if (f.error) return json({ error: "server" }, 500);
    if (!f.data) return json({ error: "file" }, 404);
    const s = await st.createSignedUrl(f.data.path, 120, { download: f.data.name });
    return s.error ? json({ error: "server" }, 500) : json({ ok: true, url: s.data.signedUrl });
  }

  const r = await db.from("shadow_files").select("id,kind,book,stage,path").eq("month", month).order("id");
  const m = await db.from("shadow_months").select("close_on").eq("month", month).maybeSingle();
  if (r.error || m.error) return json({ error: "server" }, 500);
  const cs = r.data.filter((f) => f.kind === "content"), content: Record<string, string> = {};
  if (cs.length) {
    const s = await st.createSignedUrls(cs.map((f) => f.path), 6 * 3600);
    if (s.error) return json({ error: "server" }, 500);
    s.data.forEach((x, i) => { if (x.signedUrl) content[cs[i].book] = x.signedUrl; });
  }
  return json({ ok: true, close_on: m.data?.close_on ?? null, content,
    files: r.data.filter((f) => f.kind !== "content").map(({ id, kind, book, stage }) => ({ id, kind, book, stage })) });
});
