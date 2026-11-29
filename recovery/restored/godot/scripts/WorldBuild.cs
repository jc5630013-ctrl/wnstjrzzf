using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

public enum BType { Factory, Town, Fort, Outpost, Port, Admin, Base, Munitions, Mine, Farm, Univ, Station, Airfield, AA, Colonial }

public sealed class Building
{
    public int P; public BType T; public float Prog;
    public int By = -1;                   // 공사를 시작한 나라 (빼앗은 건물이 완공돼도 새 주인에게 "완공"을 알리지 않는다)
    public int Node = -1;
    public float Vp = -1;                 // 화면에 보이는 공사 진행도(부드럽게 따라감)
}

/// <summary>교통망의 마디: 도시(0), 공장(1), 마을(2), 항구(3)</summary>
public sealed class TNode
{
    public int P, Kind;
    public readonly List<int> Edges = new();
    public int Cool = 10;
    public Building B;
}

/// <summary>두 마디를 잇는 길. Rb = 길 놓기 진행도(애니메이션), Build = 철도 공사 진행도.</summary>
public sealed class TEdge
{
    public int A, B; public int[] Pts;
    public bool Rail, Ok = true, Dead;      // Dead: 철거된 건물의 길 (마디 번호를 유지하려고 지우지 않고 표시만)
    public float Rb, Build = 1;
    public int Mid = -1; public float Rad;   // 화면 밖 걸러내기용: 길 가운데 점과 반경 (처음 그릴 때 계산)
}

public sealed class Vehicle
{
    public int O, E; public bool Fwd; public float Pos; public int Face = 1;
    public readonly HashSet<int> Vis = new();
}

public sealed class Floater { public int P; public string Txt; public Color Col; public double T; }

public sealed class Reform { public int To; public float Prog; }

/// <summary>
/// 건물, 공사, 도로·철도·기차, 초소·요새 경계, 정치체제 개혁. 웹 프로토타입과 같은 규칙.
/// </summary>
public sealed partial class World
{
    //                                     공장 마을 요새 초소 항구 행정 기지 군수 광산 농장 대학 역
    public static readonly int[] BCost = { 80, 60, 70, 30, 90, 100, 120, 110, 70, 50, 120, 60, 140, 90, 90 };   // … 활주로 방공 총독부
    public static readonly int[] BDays = { 6, 5, 8, 3, 8, 10, 8, 9, 6, 4, 10, 5, 10, 6, 8 };
    /// <summary>연구가 있어야 짓는 건물: 활주로("활주로" 연구), 방공 진지("대공포" 연구)</summary>
    public static string TechFor(BType t) => t == BType.Airfield ? "air_biplane" : t == BType.AA ? "air_aa" : null;
    public static string BKey(BType t) => t switch { BType.Factory => "factory", BType.Town => "town", BType.Fort => "fort", BType.Outpost => "outpost", BType.Admin => "admin", BType.Base => "base", BType.Munitions => "munitions", BType.Mine => "mine", BType.Farm => "farm", BType.Univ => "univ", BType.Station => "station", BType.Airfield => "airfield", BType.AA => "aa", BType.Colonial => "colonial", _ => "port" };
    public static bool IsNodeType(BType t) => t is BType.Factory or BType.Town or BType.Port or BType.Station;
    static int NodeKind(BType t) => t switch { BType.Factory => 1, BType.Town => 2, BType.Station => 4, _ => 3 };
    static readonly float[] StopVal = { 8, 0, 5, 6, 7 };   // 기차가 들를 때: 도시, 공장(없음), 마을, 항구, 역   // 땅 세금이 초반 뒤 줄어드는 만큼 기차가 주 수입이 된다 (예전 5·0·3·4)           // 기차가 들를 때 버는 돈: 도시, 공장(없음), 마을, 항구
    static readonly float[] GuardMul = { 1, 1.4f, 2 };
    public const int Links = 3;
    public float LinkR => 18 * RS;
    public int GuardR(BType t) => t == BType.Outpost ? (int)(8 * RS) : t == BType.Fort ? (int)(5 * RS) : 0;

    public readonly List<Building> Buildings = new();
    public readonly List<TNode> Nodes = new();
    public readonly List<TEdge> Edges = new();
    public readonly List<Vehicle> Vehicles = new();
    public readonly List<Floater> Floaters = new();
    public int CityN;
    public ushort[] NodeAt;
    public short[] GuardCov; public byte[] GuardStr;
    readonly List<int> guardStamp = new();
    int[] parent;
    public int[] CoastList;

    void InitBuild()
    {
        NodeAt = new ushort[NP]; GuardCov = new short[NP]; Array.Fill(GuardCov, (short)-1); GuardStr = new byte[NP]; parent = new int[NP];
        foreach (int c in Map.Cities) if (c >= 0 && c < NP && NodeAt[c] == 0) { Nodes.Add(new TNode { P = c, Kind = 0 }); NodeAt[c] = (ushort)Nodes.Count; }
        foreach (var n in N) { int c = n.Info.Cap; if (NodeAt[c] == 0) { Nodes.Add(new TNode { P = c, Kind = 0 }); NodeAt[c] = (ushort)Nodes.Count; } }
        CityN = Nodes.Count;
        var cl = new List<int>(); for (int p = 0; p < NP; p++) if (Coast[p] == 1 && IsLand(p)) cl.Add(p);
        CoastList = cl.ToArray();
    }

