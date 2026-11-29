using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 화면 좌표로 그리는 오버레이: 국기+나라 이름+병력, 수도, 전선 병력 꼬리표(우리 파랑·적 빨강),
/// 공격받을 때 화면 가장자리의 붉은 효과, 화면 밖 위협을 가리키는 빨간 화살표.
/// </summary>
public partial class Overlay : Control
{
    public World World;
    public Func<Vector2, Vector2> ToScreen;   // 지도 좌표 → 화면 좌표
    public Func<float> Zoom;
    public readonly List<(Vector2 pos, int pixel)> ArrowHits = new();
    /// <summary>건설 도구: -1 없음, 0~4 건물(BType), 5 철도</summary>
    public int BuildMode = -1;
    public int HoverP = -1;
    public const int RailMode = 20, DemolishMode = 21, WarshipMode = 22, ArmorMode = 23, SettleMode = 24, ParaMode = 25, MissileMode = 26;   // 0~11은 건물(BType)
    public Armor SelAR;   // 고른 기갑 사단
    public Warship SelWS;   // 고른 내 전함 (바다를 누르면 그쪽으로 간다)
    int flashP = -1; double flashT;
    /// <summary>제안 카드의 핀을 누르면 그 나라 수도에 금색 원이 퍼진다</summary>
    public void Flash(int p) { flashP = p; flashT = Time.GetTicksMsec(); }

    static readonly Color Gold = new(1f, .82f, .4f), Ink = new(.96f, .95f, .92f), Shadow = new(.04f, .05f, .06f, .85f);
    static readonly Color Blue = new(.18f, .44f, .86f), Red = new(.82f, .23f, .17f);
    float vignette;

    public override void _Process(double delta)
    {
        bool hit = World != null && World.Player >= 0 && World.Attacks.Exists(a => a.To == World.Player);
        vignette = Mathf.MoveToward(vignette, hit ? 1 : 0, (float)delta * 2);
        QueueRedraw();
    }

    void Text(string s, Vector2 center, int size, Color col, Font font = null)
    {
        font ??= Ui.Body;
        var w = font.GetStringSize(s, HorizontalAlignment.Left, -1, size).X;
        var pos = center + new Vector2(-w / 2, size * .35f);
        DrawStringOutline(font, pos, s, HorizontalAlignment.Left, -1, size, 4, Shadow);
        DrawString(font, pos, s, HorizontalAlignment.Left, -1, size, col);
    }
    Vector2 Px(int p) => ToScreen(new Vector2(p % World.W + .5f, p / World.W + .5f));

    // 지역 점령·항복: 그 지역 테두리가 두 번 번쩍이며 사라진다 (얻으면 초록·금색, 잃으면 빨강)
    readonly List<(int[] edge, Color c, double t)> regFlash = new();
    public void FlashRegion(int r, Color c)
    {
        var w = World; if (w == null || r < 0) return; var l = new List<int>();
        foreach (int p in w.RegPix[r]) { int u = w.U(p), d = w.D(p); if (w.Reg[w.L(p)] != r || w.Reg[w.R(p)] != r || (u >= 0 && w.Reg[u] != r) || (d >= 0 && w.Reg[d] != r)) l.Add(p); }
        regFlash.Add((l.ToArray(), c, Time.GetTicksMsec()));
    }
    // 붕괴 직전 지역: 위험이 끝날 때까지 빨간 테두리가 계속 천천히 깜빡인다 (World.DangerUntil)
    readonly Dictionary<int, int[]> dangerEdge = new();
    void DrawDanger(float z, Vector2 vs)
    {
        var w = World; if (w == null) return; double now = Time.GetTicksMsec();
        foreach (var r in dangerEdge.Keys.ToList()) if (!w.DangerUntil.TryGetValue(r, out var u) || u <= w.Day) dangerEdge.Remove(r);
        foreach (var kv in w.DangerUntil)
        {
            if (kv.Value <= w.Day) continue;
            if (!dangerEdge.TryGetValue(kv.Key, out var edge)) { var l = new List<int>(); foreach (int p in w.RegPix[kv.Key]) { int up = w.U(p), dn = w.D(p); if (w.Reg[w.L(p)] != kv.Key || w.Reg[w.R(p)] != kv.Key || (up >= 0 && w.Reg[up] != kv.Key) || (dn >= 0 && w.Reg[dn] != kv.Key)) l.Add(p); } dangerEdge[kv.Key] = edge = l.ToArray(); }
            float a = .35f + .45f * (.5f + .5f * MathF.Sin((float)(now / 1000 * Math.PI * 1.6))), s = Math.Max(2f, z * 1.2f);
            var col = new Color(1f, .35f, .3f, a);
            foreach (int p in edge) { var q = Px(p); if (q.X < -s || q.Y < -s || q.X > vs.X + s || q.Y > vs.Y + s) continue; DrawRect(new Rect2(q - new Vector2(s / 2, s / 2), new Vector2(s, s)), col); }
        }
    }
    // 우리 지역 불만을 지역 가운데에 작게: 확대했을 때(배율 2.5 이상)만, 불만 25 이상인 곳. 색은 노랑 → 주황 → 빨강
    void DrawUnrestTags(World w, float z, Vector2 vs)
    {
        // 마우스를 올린 우리 지역 하나만: 지역 가운데에 "불만 n / 100" (전부 띄우면 지도가 지저분했다)
        if (w.RegUnrest == null || w.Player < 0) return;
        int r = w.RegionAt(HoverP); if (r < 0 || w.RegCtrl[r] != w.Player) return;
        float u = w.RegUnrest[r]; var c = Px(w.Regions[r].C);
        var col = u >= 90 ? new Color(1f, .4f, .35f) : u >= 60 ? new Color(1f, .65f, .3f) : u >= 25 ? new Color(.95f, .85f, .45f) : new Color(.62f, .88f, .73f);
        string s = Loc.T("hover.unrest_tag", (int)u); var sz = new Vector2(s.Length * 7 + 16, 20);
        DrawRect(new Rect2(c - sz / 2, sz), new Color(.06f, .07f, .09f, .85f)); Text(s, c, 12, col);
    }
    void DrawRegionFlash(float z, Vector2 vs)
    {
        DrawDanger(z, vs);
        double now = Time.GetTicksMsec(); regFlash.RemoveAll(f => now - f.t > 1400);
        float s = Math.Max(2f, z * 1.2f);
        foreach (var (edge, c, t) in regFlash)
        {
            float u = (float)((now - t) / 1400), a = (1 - u) * (.55f + .45f * MathF.Abs(MathF.Sin(u * MathF.PI * 2)));   // 두 번 깜빡이며 옅어진다
            var col = new Color(c, a);
            foreach (int p in edge) { var q = Px(p); if (q.X < -s || q.Y < -s || q.X > vs.X + s || q.Y > vs.Y + s) continue; DrawRect(new Rect2(q - new Vector2(s / 2, s / 2), new Vector2(s, s)), col); }
        }
    }
    // 마우스를 올린 지역: 경계선을 하얗게, 안쪽은 아주 옅게 밝힌다 (지역이 바뀔 때만 경계 픽셀을 다시 모은다)
    int hovReg = -1, hovOwn = -2; ulong hovT; int[] hovEdge = Array.Empty<int>();
    void DrawHoverRegion(World w, float z, Vector2 vs)
    {
        // 마우스 아래 땅의 주인이 가진 부분만 테두리 (같은 지역이라도 다른 나라가 먹은 곳은 빼고). 땅 주인이 바뀌니 0.5초마다 다시 모은다
        int r = HoverP >= 0 ? w.RegionAt(HoverP) : -1, o = HoverP >= 0 ? w.Owner[HoverP] : -2;
        ulong now = Time.GetTicksMsec();
        if (r != hovReg || o != hovOwn || now - hovT > 500)
        {
            hovReg = r; hovOwn = o; hovT = now; var l = new List<int>();
            bool In(int q) => q >= 0 && w.Reg[q] == r && w.Owner[q] == o;
            if (r >= 0) foreach (int p in w.RegPix[r]) { if (w.Owner[p] != o) continue; if (!In(w.L(p)) || !In(w.R(p)) || !In(w.U(p)) || !In(w.D(p))) l.Add(p); }
            hovEdge = l.ToArray();
        }
        if (r < 0 || hovEdge.Length == 0) return;
        float s = Math.Max(1.5f, z); var col = new Color(1, 1, 1, .85f);
        foreach (int p in hovEdge) { var c = Px(p); if (c.X < -s || c.Y < -s || c.X > vs.X + s || c.Y > vs.Y + s) continue; DrawRect(new Rect2(c - new Vector2(s / 2, s / 2), new Vector2(s, s)), col); }
    }

