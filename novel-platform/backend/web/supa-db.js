// Firestore 비슷한 인터페이스(doc/collection/onSnapshot)를 Supabase 위에 구현합니다.
// 화면 코드는 그대로 두고, 저장소만 로컬/공유 DB ↔ Supabase로 바꿔 끼우기 위한 어댑터입니다.
// 권한·한도 검사는 모두 DB(schema.sql의 RLS·트리거)가 합니다. 이 파일은 변환만 합니다.
window.createSupaDb = function (sb) {
  const listeners = new Set();
  let timer = null;
  const refresh = () => { clearTimeout(timer); timer = setTimeout(() => listeners.forEach((f) => f()), 150); };
  sb.channel("jp-all").on("postgres_changes", { event: "*", schema: "public" }, refresh).subscribe();
  sb.auth.onAuthStateChange(refresh);

  const num = (x) => (x == null ? x : Number(x));
  const rid = () => "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const one = (x) => (Array.isArray(x) ? x[0] : x);

  // 행 → 앱 문서
  const FROM = {
    works: (r) => ({ title: r.title, author: r.author, authorId: r.author_id, genre: r.genre, ai: r.ai, status: r.status, price: r.price, free: r.free, synopsis: r.synopsis, hue: r.hue, chCount: r.ch_count, upd: num(r.upd), created: num(r.created), labelHistory: r.label_history || [], salesCount: num(r.sales_count), reportCount: num(r.report_count), favCount: num(r.fav_count) }),
    sales: (r) => ({ wid: r.work_id, uid: r.user_id, price: r.price, t: num(r.t) }),
    favs: (r) => ({ wid: r.work_id, uid: r.user_id, t: num(r.t) }),
    reports: (r) => ({ wid: r.work_id, uid: r.user_id, t: num(r.t) }),
    comments: (r) => ({ key: r.key, text: r.text, name: r.name, uid: r.user_id, t: num(r.t), parent: r.parent || undefined, edited: r.edited ? num(r.edited) : undefined }),
    clikes: (r) => ({ cid: r.cid, uid: r.user_id, t: num(r.t) }),
    profiles: (r) => ({ name: r.name }),
    chapters: (r) => ({ n: num(r.n), title: r.title, note: r.note, t: num(r.t), edited: r.edited ? num(r.edited) : undefined, body: (one(r.chapter_bodies) || {}).body ?? "" }),
  };
  const SOURCE = { works: "works_view" };

  function fail(error) {
    const e = new Error(error.message || "error");
    e.code = error.code === "42501" || /row-level/.test(error.message || "") ? "invalid_argument" : "unavailable";
    e.raw = error;
    return e;
  }
  const must = ({ error }) => { if (error) throw fail(error); };

  async function fetchAll(path) {
    const seg = path.split("/");
    if (seg.length === 3 && seg[0] === "works" && seg[2] === "chapters") {
      const { data, error } = await sb.from("chapters").select("*,chapter_bodies(body)").eq("work_id", seg[1]).order("n");
      if (error) throw fail(error);
      return data.map((r) => ({ id: r.id, ...FROM.chapters(r) }));
    }
    if (!FROM[path]) return []; // uploads 등: 서버가 직접 관리하므로 비어 있음
    const { data, error } = await sb.from(SOURCE[path] || path).select("*");
    if (error) throw fail(error);
    return data.map((r) => ({ id: r.id, ...FROM[path](r) }));
  }

  async function write(seg, op, d) {
    const c = seg[0], id = seg[seg.length - 1];
    if (c === "works" && seg.length === 2) {
      if (op === "set") return must(await sb.from("works").insert({ id, author: d.author, title: d.title, genre: d.genre, ai: d.ai, status: d.status, price: d.price, free: d.free, synopsis: d.synopsis, hue: d.hue }));
      if (op === "update") {
        const map = { title: "title", author: "author", genre: "genre", ai: "ai", status: "status", price: "price", free: "free", synopsis: "synopsis", labelHistory: "label_history" }, m = {};
        for (const k in map) if (k in d) m[map[k]] = d[k];
        return Object.keys(m).length ? must(await sb.from("works").update(m).eq("id", id)) : undefined; // chCount·upd는 서버가 관리
      }
      return must(await sb.from("works").delete().eq("id", id));
    }
    if (c === "works" && seg.length === 4 && seg[2] === "chapters") {
      const wid = seg[1];
      if (op === "set") {
        must(await sb.from("chapters").insert({ id, work_id: wid, n: d.n, title: d.title || "", note: d.note || "" }));
        const r = await sb.from("chapter_bodies").insert({ chapter_id: id, body: d.body });
        if (r.error) { await sb.from("chapters").delete().eq("id", id); throw fail(r.error); }
        return;
      }
      if (op === "update") {
        const m = {};
        for (const k of ["title", "note", "edited"]) if (k in d) m[k] = d[k];
        if (Object.keys(m).length) must(await sb.from("chapters").update(m).eq("id", id));
        if ("body" in d) must(await sb.from("chapter_bodies").update({ body: d.body }).eq("chapter_id", id));
        return;
      }
      return must(await sb.from("chapters").delete().eq("id", id));
    }
    if (c === "sales") return op === "set" ? must(await sb.rpc("purchase_work", { p_work: d.wid })) : undefined;
    if (c === "favs") return op === "set" ? must(await sb.from("favs").insert({ id, work_id: d.wid, t: d.t })) : must(await sb.from("favs").delete().eq("id", id));
    if (c === "reports") { const r = await sb.from("reports").insert({ id, work_id: d.wid, t: d.t }); if (r.error && r.error.code !== "23505") throw fail(r.error); return; }
    if (c === "comments") {
      if (op === "set") return must(await sb.from("comments").insert({ id, key: d.key, name: d.name, text: d.text, t: d.t, parent: d.parent || null }));
      if (op === "update") return must(await sb.from("comments").update({ text: d.text, edited: d.edited }).eq("id", id));
      return must(await sb.from("comments").delete().eq("id", id));
    }
    if (c === "clikes") return op === "set" ? must(await sb.from("clikes").insert({ id, cid: d.cid, t: d.t })) : must(await sb.from("clikes").delete().eq("id", id));
    if (c === "profiles") return op === "set" ? must(await sb.from("profiles").upsert({ id, name: d.name })) : undefined;
    // uploads 등은 서버가 자동 기록하므로 아무것도 하지 않음
  }

  const snapOf = (id, data) => ({ id, exists: data !== undefined, data: () => data, metadata: { fromCache: false } });
  function query(path, filters = [], ord = null, lim = 0) {
    const ops = { "==": (a, b) => a === b, "!=": (a, b) => a !== b, "<": (a, b) => a < b, "<=": (a, b) => a <= b, ">": (a, b) => a > b, ">=": (a, b) => a >= b };
    const run = async () => {
      let ds = await fetchAll(path);
      filters.forEach(([f, o, v]) => { ds = ds.filter((d) => ops[o](d[f], v)); });
      if (ord) ds.sort((a, b) => ((a[ord[0]] > b[ord[0]]) - (a[ord[0]] < b[ord[0]])) * (ord[1] === "desc" ? -1 : 1));
      if (lim) ds = ds.slice(0, lim);
      const docs = ds.map(({ id, ...rest }) => snapOf(id, rest));
      return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } };
    };
    return {
      where: (f, o, v) => query(path, [...filters, [f, o, v]], ord, lim),
      orderBy: (f, d) => query(path, filters, [f, d || "asc"], lim),
      limit: (n) => query(path, filters, ord, n),
      get: run,
      onSnapshot(next, err) {
        const f = async () => { try { next(await run()); } catch (e) { err && err(e); } };
        listeners.add(f); f(); return () => listeners.delete(f);
      },
    };
  }
  function doc(path) {
    const seg = path.split("/"), id = seg[seg.length - 1];
    const ref = {
      id, path,
      async get() {
        if (seg[0] === "profiles") {
          const { data } = await sb.from("profiles").select("*").eq("id", id).maybeSingle();
          return snapOf(id, data ? FROM.profiles(data) : undefined);
        }
        const rows = await fetchAll(seg.slice(0, -1).join("/"));
        const r = rows.find((x) => x.id === id);
        if (!r) return snapOf(id, undefined);
        const { id: _, ...rest } = r;
        return snapOf(id, rest);
      },
      async set(d) { await write(seg, "set", d); refresh(); },
      async update(d) { await write(seg, "update", d); refresh(); },
      async delete() { await write(seg, "delete"); refresh(); },
      onSnapshot(next, err) {
        const f = async () => { try { next(await ref.get()); } catch (e) { err && err(e); } };
        listeners.add(f); f(); return () => listeners.delete(f);
      },
      collection: (c) => col(path + "/" + c),
    };
    return ref;
  }
  const col = (path) => ({ ...query(path), path, doc: (id) => doc(path + "/" + (id || rid())), add: async (d) => { const r = doc(path + "/" + rid()); await r.set(d); return r; } });
  return { doc, collection: col };
};