    void ResetBuild()
    {
        for (int i = CityN; i < Nodes.Count; i++) NodeAt[Nodes[i].P] = 0;
        Nodes.RemoveRange(CityN, Nodes.Count - CityN);
        foreach (var nd in Nodes) nd.Edges.Clear();
        Buildings.Clear(); Edges.Clear(); Vehicles.Clear(); Floaters.Clear();
        foreach (int p in guardStamp) { GuardCov[p] = -1; GuardStr[p] = 0; }
        guardStamp.Clear();
        portSpotsT = -99;
    }

    // ---------- placement ----------
    public Building BuildingNear(int p, int o, int rad)
    {
        int x = p % W, y = p / W; Building best = null; int bd = int.MaxValue;
        foreach (var b in Buildings)
        {
            if (o != -2 && Owner[b.P] != o) continue;
            int bx = b.P % W, by = b.P / W, dx = Math.Abs(bx - x); if (dx > W / 2) dx = W - dx; int dy = Math.Abs(by - y);
            if (dx <= rad && dy <= rad && dx + dy < bd) { bd = dx + dy; best = b; }
        }
        return best;
    }
    public int NodeNear(int p, int rad)
    {
        int x = p % W, y = p / W;
        for (int dy = -rad; dy <= rad; dy++)
        {
            int yy = y + dy; if (yy < 0 || yy >= H) continue;
            for (int dx = -rad; dx <= rad; dx++) { int q = yy * W + ((x + dx + W) % W); if (NodeAt[q] != 0) return NodeAt[q] - 1; }
        }
        return -1;
    }
    // 건물끼리 띄울 거리 (예전 9 → 13: 다닥다닥 지어 돈을 너무 쉽게 벌던 것을 막는다)
    public const int Gap = 13, BaseTownGap = 30;
    bool SpotFree(int p) => BuildingNear(p, -2, Gap) == null && NodeNear(p, 4) < 0;
    /// <summary>지형 건물: 광산은 산, 농장은 평야, 역은 완공된 철도 바로 옆에만</summary>
    public string TerrWhy(int p, BType t)
    {
        if (t == BType.Mine && Terr[p] != T_MOUNT) return Loc.T("build.need_mount");
        if (t == BType.Farm && Terr[p] != T_PLAIN) return Loc.T("build.need_plain");
        if (t == BType.Station && !RailNear(p, (int)(3 * RS))) return Loc.T("build.need_rail");
        if (t == BType.Colonial && (Colony == null || Colony[p] != 1)) return Loc.T("build.need_colony");
        return null;
    }
    bool RailNear(int p, int rad) { long r2 = (long)rad * rad; foreach (var e in Edges) { if (!e.Rail || e.Build < 1 || e.Dead) continue; foreach (int q in e.Pts) if (WrapDist2(p, q) <= r2) return true; } return false; }
    /// <summary>군사 기지 근처엔 마을을, 마을 근처엔 군사 기지를 짓지 못한다</summary>
    public bool BaseTownClash(int p, BType t)
    {
        if (t != BType.Town && t != BType.Base) return false; var other = t == BType.Town ? BType.Base : BType.Town;
        int x = p % W, y = p / W;
        foreach (var b in Buildings) { if (b.T != other) continue; int dx = Math.Abs(b.P % W - x); if (dx > W / 2) dx = W - dx; if (dx <= BaseTownGap && Math.Abs(b.P / W - y) <= BaseTownGap) return true; }
        return false;
    }

    /// <summary>가격 = 기본 × 세계 물가 × (같은 건물 1채마다 +3%)</summary>
    public int CostOf(BType t, int o = -1) { int who = o < 0 ? Player : o; return (int)Math.Round(BCost[(int)t] * (t == BType.Factory ? N[who].Mod.Fac : 1) * PriceIdx * (1 + BuildEsc * OwnedOf(t, who))); }
    /// <summary>같은 건물을 하나 더 지을 때마다 오르는 값 (10개면 1.7배). 돈이 너무 빨리 쌓여 짓기가 쉬웠다</summary>
    public const float BuildEsc = .07f;

