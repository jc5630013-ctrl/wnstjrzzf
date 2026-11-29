using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>상륙 함대 또는 지원군을 실은 배. Pts = 바닷길 픽셀, Land = 닿을 해안</summary>
public sealed class Ship { public int O, To, Land; public float Pool, Pos; public int[] Pts; public bool Aid; }
public sealed class Warship { public int O, P, Home, Idle = 20, Cd; public int[] Pts; public float Pos, Hp = World.WsHp, Vhp = -1; public bool Ordered; }
public sealed class Bullet { public float X, Y, Life = 90; public int O; public Ship TgS; public Warship TgW; public readonly List<Vector2> Tr = new(); }
public sealed class WsBuild { public int O, Port; public float Prog; public float Vp = -1; }   // Vp: 화면에 보이는 진행도(부드럽게 따라감)
public sealed class Trade { public int A, B; public int[] Pts; public float Pos; public bool Fwd = true; }
public sealed class Wake { public int[] Pts; public int O; public double T; }

/// <summary>
/// 바다: 항구에서 바닷길로 상륙·지원군, 전함(순찰·유도탄), 무역(상선이 오가며 양쪽에 돈). 웹 프로토타입과 같은 규칙.
/// </summary>
public sealed partial class World
{
    public const int WsCost = 120, WsDays = 4, WsReload = 6; public const float WsHp = 100, WsSpeed = .7f;
    public float WsRange => 25 * RS;
    public readonly List<Ship> Ships = new();
    public readonly List<Warship> Warships = new();
    public readonly List<Bullet> Bullets = new();
    public readonly List<WsBuild> WsQueue = new();
    public readonly List<Trade> Trades = new();
    public readonly List<Wake> Wakes = new();

    void ResetSea() { Ships.Clear(); Warships.Clear(); Bullets.Clear(); WsQueue.Clear(); Trades.Clear(); Wakes.Clear(); Armors.Clear(); ArmorQueue.Clear(); armorOn.Clear(); armorBy.Clear(); }

