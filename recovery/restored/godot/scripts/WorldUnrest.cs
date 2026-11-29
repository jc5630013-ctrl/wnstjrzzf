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
    public const float UnrestRevolt = 100, UnrestWarn = 90;

    void InitUnrest() { if (Reg == null) return; RegUnrest = new float[Regions.Length]; regCount = new int[N.Length]; }
    /// <summary>나라가 무리 없이 다스릴 수 있는 지역 수</summary>
    public int AdminCap(Nation n) => 3 + 5 * (n.Admins + n.Colonials) + (int)(n.Mod.Stab / 2);
    /// <summary>지역 r의 불만 목표와 그 까닭 (화면에 보여 줄 이유 목록)</summary>
    public (float target, List<(string key, int v)> why) UnrestTarget(int r, int o)
    {
        var why = new List<(string, int)>(); var n = N[o]; int c = Regions[r].C;
        why.Add(("unrest.base", 10));
        bool admin = AdminAt(c) == o;
        float d = MathF.Sqrt(WrapDist2(c, n.Cap)) / (30 * RS);
        if (!admin && d > 1) why.Add(("unrest.far", (int)Math.Min(30, (d - 1) * 8)));
        if (admin) why.Add(("unrest.admin", -20));
        int home = Home[c]; if (home >= 0 && home != o) why.Add(("unrest.foreign", 30));
        if (Colony != null && Colony[c] == 1) why.Add(("unrest.colony", 15));   // 먼 식민지
        if (Integ[c] < IntegFull) why.Add(("unrest.occ", (int)(20 * (1 - Integ[c] / (float)IntegFull))));
        if (n.Stab < 60) why.Add(("unrest.stab", (int)((60 - n.Stab) * .5f)));
        int over = regCount[o] - AdminCap(n); if (over > 0) why.Add(("unrest.over", Math.Min(30, over * 3)));
        if (GuardCov[c] == o) why.Add(("unrest.garrison", -10));
        if (n.Mod.Stab > 0) why.Add(("unrest.tech", -(int)n.Mod.Stab));
        return (Math.Clamp(why.Sum(x => x.Item2) * 1.25f, 0, 100), why);   // 심한 지역은 100에 닿는다
    }
    /// <summary>CheckRegion에서 하루에 한 번: 지역을 가진 나라 기준으로 불만이 움직이고, 넘치면 봉기</summary>
    void UnrestStep(int r)
    {
        int o = RegCtrl[r]; if (o < 0 || RegUnrest == null) { if (RegUnrest != null) RegUnrest[r] *= .97f; return; }
        var (tg, _) = UnrestTarget(r, o); float before = RegUnrest[r]; RegUnrest[r] += Math.Clamp(tg - RegUnrest[r], -1.5f, 1f);   // 하루 최대 +1 (내려갈 땐 −1.5)
        // 봉기 직전 경고: 우리 지역 불만이 90을 넘는 순간 한 번 (지도에서 그 지역이 번쩍인다)
        if (o == Player && before < UnrestWarn && RegUnrest[r] >= UnrestWarn)
        {
            string nm = RegionName(r); Toast(Loc.T("unrest.warn_toast", nm)); Log(Loc.T("unrest.warn_log", nm, (int)RegUnrest[r]), true); Snd("alarm");
            OnRegionFlash?.Invoke(r, new Color("#ffd166")); AddFloater(Regions[r].C, Loc.T("unrest.warn_float"), new Color("#ffd166"));
        }
        if (RegUnrest[r] >= UnrestRevolt - .01f && Rand() < .08f) Uprising(r, o);
    }
    void Uprising(int r, int o)
    {
        int home = Home[Regions[r].C]; string nm = RegionName(r);
        // 빈 땅에서 시작한 식민지: 예비 슬롯이 남아 있으면 그 지역 이름의 새 나라(공화국)로 독립한다
        if (home < 0 && Colony != null && Colony[Regions[r].C] == 1 && BirthNation(r, o) is int nb && nb >= 0)
        {
            if (o == Player) { OnBanner?.Invoke(Loc.T("colony.indep_banner", nm, N[nb].Name), new Color("#ff7a6b")); Log(Loc.T("colony.indep_log", nm, N[nb].Name), true); Snd("revolt"); OnRegionFlash?.Invoke(r, new Color("#ff7a6b")); }
            else Log(Loc.T("colony.indep_ai", N[nb].Name, N[o].Name));
            return;
        }
        // 예비 슬롯이 없으면 정착민이 떠나 주인 없는 땅이 된다
        if (home < 0 && Colony != null && Colony[Regions[r].C] == 1)
        {
            int lost = 0; foreach (int p in RegPix[r]) if (Owner[p] == o) { SetOwner(p, -1); lost++; } RegUnrest[r] = 0;
            if (o == Player && lost > 0) { OnBanner?.Invoke(Loc.T("colony.lost_banner", nm), new Color("#ff7a6b")); Log(Loc.T("colony.lost_log", nm), true); Snd("revolt"); OnRegionFlash?.Invoke(r, new Color("#ff7a6b")); }
            return;
        }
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
    /// <summary>
    /// 예비 슬롯에서 새 나라를 태어나게 한다: 지역 r (와 불만 60 넘는 같은 주인의 이웃 식민지 지역)을 가져가고,
    /// 이름은 그 지역 이름 + 공화국, 수도는 지역 가운데. 연구는 옛 주인 것을 물려받는다. 빈 슬롯이 없으면 −1
    /// </summary>
    public int BirthNation(int r, int from)
    {
        var R = N.FirstOrDefault(x => x.Info.Reserve && !x.Alive); if (R == null) return -1;
        var regs = new List<int> { r }; for (int k = 0; k < Regions.Length; k++) if (k != r && RegCtrl[k] == from && RegUnrest[k] >= 60 && Colony[Regions[k].C] == 1 && Home[Regions[k].C] < 0 && WrapDist2(Regions[k].C, Regions[r].C) < (long)(40 * RS * 40 * RS)) regs.Add(k);
        int moved = 0; foreach (int k in regs) { foreach (int p in RegPix[k]) if (Owner[p] == from) { SetOwner(p, R.Id); moved++; } RegUnrest[k] = 15; }
        if (moved == 0) return -1;
        var nm = Regions[r].Names; R.Info.Short = nm[0]; R.Info.En = nm[1]; Ui.ResetFlag(R.Id);
        int cap = Regions[r].C; if (Owner[cap] != R.Id) cap = RegPix[r].FirstOrDefault(p => Owner[p] == R.Id); R.Info.Cap = cap; R.Cap = cap; R.Last = cap;
        R.Alive = true; R.Gov = 3; R.Troops = Math.Max(60, moved / (float)K * 25); R.Money = 80; R.Equip = R.Troops / EquipPerTroop; R.Stab = R.StabT = 55; R.Infamy = 0; R.Pow = .8f; R.Overlord = -1;
        R.Techs.Clear(); foreach (var t in N[from].Techs) R.Techs.Add(t); R.Done.Clear(); R.Res = null; R.ResP = 0; ReapplyFocus(R);
        AddRel(R.Id, from, -40, "relw.uprising"); R.Pers = 2;
        return R.Id;
    }
    void CountRegions() { if (regCount == null) return; Array.Clear(regCount); foreach (short o in RegCtrl) if (o >= 0) regCount[o]++; }
}