    /// <summary>지을 수 있으면 null, 아니면 이유(화면 문구).</summary>
    public string WhyNot(int p, BType t)
    {
        if (p < 0 || Owner[p] != Player) return Loc.T("build.not_own");
        if (t == BType.Port && Coast[p] != 1) return Loc.T("build.coast");
        if (!SpotFree(p)) return Loc.T("build.close");
        // 동시에 지을 수 있는 수: 행정청 1, 공장·마을 각 2, 그 밖 3 (나라의 공사 능력). 행정청은 다 지은 뒤 60일 쉬어야 다시
        int busy = Buildings.Count(b => b.T == t && b.Prog < 1 && b.By == Player && Owner[b.P] == Player), lim = t == BType.Admin ? 1 : t is BType.Factory or BType.Town ? 2 : 3;
        if (busy >= lim) return Loc.T("build.busy", Loc.T($"tool.{BKey(t)}"), lim);
        if (t == BType.Admin && N[Player].AdminCd > Day) return Loc.T("build.admin_cd", (int)Math.Ceiling(N[Player].AdminCd - Day));
        if (BaseTownClash(p, t)) return Loc.T(t == BType.Town ? "build.near_base" : "build.near_town");
        var tw = TerrWhy(p, t); if (tw != null) return tw;
        var need = TechFor(t); if (need != null && !N[Player].Techs.Contains(need)) return Loc.T("build.need_tech", Loc.T($"tech.{need}"));
        if (N[Player].Money < CostOf(t)) return Loc.T("build.money", CostOf(t));
        return null;
    }

    public Building PlaceBuilding(int p, BType t, bool instant = false)
    {
        if (p < 0 || p >= NP) return null;
        var b = new Building { P = p, T = t, Prog = instant ? 1 : 0, By = Owner[p] };
        Buildings.Add(b);
        if (IsNodeType(t))
        {
            Nodes.Add(new TNode { P = p, Kind = NodeKind(t), B = b }); NodeAt[p] = (ushort)Nodes.Count; b.Node = Nodes.Count - 1;
            if (instant) Connect(b.Node);
        }
        return b;
    }

    /// <summary>플레이어 건설 클릭. 결과 문구를 돌려준다.</summary>
    public string PlayerBuild(ref int p, BType t)
    {
        if (t == BType.Port) { p = SnapPort(p); portSpotsT = -99; }
        var why = WhyNot(p, t); if (why != null) return why;
        N[Player].Money -= CostOf(t); PlaceBuilding(p, t); Snd("build");
        var name = Loc.T($"tool.{BKey(t)}");
        return Loc.T("build.start", name, BDays[(int)t]) + (IsNodeType(t) ? Loc.T("build.start_node") : "");
    }

    // ---------- ports ----------
    List<int> portSpots = new(); int portSpotsT = -99, portSpotsO = -1;
    public List<int> PlayerPortSpots()
    {
        if (portSpotsO == Player && TickN - portSpotsT < 5) return portSpots;
        portSpots = new List<int>();
        foreach (int p in CoastList) if (Owner[p] == Player && SpotFree(p)) portSpots.Add(p);
        portSpotsT = TickN; portSpotsO = Player; return portSpots;
    }
    public int SnapPortIf(BType t, int p) => t == BType.Port ? SnapPort(p) : p;
    public int SnapPort(int p)
    {
        if (p < 0 || (Coast[p] == 1 && Owner[p] == Player)) return p;
        int x0 = p % W, y0 = p / W, best = -1, bd = int.MaxValue;
        for (int dy = -10; dy <= 10; dy++)
            for (int dx = -10; dx <= 10; dx++)
            {
                int y = y0 + dy; if (y < 0 || y >= H) continue;
                int q = y * W + ((x0 + dx + W) % W), d = dx * dx + dy * dy;
                if (d < bd && Coast[q] == 1 && Owner[q] == Player && SpotFree(q)) { bd = d; best = q; }
            }
        return best >= 0 ? best : p;
    }

    // ---------- construction ----------
    void ConstructTick()
    {
        foreach (var b in Buildings)
        {
            if (b.Prog >= 1) continue;
            b.Prog = Math.Min(1, b.Prog + .1f / BDays[(int)b.T]);
            if (b.Prog < 1) continue;
            if (b.Node >= 0) Connect(b.Node);
            if (b.T == BType.Admin && Owner[b.P] >= 0) N[Owner[b.P]].AdminCd = Day + 60;   // 행정청을 다 지으면 60일 쉰다
            if (Owner[b.P] == Player && b.By == Player) { Snd("done"); Toast(Loc.T("toast.built", Loc.T($"tool.{BKey(b.T)}"))); AddFloater(b.P, Loc.T("fl.done"), new Color(.62f, .88f, .73f)); }
            if (GuardR(b.T) > 0) { BorderTension(b); RecomputeGuard(); }
            if (b.T == BType.Admin) RecomputeAdmin();
        }
    }
    void BorderTension(Building b)
    {
        int o = Owner[b.P]; if (o < 0) return;
        int R = GuardR(b.T), bx = b.P % W, by = b.P / W; var nb = new HashSet<int>();
        for (int dy = -R; dy <= R; dy += 2)
        {
            int y = by + dy; if (y < 0 || y >= H) continue;
            for (int dx = -R; dx <= R; dx += 2) { if (dx * dx + dy * dy > R * R) continue; int t = Owner[y * W + ((bx + dx + W) % W)]; if (t >= 0 && t != o) nb.Add(t); }
        }
        foreach (int t in nb) AddRel(o, t, b.T == BType.Fort ? -4 : -3, "relw.fortify");
        if (o == Player && nb.Count > 0) Log(Loc.T("log.tension", string.Join(", ", nb.Select(t => N[t].Short))));
    }