    bool IsSea(int q) => q >= 0 && Terr[q] == T_SEA;
    /// <summary>a의 완공된 항구들에서 바다를 따라 너비 우선 탐색, goal을 만족하는 해안에 닿으면 경로</summary>
    public (int[] pts, int land)? SeaSearch(int from, Func<int, bool> goal, int limit)
    {
        epoch++; qt = 0; int h = 0;
        foreach (var b in Buildings)
            if (b.T == BType.Port && b.Prog >= 1 && Owner[b.P] == from)
                foreach (int q in new[] { L(b.P), R(b.P), U(b.P), D(b.P) }) if (IsSea(q) && seen[q] != epoch) { seen[q] = epoch; parent[q] = -1; queue[qt++] = q; }
        // 이웃 넷을 배열 없이 차례로 (예전엔 픽셀마다 배열을 새로 만들어 수십만 번 쓰레기가 쌓였다)
        while (h < qt && qt < limit)
        {
            int p = queue[h++];
            for (int k = 0; k < 4; k++)
            {
                int q = k == 0 ? L(p) : k == 1 ? R(p) : k == 2 ? U(p) : D(p);
                if (q < 0) continue;
                if (IsLand(q)) { if (goal(q)) { var pts = new List<int>(); for (int s = p; s != -1; s = parent[s]) pts.Add(s); pts.Reverse(); return (pts.ToArray(), q); } continue; }
                if (IsSea(q) && seen[q] != epoch) { seen[q] = epoch; parent[q] = p; queue[qt++] = q; }
            }
        }
        return null;
    }
    public int SendShip(int from, (int[] pts, int land) route, int to, float ratio)
    {
        var A = N[from]; int pool = (int)(A.Troops * ratio); if (pool < 5) return 0;
        if (to >= 0 && Friends(from, to)) BreakTies(from, to);
        A.Troops -= pool; Ships.Add(new Ship { O = from, To = to, Pool = pool, Pts = route.pts, Land = route.land });
        if (to == Player) Log(string.IsNullOrEmpty(A.AtkWhy) ? Loc.T("sea.fleet_coming", A.Name) : Loc.T("sea.fleet_coming_why", A.Name, A.AtkWhy), true);
        return pool;
    }
    void LandShip(Ship s)
    {
        if (s.Aid)
        {
            if (N[s.To].Alive) { N[s.To].Troops += s.Pool; if (s.To == Player || s.O == Player) AddFloater(s.Land, Loc.T("sea.aid_fl", ((int)s.Pool).ToString("N0")), new Color(.62f, .88f, .73f)); if (s.To == Player) Log(Loc.T("sea.aid_arrived", N[s.O].Name, ((int)s.Pool).ToString("N0"))); }
            return;
        }
        int q = s.Land, t = Owner[q];
        if (t == s.O) { AddShipAttack(s.O, s.To, s.Pool); return; }
        if (t >= 0 && t != s.To && Friends(s.O, t)) { N[s.O].Troops += s.Pool; return; }
        float cost = PixCost(q, s.O, t) * K * 3 * N[s.O].Mod.Land;
        if (s.Pool < cost) { if (s.O == Player) Toast(Loc.T("sea.land_fail")); if (t == Player) Log(Loc.T("sea.repelled", N[s.O].Name)); return; }
        SetOwner(q, s.O); AddShipAttack(s.O, t, s.Pool - cost);
        if (s.O == Player) Toast(Loc.T("sea.land_ok", t < 0 ? Loc.T("hud.empty_land") : N[t].Name)); if (t == Player) Log(Loc.T("sea.landed_on_us", N[s.O].Name), true);
    }
    void AddShipAttack(int a, int b, float pool)
    {
        var at = Attacks.Find(x => x.From == a && x.To == b);
        if (at != null) { at.Pool += pool; at.Stall = 0; } else { Attacks.Add(new Attack { From = a, To = b, Pool = pool }); if (b >= 0) OnWar(a, b, true); }
    }
    /// <summary>AI 상륙: 이유가 있어야 한다 (빈 땅, 숙적, 사이가 나쁜 약한 나라). 플레이어는 유예 기간 동안 안전</summary>
    void AiNaval()
    {
        int tries = 0;   // 한 번에 바다 탐색은 두 나라까지 (렉 방지)
        foreach (var A in N)
        {
            if (tries >= 2) break;
            if (!A.Alive || A.Id == Player || A.Ports == 0 || Rand() > .15f) continue;
            if (A.Troops < .5f * A.CapT || NB[A.Id].ContainsKey(-1) || Ships.Exists(s => s.O == A.Id)) continue;
            string Why(int t) => t < 0 ? "" : A.Rival == t ? Loc.T("why.rival") : RelOf(A.Id, t) < (t == Player ? DiffHostile[Diff] : -10) ? Loc.T("why.hostile") : null;
            var r = SeaSearch(A.Id, q =>
            {
                int t = Owner[q]; if (t == A.Id || Friends(A.Id, t)) return false; if (t < 0) return true;
                if (N[t].Troops >= A.Troops * .6f || (t == Player && Day < Grace[Diff])) return false; return Why(t) != null;
            }, 120000); tries++;
            if (r != null) { int t = Owner[r.Value.land]; A.AtkWhy = t >= 0 ? Why(t) : ""; SendShip(A.Id, r.Value, t, .4f); A.AtkWhy = ""; }
        }
    }