    public override void _Draw()
    {
        if (World == null || World.Player < 0 || ToScreen == null) return;
        var w = World; float z = Zoom(); var vs = Size; halfMap = w.W * z / 2;
        bool On(Vector2 p, float m) => p.X > -m && p.Y > -m && p.X < vs.X + m && p.Y < vs.Y + m;
        DrawHoverRegion(w, z, vs); DrawRegionFlash(z, vs); DrawUnrestTags(w, z, vs);
        // 활주로 위를 비행기 두 대가 빙빙 돈다 (전쟁 중이면 더 넓게)
        {
            double at = Time.GetTicksMsec() / 1000.0; var pl = Sprites.Get("plane");
            foreach (var b in w.Buildings)
            {
                if (b.T != BType.Airfield || b.Prog < 1 || w.Owner[b.P] < 0) continue; var c = Px(b.P); if (!On(c, 60)) continue;
                bool war = w.Attacks.Exists(x => x.From == w.Owner[b.P] || x.To == w.Owner[b.P]); float rr = (war ? 26 : 16) * Math.Clamp(z / 3, .6f, 1.6f);
                for (int k = 0; k < 2; k++) { float ang = (float)(at * .9 + k * Math.PI + b.P % 7); var pp = c + new Vector2(MathF.Cos(ang), MathF.Sin(ang) * .6f) * rr; DrawTextureRect(pl, new Rect2(pp - new Vector2(7, 5), new Vector2(14, 10)), false, new Color(1, 1, 1, .9f)); }
            }
        }
        DrawNetwork(w, z, vs);
        // 우리가 첩보 작전 중인 나라: 수도 옆에 보라색 점이 깜빡인다 (작전마다 하나씩 옆으로)
        {
            double spyT = Time.GetTicksMsec(); var cnt = new Dictionary<int, int>();
            foreach (var op in w.SpyOps)
            {
                if (op.O != w.Player || !w.N[op.T].Alive) continue; int k = cnt.GetValueOrDefault(op.T); cnt[op.T] = k + 1;
                var c = Px(w.N[op.T].Cap) + new Vector2(14 + k * 9, -14); if (!On(c, 10)) continue;
                float a = .35f + .65f * (.5f + .5f * MathF.Sin((float)(spyT / 180 + k)));
                DrawCircle(c, 4.5f, new Color(.04f, .05f, .07f, .8f)); DrawCircle(c, 3.2f, new Color(.84f, .77f, 1f, a));
            }
        }

        // 수도
        foreach (var n in w.N)
        {
            if (!n.Alive) continue; bool me = n.Id == w.Player; if (!me && z < 1.6f) continue;
            var sp = Px(n.Cap); if (!On(sp, 30 * z)) continue;
            if (z >= 1.6f) { Spr(Sprites.Get("capital"), sp, z, 1.3f); continue; }
            DrawCircle(sp, me ? 5 : 3.5f, me ? Gold : Ink); DrawArc(sp, me ? 5 : 3.5f, 0, Mathf.Tau, 16, Shadow, 1.5f);
        }

        // 국기 + 나라 이름 + 병력
        foreach (var n in w.N)
        {
            if (!n.Alive || n.Px <= 0) continue; bool me = n.Id == w.Player;
            // 관계별 이름 색: 동맹·연합 연두, 불가침 하늘색, 보호국 보라, 전쟁 중 붉은색. 이런 나라는 작아도 이름을 남긴다
            var rc = me ? (Color?)null : RelCol(w, n.Id);
            if (!me && rc == null && n.Px < 30 * w.K) continue;
            float size = Math.Min(30, MathF.Sqrt(n.Px) * z * .16f); if (me) size = Math.Max(size, 13); else if (rc != null) size = Math.Max(size, 11); if (size < 10) continue;
            var sp = ToScreen(new Vector2(n.Sx / (float)n.Px + .5f, n.Sy / (float)n.Px + .5f));
            if (!On(sp, 200)) continue;
            string name = n.Name; int fs = (int)size;
            float tw = Ui.Body.GetStringSize(name, HorizontalAlignment.Left, -1, fs).X, fh = size * .85f, fw = fh * 1.5f, gap = size * .3f;
            float x0 = sp.X - (tw + fw + gap) / 2, y = sp.Y - size * .35f;
            var fr = new Rect2(x0, y - fh / 2, fw, fh);
            DrawRect(fr.Grow(1), Shadow); DrawTextureRect(Ui.Flag(n.Info), fr, false);
            Text(name, new Vector2(x0 + fw + gap + tw / 2, y), fs, me ? Gold : rc ?? Ink);
            Text(Loc.T("map.troops", n.Troops.ToString("N0")), sp + new Vector2(0, size * .6f), (int)Math.Max(10, size * .62f), me ? new Color(1, .89f, .63f) : new Color(.84f, .87f, .89f), Ui.Mono);
        }

        // 전선 병력 꼬리표: 우리 파랑, 적 빨강
        foreach (var at in w.Attacks)
        {
            if (at.Fp < 0 || (at.From != w.Player && at.To != w.Player)) continue;
            var sp = Px(at.Fp); if (!On(sp, 60)) continue;
            // 전선 양쪽: 우리(파랑) | 상대(빨강). 상대가 이 전선에서 반격 중이면 그 병력, 아니면 상대 나라 전체 병력
            bool ours = at.From == w.Player; int foe = ours ? at.To : at.From;
            var back = foe >= 0 ? w.Attacks.Find(x => x.From == (ours ? foe : w.Player) && x.To == (ours ? w.Player : foe)) : null;
            float mine = ours ? at.Pool : back != null ? back.Pool : w.N[w.Player].Troops;
            var parts = new List<(string t, Color c)> { ($"{(ours || back != null ? "▲" : Loc.T("front.defend"))} {mine:N0}", Blue) };
            if (foe >= 0)
            {
                float theirs = ours ? (back != null ? back.Pool : w.N[foe].Troops) : at.Pool;
                parts.Add(($"{w.N[foe].Short} {(ours && back == null ? Loc.T("front.defend") : "▼")} {theirs:N0}", Red));
            }
            int fs = 13; var ws = parts.Select(q => Ui.Mono.GetStringSize(q.t, HorizontalAlignment.Left, -1, fs).X + 14).ToList();
            float x = sp.X - ws.Sum() / 2;
            for (int i = 0; i < parts.Count; i++)
            {
                var rect = new Rect2(x, sp.Y - 30, ws[i], 22);
                DrawRect(rect, parts[i].c); DrawRect(rect, new Color(1, 1, 1, .85f), false, 1.5f);
                DrawString(Ui.Mono, new Vector2(rect.Position.X + 7, rect.Position.Y + 16), parts[i].t, HorizontalAlignment.Left, -1, fs, Colors.White);
                x += ws[i];
            }
            DrawColoredPolygon(new[] { new Vector2(sp.X - 5, sp.Y - 8), new Vector2(sp.X + 5, sp.Y - 8), new Vector2(sp.X, sp.Y - 2) }, ours ? Blue : Red);
        }

        // 방향 공격: 전선에서 목표까지 점선 화살표와 목표 원. 우리는 파랑, 우리 땅을 노리는 적은 빨강 + "노리는 곳"
        double tnow = Time.GetTicksMsec();
        foreach (var at in w.Attacks)
        {
            if (at.Aim < 0 || at.Fp < 0 || (at.From != w.Player && at.To != w.Player)) continue;
            bool ours = at.From == w.Player; var col = ours ? new Color(.5f, .69f, 1f) : new Color(1, .47f, .43f);
            var A = Px(at.Aim); var F = Px(at.Fp); if (!On(A, 200) && !On(F, 200)) continue;
            DrawDashedLine(F, A, new Color(col, .85f), 2, 7);
            float ang = (A - F).Angle(), hl = 10;
            DrawColoredPolygon(new[] { A, A - Vector2.FromAngle(ang - .45f) * hl, A - Vector2.FromAngle(ang + .45f) * hl }, col);
            float rr = 8 + 2 * MathF.Sin((float)tnow / 200); DrawArc(A, rr, 0, Mathf.Tau, 24, col, 2);
            if (!ours) Text(Loc.T("aim.enemy", w.N[at.From].Short), A + new Vector2(0, -rr - 10), 11, new Color("#ff9d93"));
        }
        // 제안을 보낸 나라 수도 위에 통통 뛰는 핀, 핀 버튼을 누르면 그 자리에 퍼지는 원
        foreach (var pr in w.Proposals)
        {
            var n = w.N[pr.From]; if (!n.Alive) continue; var sp = Px(n.Cap); if (!On(sp, 60)) continue;
            float sc = Math.Max(2, 5 / z), bob = MathF.Sin((float)tnow / 250) * 3;
            Spr(Sprites.Get("pin"), sp + new Vector2(0, -8 * z * sc / 2 - 6 + bob), z, sc);
        }
        if (flashP >= 0) { float k = (float)((tnow - flashT) / 1500); if (k > 1) flashP = -1; else DrawArc(Px(flashP), 10 + k * 60, 0, Mathf.Tau, 40, new Color(1, .82f, .4f, 1 - k), 3); }

        // 공격받을 때: 화면 가장자리가 붉게 맥동
        if (vignette > .01f)
        {
            float pulse = .75f + .25f * MathF.Sin(Time.GetTicksMsec() / 260f);
            int bands = 14; float depth = Math.Min(vs.X, vs.Y) * .16f;
            for (int i = 0; i < bands; i++)
            {
                float t = i / (float)bands, d = depth * (1 - t) / bands * bands, a = .045f * vignette * pulse;
                var c = new Color(.86f, .12f, .08f, a);
                float inset = depth * t;
                DrawRect(new Rect2(0, 0, vs.X, depth - inset), c);
                DrawRect(new Rect2(0, vs.Y - (depth - inset), vs.X, depth - inset), c);
                DrawRect(new Rect2(0, 0, depth - inset, vs.Y), c);
                DrawRect(new Rect2(vs.X - (depth - inset), 0, depth - inset, vs.Y), c);
            }
        }

        // 화면 밖 위협: 가장자리 빨간 화살표 (클릭하면 그곳으로 이동)
        ArrowHits.Clear();
        foreach (var at in w.Attacks)
        {
            if (at.To != w.Player || at.Fp < 0) continue;
            var p = Px(at.Fp); if (On(p, -30)) continue;
            var c = vs / 2; var d = p - c; float m = 40;
            float k = Math.Min((vs.X / 2 - m) / Math.Max(1e-3f, Math.Abs(d.X)), (vs.Y / 2 - m) / Math.Max(1e-3f, Math.Abs(d.Y)));
            var a = c + d * k; float ang = d.Angle(), pulse = 1 + .15f * MathF.Sin(Time.GetTicksMsec() / 180f);
            Vector2 R(Vector2 v) => a + v.Rotated(ang) * pulse;
            var tri = new[] { R(new Vector2(16, 0)), R(new Vector2(-10, -11)), R(new Vector2(-5, 0)), R(new Vector2(-10, 11)) };
            DrawColoredPolygon(tri, new Color(.88f, .22f, .17f));
            DrawPolyline(new[] { tri[0], tri[1], tri[2], tri[3], tri[0] }, Colors.White, 1.5f);
            var tp = a - Vector2.FromAngle(ang) * 30;
            Text($"{w.N[at.From].Short} {at.Pool:N0}", tp, 12, new Color(1, .7f, .66f), Ui.Mono);
            ArrowHits.Add((a, at.Fp));
        }

        // 돈 팝업: 위로 떠오르며 사라진다
        double now = Time.GetTicksMsec();
        w.Floaters.RemoveAll(f => now - f.T > 1300);
        foreach (var f in w.Floaters)
        {
            float k = (float)((now - f.T) / 1300); var sp = Px(f.P); if (!On(sp, 40)) continue;
            var col = new Color(f.Col, 1 - k * k);
            Text(f.Txt, sp + new Vector2(0, -14 - k * 22), 13, col, Ui.Mono);
        }
    }

