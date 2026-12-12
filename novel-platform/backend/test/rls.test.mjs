// 스키마 검증: PGlite(WASM 포스트그레스)에 schema.sql을 올리고 권한·한도 규칙을 시험합니다.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
const db = new PGlite();
await db.exec(`
  create schema auth;
  create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role anon nologin; create role authenticated nologin;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`);
await db.exec(readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8"));
const A = "00000000-0000-0000-0000-00000000000a", B = "00000000-0000-0000-0000-00000000000b";
await db.exec(`insert into auth.users values ('${A}'),('${B}')`);

let pass = 0, fail = 0;
const as = async (who, fn) => { // who: uuid | null(anon)
  await db.exec(`reset role; set request.jwt.claim.sub = '${who || ""}'; set role ${who ? "authenticated" : "anon"}`);
  try { return await fn(); } finally { await db.exec("reset role"); }
};
const ok = async (name, fn) => { try { await fn(); pass++; console.log("  ✔", name); } catch (e) { fail++; console.log("  ✘", name, "→", e.message); } };
const mustFail = async (name, fn, re) => { try { await fn(); fail++; console.log("  ✘", name, "(실패해야 하는데 성공함)"); } catch (e) { if (re && !re.test(e.message)) { fail++; console.log("  ✘", name, "→ 다른 오류:", e.message); } else { pass++; console.log("  ✔", name, "(막힘)"); } } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m||"값 불일치"}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
const q = (sql, p) => db.query(sql, p);
const work = (id, o = {}) => q(`insert into works (id,author,title,genre,ai,status,price,free,synopsis,hue) values ($1,'작가','제목','판타지',$2,$3,$4,2,'소개',10)`, [id, o.ai || "pure", o.status || "ongoing", o.price ?? 5000]);
const chap = async (wid, cid, n, body) => { await q(`insert into chapters (id,work_id,n,title,note) values ($1,$2,$3,'','')`, [cid, wid, n]); await q(`insert into chapter_bodies values ($1,$2)`, [cid, body]); };

console.log("작품 등록·한도");
await ok("작가 A가 작품 등록", () => as(A, () => work("w1")));
await mustFail("같은 날 두 번째 작품은 막힘", () => as(A, () => work("w2")), /quota_work_day/);
await mustFail("가격 15,000원 초과는 막힘", () => as(B, () => work("w9", { price: 20000 })), /price/);
await mustFail("로그인 안 한 사람은 등록 불가", () => as(null, () => work("w8")));
await ok("서버가 created/upd를 채움", async () => { const r = await q("select created, upd from works where id='w1'"); if (!(Number(r.rows[0].created) > 0)) throw new Error("created 없음"); });

console.log("회차·본문 길이");
await ok("작가가 회차 5개 등록(처음 올릴 때는 제한 없음)", () => as(A, async () => { for (let i = 1; i <= 5; i++) await chap("w1", "c" + i, i, "본문" + i); }));
await ok("ch_count 자동 집계", async () => eq((await q("select ch_count from works where id='w1'")).rows[0].ch_count, 5));
await mustFail("1화 10,000자 초과는 막힘", () => as(A, async () => { await q(`insert into chapters (id,work_id,n) values ('cbig','w1',6)`); await q(`insert into chapter_bodies values ('cbig',$1)`, ["가".repeat(10001)]); }), /body/);
await ok("정확히 10,000자는 허용", () => as(A, async () => { await q(`insert into chapter_bodies values ('cbig',$1)`, ["가".repeat(10000)]); }));
await q("delete from chapters where id='cbig'");
await mustFail("다른 사람(B)은 내 작품에 회차 추가 불가", () => as(B, () => chap("w1", "cx", 9, "침입")), /not_author|row-level/);

console.log("유료 본문 접근 (결제 벽)");
await ok("비로그인도 목차(메타)는 5개 모두 보임", () => as(null, async () => eq((await q("select count(*)::int c from chapters where work_id='w1'")).rows[0].c, 5)));
await ok("비로그인은 무료 2화 본문만 읽음", () => as(null, async () => eq((await q("select count(*)::int c from chapter_bodies")).rows[0].c, 2)));
await ok("구매 전 B도 2화만", () => as(B, async () => eq((await q("select count(*)::int c from chapter_bodies")).rows[0].c, 2)));
await ok("작가 A는 5화 모두", () => as(A, async () => eq((await q("select count(*)::int c from chapter_bodies")).rows[0].c, 5)));
await mustFail("B가 sales에 직접 insert는 불가", () => as(B, () => q(`insert into sales values ('x','w1','${B}',0,1)`)), /row-level|permission/);
await ok("B가 purchase_work로 구매 → 5화 모두 읽음", () => as(B, async () => { await q("select purchase_work('w1')"); eq((await q("select count(*)::int c from chapter_bodies")).rows[0].c, 5); }));
await ok("판매 가격은 서버 값(5000)으로 기록", async () => eq((await q("select price from sales where work_id='w1'")).rows[0].price, 5000));
await ok("작가는 판매 내역 조회, 다른 구매자 B는 자기 것만", () => as(A, async () => eq((await q("select count(*)::int c from sales")).rows[0].c, 1)));
await ok("작가가 자기 작품을 구매해도 기록 안 됨", () => as(A, async () => { await q("select purchase_work('w1')"); eq((await q("select count(*)::int c from sales")).rows[0].c, 1); }));
await ok("works_view에서 누구나 판매 수만 봄", () => as(null, async () => eq(Number((await q("select sales_count from works_view where id='w1'")).rows[0].sales_count), 1)));
await ok("비로그인은 sales 행 자체를 못 읽음", () => as(null, async () => { try { await q("select * from sales"); throw new Error("읽힘"); } catch (e) { if (e.message === "읽힘") throw e; } }));

console.log("수정·삭제 권한");
await ok("작가 A는 작품 수정 가능", () => as(A, async () => { const r = await q("update works set title='수정' where id='w1' returning id"); eq(r.rows.length, 1); }));
await ok("B의 수정은 0행(막힘)", () => as(B, async () => { const r = await q("update works set title='해킹' where id='w1' returning id"); eq(r.rows.length, 0); }));
await ok("B의 삭제도 0행", () => as(B, async () => eq((await q("delete from works where id='w1' returning id")).rows.length, 0)));
await ok("B가 본문 수정 시도 0행", () => as(B, async () => eq((await q("update chapter_bodies set body='해킹' where chapter_id='c1' returning chapter_id")).rows.length, 0)));
await ok("B가 작품 author_id를 자기로 바꾸는 시도는 0행", () => as(B, async () => { eq((await q(`update works set author_id='${B}' where id='w1' returning id`)).rows.length, 0); }));

console.log("이어 올리는 회차 한도");
await ok("작품 등록 1시간 이후 + 집필 중 → 하루 3회차", async () => {
  await q("update works set created = created - 7200000 where id='w1'");   // 2시간 전에 등록된 것으로
  await q("update chapters set t = t - 7200000 where work_id='w1'");
  await as(A, async () => { await chap("w1", "n1", 6, "a"); await chap("w1", "n2", 7, "b"); await chap("w1", "n3", 8, "c"); });
});
await mustFail("4번째는 막힘", () => as(A, () => chap("w1", "n4", 9, "d")), /quota_chapter_day/);
await ok("my_usage가 3을 반환", () => as(A, async () => eq((await q("select my_usage()->>'ch' as c")).rows[0].c, "3")));

console.log("AI 생성·편집 한도");
await ok("B: gen 작품 등록 가능", () => as(B, () => work("g1", { ai: "gen" })));
await q("update works set created = created - 90000000 where id='g1'"); // 하루 전으로
await ok("B: 다음 날 두 번째 gen 작품", () => as(B, () => work("g2", { ai: "gen" })));
await q("update works set created = created - 90000000 where id='g2'");
await mustFail("B: 7일 안에 세 번째 gen 작품은 막힘", () => as(B, () => work("g3", { ai: "gen" })), /quota_gen_week/);

console.log("댓글·좋아요");
await ok("B 댓글 등록", () => as(B, () => q(`insert into comments (id,key,user_id,name,text,t) values ('cm1','w1-w','${B}','B','안녕',1)`)));
await mustFail("A가 B 명의로 댓글 쓰기는 불가", () => as(A, () => q(`insert into comments (id,key,user_id,name,text,t) values ('cm2','w1-w','${B}','B','사칭',1)`)), /row-level/);
await ok("A는 B의 댓글을 못 지움(0행)", () => as(A, async () => eq((await q("delete from comments where id='cm1' returning id")).rows.length, 0)));
await ok("B는 자기 댓글 수정", () => as(B, async () => eq((await q("update comments set text='수정' where id='cm1' returning id")).rows.length, 1)));
await mustFail("300자 초과 댓글은 막힘", () => as(B, () => q(`insert into comments (id,key,user_id,name,text,t) values ('cm3','w1-w','${B}','B',$1,1)`, ["가".repeat(301)])), /text/);

console.log(`\n${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