    /// <summary>완공된 초소·요새 주변의 내 땅. 경계 안의 국경 픽셀은 쇠색으로 그린다.</summary>
    public void RecomputeGuard()
    {
        foreach (int p in guardStamp) { GuardCov[p] = -1; GuardStr[p] = 0; if (Border[p] == 1) DirtyMark(p); }
        guardStamp.Clear();
        foreach (var b in Buildings)
        {
            if ((b.T != BType.Outpost && b.T != BType.Fort) || b.Prog < 1) continue;
            int o = Owner[b.P]; if (o < 0) continue;
            int R = GuardR(b.T), s = b.T == BType.Fort ? 2 : 1, bx = b.P % W, by = b.P / W;
            for (int dy = -R; dy <= R; dy++)
            {
                int y = by + dy; if (y < 0 || y >= H) continue;
                for (int dx = -R; dx <= R; dx++)
                {
                    if (dx * dx + dy * dy > R * R) continue;
                    int q = y * W + ((bx + dx + W) % W); if (Owner[q] != o || GuardStr[q] >= s) continue;
                    if (GuardCov[q] < 0) guardStamp.Add(q);
                    GuardCov[q] = (short)o; GuardStr[q] = (byte)s; if (Border[q] == 1) DirtyMark(q);
                }
            }
        }
    }

    // ---------- transport network ----------
    bool Linkable(TNode nd) => nd.Kind == 0 || (nd.B != null && nd.B.Prog >= 1);
    public long WrapDist2(int p, int q)
    {
        int x = p % W, y = p / W, X = q % W, Y = q / W, dx = Math.Abs(x - X); if (dx > W / 2) dx = W - dx;
        return (long)dx * dx + (long)(y - Y) * (y - Y);
    }
    void Rv(int q, int from, int o, int origin, long r2)
    {
        if (q < 0 || seen[q] == epoch || Owner[q] != o || WrapDist2(q, origin) > r2) return;
        seen[q] = epoch; parent[q] = from; queue[qt++] = q;
    }
    /// <summary>완공된 건물에서 자기 땅을 지나 반경 안의 도시·건물 최대 3곳까지 길을 놓는다.</summary>
    int Connect(int ni)
    {
        var nd = Nodes[ni]; int o = Owner[nd.P]; if (o < 0) return 0;
        var linked = new HashSet<int>(nd.Edges.Select(ei => Edges[ei].A == ni ? Edges[ei].B : Edges[ei].A));
        if (linked.Count >= Links) return 0;
        long R2 = (long)(LinkR * LinkR); var ends = new List<int>();
        epoch++; qt = 0; int h = 0; queue[qt++] = nd.P; seen[nd.P] = epoch; parent[nd.P] = -1;
        while (h < qt && linked.Count < Links)
        {
            int p = queue[h++];
            if (NodeAt[p] != 0 && p != nd.P) { int bi = NodeAt[p] - 1; if (!linked.Contains(bi) && Linkable(Nodes[bi])) { ends.Add(p); linked.Add(bi); } }
            Rv(L(p), p, o, nd.P, R2); Rv(R(p), p, o, nd.P, R2); Rv(U(p), p, o, nd.P, R2); Rv(D(p), p, o, nd.P, R2);
        }
        foreach (int end in ends)
        {
            int bi = NodeAt[end] - 1; var pts = new List<int>();
            for (int p = end; p != -1; p = parent[p]) pts.Add(p);
            pts.Reverse();
            var e = new TEdge { A = ni, B = bi, Pts = pts.ToArray(), Rb = 0 };
            Edges.Add(e); nd.Edges.Add(Edges.Count - 1); Nodes[bi].Edges.Add(Edges.Count - 1);
        }
        return ends.Count;
    }
    /// <summary>불러오기용: 두 마디를 자기 땅을 지나는 길로 바로 잇는다 (완성된 길로)</summary>
    public TEdge ConnectPair(int ni, int nj)
    {
        var a = Nodes[ni]; var b = Nodes[nj]; int o = Owner[a.P]; if (o < 0) return null;
        long R2 = (long)(LinkR * LinkR * 2.25f);
        epoch++; qt = 0; int h = 0; queue[qt++] = a.P; seen[a.P] = epoch; parent[a.P] = -1;
        while (h < qt)
        {
            int p = queue[h++];
            if (p == b.P)
            {
                var pts = new List<int>(); for (int s = p; s != -1; s = parent[s]) pts.Add(s); pts.Reverse();
                var e = new TEdge { A = ni, B = nj, Pts = pts.ToArray(), Rb = 1 };
                Edges.Add(e); a.Edges.Add(Edges.Count - 1); b.Edges.Add(Edges.Count - 1); return e;
            }
            foreach (int q in Nb4(p))
            {
                if (q < 0 || seen[q] == epoch || WrapDist2(q, a.P) > R2) continue;
                if (Owner[q] != o && q != b.P) continue;
                seen[q] = epoch; parent[q] = p; queue[qt++] = q;
            }
        }
        return null;
    }
    /// <summary>건설 미리보기: 반경 안에서 가장 가까운 이을 곳(직선).</summary>
    public List<int> LinkPreview(int p, int o)
    {
        long R2 = (long)(LinkR * LinkR); var c = new List<(long d, int p)>();
        foreach (var nd in Nodes) { if (Owner[nd.P] != o || !Linkable(nd)) continue; long d = WrapDist2(p, nd.P); if (d <= R2 && d > 0) c.Add((d, nd.P)); }
        return c.OrderBy(x => x.d).Take(Links).Select(x => x.p).ToList();
    }
    public static bool Usable(TEdge e) => e.Ok && !e.Dead && e.Rb >= 1;