    // ---------- 교통망·건물·기차·건설 미리보기 ----------
    void Spr(Texture2D t, Vector2 c, float z, float sc = 1, float alpha = 1)
    {
        float k = t.HasMeta("k") ? (float)t.GetMeta("k") : 1;   // 촘촘하게 그린 그림은 예전 크기로 줄인다
        var size = t.GetSize() * z * sc * k; size = new Vector2(Mathf.Round(size.X), Mathf.Round(size.Y));
        DrawTextureRect(t, new Rect2((c - size / 2).Round(), size), false, new Color(1, 1, 1, alpha));
    }
    Vector2 At(Vector2 mp) => ToScreen(mp + new Vector2(.5f, .5f));
    /// <summary>길(점선): 지도 픽셀 단위 대시와 틈으로 경로를 따라 짧은 선을 긋는다.</summary>
    // 지도는 좌우로 이어져서, 날짜변경선을 넘는 길의 이웃한 두 점이 화면 양 끝으로 갈 수 있다.
    // 지도 폭의 절반보다 크게 튀는 구간은 긋지 않고 거기서 선을 끊는다 (화면을 가로지르는 줄이 생기지 않게)
    float halfMap = float.MaxValue;
    bool Jump(Vector2 a, Vector2 b) => Math.Abs(a.X - b.X) > halfMap;
    void Dashes(int[] pts, int n, int dash, int gap, Color c, float width)
    {
        for (int i = 0; i < n - 1; i += dash + gap)
        {
            int j = Math.Min(i + dash, n - 1); Vector2 a = Px(pts[i]), b = Px(pts[j]);
            if (!Jump(a, b)) DrawLine(a, b, c, width);
        }
    }
    /// <summary>DrawPolyline 대신: 이음매에서 튀는 곳마다 선을 나눠 긋는다</summary>
    void DrawPath(Vector2[] pts, Color c, float width, bool aa = false)
    {
        int s = 0;
        for (int i = 1; i <= pts.Length; i++)
            if (i == pts.Length || Jump(pts[i - 1], pts[i]))
            {
                if (i - s >= 2) DrawPolyline(pts[s..i], c, width, aa);
                s = i;
            }
    }
    Vector2[] Path(int[] pts, int n, int st)
    {
        var l = new List<Vector2>();
        for (int i = 0; i < n; i += st) l.Add(Px(pts[i]));
        l.Add(Px(pts[n - 1]));
        return l.ToArray();
    }
    void DashedCircle(Vector2 c, float r, Color col, float width)
    {
        // 화면에서 대시 하나가 약 10px이 되도록 (큰 원이 빗금처럼 보이지 않게)
        int segs = Math.Max(16, (int)(Mathf.Tau * r / 16)); if (segs % 2 == 1) segs++; float step = Mathf.Tau / segs;
        for (int i = 0; i < segs; i += 2) DrawArc(c, r, i * step, (i + 1) * step, 4, col, width);
    }
    void Label(string s, Vector2 c, Color col) => Text(s, c, 12, col);

