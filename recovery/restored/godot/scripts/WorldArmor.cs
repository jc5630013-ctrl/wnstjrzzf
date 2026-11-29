using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>기갑 사단. P = 지금 서 있는 픽셀, Front = 맡은 방면(나라, −1이면 대기), State: 0 대기, 1 방면으로 이동, 2 전선, 3 수리하러 귀환, 4 수리 중, 5 지정한 곳으로 이동</summary>
public sealed class Armor { public int O, Home, P, Front = -1, State; public float Hp = 100, Vhp = -1, Pos; public int[] Pts; public int Id, Face = 1; public bool Hold; }   // Hold: 플레이어가 세워 둔 자리 (순찰하지 않는다)
public sealed class ArmorBuild { public int O, Factory; public float Prog, Vp = -1; }

/// <summary>
/// 기갑 부대: 군사 기지에서 편성하고(자금 150, 10일, 기지 하나당 2개 사단), 방면(이웃 나라)만 정하면 우리 땅을 따라 그 국경으로 가서
/// 전쟁 중이면 그 전선을 끌고(진격 +50%, 평야 비용 −40%, 사막 −25%, 산·강 그대로, 상대 수도 쪽으로 쐐기), 아니면 국경을 지킨다
/// (주변 우리 땅 공격 비용 ×1.3). 싸우면 전력이 줄고 25 아래면 기지로 돌아가 수리한 뒤 다시 나간다. 서 있는 땅을 빼앗기면 격파된다.
/// </summary>
public sealed partial class World
{
    public const int ArmorCost = 150, ArmorDays = 10, ArmorMinHp = 25;
    public float ArmorR => 12 * RS;
    public readonly List<Armor> Armors = new();
    public readonly List<ArmorBuild> ArmorQueue = new();
    readonly Dictionary<long, int> armorOn = new();          // (공격국, 방면) → 전선에 선 사단 수
    readonly Dictionary<int, List<Armor>> armorBy = new();   // 나라 → 지키는 사단 (방어 보너스용)
    int armorSeq;

    public int ArmorCap(int o) => 2 * N[o].Bases;   // 군사 기지 하나당 2개 사단
    public int ArmorCount(int o) => Armors.Count(a => a.O == o) + ArmorQueue.Count(q => q.O == o);
    public int ArmorCostOf(int o) => (int)Math.Round(ArmorCost * PriceIdx);
    public int ArmorOn(int a, int b) => armorOn.TryGetValue((long)a * 1024 + b + 1, out var c) ? c : 0;

    /// <summary>플레이어: 완공된 군사 기지를 눌러 기갑 사단을 편성한다</summary>
    public string PlayerBuildArmor(int p)
    {
        var b = BuildingNear(p, Player, 6);
        if (b == null || b.T != BType.Base || b.Prog < 1) return Loc.T("ar.pick_factory");
        int have = ArmorCount(Player), cap = ArmorCap(Player);
        if (have >= cap) return Loc.T("ar.cap", have, cap);
        int c = ArmorCostOf(Player); if (N[Player].Money < c) return Loc.T("build.money", c);
        N[Player].Money -= c; ArmorQueue.Add(new ArmorBuild { O = Player, Factory = b.P }); Snd("build");
        return Loc.T("ar.started", ArmorDays);
    }

    Armor SpawnArmor(int o, int factory)
    {
        var a = new Armor { O = o, Home = factory, P = factory, Id = ++armorSeq };
        Armors.Add(a); return a;
    }

    /// <summary>방면 지정 (−1이면 대기). 플레이어 명령이면 결과 문구</summary>
    public string AssignArmor(Armor a, int front)
    {
        a.Front = front; a.Hold = false; if (a.State is 1 or 2 or 5) { a.State = 0; a.Pts = null; }
        if (front >= 0 && a.State == 0) PlanArmor(a);
        return front >= 0 ? Loc.T("ar.front", N[front].Name) : null;
    }
    /// <summary>플레이어: 고른 사단을 우리 땅의 한 곳으로 보내 거기서 대기시킨다</summary>
    public bool ParkArmor(Armor a, int p)
    {
        if (Owner[p] != a.O) return false;
        var path = LandPath(a.O, a.P, q => q == p, 600000); if (path == null) return false;
        a.Front = -1; a.Pts = path; a.Pos = 0; a.State = 5; a.Hold = true; return true;
    }

    /// <summary>순찰: 방면이 없는 사단은 국경 한 곳을 골라 그쪽으로 가서 지킨다 (사이가 나쁜 이웃의 국경, 가까운 곳일수록 잘 고른다)</summary>
    void PatrolArmor(Armor a)
    {
        if (blist.Count == 0) return;
        int best = -1; float bs = float.MinValue;
        for (int k = 0; k < 80; k++)
        {
            int p = blist[rng.Next(blist.Count)]; if (Owner[p] != a.O) continue;
            int t = -1; foreach (int q in new[] { L(p), R(p), U(p), D(p) }) if (q >= 0 && Owner[q] >= 0 && Owner[q] != a.O) { t = Owner[q]; break; }
            if (t < 0) continue;
            float s = -RelOf(a.O, t) - (float)Math.Sqrt(WrapDist2(p, a.P)) / RS * .8f + (N[a.O].Alert == t ? 40 : 0) + Rand() * 20;
            if (s > bs) { bs = s; best = p; }
        }
        if (best < 0 || best == a.P) return;
        var path = LandPath(a.O, a.P, q => q == best, 300000);
        if (path != null) { a.Pts = path; a.Pos = 0; a.State = 5; }
    }