    // ---------- demolition ----------
    /// <summary>철거하면 돌려받는 돈: 완공 25%, 공사 중 50%.</summary>
    public int DemolishRefund(Building b) => (int)Math.Round(CostOf(b.T) * (b.Prog >= 1 ? .25f : .5f));
    /// <summary>건물을 없앤다. 이어진 길·철도도 함께 사라진다 (다른 마디 번호는 그대로).</summary>
    public void Demolish(Building b)
    {
        if (!Buildings.Remove(b)) return;
        if (b.Node >= 0)
        {
            var nd = Nodes[b.Node]; NodeAt[nd.P] = 0;
            foreach (int ei in nd.Edges)
            {
                var e = Edges[ei]; e.Dead = true; e.Ok = false;
                var other = Nodes[e.A == b.Node ? e.B : e.A]; other.Edges.Remove(ei);
            }
            nd.Edges.Clear(); nd.Kind = -1; nd.B = null;
        }
        Vehicles.RemoveAll(v => v.E >= Edges.Count || Edges[v.E].Dead);
        if (GuardR(b.T) > 0) RecomputeGuard();
        if (b.T == BType.Admin) RecomputeAdmin();
        portSpotsT = -99;
    }
    public string PlayerDemolish(int p, out bool ok)
    {
        ok = false; var b = BuildingNear(p, Player, 6);
        if (b == null) return Loc.T("demolish.pick");
        int r = DemolishRefund(b); N[Player].Money += r; Demolish(b); ok = true; Snd("build");
        AddFloater(b.P, Loc.T("demolish.fl", r), new Color(1, .62f, .58f));
        return Loc.T("demolish.done", Loc.T($"tool.{BKey(b.T)}"), r) + (IsNodeType(b.T) ? Loc.T("demolish.roads") : "");
    }
    public int RailCost(TEdge e) { int o = Owner[Nodes[e.A].P]; return (int)Math.Round((30 + e.Pts.Length / RS * .8f) * PriceIdx * (o >= 0 ? N[o].Mod.Rail : 1)); }
    void RefreshEdges()
    {
        foreach (var e in Edges)
        {
            if (e.Dead) { e.Ok = false; continue; }
            int o = Owner[Nodes[e.A].P]; bool ok = o >= 0 && Owner[Nodes[e.B].P] == o;
            if (ok) foreach (int p in e.Pts) if (Owner[p] != o) { ok = false; break; }
            e.Ok = ok;
        }
    }

    /// <summary>철도 도구: 내 공장·마을·항구에 이어진 완성된 길을 철도로.</summary>
    public List<TEdge> RailCandidates(int p)
    {
        var b = BuildingNear(p, Player, 6);
        if (b == null || b.Node < 0) return null;
        return Nodes[b.Node].Edges.Select(i => Edges[i]).Where(e => e.Ok && !e.Rail && e.Rb >= 1).ToList();
    }
    public string PlayerRail(int p, out bool ok)
    {
        ok = false; var b = BuildingNear(p, Player, 6);
        if (b == null || b.Node < 0) return Loc.T("rail.pick");
        var es = Nodes[b.Node].Edges.Select(i => Edges[i]).Where(e => e.Ok && !e.Rail).ToList();
        if (es.Count == 0) return Nodes[b.Node].Edges.Count > 0 ? Loc.T("rail.none") : Loc.T("rail.unlinked");
        int c = es.Sum(RailCost); if (N[Player].Money < c) return Loc.T("build.money", c);
        N[Player].Money -= c; foreach (var e in es) { e.Rail = true; e.Build = 0; }
        ok = true; return Loc.T("rail.start", c);
    }