    void DrawNetwork(World w, float z, Vector2 vs)
    {
        bool On(Vector2 p, float m) => p.X > -m && p.Y > -m && p.X < vs.X + m && p.Y < vs.Y + m;
        double now = Time.GetTicksMsec();
        int st = Math.Max(1, (int)(w.RS / 2));
        // 길과 철도 (공사 중인 철도는 길 위로 차례로 깔린다)
        if (z >= .9f)
        {
            int dash = Math.Max(2, (int)Math.Ceiling(2.2f / Math.Min(1, z * .5f))), gap = Math.Max(1, dash * 2 / 3);
            var road = new Color(.886f, .808f, .627f);
            foreach (var e in w.Edges)
            {
                int len = e.Pts.Length; if (e.Dead || len < 2) continue;
                // 화면 밖이면 그리지 않는다: 길 가운데 점에서 가장 먼 점까지를 반경으로
                if (e.Mid < 0) { e.Mid = e.Pts[len / 2]; float r2 = 0; foreach (int q in e.Pts) r2 = Math.Max(r2, w.WrapDist2(q, e.Mid)); e.Rad = MathF.Sqrt(r2); }
                if (!On(Px(e.Mid), e.Rad * z + 12)) continue;
                float a = e.Ok ? 1 : .35f, rw = Math.Max(1, z * .6f);
                // 멀리 축소했을 때: 흙길은 생략, 철도는 선 한 줄만 (침목·레일 생략)
                if (z < 2.5f)
                {
                    if (e.Rail && e.Build >= 1 && e.Rb >= 1) DrawPath(Path(e.Pts, len, st * 2), new Color(.35f, .38f, .42f, a), Math.Max(1.5f, z * 1.1f), false);
                    else if (z >= 1.6f && e.Rb >= 1) DrawPath(Path(e.Pts, len, st * 2), new Color(road, .45f * a), 1, false);
                    continue;
                }
                if (e.Rb < 1)
                {
                    int n = Math.Max(2, (int)(len * e.Rb));
                    Dashes(e.Pts, n, dash, gap, new Color(road, .85f * a), rw);
                    DrawCircle(Px(e.Pts[n - 1]), Math.Max(3, z * (.8f + .3f * MathF.Sin((float)now / 80))), new Color("#ffe3a1"));
                    continue;
                }
                if (!e.Rail || e.Build < 1) Dashes(e.Pts, len, dash, gap, new Color(road, .85f * a), rw);
                if (e.Rail)
                {
                    // 철도: 어두운 노반, 나무 침목, 쇠 레일과 밝은 윤
                    int n = Math.Max(2, (int)(len * e.Build)); var path = Path(e.Pts, n, st);
                    DrawPath(path, new Color(.094f, .11f, .13f, a), Math.Max(3, z * 1.8f), true);
                    Dashes(e.Pts, n, 1, Math.Max(1, (int)(1.5f / Math.Max(.5f, z * .5f))), new Color(.478f, .333f, .2f, a), Math.Max(2.5f, z * 1.5f));
                    DrawPath(path, new Color(.588f, .635f, .69f, a), Math.Max(1.2f, z * .55f), true);
                    DrawPath(path, new Color(.91f, .933f, .96f, .85f * a), Math.Max(.6f, z * .18f), true);
                    if (e.Build < 1) DrawCircle(Px(e.Pts[n - 1]), Math.Max(3, z * (1 + .4f * MathF.Sin((float)now / 90))), new Color("#ffd166"));
                }
            }
        }
        // 지도 아이콘: 확대해도 예전의 약 70%를 넘지 않게, 도시는 옅게, 남의 건물은 흐리게 (국경·지형이 잘 보이게)
        float isc = Math.Min(.75f, 4.2f / z);
        if (z >= 1.6f) for (int i = 0; i < w.CityN; i++) { var sp = Px(w.Nodes[i].P); if (On(sp, 20 * z)) Spr(Sprites.Get("city"), sp, z, isc, .72f); }
        // 건물 (공사 중이면 흐리게 + 내 건물만 진행 막대)
        if (z >= 1.2f)
            foreach (var b in w.Buildings)
            {
                int o = w.Owner[b.P]; if (o < 0) continue; var sp = Px(b.P); if (!On(sp, 20 * z)) continue; bool mine = o == w.Player;
                // 멀리 축소했을 때는 그림 대신 작은 점 (내 건물은 금색, 남의 건물은 회색)
                if (z < 2.5f) { DrawRect(new Rect2(sp - new Vector2(1.5f, 1.5f), new Vector2(3, 3)), mine ? new Color(1, .82f, .4f, b.Prog < 1 ? .5f : .95f) : new Color(.85f, .85f, .85f, .45f)); continue; }
                if (b.Prog < 1)
                {
                    Spr(Sprites.For(b.T), sp, z, isc, mine ? .5f : .3f);
                    if (!mine) continue;
                    b.Vp = b.Vp < 0 ? b.Prog : b.Vp + (b.Prog - b.Vp) * .12f;
                    float bw = Math.Max(16, 9 * z * isc), bh = Math.Max(3, z * .6f * isc), bx = sp.X - bw / 2, by = sp.Y + 5.5f * z * isc;
                    DrawRect(new Rect2(bx - 1, by - 1, bw + 2, bh + 2), new Color(.04f, .047f, .055f, .85f));
                    DrawRect(new Rect2(bx, by, bw * b.Vp, bh), new Color("#ffd166"));
                }
                else Spr(Sprites.For(b.T), sp, z, isc, mine ? 1 : .6f);
            }
        // 기차: 맨 앞 기관차와 뒤따르는 화물칸 두 량. 길 위에서는 수레
        if (z >= 1.4f)
            foreach (var v in w.Vehicles)
            {
                if (v.E >= w.Edges.Count) continue; var e = w.Edges[v.E];
                int len = e.Pts.Length - 1; float sg = v.Fwd ? 1 : -1, d = v.Fwd ? v.Pos : len - v.Pos;
                var mp = w.LerpPts(e.Pts, d); var sp = At(mp); if (!On(sp, 40 * z)) continue;
                if (z < 3f) { DrawRect(new Rect2(sp - new Vector2(1, 1), new Vector2(2, 2)), new Color(1, .9f, .6f, .8f)); continue; }   // 멀리선 점 하나
                if (!(e.Rail && e.Build >= 1)) { Spr(Sprites.Get("cart"), sp, z, 1.2f); continue; }
                var ahead = w.LerpPts(e.Pts, d + sg * 3); float dx = ahead.X - mp.X;
                if (dx > w.W / 2f) dx -= w.W; else if (dx < -w.W / 2f) dx += w.W;
                if (Math.Abs(dx) > .3f) v.Face = dx > 0 ? 1 : -1;
                bool right = v.Face > 0;
                for (int k = 2; k >= 1; k--)
                {
                    float dc = d - sg * k * 9; if (dc < 0 || dc > len) continue;
                    Spr(Sprites.Get(right ? "wagonR" : "wagonL"), At(w.LerpPts(e.Pts, dc)), z);
                }
                Spr(Sprites.Get(right ? "locoR" : "locoL"), sp, z);
            }
        DrawSea(w, z, vs, now);
        DrawArmor(w, z, vs, now);
        // 건조 중인 내 전함: 항구 위에 진행 막대와 남은 일수 (같은 항구에서 여러 척이면 위로 쌓는다). 줌과 상관없이 보인다
        {
            var stack = new Dictionary<int, int>(); int wd = Math.Max(1, World.WsDays + w.N[w.Player].Mod.WsDays);
            foreach (var q in w.WsQueue)
            {
                if (q.O != w.Player) continue; var sp = Px(q.Port); if (!On(sp, 60)) continue;
                int k = stack.GetValueOrDefault(q.Port); stack[q.Port] = k + 1;
                q.Vp = q.Vp < 0 ? q.Prog : q.Vp + (q.Prog - q.Vp) * .12f;
                float bw = 46, bh = 5, bx = sp.X - bw / 2, by = sp.Y - 26 - k * 20;
                int left = Math.Max(1, (int)Math.Ceiling((1 - q.Prog) * wd));
                Label(Loc.T("ws.left", left), new Vector2(sp.X, by - 7), new Color("#ffd166"));
                DrawRect(new Rect2(bx - 1, by - 1, bw + 2, bh + 2), new Color(.04f, .047f, .055f, .9f));
                DrawRect(new Rect2(bx, by, bw * q.Vp, bh), new Color("#7fb0ff"));
            }
        }
        DrawBuildPreview(w, z, vs, now);
    }

