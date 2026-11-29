using System;
using System.Collections.Generic;
using System.Linq;

namespace Frontline;

/// <summary>국가 중점이 영구히 바꾸는 값들 (기본 1 또는 0)</summary>
public sealed class Mod
{
    public float Fac = 1, Rail = 1, Train = 1, FacRegen = 1, Cap = 1, Atk = 1, Regen = 1, InfDecay = 1, InfGain = 1, WsCost = 1, Trade = 1, Land = 1;
    public int WsDays, AllyBonus, AllyDays;
}

/// <summary>중점 하나: 갈래(산업·군사·외교·해양) × 단계(0~2), 걸리는 날, 효과</summary>
public sealed class Focus { public string Id; public int Br, Tier, Days; public Action<Mod, Nation, World> Eff; }

/// <summary>
/// 국가 중점(하츠 오브 아이언식): 한 번에 하나, 날이 차면 완료되고 효과가 영구히 붙는다. 같은 갈래는 아래 단계부터.
/// AI도 하나씩 고른다. 웹 프로토타입과 같은 12개.
/// </summary>
public sealed partial class World
{
    public static readonly Focus[] Focuses =
    {
        new() { Id = "F1", Br = 0, Tier = 0, Days = 35, Eff = (m, n, w) => m.Fac *= .8f },
        new() { Id = "F2", Br = 0, Tier = 1, Days = 50, Eff = (m, n, w) => { m.Rail *= .7f; m.Train *= 1.2f; } },
        new() { Id = "F3", Br = 0, Tier = 2, Days = 70, Eff = (m, n, w) => m.FacRegen *= 1.5f },
        new() { Id = "M1", Br = 1, Tier = 0, Days = 35, Eff = (m, n, w) => m.Cap *= 1.15f },
        new() { Id = "M2", Br = 1, Tier = 1, Days = 50, Eff = (m, n, w) => m.Atk *= .92f },
        new() { Id = "M3", Br = 1, Tier = 2, Days = 70, Eff = (m, n, w) => m.Regen *= 1.25f },
        new() { Id = "D1", Br = 2, Tier = 0, Days = 35, Eff = (m, n, w) => { foreach (var o in w.N) if (o.Alive && o.Id != n.Id) w.AddRel(n.Id, o.Id, 8, "relw.focus_mission"); } },
        new() { Id = "D2", Br = 2, Tier = 1, Days = 50, Eff = (m, n, w) => { m.AllyBonus += 15; m.AllyDays += 90; } },
        new() { Id = "D3", Br = 2, Tier = 2, Days = 70, Eff = (m, n, w) => { m.InfDecay *= 2; m.InfGain *= .7f; } },
        new() { Id = "N1", Br = 3, Tier = 0, Days = 35, Eff = (m, n, w) => { m.WsCost *= .75f; m.WsDays -= 1; } },
        new() { Id = "N2", Br = 3, Tier = 1, Days = 50, Eff = (m, n, w) => m.Trade *= 1.3f },
        new() { Id = "N3", Br = 3, Tier = 2, Days = 70, Eff = (m, n, w) => m.Land *= .6f },
    };
    public static Focus FocusById(string id) => Focuses.FirstOrDefault(f => f.Id == id);
    /// <summary>고를 수 있는가: 아직 안 했고, 진행 중이 아니고, 같은 갈래의 아래 단계를 모두 마쳤다</summary>
    public static bool FocusAvail(Nation n, Focus f) => !n.Done.Contains(f.Id) && n.Focus != f.Id && Focuses.All(g => g.Br != f.Br || g.Tier >= f.Tier || n.Done.Contains(g.Id));
    public void PickFocus(Nation n, string id) { n.Focus = id; n.FProg = 0; }
    void FocusTick(Nation n)
    {
        if (n.Focus == null)
        {
            if (n.Id != Player) { var av = Focuses.Where(f => FocusAvail(n, f)).ToList(); if (av.Count > 0) PickFocus(n, Pick(av).Id); }
            return;
        }
        n.FProg += .1f; var fc = FocusById(n.Focus);
        if (n.FProg >= fc.Days)
        {
            n.Done.Add(fc.Id); fc.Eff(n.Mod, n, this); n.Focus = null; n.FProg = 0;
            if (n.Id == Player) { Snd("done"); Toast(Loc.T("focus.done_toast", Loc.T($"focus.{fc.Id}"), Loc.T($"focus.{fc.Id}.desc"))); Log(Loc.T("focus.done_log", Loc.T($"focus.{fc.Id}"), Loc.T($"focus.{fc.Id}.desc"))); }
        }
    }
    /// <summary>불러오기 때: 완료한 중점의 효과를 다시 적용 (관계를 바꾸는 D1은 이미 관계에 들어 있어 빼고)</summary>
    void ReapplyFocus(Nation n) { n.Mod = new Mod(); foreach (var id in n.Done) { var f = FocusById(id); if (f != null && id != "D1") f.Eff(n.Mod, n, this); } }
}
