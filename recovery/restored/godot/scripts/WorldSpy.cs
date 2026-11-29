using System;
using System.Collections.Generic;
using System.Linq;

namespace Frontline;

public sealed class SpyOp { public int O, T; public string K; public float Prog; }

/// <summary>
/// 첩보 (1830년부터 가능): 작전은 며칠이 걸린 뒤 성공하거나 발각된다. 웹 프로토타입과 같은 규칙.
/// 정보 수집 · 파괴 공작 · 선동 · 이간질. 성공 확률은 국력 차이로 20~90%, 실패하면 관계 −20·악명 +3.
/// </summary>
public sealed partial class World
{
    public static readonly string[] SpyKinds = { "intel", "sabotage", "incite", "sow" };
    public static readonly Dictionary<string, int> SpyCost = new() { ["intel"] = 40, ["sabotage"] = 80, ["incite"] = 60, ["sow"] = 70 };
    public static readonly Dictionary<string, int> SpyDays = new() { ["intel"] = 5, ["sabotage"] = 10, ["incite"] = 8, ["sow"] = 10 };
    public readonly List<SpyOp> SpyOps = new();

    public int SpyChance(int o, int t) => (int)Math.Round(Math.Clamp(70 - (N[t].Info.Power - N[o].Info.Power) * 25 + (Allied(o, t) ? 10 : 0), 20, 90));
    public bool HasIntel(int o, int t) => N[o].Intel.TryGetValue(t, out var until) && until > Day;

    /// <summary>작전 시작. 안 되면 이유(화면 문구), 되면 null</summary>
    public string StartSpy(int o, int t, string k)
    {
        if (N[o].Money < SpyCost[k]) return Loc.T("build.money", SpyCost[k]);
        if (SpyOps.Exists(x => x.O == o && x.T == t && x.K == k)) return Loc.T("spy.running");
        N[o].Money -= SpyCost[k]; SpyOps.Add(new SpyOp { O = o, T = t, K = k }); return null;
    }
    void SpyTick()
    {
        for (int i = SpyOps.Count - 1; i >= 0; i--)
        {
            var op = SpyOps[i];
            if (!N[op.T].Alive || !N[op.O].Alive) { SpyOps.RemoveAt(i); continue; }
            op.Prog += .1f; if (op.Prog < SpyDays[op.K]) continue;
            SpyOps.RemoveAt(i); ResolveSpy(op);
        }
    }
    void ResolveSpy(SpyOp op)
    {
        int o = op.O, t = op.T; bool me = o == Player, vs = t == Player; var T = N[t]; string name = Loc.T($"spy.{op.K}");
        if (Rand() * 100 > SpyChance(o, t))
        {
            // 관계 내역에 누가 붙잡혔는지 남긴다: 우리 첩보원인지, 우리 땅에서 잡힌 그들의 첩보원인지
            AddRel(o, t, -20, vs ? "relw.spied_on" : "relw.spy"); GainInfamy(o, 3);
            if (me) { Toast(Loc.T("spy.fail", name, T.Short)); Log(Loc.T("spy.fail_log", T.Name, name), true); }
            if (vs) { Toast(Loc.T("spy.caught_toast", N[o].Short, name)); Log(Loc.T("spy.caught", N[o].Name, name)); }
            return;
        }
        string res;
        if (op.K == "intel") { N[o].Intel[t] = Day + 90; res = Loc.T("spy.r.intel"); }
        else if (op.K == "sabotage")
        {
            var rails = Edges.Where(e => e.Rail && e.Build >= 1 && !e.Dead && Owner[Nodes[e.A].P] == t).ToList();
            var bs = Buildings.Where(b => Owner[b.P] == t && b.Prog >= 1).ToList();
            if (rails.Count > 0 && (Rand() < .4f || bs.Count == 0)) { Pick(rails).Rail = false; res = Loc.T("spy.r.rail"); }
            else if (bs.Count > 0) { var b = Pick(bs); b.Prog = .3f; b.Vp = .3f; if (GuardR(b.T) > 0) RecomputeGuard(); res = Loc.T("spy.r.building", Loc.T($"tool.{BKey(b.T)}")); }
            else res = Loc.T("spy.r.nothing");
        }
        else if (op.K == "incite") { T.Troops *= .85f; T.UnrestUntil = Day + 30; res = Loc.T("spy.r.incite"); }
        else
        {
            var ps = N.Where(x => x.Alive && x.Id != t && x.Id != o && (Allied(t, x.Id) || SameCoal(t, x.Id) || NapActive(t, x.Id))).ToList();
            if (ps.Count > 0)
            {
                var p = Pick(ps); AddRel(t, p.Id, -30, "relw.sow");
                if (NapActive(t, p.Id)) NapT[RI(t, p.Id)] = NapT[RI(p.Id, t)] = 0;
                if (Allied(t, p.Id) && RelOf(t, p.Id) < 0) EndAlly(t, p.Id);
                if (SameCoal(t, p.Id) && RelOf(t, p.Id) < -10) LeaveCoal(Rand() < .5f ? t : p.Id);
                res = Loc.T("spy.r.sow", p.Short);
            }
            else res = Loc.T("spy.r.no_friend");
        }
        if (me) { Toast(Loc.T("spy.ok", name, T.Short, res)); Log(Loc.T("spy.ok_log", T.Name, name, res)); }
        if (vs) Log(Loc.T("spy.hit_us", N[o].Name, name, res), true);
    }
    /// <summary>적대적인 AI는 유예 기간 뒤 플레이어에게 공작한다 (선동 또는 파괴)</summary>
    void AiSpy()
    {
        if (Player < 0 || Day < Grace[Diff]) return;
        foreach (var n in N)
        {
            // 우방(연합·동맹·불가침·보호국)은 우리에게 공작하지 않는다
            if (!n.Alive || n.Id == Player || Friends(n.Id, Player) || Rand() > .05f || RelOf(n.Id, Player) > -20 || n.Money < 120) continue;
            StartSpy(n.Id, Player, Rand() < .5f ? "incite" : "sabotage");
        }
    }
}