    // ---------- 바다: 무역로·상선, 상륙 함대와 물결 자국, 전함(체력·선택), 유도탄 ----------
    void DrawSea(World w, float z, Vector2 vs, double now)
    {
        bool On(Vector2 p, float m) => p.X > -m && p.Y > -m && p.X < vs.X + m && p.Y < vs.Y + m;
        // 배 크기: 확대하면 일정 크기에서 멈추고, 축소하면 지도와 함께 작아진다 (너무 작아지지는 않게)
        float shipSc = Math.Clamp(z, .6f, 5) / z;
        foreach (var t in w.Trades)
        {
            bool mine = t.A == w.Player || t.B == w.Player; if (!mine && z < 1.5f) continue; int len = t.Pts.Length - 1;
            if (mine) Dashes(t.Pts, t.Pts.Length, 1, Math.Max(3, (int)(w.RS * 2)), new Color(1, .82f, .4f, .35f), Math.Max(1, z * .4f));
            var sp = At(w.LerpPts(t.Pts, t.Fwd ? t.Pos : len - t.Pos)); if (On(sp, 30 * z)) Spr(Sprites.Get("merchant"), sp, z, Math.Clamp(z, .6f, 5) / z * .85f);
        }
        // 물결 자국: 배가 지나간 길이 점선으로 남았다가 5초에 걸쳐 사라진다
        w.Wakes.RemoveAll(k => now - k.T > 5000);
        foreach (var k in w.Wakes) Dashes(k.Pts, k.Pts.Length, Math.Max(1, (int)w.RS), Math.Max(2, (int)(w.RS * 1.5f)), new Color(k.O == w.Player ? new Color("#7fb0ff") : Colors.White, .5f * (1 - (float)((now - k.T) / 5000))), Math.Max(1.5f, z * .5f));
        foreach (var s in w.Ships)
        {
            var col = s.O == w.Player ? new Color("#7fb0ff") : s.To == w.Player ? new Color("#ff8a80") : Colors.White;
            Dashes(s.Pts, Math.Max(2, (int)s.Pos + 1), Math.Max(1, (int)w.RS), Math.Max(2, (int)(w.RS * 1.5f)), new Color(col, .6f), Math.Max(1.5f, z * .5f));
            var sp = At(w.ShipXY(s)); if (!On(sp, 30 * z)) continue;
            Spr(Sprites.Get("ship"), sp, z, shipSc);
            if (s.O == w.Player || s.To == w.Player) Text(((int)s.Pool).ToString("N0"), sp + new Vector2(0, -14), 11, col, Ui.Mono);
        }
        foreach (var ws in w.Warships)
        {
            var sp = At(w.WsXY(ws)); if (!On(sp, 40 * z)) continue;
            if (ws == SelWS)
            {
                DrawArc(sp, 6 * z * shipSc / 1.4f + 4, 0, Mathf.Tau, 32, new Color(.5f, .69f, 1f, .9f), 2);
                DashedCircle(sp, w.WsRange * z, new Color(.5f, .69f, 1f, .4f), 1.5f);
                if (ws.Pos < ws.Pts.Length - 1) DrawDashedLine(sp, Px(ws.Pts[^1]), new Color(.5f, .69f, 1f, .6f), 1.5f, 5);
            }
            Spr(Sprites.Get("warship"), sp, z, shipSc);
            // 어느 나라 전함인지: 배 가운데에 국기 (우리 배는 테두리를 하늘색으로)
            {
                var ft = Ui.Flag(w.N[ws.O].Info); float fw = Math.Clamp(5.5f * z * shipSc, 11, 22), fh = fw * .66f;
                var fr = new Rect2(sp.X - fw / 2, sp.Y - fh / 2 - 1, fw, fh);
                DrawRect(fr.Grow(1.2f), ws.O == w.Player ? new Color("#7fb0ff") : new Color(.05f, .06f, .08f, .95f));
                if (ft != null) DrawTextureRect(ft, fr, false); else DrawRect(fr, w.N[ws.O].Info.Col);
            }
            ws.Vhp = ws.Vhp < 0 ? ws.Hp : ws.Vhp + (ws.Hp - ws.Vhp) * .12f;
            if (ws.Vhp < World.WsHp - .5f)
            {
                float bw = 24, by = sp.Y + 5 * z * shipSc / 1.4f; DrawRect(new Rect2(sp.X - bw / 2 - 1, by, bw + 2, 5), new Color(.04f, .047f, .055f, .85f));
                DrawRect(new Rect2(sp.X - bw / 2, by + 1, bw * Math.Max(0, ws.Vhp) / World.WsHp, 3), ws.Hp > 50 ? new Color("#5cc28a") : new Color("#e0574b"));
            }
        }
        foreach (var b in w.Bullets)
        {
            var sp = At(new Vector2(b.X, b.Y)); if (!On(sp, 20)) continue;
            if (b.Tr.Count > 1) { var pts = b.Tr.Select(At).Append(sp).ToArray(); DrawPath(pts, new Color(1, .82f, .4f, .6f), 2); }
            DrawCircle(sp, Math.Max(2, z * .6f), new Color("#fff3c4"));
        }
        // 상륙 조준: 그냥 클릭하면 상륙할 해안에 과녁, 커서에서 점선
        // 진행 중인 우리 상륙: 배가 닿을 곳에 조준 표시를 계속 둔다 (어디로 상륙하는지 보이게)
        foreach (var s in w.Ships)
        {
            if (s.O != w.Player || s.Aid) continue;
            var a = Px(s.Land); float r = 8 + 1.5f * MathF.Sin((float)now / 200);
            DrawArc(a, r, 0, Mathf.Tau, 24, new Color("#7fb0ff"), 2); DrawLine(a - new Vector2(r + 4, 0), a + new Vector2(r + 4, 0), new Color("#7fb0ff"), 1.5f); DrawLine(a - new Vector2(0, r + 4), a + new Vector2(0, r + 4), new Color("#7fb0ff"), 1.5f);
            Label(Loc.T("sea.landing_here"), a + new Vector2(0, -r - 12), new Color("#7fb0ff"));
        }
        // 상륙 미리보기는 마우스가 해안 가까이(약 8칸 안)에 있을 때만
        if (BuildMode < 0 && SelWS == null && HoverP >= 0)
        {
            int q = w.LandingAimNear(HoverP);
            if (q >= 0)
            {
                var a = Px(q); float r = 9 + 2 * MathF.Sin((float)now / 160);
                DrawDashedLine(Px(HoverP), a, new Color(.5f, .69f, 1f, .7f), 1.5f, 5);
                DrawArc(a, r, 0, Mathf.Tau, 24, new Color("#7fb0ff"), 2); DrawLine(a - new Vector2(r + 4, 0), a + new Vector2(r + 4, 0), new Color("#7fb0ff"), 1.5f); DrawLine(a - new Vector2(0, r + 4), a + new Vector2(0, r + 4), new Color("#7fb0ff"), 1.5f);
                Label(Loc.T("sea.aim_label"), a + new Vector2(0, -r - 12), new Color("#7fb0ff"));
            }
        }
    }

