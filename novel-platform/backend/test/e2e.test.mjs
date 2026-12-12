// 화면(web/index.html) + 어댑터(supa-db.js) + 실제 스키마(PGlite)를 한꺼번에 시험합니다.
// 브라우저의 supabase 클라이언트는 얇은 대역(스텁)으로 바꾸고, 모든 요청을 PGlite의 RLS 역할로 실행합니다.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const db = new PGlite();
await db.exec(`create schema auth; create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role anon nologin; create role authenticated nologin; grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
await db.exec(readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8"));
const A = "00000000-0000-0000-0000-00000000000a", B = "00000000-0000-0000-0000-00000000000b";
await db.exec(`insert into auth.users values ('${A}'),('${B}')`);

const T = new Set(["works", "works_view", "chapters", "chapter_bodies", "sales", "comments", "clikes", "reports", "favs", "profiles"]);
let chain = Promise.resolve();
const bridge = (op) => (chain = chain.then(() => run(op)).catch((e) => ({ error: { message: e.message, code: e.code } })));
async function run(op) {
  const uid = op.uid;
  await db.exec(`reset role; set request.jwt.claim.sub = '${uid || ""}'; set role ${uid ? "authenticated" : "anon"}`);
  try {
    if (op.kind === "rpc") {
      const args = Object.values(op.args || {});
      const r = await db.query(`select ${op.name}(${args.map((_, i) => "$" + (i + 1)).join(",")}) as v`, args);
      return { data: r.rows[0].v ?? null, error: null };
    }
    if (!T.has(op.table)) throw new Error("table " + op.table);
    const where = op.eq.length ? " where " + op.eq.map(([c], i) => `${c} = $${i + 1}`).join(" and ") : "";
    const eqv = op.eq.map(([, v]) => v);
    if (op.kind === "select") {
      const emb = /chapter_bodies/.test(op.cols);
      const sel = emb ? `select c.*, (select json_build_object('body', b.body) from chapter_bodies b where b.chapter_id = c.id) as chapter_bodies from chapters c` : `select * from ${op.table}`;
      const w = where.replace(/ (\w+) = /g, emb ? " c.$1 = " : " $1 = ");
      const r = await db.query(`${sel}${w}${op.order ? ` order by ${emb ? "c." : ""}${op.order}` : ""}`, eqv);
      return { data: op.single ? r.rows[0] || null : r.rows, error: null };
    }
    if (op.kind === "insert" || op.kind === "upsert") {
      const cols = Object.keys(op.row), vals = Object.values(op.row);
      await db.query(`insert into ${op.table} (${cols.join(",")}) values (${cols.map((_, i) => "$" + (i + 1)).join(",")})${op.kind === "upsert" ? ` on conflict (id) do update set ${cols.filter((c) => c !== "id").map((c) => `${c}=excluded.${c}`).join(",")}` : ""}`, vals.map((v) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v)));
      return { data: null, error: null };
    }
    if (op.kind === "update") {
      const cols = Object.keys(op.row), vals = Object.values(op.row).map((v) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v));
      const w = op.eq.map(([c], i) => `${c} = $${cols.length + i + 1}`).join(" and ");
      await db.query(`update ${op.table} set ${cols.map((c, i) => `${c} = $${i + 1}`).join(",")} where ${w}`, [...vals, ...eqv]);
      return { data: null, error: null };
    }
    if (op.kind === "delete") { await db.query(`delete from ${op.table}${where}`, eqv); return { data: null, error: null }; }
  } finally { await db.exec("reset role"); }
}

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ✔", m); } else { fail++; console.log("  ✘", m); } };

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
page.on("console", (m) => m.type() === "error" && !/fonts|net::|ERR_/.test(m.text()) && errs.push(m.text()));
await page.exposeFunction("__bridge", bridge);
await page.route(/supabase-js/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
await page.route(/fonts\.g/, (r) => r.abort());
await page.route(/config\.js/, (r) => r.fulfill({ contentType: "text/javascript", body: 'window.JP_CONFIG={SUPABASE_URL:"http://stub",SUPABASE_ANON_KEY:"stub"}' }));
await page.addInitScript(() => {
  window.JP_CONFIG = { SUPABASE_URL: "http://stub", SUPABASE_ANON_KEY: "stub" };
  const users = { "a@x.com": "00000000-0000-0000-0000-00000000000a", "b@x.com": "00000000-0000-0000-0000-00000000000b" };
  let cur = localStorage.getItem("stub_uid") || null, cb = null;
  const send = (o) => window.__bridge({ ...o, uid: cur });
  const builder = (table) => {
    const q = { table, kind: "select", cols: "*", eq: [], order: null, single: false };
    const b = {
      select(c) { q.cols = c || "*"; return b; }, eq(c, v) { q.eq.push([c, v]); return b; }, order(c) { q.order = c; return b; },
      maybeSingle() { q.single = true; return b; },
      insert(r) { q.kind = "insert"; q.row = r; return b; }, upsert(r) { q.kind = "upsert"; q.row = r; return b; },
      update(r) { q.kind = "update"; q.row = r; return b; }, delete() { q.kind = "delete"; return b; },
      then(res, rej) { return send(q).then(res, rej); },
    };
    return b;
  };
  window.supabase = { createClient: () => ({
    from: builder, rpc: (name, args) => send({ kind: "rpc", name, args }),
    channel: () => ({ on() { return this; }, subscribe() {} }),
    auth: {
      getSession: async () => ({ data: { session: cur ? { user: { id: cur } } : null } }),
      onAuthStateChange(f) { cb = f; },
      signInWithOtp: async () => ({ error: null }),
      verifyOtp: async ({ email }) => { cur = users[email]; localStorage.setItem("stub_uid", cur); cb && cb("SIGNED_IN", { user: { id: cur } }); return { data: { user: { id: cur } }, error: null }; },
      signOut: async () => { cur = null; localStorage.removeItem("stub_uid"); cb && cb("SIGNED_OUT", null); },
    },
  }) };
});
const U = "file://" + new URL("../web/index.html", import.meta.url).pathname;
const login = async (email, name) => {
  await page.click("#menu"); await page.click("#who"); await page.waitForTimeout(200);
  if (await page.locator("[data-a=out]").count()) { await page.click("[data-a=out]"); await page.click("#menu"); await page.click("#who"); }
  await page.fill("#tx", email); await page.click("[data-y]");
  await page.fill("#tx", "123456"); await page.click("[data-y]");
  if (await page.locator("#nm").count()) { await page.fill("#nm", name); await page.click("[data-y]"); }
  await page.waitForTimeout(300);
};

console.log("접속·로그인");
await page.goto(U); await page.waitForTimeout(600);
ok((await page.textContent("#nt")).includes("서버 연결됨"), "서버 연결 표시");
ok((await page.locator(".item").count()) === 6, "비로그인도 예시 작품 목록이 보임");
await login("a@x.com", "작가에이");
ok((await page.textContent("#who")).includes("작가에이"), "A 로그인·닉네임 저장");
ok((await db.query("select name from profiles where id=$1", [A])).rows[0]?.name === "작가에이", "profiles 테이블에 닉네임이 저장됨");

console.log("긴 글 등록 (자동 분할 → 서버 저장)");
await page.goto(U + "#write"); await page.waitForSelector("#f-title");
await page.fill("#f-title", "긴 소설"); await page.fill("#f-author", "작가에이"); await page.fill("#f-syn", "소개"); await page.click("#next");
await page.click(".opt >> nth=0"); await page.click("#next"); await page.click("#next");
const para = "가나다라마바사 아자차카타파하. ".repeat(20) + "\n\n";
const big = para.repeat(Math.ceil(25000 / para.length)).slice(0, 25000);
await page.evaluate((t) => { const e = document.querySelector("#cb"); e.value = t; e.setSelectionRange(t.length, t.length); e.dispatchEvent(new Event("input", { bubbles: true })); }, big);
await page.click("#next"); await page.waitForURL(/#work-w/); await page.waitForTimeout(900);
const w1 = (await db.query("select id, ch_count, author_id from works")).rows[0];
ok(w1 && w1.ch_count === 3 && w1.author_id === A, "작품 1개·회차 3개가 DB에 저장, 작가=A, ch_count는 서버가 집계");
const lens = (await db.query("select length(b.body) l from chapter_bodies b join chapters c on c.id=b.chapter_id order by c.n")).rows.map((r) => r.l);
ok(lens.length === 3 && lens.every((l) => l <= 10000), `회차별 글자 수 ${lens.join("/")} (모두 10,000자 이하)`);
ok((await page.locator(".ch").count()) === 3, "작품 화면에 목차 3개");

console.log("서버가 지키는 한도");
await page.goto(U + "#write"); await page.waitForSelector("#f-title"); await page.evaluate(() => localStorage.removeItem("js_draft")); await page.reload(); await page.waitForSelector("#f-title");
await page.fill("#f-title", "두 번째"); await page.fill("#f-author", "작가에이"); await page.fill("#f-syn", "소개"); await page.click("#next");
await page.click(".opt >> nth=0"); await page.click("#next"); await page.click("#next");
await page.fill("#cb", "본문"); await page.click("#next"); await page.waitForTimeout(800);
ok(/하루 1작품/.test(await page.textContent(".toast").catch(() => "")), "같은 날 두 번째 작품은 서버 메시지로 거절됨");
ok((await db.query("select count(*)::int c from works")).rows[0].c === 1, "DB에는 여전히 작품 1개");

console.log("독자 B: 결제 벽·댓글");
await login("b@x.com", "독자비");
await page.goto(U + "#home"); await page.waitForTimeout(500);
await page.click("text=긴 소설"); await page.waitForTimeout(600);
const lockedBefore = await page.locator('.ch[data-ok="0"]').count();
ok(lockedBefore >= 1, `구매 전 잠긴 회차 ${lockedBefore}개 표시`);
const bodiesB = await (async () => { await db.exec(`reset role; set request.jwt.claim.sub='${B}'; set role authenticated`); const r = (await db.query("select count(*)::int c from chapter_bodies")).rows[0].c; await db.exec("reset role"); return r; })();
ok(bodiesB === 2, "B는 DB 수준에서도 무료 2화 본문만 읽을 수 있음");
await page.click("#buy"); await page.click("[data-y]"); await page.waitForTimeout(900);
ok((await db.query("select count(*)::int c from sales where user_id=$1", [B])).rows[0].c === 1, "구매가 서버 RPC로 기록됨");
await page.click(".ch >> nth=2"); await page.waitForSelector(".reader"); await page.waitForTimeout(500);
ok((await page.locator(".reader .text").innerText()).length > 1000, "구매 후 3화 본문 열림");
await page.fill("#ci", "잘 읽었어요"); await page.click("#cs"); await page.waitForTimeout(800);
ok((await db.query("select name from comments where user_id=$1", [B])).rows[0]?.name === "독자비", "댓글이 B 명의로 저장");
await page.click("[data-like]"); await page.waitForTimeout(600);
ok((await db.query("select count(*)::int c from clikes where user_id=$1", [B])).rows[0].c === 1, "좋아요 저장");

console.log("작가 A: 수정");
await login("a@x.com", "작가에이");
await page.goto(U + "#work-" + w1.id); await page.waitForTimeout(700);
ok((await page.locator("text=작품 정보 수정").count()) === 1, "작가에게만 '작품 정보 수정' 표시");
await page.click("text=작품 정보 수정"); await page.waitForSelector("#f-title"); await page.fill("#f-title", "고친 제목"); await page.click("#go"); await page.waitForTimeout(800);
ok((await db.query("select title from works where id=$1", [w1.id])).rows[0].title === "고친 제목", "작품 제목 수정이 DB에 반영");
await page.click("[data-stop] >> nth=0"); await page.waitForSelector("#cb"); await page.waitForTimeout(400);
await page.evaluate(() => { const e = document.querySelector("#cb"); e.value = e.value + "추가문장. ".repeat(80); e.setSelectionRange(3, 3); e.dispatchEvent(new Event("input", { bubbles: true })); });
await page.click("#go"); await page.waitForTimeout(1000);
const after = (await db.query("select ch_count from works where id=$1", [w1.id])).rows[0].ch_count;
ok(after === 4, `1화가 10,000자를 넘자 새 회차가 생겨 총 ${after}화`);

console.log("\n화면 오류:", errs.length ? errs : "없음");
console.log(`${pass} 통과, ${fail} 실패`);
await browser.close();
process.exit(fail || errs.length ? 1 : 0);
