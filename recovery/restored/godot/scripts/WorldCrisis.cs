using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 나라가 무너지고 다시 일어서는 규칙 (미정 항목 기획안 1~4):
/// 1) 자동 일시정지: 중요한 일이 생기면 OnAutoPause(종류, 문구)를 부르고, Main이 설정(AutoPause)에 따라 멈춘다.
/// 2) 혁명·쿠데타: 안정도 15 미만이 30일 이어지면 체제가 무너진다. 왕국·제국 → 공화국(혁명), 공화국 → 제국(쿠데타),
///    연방 → 불만 높은 지역이 예비 슬롯으로 분리 독립. 바뀐 뒤 90일 혼란기(회복·세금 −30%). 위기 중 정치력 60으로 진압(악명 +5, 60일 면역).
/// 3) 체제별 깊은 판: 왕국 왕위 계승(약 20년마다, 귀족 충성도 30 미만이면 계승 위기로 본토 지역이 돌아선다),
///    연방 주 자치 20 미만이면 가끔 지역 분리, 공화국 전쟁 피로도(전쟁 하루 +0.1, 평화 −0.2, 50 넘으면 안정도·지지율 하락),
///    제국 과팽창 불만 두 배 (WorldUnrest).
/// 4) 총동원: 정치력 30으로 90일 동안 병력 상한 +30%. 그동안 세금·기차 수입 −25%, 식량을 30% 더 먹는다.
/// </summary>
public sealed partial class World
{
    public event Action<string, string> OnAutoPause;
    void AutoPause(string kind, string msg) => OnAutoPause?.Invoke(kind, msg);

    public const float CrisisStab = 15; public const int CrisisDays = 30, SuppressPp = 60, MobPp = 30, MobDays = 90, ChaosDays = 90;

    /// <summary>하루 한 번 (TickN % 10 == 0)</summary>
    void CrisisDaily()
    {
        foreach (var n in N)
        {
            if (!n.Alive || n.Info.Reserve && n.Info.Short.Length == 0) continue;
            // ---- 2) 혁명 위기 ----
            if (n.Stab < CrisisStab && n.CrisisImmune <= Day)
            {
                n.Crisis++;
                if (n.Crisis == 1 && n.Id == Player) { Log(Loc.T("crisis.start_log", CrisisDays), true); Toast(Loc.T("crisis.start_toast")); Snd("alarm"); AutoPause("crisis", Loc.T("crisis.start_toast")); }
                // AI: 정치력이 있으면 20일째에 진압해 본다
                if (n.Id != Player && n.Crisis == 20 && n.Pp >= SuppressPp && Rand() < .5f) Suppress(n);
                if (n.Crisis >= CrisisDays) Revolution(n);
            }
            else if (n.Stab >= CrisisStab + 10) n.Crisis = 0;
            // ---- 3) 체제별 ----
            if (n.Gov == 0)
            {
                if (n.NextSucc <= 0) n.NextSucc = Day + 2000 + Rand() * 5300;
                if (Day >= n.NextSucc) Succession(n);
            }
            if (n.Gov == 2 && n.G < 20 && Rand() < .01f) Secede(n, 1, "fed");
            bool war = Attacks.Exists(x => (x.From == n.Id && x.To >= 0) || x.To == n.Id);
            n.Weary = Math.Clamp(n.Weary + (war ? .1f : -.2f), 0, 100);
            // ---- 4) 총동원 끝 ----
            if (n.MobUntil > 0 && Day >= n.MobUntil) { n.MobUntil = 0; if (n.Id == Player) Log(Loc.T("mob.end")); }
            // AI 총동원: 공격받고 병력이 모자라면
            if (n.Id != Player && n.MobUntil <= 0 && n.Pp >= MobPp + 20 && n.Troops < .4f * n.CapT && Attacks.Exists(x => x.To == n.Id) && Rand() < .05f) Mobilize(n);
        }
    }

    public string SuppressWhy(Nation n) => n.Crisis <= 0 ? Loc.T("crisis.none") : n.Pp < SuppressPp ? Loc.T("pp.short", SuppressPp, (int)n.Pp) : null;
    public void Suppress(Nation n)
    {
        n.Pp -= SuppressPp; n.Crisis = 0; n.CrisisImmune = Day + 60; GainInfamy(n.Id, 5); n.Troops *= .97f;
        if (n.Id == Player) { Log(Loc.T("crisis.suppressed")); Snd("done"); }
    }