    /// <summary>기갑 사단: 전차 그림(배처럼 줌을 따라가되 일정 크기에서 멈춤), 나라 색 깃발, 전력 막대, 고른 사단은 고리와 갈 길.
    /// 편성 중인 내 사단은 공장 위에 진행 막대와 남은 일수</summary>
    void DrawArmor(World w, float z, Vector2 vs, double now)
    {
        bool On(Vector2 p, float m) => p.X > -m && p.Y > -m && p.X < vs.X + m && p.Y < vs.Y + m;
        float sc = Math.Clamp(z, .6f, 5) / z;
        foreach (var a in w.Armors)
        {
            var sp = At(w.ArmorXY(a)); if (!On(sp, 40)) continue;
            bool mine = a.O == w.Player; float h = 10 * z * sc * .66f;
            // 움직임: 가는 쪽으로 몸을 돌리고, 달리는 동안 살짝 들썩인다
            if (a.Pts != null && a.Pts.Length > 1)
            {
                var ahead = w.LerpPts(a.Pts, a.Pos + 3); var cur = w.ArmorXY(a); float dx = ahead.X - cur.X;
                if (dx > w.W / 2f) dx -= w.W; else if (dx < -w.W / 2f) dx += w.W;
                if (Math.Abs(dx) > .3f) a.Face = dx > 0 ? 1 : -1;
                sp.Y += MathF.Sin((float)(now / 70 + a.Id)) * 1.2f;
            }
            else if (a.Front >= 0 && a.State == 2)
            {
                // 전선에서는 방면 쪽을 본다
                var fc = w.N[a.Front].Info.Cap; float dx = fc % w.W - a.P % w.W; if (dx > w.W / 2f) dx -= w.W; else if (dx < -w.W / 2f) dx += w.W; a.Face = dx >= 0 ? 1 : -1;
            }
            if (a == SelAR)
            {
                DrawArc(sp, h + 6, 0, Mathf.Tau, 28, new Color(.5f, .69f, 1f, .95f), 2);
                if (a.Pts != null) DrawPath(Path(a.Pts, a.Pts.Length, Math.Max(1, (int)w.RS)), new Color(.5f, .69f, 1f, .5f), 1.5f);
            }
            // "전차" 연구 전에는 같은 부대가 기병대로 보인다 (고증)
            bool tk = w.N[a.O].Mod.Tank; Spr(Sprites.Get(tk ? (a.Face > 0 ? "tank" : "tankL") : (a.Face > 0 ? "horse" : "horseL")), sp, z, sc, mine ? 1 : .85f);
            // 싸우는 중이면 포구에서 1초 남짓마다 섬광과 연기
            if (a.State == 2 && a.Front >= 0 && w.ArmorOn(a.O, a.Front) > 0)
            {
                double ph = (now + a.Id * 373) % 1300;
                var tip = sp + new Vector2(a.Face * h * 1.15f, -h * .3f);
                if (ph < 110) { DrawCircle(tip, 3.5f, new Color("#fff3c4")); DrawCircle(tip + new Vector2(a.Face * 2, 0), 2, new Color("#ffd166")); }
                else if (ph < 600) { float t = (float)((ph - 110) / 490); DrawCircle(tip + new Vector2(a.Face * (3 + t * 6), -t * 8), 2 + t * 3, new Color(.8f, .8f, .78f, .45f * (1 - t))); }
            }
            DrawRect(new Rect2(sp.X - 3, sp.Y - h - 7, 6, 4), mine ? new Color("#7fb0ff") : w.N[a.O].Info.Col);
            a.Vhp = a.Vhp < 0 ? a.Hp : a.Vhp + (a.Hp - a.Vhp) * .1f;
            if (mine || a.Vhp < 99)
            {
                float bw = 24, by = sp.Y + h + 2; DrawRect(new Rect2(sp.X - bw / 2 - 1, by, bw + 2, 5), new Color(.04f, .047f, .055f, .85f));
                DrawRect(new Rect2(sp.X - bw / 2, by + 1, bw * Math.Max(0, a.Vhp) / 100, 3), a.Hp >= 50 ? new Color("#5cc28a") : a.Hp >= World.ArmorMinHp ? new Color("#e0b35a") : new Color("#e0574b"));
            }
            if (mine && a.State is 3 or 4) Label(Loc.T("ar.repairing"), sp + new Vector2(0, -h - 16), new Color("#e0b35a"));
        }
        var stack = new Dictionary<int, int>();
        foreach (var q in w.ArmorQueue)
        {
            if (q.O != w.Player) continue; var sp = Px(q.Factory); if (!On(sp, 60)) continue;
            int k = stack.GetValueOrDefault(q.Factory); stack[q.Factory] = k + 1;
            q.Vp = q.Vp < 0 ? q.Prog : q.Vp + (q.Prog - q.Vp) * .12f;
            float bw = 46, bh = 5, bx = sp.X - bw / 2, by = sp.Y - 26 - k * 20;
            Label(Loc.T("ar.left", Math.Max(1, (int)Math.Ceiling((1 - q.Prog) * World.ArmorDays))), new Vector2(sp.X, by - 7), new Color("#ffd166"));
            DrawRect(new Rect2(bx - 1, by - 1, bw + 2, bh + 2), new Color(.04f, .047f, .055f, .9f));
            DrawRect(new Rect2(bx, by, bw * q.Vp, bh), new Color("#9fe0bb"));
        }
    }

