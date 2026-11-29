using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 봉기 다시 보기: "평소엔 조용하고, 나라가 흔들릴 때 터진다".
/// - 흔들림(Nation.Shock, 0~40): 수도가 포위되면 30, 체제 위기 20, 혼란기 15, 전쟁에서 병력이 바닥나면 15까지 오른다.
///   원인이 사라지면 하루 1씩 빠진다. 남의 본토·식민지 지역 불만 목표에 그대로 더해지고, 그동안은 행정청도 불만을 못 누른다.
///   화면에는 불만 숫자 하나만 보이고, 지역 카드에 "흔들림 +n" 한 줄로 까닭을 알린다.
/// - 연쇄: 한 지역이 독립하면 둘레 50칸 안 같은 주인의 남의 땅 불만이 +20.
/// - 독립 물결: 봉기로 되살아난 나라는 2년 동안 아직 남의 손에 있는 자기 본토 불만을 +15 올린다.
///   옛 주인과 전쟁 중인 나라들은 새 나라에 자금·병력을 보탠다.
/// - 회복: 원인을 없애거나(평화·포위 풀기·위기 진압), 우리 땅 오른쪽 클릭 메뉴에서
///   진압(병력 5%·악명 +2, 불만 −40, 60일에 한 번), 회유(정치력 25, 불만 −20), 독립 인정(남의 본토를 돌려주고 안정도 +5·관계 +20).
/// </summary>
public sealed partial class World
{
    public const int AppeasePp = 25, QuellCdDays = 60;

    // ---------- 나라별 차이: 약자의 도구 ----------
    /// <summary>약한 나라(1830년 국력 1 미만)는 점령지를 더 빨리 통합한다 (0.7 → ×1.3)</summary>
    public float WeakInteg(int o) => o >= 0 && N[o].Info.Power < 1 ? 2 - N[o].Info.Power : 1;
    /// <summary>나라 고르기 난이도: 0 쉬움, 1 보통, 2 어려움 (국력·본토 크기·이웃 수)</summary>
    public static int Difficulty(NationInfo i, int k)
    {
        float cells = i.HomePx / (float)k, s = i.Power * 2 + (cells > 800 ? 1.2f : cells > 150 ? .6f : 0) - Math.Min(6, i.Nbrs?.Length ?? 0) * .12f;
        return s >= 3f ? 0 : s >= 2f ? 1 : 2;   // 161개국 중 쉬움 9 · 보통 48 · 어려움 104 (강대국은 쉬움, 한국은 보통, 아프리카 소국은 어려움)
    }
    /// <summary>시대별 소총 이름: 강대국은 자기 설계, 나머지는 일반 이름</summary>
    public static string WeaponName(Nation n)
    {
        string code = n.Info.Code; int e = Math.Clamp(n.Era, 0, 2);
        string key = $"weap.{e}.{code}"; string v = Loc.T(key); return v != key ? v : Loc.T($"weap.{e}");
    }
    double[] regQuellCd;

    /// <summary>하루 한 번 (CrisisDaily 안에서)</summary>
    void ShockStep(Nation n)
    {
        float want = 0;
        if (n.Cap >= 0 && Cut != null && Cut[n.Cap] != 0) want = Math.Max(want, 30);
        if (n.Crisis > 0) want = Math.Max(want, 20);
        if (n.ChaosUntil > Day) want = Math.Max(want, 15);
        bool war = Attacks.Exists(x => x.To == n.Id || (x.From == n.Id && x.To >= 0));
        if (war && n.CapT > 0 && n.Troops < .3f * n.CapT) want = Math.Max(want, 15);
        float before = n.Shock;
        n.Shock = want > n.Shock ? Math.Min(want, n.Shock + 5) : Math.Max(want, n.Shock - 1);
        if (n.Id == Player && before < 10 && n.Shock >= 10) { Log(Loc.T("shock.start_log"), true); Toast(Loc.T("shock.start_toast")); }
    }

    /// <summary>독립 뒤: 둘레 지역 연쇄, 되살아난 나라의 독립 물결과 외세 지원</summary>
    void AfterIndependence(int r, int from, int newId)
    {
        long r2 = (long)(50 * RS * 50 * RS);
        for (int k = 0; k < Regions.Length; k++)
        {
            if (RegCtrl[k] != from || k == r) continue;
            int h = Home[Regions[k].C]; if (IsCore(from, h)) continue;
            if (WrapDist2(Regions[k].C, Regions[r].C) <= r2) RegUnrest[k] = Math.Min(100, RegUnrest[k] + 20);
        }
        if (newId < 0) return;
        var R = N[newId]; R.FreedAt = Day;
        foreach (var x in N) if (x.Alive && x.Id != newId && x.Id != from && AtWar(x.Id, from)) { float g = Math.Min(30, x.Money * .1f); x.Money -= g; R.Money += g; R.Troops += 10; AddRel(newId, x.Id, 15, "relw.aid"); }
    }