    // ---------- trains ----------
    void SpawnVehicles()
    {
        foreach (var b in Buildings)
        {
            if (b.T != BType.Factory || b.Node < 0 || b.Prog < 1) continue;
            var nd = Nodes[b.Node]; int o = Owner[nd.P]; if (o < 0) continue;
            if (--nd.Cool > 0) continue;
            var ok = nd.Edges.Where(ei => Usable(Edges[ei])).ToList();
            if (ok.Count == 0) { nd.Cool = 20; continue; }
            int pick = Pick(ok); var e = Edges[pick];
            var v = new Vehicle { O = o, E = pick, Fwd = e.A == b.Node }; v.Vis.Add(b.Node); Vehicles.Add(v);
            nd.Cool = 40 + rng.Next(20);
        }
    }
    void Arrive(Vehicle v, int i)
    {
        var e = Edges[v.E]; int ni = v.Fwd ? e.B : e.A; var nd = Nodes[ni]; v.Vis.Add(ni);
        if (Owner[nd.P] != v.O || nd.Kind == 1) { Vehicles.RemoveAt(i); return; }   // 남의 땅이거나 공장으로 돌아오면 내리고 사라진다
        float val = MathF.Round(StopVal[nd.Kind] * (e.Rail && e.Build >= 1 ? 1 : .4f) * N[v.O].Mod.Train, 1);
        N[v.O].Money += val; N[v.O].Earned += val; EarnTrain += val;
        if (v.O == Player) AddFloater(nd.P, "+" + (val % 1 != 0 ? val.ToString("0.0") : val.ToString("0")), new Color(1, .82f, .4f));
        var next = nd.Edges.Where(x => x != v.E && Usable(Edges[x]) && (!v.Vis.Contains(Edges[x].A == ni ? Edges[x].B : Edges[x].A) || Nodes[Edges[x].A == ni ? Edges[x].B : Edges[x].A].Kind == 1)).ToList();
        if (next.Count == 0) { Vehicles.RemoveAt(i); return; }
        int ne = Pick(next); v.E = ne; v.Fwd = Edges[ne].A == ni; v.Pos = 0;
    }
    /// <summary>매 프레임: 길 놓기·철도 공사 애니메이션과 기차 이동 (dt는 틱 단위).</summary>
    public void MoveThings(float dt)
    {
        MoveNaval(dt); MoveArmor(dt);
        foreach (var e in Edges)
        {
            if (e.Rb < 1) e.Rb = Math.Min(1, e.Rb + dt * Math.Max(.04f, 6f / e.Pts.Length));
            else if (e.Rail && e.Build < 1) e.Build = Math.Min(1, e.Build + dt * .07f);
        }
        for (int i = Vehicles.Count - 1; i >= 0; i--)
        {
            var v = Vehicles[i]; if (v.E >= Edges.Count || !Edges[v.E].Ok) { Vehicles.RemoveAt(i); continue; }
            var e = Edges[v.E];
            v.Pos += (e.Rail && e.Build >= 1 ? 1.6f : .6f) * RS * dt;
            if (v.Pos >= e.Pts.Length - 1) Arrive(v, i);
        }
    }
    public void AddFloater(int p, string txt, Color col) => Floaters.Add(new Floater { P = p, Txt = txt, Col = col, T = Time.GetTicksMsec() });

    /// <summary>길 위의 위치(픽셀 단위, 좌우 이어짐 고려)를 지도 좌표로.</summary>
    public Vector2 LerpPts(int[] pts, float d)
    {
        int len = pts.Length - 1; d = Math.Clamp(d, 0, len); int i = (int)d; float f = d - i;
        int p0 = pts[i], p1 = pts[Math.Min(len, i + 1)];
        float x0 = p0 % W, y0 = p0 / W, x1 = p1 % W, y1 = p1 / W, dx = x1 - x0;
        if (dx > W / 2f) dx -= W; else if (dx < -W / 2f) dx += W;
        return new Vector2(x0 + dx * f, y0 + (y1 - y0) * f);
    }