    /// <summary>해안 가까이(약 8칸 안)를 눌렀을 때만 상륙 지점, 아니면 −1 (내륙을 누르면 상륙하지 않는다)</summary>
    public int LandingAimNear(int p) { int q = LandingAim(p); return q >= 0 && WrapDist2(p, q) <= (long)(8 * RS * 8 * RS) ? q : -1; }
    // ---------- landings by the player ----------
    /// <summary>p가 속한 나라의 해안 중 p에서 가장 가까운 곳 (내륙을 누르면 가까운 해안에 상륙)</summary>
    public int NearestCoastOf(int p)
    {
        if (Coast[p] == 1) return p; int tgt = Owner[p], x0 = p % W, y0 = p / W, best = -1; long bd = (long)(90 * RS * 90 * RS);
        foreach (int q in CoastList) { if (Owner[q] != tgt) continue; int x = q % W, dx = Math.Abs(x - x0); if (dx > W / 2) dx = W - dx; int dy = q / W - y0; long d = (long)dx * dx + (long)dy * dy; if (d < bd) { bd = d; best = q; } }
        return best;
    }
    int aimP = -2, aimQ = -1;
    /// <summary>그냥 클릭으로 상륙할 해안 (국경이 안 닿은 남의 땅이고 우리에게 항구가 있을 때)</summary>
    public int LandingAim(int p)
    {
        if (p == aimP) return aimQ; int q = -1;
        if (p >= 0 && IsLand(p) && Owner[p] != Player && N[Player].Ports > 0 && !NB[Player].ContainsKey(Owner[p]) && !(Owner[p] >= 0 && Friends(Player, Owner[p]))) q = NearestCoastOf(p);
        aimP = p; aimQ = q; return q;
    }
    public string PlayerLanding(int p, float ratio)
    {
        if (Coast[p] != 1) { int q = NearestCoastOf(p); if (q < 0) return Loc.T("sea.no_shore"); p = q; }
        int tgt = Owner[p], tx = p % W, ty = p / W, R = (int)(3 * RS);
        var r = SeaSearch(Player, q => { if (Owner[q] != tgt) return false; int x = q % W, dx = Math.Abs(x - tx); if (dx > W / 2) dx = W - dx; return dx <= R && Math.Abs(q / W - ty) <= R; }, NP);
        if (r == null) return Loc.T("sea.unreachable");
        int sent = SendShip(Player, r.Value, tgt, ratio);
        return sent == 0 ? Loc.T("atk.no_troops") : Loc.T("sea.sailed", sent.ToString("N0"), tgt < 0 ? Loc.T("hud.empty_land") : N[tgt].Name);
    }
    /// <summary>동맹에게 병력 지원: 국경이 닿으면 육로, 아니면 항구에서 배로</summary>
    public string SendTroopsTo(int a, int b, float ratio)
    {
        var A = N[a]; int amt = (int)(A.Troops * ratio); if (amt < 5) return null;
        if (NB[a].ContainsKey(b)) { A.Troops -= amt; N[b].Troops += amt; if (b == Player || a == Player) AddFloater(N[b].Cap, $"+{amt:N0}", new Color(.62f, .88f, .73f)); return Loc.T("sea.sent_land", amt.ToString("N0")); }
        var r = SeaSearch(a, q => Owner[q] == b, a == Player ? 500000 : 150000); if (r == null) return null;
        A.Troops -= amt; Ships.Add(new Ship { O = a, To = b, Pool = amt, Pts = r.Value.pts, Land = r.Value.land, Aid = true }); return Loc.T("sea.sent_ship", amt.ToString("N0"));
    }