    public static readonly Color AllyCol = new("#a6e88a"), NapCol = new("#8fd3ff"), ProtCol = new("#d7b8ff"), WarCol = new("#ff9d93");
    /// <summary>플레이어와의 관계 색 (없으면 null)</summary>
    public static Color? RelCol(World w, int id)
    {
        int p = w.Player; if (p < 0) return null;
        if (w.AtWar(p, id) || w.WarOf(p, id) != null) return WarCol;
        if (w.IsProt(p, id)) return ProtCol;
        if (w.Allied(p, id) || w.SameCoal(p, id)) return AllyCol;
        if (w.NapActive(p, id)) return NapCol;
        return null;
    }

    void DrawBuildPreview(World w, float z, Vector2 vs, double now)
    {
        if (BuildMode < 0) return;
        bool On(Vector2 p, float m) => p.X > -m && p.Y > -m && p.X < vs.X + m && p.Y < vs.Y + m;
        var ok = new Color("#ffd166"); var bad = new Color("#ff9d93");
        // 항구 도구: 지을 수 있는 해안을 모두 하늘색 점으로
        if (BuildMode == (int)BType.Port)
        {
            float r = Math.Max(3.5f, z * .7f), a = .7f + .25f * MathF.Sin((float)now / 300);
            foreach (int p in w.PlayerPortSpots())
            {
                var sp = Px(p); if (!On(sp, 8)) continue;
                DrawCircle(sp, r + 1.2f, new Color(.03f, .08f, .12f, .85f)); DrawCircle(sp, r, new Color(.47f, .86f, 1f, a));
            }
        }
        if (HoverP < 0) return;
        if (BuildMode == WarshipMode)
        {
            // 전함: 완공된 내 항구마다 금색 원, 커서 옆에 지을 수 있는지
            foreach (var pb in w.Buildings) if (pb.T == BType.Port && pb.Prog >= 1 && w.Owner[pb.P] == w.Player) DrawArc(Px(pb.P), Math.Max(10, 5 * z), 0, Mathf.Tau, 28, ok, 2);
            var b = w.BuildingNear(HoverP, w.Player, 6); bool okP = b != null && b.T == BType.Port && b.Prog >= 1; int c = w.WsCostOf(w.Player), have = w.WsCount(w.Player), cap = w.WsCap(w.Player);
            Label(!okP ? Loc.T("ws.pick_port") : have >= cap ? Loc.T("ws.cap", have, cap) : w.N[w.Player].Money < c ? Loc.T("build.money", c) : Loc.T("ws.preview", c, Math.Max(1, World.WsDays + w.N[w.Player].Mod.WsDays)) + $" · {have} / {cap}", Px(HoverP) + new Vector2(0, -22), okP && have < cap && w.N[w.Player].Money >= c ? ok : bad);
            return;
        }
        if (BuildMode == ArmorMode)
        {
            // 기갑: 완공된 내 군사 기지마다 초록 고리, 커서 옆에 편성할 수 있는지 (기지 하나당 2개 사단)
            foreach (var fb in w.Buildings) if (fb.T == BType.Base && fb.Prog >= 1 && w.Owner[fb.P] == w.Player) DrawArc(Px(fb.P), Math.Max(10, 5 * z), 0, Mathf.Tau, 28, new Color("#9fe0bb"), 2);
            var b = w.BuildingNear(HoverP, w.Player, 6); bool okF = b != null && b.T == BType.Base && b.Prog >= 1;
            int c = w.ArmorCostOf(w.Player), have = w.ArmorCount(w.Player), cap = w.ArmorCap(w.Player);
            string msg = !okF ? Loc.T("ar.pick_factory") : have >= cap ? Loc.T("ar.cap", have, cap) : w.N[w.Player].Money < c ? Loc.T("build.money", c) : Loc.T("ar.preview", c, World.ArmorDays, have, cap);
            Label(msg, Px(HoverP) + new Vector2(0, -22), okF && have < cap && w.N[w.Player].Money >= c ? ok : bad);
            return;
        }
        if (BuildMode == DemolishMode)
        {
            // 철거: 부술 건물에 빨간 X, 함께 사라질 길은 빨갛게, 돌려받을 돈
            var b = w.BuildingNear(HoverP, w.Player, 6);
            if (b == null) { Label(Loc.T("demolish.hover"), Px(HoverP) + new Vector2(0, -22), new Color(.84f, .87f, .89f)); return; }
            var bp = Px(b.P); float r = Math.Max(9, 5 * z); var red = new Color("#e0574b");
            DrawLine(bp - new Vector2(r, r), bp + new Vector2(r, r), red, 3); DrawLine(bp + new Vector2(r, -r), bp + new Vector2(-r, r), red, 3);
            if (b.Node >= 0) foreach (int ei in w.Nodes[b.Node].Edges) DrawPath(Path(w.Edges[ei].Pts, w.Edges[ei].Pts.Length, 2), new Color(red, .6f), Math.Max(2, z), true);
            Label(Loc.T("demolish.preview", Loc.T($"tool.{World.BKey(b.T)}"), w.DemolishRefund(b)), bp + new Vector2(0, -r - 10), bad);
            return;
        }
        if (BuildMode == RailMode)
        {
            var es = w.RailCandidates(HoverP); var hp = Px(HoverP);
            if (es == null) { Label(Loc.T("rail.hover"), hp + new Vector2(0, -22), new Color(.84f, .87f, .89f)); return; }
            foreach (var e in es) DrawPath(Path(e.Pts, e.Pts.Length, Math.Max(1, (int)(w.RS / 2))), new Color(1, .82f, .4f, .85f), Math.Max(3, z * 1.6f), true);
            int c = 0; foreach (var e in es) c += w.RailCost(e);
            Label(es.Count > 0 ? Loc.T("rail.preview", es.Count, c) : Loc.T("rail.preview_none"), hp + new Vector2(0, -22), es.Count > 0 ? ok : bad);
            return;
        }
        var t = (BType)BuildMode;
        int at = t == BType.Port ? w.SnapPort(HoverP) : HoverP;
        var X = Px(at); string why = w.WhyNot(at, t);
        float R = World.IsNodeType(t) ? w.LinkR : t == BType.Admin ? w.AdminR : w.GuardR(t);
        if (R > 0) DashedCircle(X, R * z, World.IsNodeType(t) ? new Color(.886f, .808f, .627f, .75f) : t == BType.Admin ? new Color(.62f, .88f, .73f, .85f) : new Color(.77f, .82f, .88f, .85f), 1.5f);
        if (World.IsNodeType(t) && why == null)
        {
            var ls = w.LinkPreview(at, w.Player);
            foreach (int q in ls) DrawDashedLine(X, Px(q), new Color(.886f, .808f, .627f, .95f), 2, 4);
            if (ls.Count == 0) Label(Loc.T("build.nolink"), X + new Vector2(0, 26), new Color(1, .71f, .66f));
        }
        // 지을 수 없는 자리: 근처 건물마다 간격(13칸) 원을 옅은 빨강으로 (어디가 비어 있는지 한눈에)
        int gap = w.GapFor(w.Player); long near2 = (long)(gap * 4) * (gap * 4);
        foreach (var b in w.Buildings)
        {
            int dx = Math.Abs(b.P % w.W - at % w.W); if (dx > w.W / 2) dx = w.W - dx; int dy = b.P / w.W - at / w.W; if ((long)dx * dx + (long)dy * dy > near2) continue;
            var bp = Px(b.P); DrawCircle(bp, gap * z, new Color(1, .35f, .3f, .07f)); DrawArc(bp, gap * z, 0, Mathf.Tau, 32, new Color(1, .45f, .4f, .35f), 1);
        }
        // 놓을 자리 표시: 되면 초록 동그라미, 안 되면 빨간 X
        if (why == null) DrawCircle(X, Math.Max(6, 3 * z), new Color(.4f, .9f, .55f, .28f));
        else { float s = Math.Max(6, 3 * z); DrawLine(X - new Vector2(s, s), X + new Vector2(s, s), new Color(1, .35f, .3f, .9f), 3); DrawLine(X + new Vector2(-s, s), X + new Vector2(s, -s), new Color(1, .35f, .3f, .9f), 3); }
        Spr(Sprites.For(t), X, z, 1, why == null ? .8f : .35f);
        // 이유·가격 글씨는 조금 크게 (예전엔 작은 빨간 글씨라 놓쳤다)
        Text(why ?? Loc.T("build.preview", Loc.T($"tool.{World.BKey(t)}"), w.CostOf(t), World.BDays[(int)t]), X + new Vector2(0, -Math.Max(20, 6 * z)), 14, why == null ? ok : bad);
    }
}