    // ---------- AI building ----------
    int AiSpot(Nation n, BType t)
    {
        if (t == BType.Outpost)
        {
            for (int i = 0; i < 40 && blist.Count > 0; i++) { int p = Pick(blist); if (Owner[p] == n.Id && Border[p] == 1 && BuildingNear(p, -2, Gap + 1) == null && NodeNear(p, 4) < 0) return p; }
            return -1;
        }
        if (t == BType.Admin)
        {
            // 통합이 덜 된 땅 한가운데쯤 (Encircle이 고른 표본 근처)
            if (n.OccSample < 0) return -1;
            int sx = n.OccSample % W, sy = n.OccSample / W;
            for (int i = 0; i < 20; i++)
            {
                int x = ((sx + rng.Next(-12, 13)) % W + W) % W, y = sy + rng.Next(-12, 13); if (y < 0 || y >= H) continue; int p = y * W + x;
                if (Owner[p] == n.Id && BuildingNear(p, -2, Gap + 1) == null && NodeNear(p, 4) < 0) return p;
            }
            return -1;
        }
        int cx = n.Cap % W, cy = n.Cap / W;
        if (t == BType.Port)
        {
            var cs = new List<int>(); foreach (int p in CoastList) if (Owner[p] == n.Id) cs.Add(p);
            if (cs.Count == 0) return -1;
            long Dd(int p) { int x = p % W, dx = Math.Abs(x - cx); if (dx > W / 2) dx = W - dx; int dy = p / W - cy; return (long)dx * dx + (long)dy * dy; }
            for (int i = 0; i < 30; i++) { int a = Pick(cs), b = Pick(cs), p = Dd(a) < Dd(b) ? a : b; if (BuildingNear(p, -2, Gap + 1) == null && NodeNear(p, 4) < 0) return p; }
            return -1;
        }
        for (int i = 0; i < 20; i++)
        {
            float r = Rand() * 40 * RS, a = Rand() * 6.283f;
            int x = ((int)Math.Round(cx + Math.Cos(a) * r) % W + W) % W, y = (int)Math.Round(cy + Math.Sin(a) * r);
            if (y < 0 || y >= H) continue; int p = y * W + x;
            if (Owner[p] == n.Id && BuildingNear(p, -2, Gap + 1) == null && NodeNear(p, 4) < 0) return p;
        }
        return -1;
    }
    /// <summary>체제별 AI 건설 비율(누적): 왕국은 요새·초소, 제국은 공장·초소, 연방은 공장, 공화국은 마을·항구</summary>
    static readonly float[][] AiBuildMix = { new[] { .3f, .55f, .75f, .9f }, new[] { .4f, .6f, .7f, .85f }, new[] { .55f, .75f, .83f, .9f }, new[] { .3f, .65f, .72f, .8f } };
    void AiBuild(Nation n)
    {
        // 돈이 있으면 자주 짓고, 많이 쌓였으면 한 번에 두 채까지 (전쟁 대비 병력·자금은 남긴다)
        int tries = n.Money > 400 ? 2 : 1;
        for (int k = 0; k < tries; k++)
        if (n.Money > BCost[0] + 20 && Rand() < (n.Pers == 4 ? .13f : .09f))   // 개발가는 더 자주 짓는다
        {
            // 체제별로 짓는 건물 비율이 다르다 (누적 확률: 공장, 마을, 요새, 초소, 나머지는 항구). 성격이 뚜렷하면 성격을 따른다:
            // 개발가는 연방처럼 공장, 상인은 공화국처럼 마을·항구, 수호자는 왕국처럼 요새·초소
            float r = Rand(); var cw = AiBuildMix[n.Pers switch { 4 => 2, 1 => 3, 2 => 0, _ => n.Gov }];
            var t = r < cw[0] ? BType.Factory : r < cw[1] ? BType.Town : r < cw[2] ? BType.Fort : r < cw[3] ? BType.Outpost : BType.Port;
            bool pendingPort = Buildings.Exists(b => b.T == BType.Port && b.Prog < 1 && Owner[b.P] == n.Id);
            if (n.Info.Coastal && n.Ports == 0 && !pendingPort && n.Money >= BCost[4] && Rand() < .6f) t = BType.Port;
            if (t == BType.Port && (n.Ports >= 2 || pendingPort)) t = BType.Factory;
            // 점령지가 넓으면(통합 안 된 땅 20% 넘게) 행정청을 먼저 짓는다
            if (n.OccPx > n.Px * .2f && n.Admins < 1 + n.OccPx / (300 * K) && !Buildings.Exists(b => b.T == BType.Admin && b.Prog < 1 && Owner[b.P] == n.Id) && Rand() < .7f) t = BType.Admin;
            // 새 건물: 장비가 모자라거나 전쟁 중이면 군수공장, 그 밖엔 가끔 광산·농장·대학
            float r2 = Rand(); bool war = Attacks.Exists(a => a.From == n.Id || a.To == n.Id);
            if ((war || EquipRatio(n) < .8f) && n.Munitions < 1 + n.Fac / 3 && r2 < .35f) t = BType.Munitions;
            else if (n.ColPx > 20 * K && n.Colonials < 1 + n.ColPx / (400 * K) && r2 < .5f && !Buildings.Exists(b => b.T == BType.Colonial && b.Prog < 1 && Owner[b.P] == n.Id)) t = BType.Colonial;   // 식민지가 있으면 총독부
            else if (n.FoodNet < 0 && n.Food < n.FoodCap * .5f && r2 < .6f) t = BType.Farm;   // 식량이 줄고 있으면 농장부터
            else if (r2 < .12f) t = BType.Mine; else if (r2 < .22f) t = BType.Farm; else if (r2 < .27f && n.Fac >= 3) t = BType.Univ;
            int p = AiSpot(n, t), c = CostOf(t, n.Id);
            if (p >= 0 && n.Money >= c && !BaseTownClash(p, t) && TerrWhy(p, t) == null) { n.Money -= c; PlaceBuilding(p, t); }
        }
        if (n.Reform == null && Rand() < .004f && n.Money > ReformCost(n) + 60)
        {
            var ok = new[] { 1, 2, 3 }.Where(g => ReformWhy(n, g) == null).ToList();
            if (ok.Count > 0) StartReform(n, ok.Contains(1) && n.Amb > .6f ? 1 : Pick(ok));
        }
        // 철도: 기차가 주 수입이 되었으니 AI도 길을 철도로 자주 바꾼다 (개발가·상인은 더 자주, 돈이 많으면 한 번에 둘)
        if (n.Money > 60 && Rand() < (n.Pers is 4 or 1 ? .15f : .08f))
        {
            for (int k = 0, m = n.Money > 250 ? 2 : 1; k < m; k++)
            {
                var e = Edges.Find(x => x.Ok && !x.Rail && x.Rb >= 1 && Owner[Nodes[x.A].P] == n.Id);
                if (e == null) break; int c = RailCost(e); if (n.Money < c + 20) break; n.Money -= c; e.Rail = true; e.Build = 0;
            }
        }
    }

