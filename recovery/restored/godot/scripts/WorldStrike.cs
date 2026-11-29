using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 한 번 쓰고 없어지는 특수 수단 두 가지 (공군 탭, 활주로 범위 3배 안에서 원클릭):
/// - 공수부대("공수부대" 연구): 병력 15%를 하늘로 떨군다.
///   우리 포위된 땅에 떨구면 그 지역이 30일 동안 보급을 받아 무너지지 않고 병력이 보태진다.
///   싸우는 적 땅에 떨구면 그 자리를 빼앗아 거기서부터 진격한다 (상륙처럼).
/// - 미사일("로켓" 연구): 싸우는 적 땅의 한 점을 때려 반경 6칸 안 철도를 끊고(길로 돌아간다), 그 나라 병력 −3%·장비 −3%.
/// </summary>
public sealed partial class World
{
    public const int ParaCost = 90, MissileCost = 140, MissileEquip = 20;
    public float StrikeR => AirR * 3;
    readonly Dictionary<int, double> airSupplied = new();   // 지역 → 공수 보급이 끝나는 날

    bool InStrikeRange(int o, int p) => Buildings.Any(b => b.T == BType.Airfield && b.Prog >= 1 && Owner[b.P] == o && WrapDist2(b.P, p) <= (long)(StrikeR * StrikeR));
    public bool AirSupplied(int o, int r) => r >= 0 && airSupplied.TryGetValue((long)0 + r, out var until) && until > Day && RegCtrl[r] == o;

    public string PlayerPara(int p)
    {
        var me = N[Player];
        if (!me.Techs.Contains("air_para")) return Loc.T("build.need_tech", Loc.T("tech.air_para"));
        if (!InStrikeRange(Player, p)) return Loc.T("strike.range");
        int c = Priced(ParaCost); if (me.Money < c) return Loc.T("build.money", c);
        int pool = (int)(me.Troops * .15f); if (pool < 20) return Loc.T("settle.troops");
        int t = Owner[p];
        if (t == Player)
        {
            if (Cut[p] != 1) return Loc.T("para.need_cut");
            int r = RegionAt(p); me.Money -= c; me.Troops -= pool;   // 병력은 포위망 안으로 옮겨 간다 (전체 병력은 그대로)
            me.Troops += pool; if (r >= 0) airSupplied[r] = Day + 30;
            AddFloater(p, Loc.T("para.float_supply"), new Color("#9fe0bb")); Snd("horn"); if (r >= 0) OnRegionFlash?.Invoke(r, new Color("#9fe0bb"));
            return Loc.T("para.supplied", r >= 0 ? RegionName(r) : "");
        }
        if (t < 0 || !AtWar(Player, t) || !IsLand(p)) return Loc.T("strike.need_war");
        float cost = PixCost(p, Player, t) * K * 3;
        me.Money -= c; me.Troops -= pool;
        if (pool < cost) { AddFloater(p, Loc.T("para.float_fail"), new Color("#ff9d93")); Snd("loss"); return Loc.T("para.failed"); }
        SetOwner(p, Player); AddShipAttack(Player, t, pool - cost);
        AddFloater(p, Loc.T("para.float_drop"), new Color("#ffd166")); Snd("horn");
        return Loc.T("para.dropped", N[t].Short);
    }

    public string PlayerMissile(int p)
    {
        var me = N[Player];
        if (!me.Techs.Contains("air_rocket")) return Loc.T("build.need_tech", Loc.T("tech.air_rocket"));
        if (!InStrikeRange(Player, p)) return Loc.T("strike.range");
        int t = Owner[p]; if (t < 0 || t == Player || !AtWar(Player, t)) return Loc.T("strike.need_war");
        int c = Priced(MissileCost); if (me.Money < c) return Loc.T("build.money", c);
        if (me.Equip < MissileEquip) return Loc.T("build.equip", MissileEquip, (int)me.Equip);
        me.Money -= c; me.Equip -= MissileEquip;
        int cut = Strike(p, t);
        AddFloater(p, Loc.T("missile.float", cut), new Color("#ff9d93")); Snd("encircle");
        return Loc.T("missile.hit", N[t].Short, cut);
    }
    /// <summary>p 근처(6칸) 적 철도를 끊고 병력·장비를 깎는다. 끊은 철도 수</summary>
    int Strike(int p, int t)
    {
        long r2 = (long)(6 * RS * 6 * RS); int cut = 0;
        foreach (var e in Edges)
        {
            if (!e.Rail || e.Dead || e.Pts == null || e.Pts.Length == 0) continue;
            int mid = e.Pts[e.Pts.Length / 2]; if (Owner[mid] != t) continue;
            bool near = false; for (int i = 0; i < e.Pts.Length; i += 4) if (WrapDist2(e.Pts[i], p) <= r2) { near = true; break; }
            if (!near) continue; e.Rail = false; e.Rb = 0; cut++;
        }
        var T = N[t]; T.Troops -= T.Troops * .03f; T.Equip = Math.Max(0, T.Equip - T.Equip * .03f);
        if (t == Player) Log(Loc.T("missile.hit_us"), true);
        return cut;
    }
    /// <summary>AI: 하루에 한 번, 연구했고 돈이 넉넉하면 싸우는 적 수도 근처를 미사일로 친다 (활주로 범위 안일 때)</summary>
    void AiStrikeDaily()
    {
        foreach (var n in N)
        {
            if (!n.Alive || n.Id == Player || !n.Techs.Contains("air_rocket") || n.Money < Priced(MissileCost) * 2 || n.Equip < MissileEquip * 3 || Rand() > .05f) continue;
            var at = Attacks.FirstOrDefault(a => a.From == n.Id && a.To >= 0); if (at == null) continue;
            int tp = N[at.To].Cap; if (!InStrikeRange(n.Id, tp)) continue;
            n.Money -= Priced(MissileCost); n.Equip -= MissileEquip; int cut = Strike(tp, at.To);
            if (at.To == Player) OnBanner?.Invoke(Loc.T("missile.banner_us", n.Short, cut), new Color("#ff9d93"));
        }
    }
}