    /// <summary>우리 땅을 따라 너비 우선 탐색, goal을 만족하는 첫 픽셀까지의 경로</summary>
    int[] LandPath(int o, int from, Func<int, bool> goal, int limit)
    {
        if (goal(from)) return new[] { from };
        epoch++; qt = 0; int h = 0; queue[qt++] = from; seen[from] = epoch; parent[from] = -1;
        while (h < qt && qt < limit)
        {
            int p = queue[h++];
            foreach (int q in new[] { L(p), R(p), U(p), D(p) })
            {
                if (q < 0 || seen[q] == epoch || Owner[q] != o) continue;
                seen[q] = epoch; parent[q] = p; queue[qt++] = q;
                if (goal(q)) { var pts = new List<int>(); for (int s = q; s != -1; s = parent[s]) pts.Add(s); pts.Reverse(); return pts.ToArray(); }
            }
        }
        return null;
    }
    bool Touches(int p, int t) { int l = L(p), r = R(p), u = U(p), d = D(p); return Owner[l] == t || Owner[r] == t || (u >= 0 && Owner[u] == t) || (d >= 0 && Owner[d] == t); }

    /// <summary>방면 국경의 가장 가까운 우리 땅으로 길을 잡는다 (이미 거기면 전선에 선다)</summary>
    void PlanArmor(Armor a)
    {
        if (a.Front < 0 || !N[a.Front].Alive) { a.Front = -1; a.State = 0; return; }
        int f = a.Front;
        if (Touches(a.P, f)) { a.State = 2; a.Pts = null; return; }
        var path = LandPath(a.O, a.P, q => Touches(q, f), 400000);
        if (path == null) { a.State = 0; return; }
        a.Pts = path; a.Pos = 0; a.State = 1;
    }

    /// <summary>틱마다: 편성, 수리, 전력 소모, 격파, 다시 길 잡기, 그리고 공격·방어에 쓸 집계</summary>
    void ArmorTick()
    {
        for (int i = ArmorQueue.Count - 1; i >= 0; i--)
        {
            var q = ArmorQueue[i]; if (Owner[q.Factory] != q.O) { ArmorQueue.RemoveAt(i); continue; }
            q.Prog += .1f / ArmorDays; if (q.Prog < 1) continue;
            ArmorQueue.RemoveAt(i); var a = SpawnArmor(q.O, q.Factory);
            if (q.O == Player) { Toast(Loc.T("ar.ready")); AddFloater(q.Factory, Loc.T("ar.ready_fl"), new Color(.62f, .88f, .73f)); Snd("march"); }
        }
        armorOn.Clear(); armorBy.Clear();
        for (int i = Armors.Count - 1; i >= 0; i--)
        {
            var a = Armors[i];
            if (!N[a.O].Alive) { Armors.RemoveAt(i); continue; }
            // 서 있는 땅을 빼앗기면 격파된다
            if (Owner[a.P] != a.O)
            {
                int by = Owner[a.P]; Armors.RemoveAt(i);
                if (a.O == Player) { Log(Loc.T("ar.lost", by >= 0 ? N[by].Name : Loc.T("hud.empty_land")), true); Toast(Loc.T("ar.lost", by >= 0 ? N[by].Short : Loc.T("hud.empty_land"))); Snd("loss"); }
                continue;
            }
            // 기지를 잃으면 가장 가까운 우리 군사 기지가 새 기지
            if (Owner[a.Home] != a.O || !Buildings.Exists(b => b.P == a.Home && b.T == BType.Base))
            {
                var nb = Buildings.Where(b => b.T == BType.Base && b.Prog >= 1 && Owner[b.P] == a.O).OrderBy(b => WrapDist2(b.P, a.P)).FirstOrDefault();
                if (nb != null) a.Home = nb.P;
            }
            bool fighting = a.State == 2 && a.Front >= 0 && Attacks.Exists(x => x.From == a.O && x.To == a.Front && x.Pool >= 1);
            if (fighting) a.Hp -= .12f;   // 하루 −1.2: 쉬지 않고 싸우면 약 60일 뒤 수리하러 돌아간다
            if (a.State == 4) { a.Hp = Math.Min(100, a.Hp + .5f); if (a.Hp >= 100) { a.State = 0; if (a.Front >= 0) PlanArmor(a); } }
            if (a.Hp < ArmorMinHp && a.State is 0 or 1 or 2 or 5)
            {
                var path = LandPath(a.O, a.P, q => q == a.Home, 600000);
                if (path != null) { a.Pts = path; a.Pos = 0; a.State = 3; if (a.O == Player) Toast(Loc.T("ar.repair", (int)a.Hp)); }
                else a.State = 4;   // 집으로 가는 길이 없으면 그 자리에서 천천히 수리
            }
            // 열흘에 한 번꼴로 다시 길을 잡는다: 전선이 움직이면 사단도 쐐기 끝을 따라간다
            if ((TickN + a.Id) % 10 == 0 && a.Front >= 0 && a.State is 0 or 2) PlanArmor(a);
            // 방면이 없으면 사흘에 한 번꼴로 국경 순찰 (플레이어가 세워 둔 사단은 그대로)
            if ((TickN + a.Id) % 30 == 0 && a.Front < 0 && a.State == 0 && !a.Hold && a.Pts == null && a.Hp >= ArmorMinHp) PatrolArmor(a);
            if (a.State == 2 && a.Hp >= ArmorMinHp && a.Front >= 0) { long k = (long)a.O * 1024 + a.Front + 1; armorOn[k] = armorOn.GetValueOrDefault(k) + 1; }
            if (a.State is 0 or 2 or 5 && a.Hp >= ArmorMinHp) { if (!armorBy.TryGetValue(a.O, out var l)) armorBy[a.O] = l = new(); l.Add(a); }
        }
    }
    /// <summary>프레임마다: 길을 따라 부드럽게 달린다 (도로 수레보다 빠르다)</summary>
    void MoveArmor(float dt)
    {
        foreach (var a in Armors)
        {
            if (a.Pts == null) continue;
            a.Pos += 1.2f * RS * dt;
            int i = Math.Min(a.Pts.Length - 1, (int)a.Pos);
            if (Owner[a.Pts[i]] == a.O) a.P = a.Pts[i];
            if (a.Pos >= a.Pts.Length - 1)
            {
                a.Pts = null;
                a.State = a.State switch { 1 => 2, 3 => 4, 5 => 0, _ => a.State };
            }
        }
    }
    /// <summary>사단이 그리는 위치 (길 위에서는 두 픽셀 사이를 보간)</summary>
    public Vector2 ArmorXY(Armor a) => a.Pts != null && a.Pts.Length > 1 ? LerpPts(a.Pts, a.Pos) : new Vector2(a.P % W, a.P / W);