    /// <summary>개발용: 플레이어에게 건물 몇 채와 철도를 바로 깔아 화면을 확인한다.</summary>
    public void DemoSetup()
    {
        var me = N[Player];
        foreach (var t in new[] { BType.Factory, BType.Town, BType.Factory, BType.Outpost, BType.Port, BType.Town })
        {
            int p = AiSpot(me, t); if (p >= 0) PlaceBuilding(p, t, true);
        }
        foreach (var b in Buildings) if (b.Node >= 0) Connect(b.Node);
        for (int i = 0; i < Edges.Count; i++) { Edges[i].Rb = 1; if (i % 2 == 0) { Edges[i].Rail = true; Edges[i].Build = 1; } }
        int k = AiSpot(me, BType.Fort); if (k >= 0) PlaceBuilding(k, BType.Fort).Prog = .45f;
        RecomputeGuard(); me.Money = 400;
    }

    // ---------- government: 1830 start and reform ----------
    static readonly Dictionary<string, int> HistGov = new()
    {
        ["RUS"] = 1, ["TUR"] = 1, ["CHN"] = 1, ["AUT"] = 1, ["BRA"] = 1, ["JPN"] = 1, ["IRN"] = 1, ["IND"] = 1, ["ETH"] = 1, ["VNM"] = 1,
        ["DEU"] = 2, ["CHE"] = 2,
        ["USA"] = 3, ["MEX"] = 3, ["GTM"] = 3, ["HND"] = 3, ["SLV"] = 3, ["NIC"] = 3, ["CRI"] = 3, ["PAN"] = 3, ["COL"] = 3, ["VEN"] = 3,
        ["ECU"] = 3, ["PER"] = 3, ["BOL"] = 3, ["CHL"] = 3, ["ARG"] = 3, ["URY"] = 3, ["PRY"] = 3, ["HTI"] = 3, ["DOM"] = 3, ["LBR"] = 3,
    };
    /// <summary>1830년의 정치체제. 목록에 없으면 왕국.</summary>
    public static int Gov1830(NationInfo i) => i.Code != null && HistGov.TryGetValue(i.Code, out var g) ? g : 0;
    public const int ReformDays = 60, ReformCd = 365;
    public static int ReformCost(Nation n) => (int)Math.Round(150 * n.Pow * n.Mod.ReformCost);

    /// <summary>개혁할 수 있으면 null, 아니면 이유(화면 문구).</summary>
    public string ReformWhy(Nation n, int to)
    {
        if (to == n.Gov) return Loc.T("reform.why.same");
        if (n.Reform != null) return Loc.T("reform.why.going");
        if (n.ReformCdUntil > Day) return Loc.T("reform.why.cd", Math.Ceiling(n.ReformCdUntil - Day));
        if (to == 1 && n.Px < n.Info.HomePx * 1.5f) return Loc.T("reform.why.empire", (n.Px / (float)Math.Max(1, n.Info.HomePx)).ToString("0.0"));
        if (to == 2 && n.Fac < 3) return Loc.T("reform.why.fed", n.Fac);
        if (to == 3 && n.Town < 3) return Loc.T("reform.why.rep", n.Town);
        if (n.Money < ReformCost(n)) return Loc.T("build.money", ReformCost(n));
        if (n.Pp < ReformPp) return Loc.T("pp.short", ReformPp, (int)n.Pp);
        return null;
    }
    public string StartReform(Nation n, int to)
    {
        var why = ReformWhy(n, to); if (why != null) return why;
        n.Money -= ReformCost(n); n.Pp -= ReformPp; n.Reform = new Reform { To = to }; n.UnrestUntil = Math.Max(n.UnrestUntil, Day + ReformDays);
        return null;
    }
    void ReformTick(Nation n)
    {
        if (n.Reform == null) return;
        n.Reform.Prog += .1f / n.Mod.ReformTime; if (n.Reform.Prog < ReformDays) return;
        int from = n.Gov; n.Gov = n.Reform.To; n.Reform = null; n.ReformCdUntil = Day + ReformCd; n.G = 50; if (n.Gov == 3) n.NextElect = Day + ElectDays;
        if (n.Gov == 1) n.Amb = Math.Min(1, n.Amb + .3f);
        string msg = Loc.T("reform.log", n.Short, Loc.T($"gov.{from}"), Loc.T($"gov.{n.Gov}"));
        if (n.Id == Player) { Toast(Loc.T("reform.done", n.Name)); Log(msg); Snd("done"); }
        else if (NB[Player].ContainsKey(n.Id)) Log(msg);
    }
}