    /// <summary>개발용 (--revoltctx): 가장 가까운 남의 나라 수도 지역을 우리 땅으로 만들고 불만·흔들림을 올린다. 그 지역 가운데 칸</summary>
    public int DevRevolt()
    {
        var me = N[Player]; var foe = N.Where(n => n.Alive && n.Id != Player && n.Cap >= 0).OrderBy(n => WrapDist2(n.Cap, me.Cap)).First();
        int r = Reg[foe.Cap]; foreach (int p in RegPix[r]) if (Owner[p] == foe.Id) SetOwner(p, Player);
        RegCtrl[r] = (short)Player; RegUnrest[r] = 70; me.Shock = 20;
        int c = Regions[r].C; if (Owner[c] != Player) c = RegPix[r].FirstOrDefault(p => Owner[p] == Player); return c;
    }

    // ---------- 플레이어 행동 (우리 땅 오른쪽 클릭) ----------
    public string QuellWhy(int r)
    {
        if (r < 0 || RegCtrl[r] != Player) return Loc.T("rv.not_ours");
        regQuellCd ??= new double[Regions.Length];
        if (regQuellCd[r] > Day) return Loc.T("rv.quell_cd", (int)Math.Ceiling(regQuellCd[r] - Day));
        if (RegUnrest[r] < 10) return Loc.T("rv.calm");
        return null;
    }
    public void Quell(int r)
    {
        var n = N[Player]; regQuellCd ??= new double[Regions.Length];
        n.Troops = Math.Max(0, n.Troops - Math.Max(5, n.Troops * .05f)); GainInfamy(Player, 2);
        RegUnrest[r] = Math.Max(0, RegUnrest[r] - 40); regQuellCd[r] = Day + QuellCdDays;
        Log(Loc.T("rv.quell_log", RegionName(r)), false); Snd("horn");
    }
    public string AppeaseWhy(int r) => r < 0 || RegCtrl[r] != Player ? Loc.T("rv.not_ours") : RegUnrest[r] < 10 ? Loc.T("rv.calm") : N[Player].Pp < AppeasePp ? Loc.T("pp.short", AppeasePp, (int)N[Player].Pp) : null;
    public void Appease(int r) { N[Player].Pp -= AppeasePp; RegUnrest[r] = Math.Max(0, RegUnrest[r] - 20); Log(Loc.T("rv.appease_log", RegionName(r)), false); Snd("done"); }
    /// <summary>남의 본토 지역을 원래 나라에 돌려준다 (망했으면 되살린다). 연쇄 봉기 없이, 관계 +20·안정도 +5</summary>
    public string ReleaseWhy(int r) { if (r < 0 || RegCtrl[r] != Player) return Loc.T("rv.not_ours"); int h = Home[Regions[r].C]; return h < 0 || IsCore(Player, h) ? Loc.T("rv.no_release") : Reg[N[Player].Cap] == r ? Loc.T("rv.no_release") : null; }
    public void Release(int r)
    {
        int h = Home[Regions[r].C]; var R = N[h]; bool revived = !R.Alive; int moved = 0;
        foreach (int p in RegPix[r]) if (Owner[p] == Player) { SetOwner(p, h); moved++; }
        if (moved == 0) return;
        RegUnrest[r] = 10;
        if (revived)
        {
            R.Alive = true; R.Cap = Regions[r].C; if (Owner[R.Cap] != h) R.Cap = RegPix[r].FirstOrDefault(p => Owner[p] == h);
            R.Troops = Math.Max(60, moved / (float)K * 30); R.Money = 60; R.Equip = R.Troops / EquipPerTroop; R.Stab = R.StabT = 60; R.Infamy = 0;
        }
        var me = N[Player]; me.Stab = Math.Min(100, me.Stab + 5);
        AddRel(h, Player, 20, "relw.release"); SetNap(h, Player, 365);
        Log(Loc.T("rv.release_log", RegionName(r), R.Name), false); Snd("done");
    }
}