    // ---------- warships ----------
    public int WsCostOf(int o) => (int)Math.Round(WsCost * N[o].Mod.WsCost * PriceIdx);
    int SeaNear(int p) { foreach (int q in Nb4(p)) if (IsSea(q)) return q; return -1; }
    int[] SeaPath(int from, int to, int limit = 300000)
    {
        if (from == to) return new[] { from }; epoch++; qt = 0; int h = 0; queue[qt++] = from; seen[from] = epoch; parent[from] = -1;
        while (h < qt && qt < limit)
        {
            int p = queue[h++];
            if (p == to) { var pts = new List<int>(); for (int s = p; s != -1; s = parent[s]) pts.Add(s); pts.Reverse(); return pts.ToArray(); }
            foreach (int q in Nb4(p)) if (IsSea(q) && seen[q] != epoch) { seen[q] = epoch; parent[q] = p; queue[qt++] = q; }
        }
        return null;
    }
    int RandomSeaNear(int p, float r)
    {
        int x = p % W, y = p / W;
        for (int i = 0; i < 30; i++) { int nx = ((x + (int)Math.Round((Rand() * 2 - 1) * r)) % W + W) % W, ny = y + (int)Math.Round((Rand() * 2 - 1) * r); if (ny < 0 || ny >= H) continue; int q = ny * W + nx; if (IsSea(q)) return q; }
        return -1;
    }
    public Vector2 WsXY(Warship w) => LerpPts(w.Pts, w.Pos);
    public Vector2 ShipXY(Ship s) => LerpPts(s.Pts, s.Pos);
    float Wd2(Vector2 a, Vector2 b) { float dx = Math.Abs(a.X - b.X); if (dx > W / 2f) dx = W - dx; return dx * dx + (a.Y - b.Y) * (a.Y - b.Y); }
    public bool OrderMove(Warship w, int to, bool byPlayer) { var path = SeaPath(w.P, to); if (path == null) return false; w.Pts = path; w.Pos = 0; w.Idle = 0; w.Ordered = byPlayer; return true; }
    Warship SpawnWarship(int o, int port) { int s = SeaNear(port); if (s < 0) return null; var w = new Warship { O = o, P = s, Pts = new[] { s }, Home = port }; Warships.Add(w); return w; }
    bool HostileTo(int o, int x) => x != o && !Friends(o, x) && (AtWar(o, x) || RelOf(o, x) < -40);
    (Ship s, Warship w) FindTarget(Warship w)
    {
        var at = WsXY(w); float bd = WsRange * WsRange; (Ship, Warship) best = (null, null);
        foreach (var s in Ships)
        {
            if (s.O == w.O) continue;
            bool enemy = s.Aid ? HostileTo(w.O, s.O) && HostileTo(w.O, s.To) : (s.To == w.O || (s.To >= 0 && SameCoal(w.O, s.To)) || HostileTo(w.O, s.O));
            if (!enemy) continue; float d = Wd2(ShipXY(s), at); if (d < bd) { bd = d; best = (s, null); }
        }
        foreach (var v in Warships) { if (v.O == w.O || v.Hp <= 0 || !HostileTo(w.O, v.O)) continue; float d = Wd2(WsXY(v), at); if (d < bd) { bd = d; best = (null, v); } }
        return best;
    }
    public int WsCap(int o) => 2 * N[o].Ports;   // 항구 하나당 전함 2척 (기갑 사단과 같은 방식)
    public int WsCount(int o) => Warships.Count(w => w.O == o && w.Hp > 0) + WsQueue.Count(q => q.O == o);
    /// <summary>완공된 내 항구에 전함 건조를 맡긴다</summary>
    public string PlayerBuildWarship(int p)
    {
        var b = BuildingNear(p, Player, 6);
        if (b == null || b.T != BType.Port || b.Prog < 1) return Loc.T("ws.pick_port");
        int have = WsCount(Player), cap = WsCap(Player); if (have >= cap) return Loc.T("ws.cap", have, cap);
        int c = WsCostOf(Player); if (N[Player].Money < c) return Loc.T("build.money", c);
        if (N[Player].Equip < WsEquip) return Loc.T("build.equip", WsEquip, (int)N[Player].Equip);
        N[Player].Money -= c; N[Player].Equip -= WsEquip; WsQueue.Add(new WsBuild { O = Player, Port = b.P }); Snd("build"); return Loc.T("ws.started", Math.Max(1, WsDays + N[Player].Mod.WsDays));
    }
    void WarshipTick()
    {
        for (int i = WsQueue.Count - 1; i >= 0; i--)
        {
            var q = WsQueue[i]; if (Owner[q.Port] != q.O) { WsQueue.RemoveAt(i); continue; }
            q.Prog += .1f / Math.Max(1, WsDays + N[q.O].Mod.WsDays);
            if (q.Prog >= 1) { WsQueue.RemoveAt(i); if (SpawnWarship(q.O, q.Port) != null && q.O == Player) { Snd("horn"); Toast(Loc.T("ws.launched")); AddFloater(q.Port, Loc.T("ws.launched_fl"), new Color(.62f, .88f, .73f)); } }
        }
        foreach (var w in Warships)
        {
            if (!N[w.O].Alive) { w.Hp = 0; continue; }
            if (w.Pos >= w.Pts.Length - 1 && ++w.Idle > 30 && !w.Ordered)
            { int bs = Owner[w.Home] == w.O ? SeaNear(w.Home) : w.P; int t = RandomSeaNear(bs >= 0 ? bs : w.P, 18 * RS); if (t >= 0) OrderMove(w, t, false); }
            if (w.Cd > 0) { w.Cd--; continue; }
            var (ts, tw) = FindTarget(w);
            if (ts != null || tw != null) { var at = WsXY(w); Bullets.Add(new Bullet { X = at.X, Y = at.Y, O = w.O, TgS = ts, TgW = tw }); w.Cd = (int)Math.Round(WsReload * N[w.O].Mod.WsReload);
                // 함포 소리는 우리가 쏘거나 우리가 맞을 때만 (세계 곳곳의 포격이 계속 울리지 않게)
                if (w.O == Player || (ts != null && ts.O == Player) || (tw != null && tw.O == Player)) Snd("cannon"); }
        }
        Warships.RemoveAll(w => w.Hp <= 0);
        // AI: 항구가 있고 돈이 넉넉하면 가끔 전함을 짓는다 (나라마다 최대 2척)
        foreach (var n in N)
        {
            if (n.Id == Player || !n.Alive || n.Ports == 0 || n.Money < WsCostOf(n.Id) + 40 || Rand() > .002f) continue;
            if (WsCount(n.Id) >= Math.Min(2, WsCap(n.Id))) continue;
            var ps = Buildings.Where(b => b.T == BType.Port && b.Prog >= 1 && Owner[b.P] == n.Id).ToList();
            if (ps.Count > 0 && n.Equip >= WsEquip) { n.Money -= WsCostOf(n.Id); n.Equip -= WsEquip; WsQueue.Add(new WsBuild { O = n.Id, Port = Pick(ps).P }); }
        }
    }
    /// <summary>매 프레임: 전함·배·유도탄·상선 이동</summary>
    void MoveNaval(float dt)
    {
        foreach (var w in Warships) if (w.Pos < w.Pts.Length - 1) { w.Pos = Math.Min(w.Pts.Length - 1, w.Pos + WsSpeed * RS * dt); w.P = w.Pts[(int)w.Pos]; }
        for (int i = Bullets.Count - 1; i >= 0; i--)
        {
            var b = Bullets[i]; b.Life -= dt;
            bool alive = b.TgS != null ? Ships.Contains(b.TgS) : b.TgW.Hp > 0; if (!alive || b.Life <= 0) { Bullets.RemoveAt(i); continue; }
            var t = b.TgS != null ? ShipXY(b.TgS) : WsXY(b.TgW); float dx = t.X - b.X; if (dx > W / 2f) dx -= W; else if (dx < -W / 2f) dx += W;
            float dy = t.Y - b.Y, d = MathF.Sqrt(dx * dx + dy * dy), sp = 2.4f * RS * dt;
            b.Tr.Add(new Vector2(b.X, b.Y)); if (b.Tr.Count > 8) b.Tr.RemoveAt(0);
            if (d <= sp + RS)
            {
                Bullets.RemoveAt(i);
                if (b.TgW != null)
                {
                    var v = b.TgW; float dmg = 22 * N[b.O].Mod.WsDmg / N[v.O].Mod.WsHp; v.Hp -= dmg; AddFloater(v.P, "-" + dmg.ToString("0"), new Color(1, .54f, .5f));
                    if (v.Hp <= 0) { AddFloater(v.P, Loc.T("ws.sunk_fl"), new Color(1, .35f, .3f)); if (v.O == Player) Log(Loc.T("ws.our_sunk"), true); else if (b.O == Player) Log(Loc.T("ws.we_sank", N[v.O].Short)); }
                }
                else
                {
                    var s = b.TgS; int lost = (int)Math.Round(s.Pool * .25f + 15); s.Pool -= lost; int at = s.Pts[(int)s.Pos]; AddFloater(at, $"-{lost}", new Color(1, .54f, .5f));
                    if (s.Pool < 5) { Ships.Remove(s); AddFloater(at, Loc.T("ws.ship_sunk_fl"), new Color(1, .35f, .3f)); if (s.O == Player) Log(Loc.T("ws.our_ship_sunk"), true); else if (b.O == Player || s.To == Player) Log(Loc.T("ws.ship_sank", N[s.O].Short)); }
                }
                continue;
            }
            b.X = ((b.X + dx / d * sp) % W + W) % W; b.Y += dy / d * sp;
        }
        for (int i = Ships.Count - 1; i >= 0; i--)
        {
            var s = Ships[i]; s.Pos += .8f * RS * dt;
            if (s.Pos >= s.Pts.Length - 1) { Ships.RemoveAt(i); Wakes.Add(new Wake { Pts = s.Pts, O = s.O, T = Time.GetTicksMsec() }); LandShip(s); }
        }
        foreach (var t in Trades)
        {
            int len = t.Pts.Length - 1; t.Pos += .7f * RS * dt;
            if (t.Pos >= len)
            {
                t.Pos = 0; t.Fwd = !t.Fwd; float v = TradeVal(t);
                foreach (int o in new[] { t.A, t.B }) { float g = v * N[o].Mod.Trade * (subHunted.Contains(o) ? .4f : 1); /* 잠수함: 싸우는 적이 잠수함을 가졌으면 무역 수입 −60% */ N[o].Money += g; N[o].Earned += g; EarnTrade += g; if (o == Player) AddFloater(t.Fwd ? t.Pts[0] : t.Pts[len], "+" + g.ToString("0"), new Color(1, .82f, .4f)); }
                AddRel(t.A, t.B, .6f, "relw.trade");
            }
        }
    }

