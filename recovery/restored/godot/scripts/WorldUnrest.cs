using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 지역 봉기 (큰 나라가 무너지는 규칙, 플레이어도 예외 없음):
/// - 지역마다 불만도 0~100. 하루에 목표값의 3%씩 따라간다.
///   오르는 까닭: 수도·행정청에서 멂, 남의 본토, 통합 안 된 땅, 낮은 안정도, 너무 많은 지역(과팽창: 수도 3 + 행정청 하나당 5 지역을 넘으면).
///   내리는 까닭: 행정청 범위, 요새·초소 주둔, 연구·중점의 안정도.
/// - 80을 넘으면 하루 8% 확률로 봉기: 남의 본토였던 지역은 원래 나라로 독립한다(망한 나라는 되살아난다).
///   불만 60을 넘는 같은 본토의 이웃 지역도 함께 떨어져 나간다. 우리 본토의 봉기는 독립 대신 병력과 안정도를 잃는다.
/// </summary>
public sealed partial class World
{
    public float[] RegUnrest; int[] regCount;
    public const float UnrestRevolt = 80;

    void InitUnrest() { if (Reg == null) return; RegUnrest = new float[Regions.Length]; regCount = new int[N.Length]; }
    /// <summary>나라가 무리 없이 다스릴 수 있는 지역 수</summary>
    public int AdminCap(Nation n) => 3 + 5 * n.Admins + (int)(n.Mod.Stab / 2);
    /// <summary>지역 r의 불만 목표와 그 까닭 (화면에 보여 줄 이유 목록)</summary>
    public (float target, List<(string key, int v)> why) UnrestTarget(int r, int o)
    {
        var why = new List<(string, int)>(); var n = N[o]; int c = Regions[r].C;
        why.Add(("unrest.base", 10));
        bool admin = AdminAt(c) == o;
        float d = MathF.Sqrt(WrapDist2(c, n.Cap)) / (30 * RS);
        if (!admin && d > 1) why.Add(("unrest.far", (int)Math.Min(30, (d - 1) * 8)));
        if (admin) why.Add(("unrest.admin", -20));
        int home = Home[c]; if (home >= 0 && home != o) why.Add(("unrest.foreign", 25));
        if (Integ[c] < IntegFull) why.Add(("unrest.occ", (int)(20 * (1 - Integ[c] / (float)IntegFull))));
        if (n.Stab < 60) why.Add(("unrest.stab", (int)((60 - n.Stab) * .5f)));
        int over = regCount[o] - AdminCap(n); if (over > 0) why.Add(("unrest.over", Math.Min(25, over * 2)));
        if (GuardCov[c] == o) why.Add(("unrest.garrison", -10));
        if (n.Mod.Stab > 0) why.Add(("unrest.tech", -(int)n.Mod.Stab));
        return (Math.Clamp(why.Sum(x => x.Item2), 0, 100), why);
    }
    /// <summary>CheckRegion에서 하루에 한 번: 지역을 가진 나라 기준으로 불만이 움직이고, 넘치면 봉기</summary>
    void UnrestStep(int r)
    {
        int o = RegCtrl[r]; if (o < 0 || RegUnrest == null) { if (RegUnrest != null) RegUnrest[r] *= .97f; return; }
        var (tg, _) = UnrestTarget(r, o); RegUnrest[r] += (tg - RegUnrest[r]) * .03f;
        if (RegUnrest[r] >= UnrestRevolt && Rand() < .08f) Uprising(r, o);
    }
    void Uprising(int r, int o)
    {
        int home = Home[Regions[r].C]; string nm = RegionName(r);
        if (home < 0 || home == o)
        {
            // 우리 본토의 봉기: 독립하지 않는 대신 병력·안정도를 잃고 불만이 조금 풀린다
            // 나라마다 20일에 한 번만: 여러 지역이 한꺼번에 폭동하면 안정도가 하루 −5씩 빠져 1까지 떨어지는 악순환이 있었다
            var n = N[o]; if (n.RiotCd > Day) return;
            n.RiotCd = Day + 20; n.Troops *= .93f; n.Stab = Math.Max(0, n.Stab - 5); RegUnrest[r] = 45;
            if (o == Player) { OnBanner?.Invoke(Loc.T("unrest.riot_banner", nm), new Color("#ff9d93")); Log(Loc.T("unrest.riot_log", nm), true); Snd("revolt"); }
            return;
        }
        // 독립: 같은 본토의 불만 높은 이웃 지역도 함께 (원래 나라가 망했으면 되살아난다)
        var regs = new List<int> { r };
        foreach (var px in new[] { r }) { }
        for (int k = 0; k < Regions.Length; k++) if (k != r && RegCtrl[k] == o && RegUnrest[k] >= 60 && Home[Regions[k].C] == home) regs.Add(k);
        var R = N[home]; bool revived = !R.Alive;
        int moved = 0;
        foreach (int k in regs) { foreach (int p in RegPix[k]) if (Owner[p] == o) { SetOwner(p, home); moved++; } RegUnrest[k] = 20; }
        if (moved == 0) return;
        if (revived)
        {
            R.Alive = true; R.Cap = Regions[r].C; if (Owner[R.Cap] != home) R.Cap = RegPix[r].FirstOrDefault(p => Owner[p] == home);
            R.Troops = Math.Max(60, moved / (float)K * 25); R.Money = 60; R.Equip = R.Troops / EquipPerTroop; R.Stab = R.StabT = 55; R.Infamy = 0;
        }
        else R.Troops += moved / (float)K * 15;
        AddRel(home, o, -40, "relw.uprising");
        string list = string.Join(", ", regs.Take(4).Select(RegionName)) + (regs.Count > 4 ? " …" : "");
        if (o == Player) { OnBanner?.Invoke(Loc.T("unrest.lost_banner", list, R.Short), new Color("#ff7a6b")); Log(Loc.T(revived ? "unrest.revived_log" : "unrest.joined_log", list, R.Name), true); Snd("revolt"); foreach (int k in regs) OnRegionFlash?.Invoke(k, new Color("#ff7a6b")); }
        else if (revived) Log(Loc.T("unrest.ai_revived", R.Name, N[o].Name));
    }
    void CountRegions() { if (regCount == null) return; Array.Clear(regCount); foreach (short o in RegCtrl) if (o >= 0) regCount[o]++; }
}
