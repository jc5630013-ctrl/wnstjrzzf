using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 패배 보고서: 플레이어가 전쟁에서 지고 끝나면(전쟁 점수 −15 이하) 진 까닭 두세 가지와 "다음엔 이렇게"를 짧게 보여 준다.
/// 전쟁 동안 외교 주기마다 상황을 적어 둔다: 상대 쪽 병력이 우리보다 1.3배 넘게 많았던 때, 동시에 싸운 나라 수,
/// 전선 보급이 70% 아래였던 때, 장비 70% 아래, 굶주림, 우리 땅이 포위당한 비율.
/// 새 규칙은 없다. 있는 수치를 모아 보여 줄 뿐이다.
/// </summary>
public sealed partial class World
{
    public sealed class WarLog { public int Samples, Stronger, SupLow, EquipLow, Hungry, MaxFronts; public float MaxCut, MaxRatio; }
    readonly Dictionary<long, WarLog> warLogs = new();
    public event Action<string, List<(string cause, string tip)>> OnWarReport;

    /// <summary>외교 주기마다 (플레이어 전쟁만)</summary>
    void SampleWar(War w)
    {
        if (w.A != Player && w.B != Player) return;
        long k = WarKey(w.A, w.B); if (!warLogs.TryGetValue(k, out var L)) warLogs[k] = L = new WarLog();
        var me = N[Player]; int foe = w.A == Player ? w.B : w.A;
        L.Samples++;
        // 상대 편 병력: 상대 + 상대와 함께 우리와 싸우는 나라들
        var enemies = N.Where(x => x.Alive && x.Id != Player && AtWar(x.Id, Player)).ToList();
        float theirs = enemies.Sum(x => x.Troops), ratio = theirs / Math.Max(1, me.Troops);
        if (ratio > 1.3f) L.Stronger++; L.MaxRatio = Math.Max(L.MaxRatio, ratio);
        L.MaxFronts = Math.Max(L.MaxFronts, enemies.Count);
        var sups = Attacks.Where(x => x.From == Player && x.To >= 0 && x.C.Count > 0).Select(x => SupplyMul(Player, x.C[0])).ToList();
        if (sups.Count > 0 && sups.Average() < .7f) L.SupLow++;
        if (EquipRatio(me) < .7f) L.EquipLow++;
        if (me.Hungry) L.Hungry++;
        L.MaxCut = Math.Max(L.MaxCut, me.CutPx / (float)Math.Max(1, me.Px));
    }

    /// <summary>EndWar 직전: 플레이어가 졌으면 보고서를 띄운다</summary>
    void ReportIfLost(int a, int b)
    {
        if (a != Player && b != Player) return;
        int foe = a == Player ? b : a; long k = WarKey(a, b);
        warLogs.TryGetValue(k, out var L); warLogs.Remove(k);
        if (WarOf(a, b) == null || !N[Player].Alive) return;
        var (score, why) = WarScore(Player, foe); if (score > -15) return;
        L ??= new WarLog(); float S = Math.Max(1, L.Samples);
        var causes = new List<(float sev, string cause, string tip)>();
        if (L.MaxFronts >= 2) causes.Add((L.MaxFronts * .3f, Loc.T("wr.fronts", L.MaxFronts), Loc.T("wr.fronts_tip")));
        if (L.Stronger / S > .4f) causes.Add((L.MaxRatio * .35f, Loc.T("wr.stronger", L.MaxRatio.ToString("0.0")), Loc.T("wr.stronger_tip")));
        if (L.SupLow / S > .3f) causes.Add((L.SupLow / S + .3f, Loc.T("wr.supply"), Loc.T("wr.supply_tip")));
        if (L.EquipLow / S > .3f) causes.Add((L.EquipLow / S + .3f, Loc.T("wr.equip"), Loc.T("wr.equip_tip")));
        if (L.MaxCut > .1f) causes.Add((L.MaxCut * 2 + .2f, Loc.T("wr.cut", (int)(L.MaxCut * 100)), Loc.T("wr.cut_tip")));
        if (L.Hungry > 0) causes.Add((L.Hungry / S + .4f, Loc.T("wr.hungry"), Loc.T("wr.hungry_tip")));
        if (why.Exists(x => x.key == "ws.cap_we")) causes.Add((1.2f, Loc.T("wr.capital"), Loc.T("wr.capital_tip")));
        if (Coals.Exists(c => c.Against == Player && c.Members.Contains(foe))) causes.Add((1f, Loc.T("wr.coalition"), Loc.T("wr.coalition_tip")));
        if (causes.Count == 0) causes.Add((0, Loc.T("wr.generic"), Loc.T("wr.generic_tip")));
        var top = causes.OrderByDescending(c => c.sev).Take(3).Select(c => (c.cause, c.tip)).ToList();
        OnWarReport?.Invoke(Loc.T("wr.title", N[foe].Short, score), top);
        Log(Loc.T("wr.title", N[foe].Short, score) + " · " + string.Join(" / ", top.Select(t => t.cause)), true);
    }
}