    // ---------- trade ----------
    HashSet<int> PortSet(int o) { var s = new HashSet<int>(); foreach (var b in Buildings) if (b.T == BType.Port && b.Prog >= 1 && Owner[b.P] == o) s.Add(b.P); return s; }
    public bool HasPort(int o) => Buildings.Exists(b => b.T == BType.Port && b.Prog >= 1 && Owner[b.P] == o);
    public bool Trading(int a, int b) => Trades.Exists(t => (t.A == a && t.B == b) || (t.A == b && t.B == a));
    public int TradeVal(Trade t) => (int)Math.Round(Math.Min(20, 6 + t.Pts.Length / (40 * RS) * 3));
    public bool StartTrade(int a, int b, int limit = 900000)
    {
        var ps = PortSet(b); if (ps.Count == 0) return false;
        var r = SeaSearch(a, q => ps.Contains(q), limit); if (r == null) return false;
        Trades.Add(new Trade { A = a, B = b, Pts = r.Value.pts }); return true;
    }
    public void StopTrade(int a, int b) => Trades.RemoveAll(x => (x.A == a && x.B == b) || (x.A == b && x.B == a));
    void CheckTrades()
    {
        Trades.RemoveAll(t =>
        {
            bool ok = N[t.A].Alive && N[t.B].Alive && !AtWar(t.A, t.B) && HasPort(t.A) && HasPort(t.B);
            if (!ok && (t.A == Player || t.B == Player)) Log(Loc.T("trade.cut", N[t.A == Player ? t.B : t.A].Name), true);
            return !ok;
        });
    }
    void AiTrade()
    {
        if (Rand() >= .25f) return;
        var ps = N.Where(n => n.Alive && n.Id != Player && n.Ports > 0).ToList(); if (ps.Count < 2) return;
        // 상대는 가까운 항구 나라 중 사이가 괜찮은 곳 (지구 반대편과는 바닷길이 너무 멀다)
        var a = Pick(ps); if (Trades.Count(t => t.A == a.Id || t.B == a.Id) >= 2) return;
        var near = ps.Where(b => b != a && !Trading(a.Id, b.Id) && RelOf(a.Id, b.Id) > 0).OrderBy(b => WrapDist2(a.Cap, b.Cap)).Take(6).ToList();
        if (near.Count > 0) StartTrade(a.Id, Pick(near).Id, 150000);
    }
}