    /// <summary>방어 보너스: 지키는 사단 반경 안의 땅은 공격 비용 ×1.3</summary>
    bool ArmorGuards(int q, int o)
    {
        if (!armorBy.TryGetValue(o, out var l)) return false;
        long r2 = (long)(ArmorR * ArmorR);
        foreach (var a in l) if (WrapDist2(a.P, q) <= r2) return true;
        return false;
    }
    /// <summary>평야 −40%, 사막 −25%, 산·강은 그대로 (사단이 많을수록 효과가 꽉 찬다)</summary>
    float ArmorTerrain(int q, int n)
    {
        float f = River[q] == 1 ? 1 : Terr[q] == T_PLAIN ? .6f : Terr[q] == T_DESERT ? .75f : 1;
        return 1 + (f - 1) * Math.Min(1, n * .6f);
    }

    /// <summary>AI: 공장이 셋 이상이면 군사 기지를 하나 짓고, 사단을 두 개까지 만들어 가장 큰 전쟁 방면에 보낸다</summary>
    void AiArmor(Nation n)
    {
        if (n.Fac >= (n.Gov == 1 ? 2 : 3) && n.Bases == 0   /* 제국은 공장 둘이면 벌써 기지를 짓는다 */ && n.Money > CostOf(BType.Base, n.Id) + 100 && Rand() < .03f && !Buildings.Exists(b => b.T == BType.Base && Owner[b.P] == n.Id))
        { int sp = AiSpot(n, BType.Factory); if (sp >= 0 && !BaseTownClash(sp, BType.Base)) { n.Money -= CostOf(BType.Base, n.Id); PlaceBuilding(sp, BType.Base); } }
        if (n.Bases > 0 && ArmorCount(n.Id) < Math.Min(2, ArmorCap(n.Id)) && n.Money > ArmorCostOf(n.Id) + 120 && Rand() < .03f)
        {
            var fs = Buildings.Where(b => b.T == BType.Base && b.Prog >= 1 && Owner[b.P] == n.Id).ToList();
            if (fs.Count > 0) { n.Money -= ArmorCostOf(n.Id); ArmorQueue.Add(new ArmorBuild { O = n.Id, Factory = Pick(fs).P }); }
        }
        var war = Attacks.Where(x => x.From == n.Id && x.To >= 0).OrderByDescending(x => x.Pool).FirstOrDefault();
        int want = war?.To ?? -1;
        if (want < 0 && n.Rival >= 0 && NB[n.Id].ContainsKey(n.Rival)) want = n.Rival;
        foreach (var a in Armors) if (a.O == n.Id && a.State is 0 or 2 && a.Front != want && want >= 0) AssignArmor(a, want);
    }
}