    void Revolution(Nation n)
    {
        n.Crisis = 0; n.CrisisImmune = Day + 180;
        string nm0 = n.Name;
        if (n.Gov == 2) { int k = Secede(n, 2, "fed"); n.ChaosUntil = Day + ChaosDays; n.Stab = Math.Max(n.Stab, 40); if (n.Id == Player && k == 0) Log(Loc.T("crisis.fed_none"), true); return; }
        int to = n.Gov == 3 ? 1 : 3;
        n.Gov = to; n.Reform = null; n.ReformCdUntil = Day + ReformCd; n.G = 50; if (to == 3) n.NextElect = Day + ElectDays;
        n.ChaosUntil = Day + ChaosDays; n.Stab = 50; n.Troops *= .85f; n.Pp *= .5f; n.MobUntil = 0;
        string key = to == 3 ? "crisis.revolution" : "crisis.coup";
        if (n.Id == Player) { OnBanner?.Invoke(Loc.T(key + "_banner", n.Name), new Color("#ff9d93")); Log(Loc.T(key + "_log", nm0, n.Name), true); Snd("revolt"); AutoPause("crisis", Loc.T(key + "_banner", n.Name)); }
        else if (NB[Player].ContainsKey(n.Id)) Log(Loc.T(key + "_ai", nm0, n.Name));
    }

    /// <summary>불만 높은 우리 본토(또는 아무) 지역 count개가 예비 슬롯 새 나라로 떨어져 나간다. 떨어져 나간 수</summary>
    int Secede(Nation n, int count, string why)
    {
        int done = 0;
        for (int k = 0; k < count; k++)
        {
            int best = -1; float bu = 55;
            for (int r = 0; r < Regions.Length; r++) if (RegCtrl[r] == n.Id && Regions[r].C != n.Cap && RegUnrest[r] > bu) { bu = RegUnrest[r]; best = r; }
            if (best < 0) break;
            int nb = BirthNation(best, n.Id); if (nb < 0) break;
            N[nb].Gov = n.Gov == 2 ? 3 : n.Gov; done++;
            if (n.Id == Player) { OnBanner?.Invoke(Loc.T($"secede.{why}_banner", RegionName(best), N[nb].Name), new Color("#ff7a6b")); Log(Loc.T($"secede.{why}_log", RegionName(best), N[nb].Name), true); Snd("revolt"); OnRegionFlash?.Invoke(best, new Color("#ff7a6b")); }
            else if (NB[Player].ContainsKey(n.Id)) Log(Loc.T("secede.ai", N[nb].Name, n.Name));
        }
        return done;
    }

    void Succession(Nation n)
    {
        n.NextSucc = Day + 5500 + Rand() * 3600;   // 다음 왕은 15~25년 뒤
        if (n.G < 30)
        {
            // 계승 위기: 왕위를 노리는 귀족이 본토 지역 하나를 데리고 떨어져 나간다
            n.Stab = Math.Max(0, n.Stab - 10); n.G = 45;
            int k = Secede(n, 1, "succ");
            if (n.Id == Player && k == 0) { Log(Loc.T("succ.crisis_log"), true); Toast(Loc.T("succ.crisis_toast")); }
            if (n.Id == Player) AutoPause("crisis", Loc.T("succ.crisis_toast"));
        }
        else
        {
            n.G = Math.Max(0, n.G - 10); n.Stab = Math.Max(0, n.Stab - 3);
            if (n.Id == Player) { Log(Loc.T("succ.ok_log")); Toast(Loc.T("succ.ok_toast")); }
        }
    }

    public string MobWhy(Nation n) => n.MobUntil > Day ? Loc.T("mob.already", (int)Math.Ceiling(n.MobUntil - Day)) : n.Pp < MobPp ? Loc.T("pp.short", MobPp, (int)n.Pp) : null;
    public void Mobilize(Nation n)
    {
        n.Pp -= MobPp; n.MobUntil = Day + MobDays;
        if (n.Id == Player) { Log(Loc.T("mob.start", MobDays)); Snd("horn"); }
    }
    /// <summary>체제 위기·총동원이 곱하는 값: 병력 상한, 수입(세금·기차), 회복, 식량</summary>
    public float MobCap(Nation n) => n.MobUntil > Day ? 1.3f : 1;
    public float IncomeMul(Nation n) => (n.MobUntil > Day ? .75f : 1) * (n.ChaosUntil > Day ? .7f : 1);
    public float ChaosRegen(Nation n) => n.ChaosUntil > Day ? .7f : 1;
}
