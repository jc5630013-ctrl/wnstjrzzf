using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

public sealed class Coalition { public string Name; public readonly List<int> Members = new(); public int Against = -1; }   // Against: 대항 동맹이면 그 표적
public sealed class Proposal { public int From; public string Kind; public double Exp; public string Why; public List<Term> Terms = new(); public string Text; }
/// <summary>플레이어가 보낸 요청: 상대가 며칠 생각한 뒤 답한다 (답하는 날 판단).</summary>
public sealed class Ask { public int T; public string Label; public Func<bool> Test; public Action Yes; public string Hint; public double Due, From; public int D; public bool Peace; }
public sealed class Plot { public int T; public double At; }

/// <summary>
/// 외교와 정치: 불가침·동맹·연합, 제안과 답변, 경계(악명), 정치력, 체제별 게이지, 배신, 물가, 악명 줄이기, 포위.
/// 웹 프로토타입(frontline.html)의 규칙을 그대로 옮겼다.
/// </summary>
public sealed partial class World
{
    public const int AllyDays = 180, InfAlert = 30, InfMax = 100, PpMax = 300, ElectDays = 1461, ReformPp = 50, Repar = 100;
    public static readonly Dictionary<string, int> PPC = new() { ["nap"] = 10, ["coal"] = 20, ["ally"] = 25, ["mil"] = 40, ["swap"] = 20, ["mission"] = 30, ["peace"] = 40, ["prot"] = 50 };
    public static readonly float[] AiPincer = { .1f, .35f, .7f };

    public float[] NapT, AllyT;
    public readonly List<Coalition> Coals = new();
    public readonly List<Proposal> Proposals = new();
    public readonly List<Ask> Asks = new();
    public float PriceIdx = 1, PriceTarget = 1, PriceWar = 1, PriceMoney = 1;

    void InitDiplo()
    {
        int c = N.Length; NapT = new float[c * c]; AllyT = new float[c * c]; MilPact = new bool[c * c];
        Coals.Clear(); Proposals.Clear(); Asks.Clear(); SpyOps.Clear(); ResetSea(); PriceIdx = PriceTarget = 1; if (RegUnrest != null) Array.Clear(RegUnrest);
        foreach (var n in N)
        {
            n.Coal = null; n.Alert = -1; n.Pp = 20; n.G = 60; n.NextElect = ElectDays; n.TraitorUntil = 0; n.Plot = null;
            n.MissionCd.Clear(); n.AskCd.Clear(); n.Intel.Clear(); n.HelpCd = 0; n.Mod = new Mod(); n.Focus = null; n.FProg = 0; n.Done.Clear(); n.PropCd = 0; n.CutPx = 0; n.GainT = n.LossT = n.HomeLossT = 0; n.CutWarned = false; n.RegenCut = 1;
        }
    }

    // ---------- treaties ----------
    int RI(int a, int b) => a * N.Length + b;
    public bool Allied(int a, int b) => a >= 0 && b >= 0 && a != b && AllyT[RI(a, b)] > Day;
    public bool NapActive(int a, int b) => a >= 0 && b >= 0 && a != b && NapT[RI(a, b)] > Day;
    public bool SameCoal(int a, int b) => a >= 0 && b >= 0 && N[a].Coal != null && N[a].Coal == N[b].Coal;
    public bool Friends(int a, int b) => SameCoal(a, b) || NapActive(a, b) || Allied(a, b) || IsProt(a, b);
    public bool AtWar(int a, int b) => Attacks.Exists(x => (x.From == a && x.To == b) || (x.From == b && x.To == a)) || Ships.Exists(s => !s.Aid && ((s.O == a && s.To == b) || (s.O == b && s.To == a)));
    public void SetNap(int a, int b, int days) => NapT[RI(a, b)] = NapT[RI(b, a)] = (float)(Day + days);
    public void SetAlly(int a, int b) => AllyT[RI(a, b)] = AllyT[RI(b, a)] = (float)(Day + AllyDays + Math.Max(N[a].Mod.AllyDays, N[b].Mod.AllyDays));
    public double AllyLeft(int a, int b) => AllyT[RI(a, b)] - Day;
    public double NapLeft(int a, int b) => NapT[RI(a, b)] - Day;
    public void EndAlly(int a, int b) => AllyT[RI(a, b)] = AllyT[RI(b, a)] = (float)(Day - 1);

    // ---------- 군사동맹 ----------
    // 보통 동맹은 지켜 주기만 한다(우리가 위험할 때 돕는다). 군사동맹은 동맹 위에 한 단계 더: 한쪽이 전쟁을 시작하면
    // (공격이든 방어든) 다른 쪽도 그 상대와 전쟁에 들어가 국경에서 함께 친다. 동맹이 끝나면 군사동맹도 끝난다.
    public bool[] MilPact;
    public const int MilPp = 40;
    public bool Mil(int a, int b) => MilPact != null && Allied(a, b) && MilPact[RI(a, b)];
    public void SetMil(int a, int b, bool on) { MilPact ??= new bool[N.Length * N.Length]; MilPact[RI(a, b)] = MilPact[RI(b, a)] = on; }
    /// <summary>a가 b와 전쟁을 시작했다: a의 군사동맹국이 b와 이웃이면 함께 공격한다 (b의 군사동맹국도 b를 도와 a를 친다)</summary>
    void MilJoin(int a, int b)
    {
        if (MilPact == null || a < 0 || b < 0) return;
        foreach (var (side, foe) in new[] { (a, b), (b, a) })
            foreach (var m in N)
            {
                // 군사동맹은 공격·방어 모두, 보통 동맹(AI끼리)은 공격받은 쪽을 절반 확률로 지킨다
                bool pact = Mil(side, m.Id) || (side == b && m.Id != Player && side != Player && Allied(side, m.Id) && Rand() < .5f);
                if (!m.Alive || m.Id == side || m.Id == foe || !pact || Friends(m.Id, foe) || WarOf(m.Id, foe) != null) continue;
                if (NB[m.Id] == null || !NB[m.Id].ContainsKey(foe)) continue;   // 국경이 닿는 동맹국만 싸운다
                StartWar(m.Id, foe);
                // 플레이어도 자동 참전: 병력 25%로 국경에서 함께 친다
                if (m.Id == Player) { AddRel(m.Id, foe, -20, "relw.war"); LaunchQuiet(m.Id, foe, .25f); Log(Loc.T("mil.called_us", N[side].Name, N[foe].Name), true); OnBanner?.Invoke(Loc.T("mil.called_us_toast", N[side].Short, N[foe].Short), new Color("#ffd166")); Snd("alarm"); continue; } AddRel(m.Id, foe, -20, "relw.war"); LaunchQuiet(m.Id, foe, .3f);
                if (side == Player) { Log(Loc.T("mil.joined", m.Name, N[foe].Name)); Toast(Loc.T("mil.joined_toast", m.Short, N[foe].Short)); }
                else if (foe == Player) { Log(Loc.T("mil.joined_vs_us", m.Name, N[side].Name), true); Toast(Loc.T("mil.joined_vs_us_toast", m.Short)); }
            }
    }

    public Coalition FormCoal(int a, int b)
    {
        var c = new Coalition { Name = Loc.T("coal.name", N[a].Short) }; c.Members.Add(a); c.Members.Add(b);
        Coals.Add(c); N[a].Coal = c; N[b].Coal = c;
        if (a == Player || b == Player) Log(Loc.T("log.coal_formed", c.Name));
        return c;
    }
    public void JoinCoal(int a, Coalition c)
    {
        if (c.Members.Contains(a)) return; c.Members.Add(a); N[a].Coal = c;
        if (c.Members.Contains(Player)) Log(Loc.T("log.coal_join", N[a].Name, c.Name));
    }
    public void LeaveCoal(int a)
    {
        var c = N[a].Coal; if (c == null) return; c.Members.Remove(a); N[a].Coal = null;
        if (c.Members.Count < 2)
        {
            bool mine = c.Members.Contains(Player);
            foreach (int m in c.Members) N[m].Coal = null; Coals.Remove(c);
            if (mine) Log(Loc.T("log.coal_gone", c.Name), true);
        }
    }

    /// <summary>AI 나라 a가 b와 kind(nap, ally, coal)를 맺을 마음이 있는가</summary>
    public bool Willing(int a, int b, string kind)
    {
        if (AtWar(a, b)) return false;
        float s = RelOf(a, b) + (N[a].Gov == N[b].Gov ? 20 : 0);
        if (kind == "nap") { if (N[b].Troops > N[a].Troops * 1.2f) s += 15; return s > -5; }
        if (Attacks.Exists(x => x.To == a && x.From != b)) s += 20;
        if (N[a].Alert >= 0 && N[a].Alert == N[b].Alert) s += 25;
        s += N[b].Mod.AllyBonus;   // 중점 "동맹 체계"
        if (kind == "mil") return Allied(a, b) && s > 55;   // 군사동맹: 이미 동맹이고 사이가 아주 좋아야
        return kind == "ally" ? s > 30 : s > 25;
    }

    /// <summary>우방을 공격하면 조약이 깨지고 배신이 된다</summary>
    void BreakTies(int a, int b)
    {
        var kinds = new List<string>();
        if (Allied(a, b)) { EndAlly(a, b); kinds.Add(Loc.T("tie.ally")); }
        if (NapActive(a, b)) { NapT[RI(a, b)] = NapT[RI(b, a)] = 0; kinds.Add(Loc.T("tie.nap")); }
        if (SameCoal(a, b)) { LeaveCoal(a); kinds.Add(Loc.T("tie.coal")); }
        if (IsProt(a, b)) { if (N[a].Overlord == b) N[a].Overlord = -1; else N[b].Overlord = -1; kinds.Add(Loc.T("tie.prot")); }
        if (kinds.Count > 0) Betray(a, b, string.Join("·", kinds));
    }
    void Betray(int a, int b, string what)
    {
        var A = N[a]; A.Infamy = Math.Min(InfMax, A.Infamy + 25); A.TraitorUntil = Day + 365;
        AddRel(a, b, -50, "relw.betray"); foreach (var n in N) if (n.Alive && n.Id != a && n.Id != b) AddRel(a, n.Id, -10, "relw.traitor");
        if (a == Player) { Log(Loc.T("log.betray_me", N[b].Name, what), true); Toast(Loc.T("toast.betray_me")); }
        else if (b == Player) { Log(Loc.T("log.betray_us", A.Name, what), true); Toast(Loc.T("toast.betray_us", A.Short)); }
        else if (NB[Player].ContainsKey(a) || NB[Player].ContainsKey(b)) Log(Loc.T("log.betray_other", A.Name, N[b].Name));
    }

    /// <summary>전쟁 시작: 관계·악명, 우리가 공격받으면 기록, 연합은 함께 반격한다</summary>
    void OnWar(int a, int b, bool quiet)
    {
        // 적국으로 지정해 둔 나라(명분)와의 전쟁은 악명이 절반
        float inf = N[b].Info.Small > 1.5f ? 9 : 6; if ((N[a].Enemy == b && N[a].EnemySince + 30 <= Day) || N[a].Cores.Contains(b)) inf *= .5f;   // 결성 국가는 남은 회원국에 명분이 있다
        AddRel(a, b, -25, "relw.war"); GainInfamy(a, inf); StartWar(a, b);
        MilJoin(a, b);
        if (b == Player)
        {
            Snd("alarm");
            var why = N[a].AtkWhy; AutoPause("war", Loc.T("autopause.war", N[a].Name));
            Log(string.IsNullOrEmpty(why) ? Loc.T("log.attacked", N[a].Name) : Loc.T("log.attacked_why", N[a].Name, why), true);
            if (!string.IsNullOrEmpty(why)) Toast(Loc.T("toast.attack_why", N[a].Short, why));
        }
        var c = N[b].Coal; if (c == null || quiet) return;
        foreach (int m in c.Members.ToList())
        {
            if (m == b || m == a || !N[m].Alive) continue; AddRel(a, m, -10, "relw.coal_attack");
            if (m == Player) { Log(Loc.T("log.coal_hit", N[b].Name, N[a].Name), true); continue; }
            var M = N[m];
            if (NB[m].ContainsKey(a) && !Friends(m, a) && M.Troops > .4f * M.CapT && (RelOf(m, a) < 0 || Rand() < .4f)) LaunchQuiet(m, a, .25f);
        }
    }
    void GainInfamy(int a, float v) { if (a >= 0 && N[a].Gov != 1) N[a].Infamy = Math.Min(InfMax, N[a].Infamy + v * N[a].Mod.InfGain); }

    /// <summary>경계: 악명 30 이상인 이웃을 지켜본다 (그 국경 방어 +15%). 우리 악명이 높으면 이웃과 관계가 식는다</summary>
    void UpdateAlerts()
    {
        var onMe = new List<string>();
        foreach (var n in N)
        {
            if (!n.Alive) continue; int best = -1; float bi = InfAlert;
            foreach (var kv in NB[n.Id]) { int b = kv.Key; if (b < 0 || Friends(n.Id, b)) continue; if (N[b].Infamy >= bi) { bi = N[b].Infamy; best = b; } }
            if (n.Alert != best) { if (best == Player && n.Id != Player) onMe.Add(n.Short); n.Alert = best; }
        }
        if (onMe.Count > 0) Log(Loc.T("log.alert_on_us", string.Join(", ", onMe)), true);
        float pi = N[Player].Infamy; if (pi > 20) foreach (var kv in NB[Player]) if (kv.Key >= 0) AddRel(Player, kv.Key, -pi * .02f, "relw.infamy");
    }

    /// <summary>AI끼리의 외교: 휴전, 관계 표류, 국경 분쟁, 연합·불가침</summary>
    void AiDiplomacy()
    {
        P("d.alerts", UpdateAlerts);
        for (int i = Attacks.Count - 1; i >= 0; i--)
        {
            var at = Attacks[i]; var A = N[at.From];
            if (at.From == Player || at.To < 0 || A.Troops > .15f * A.CapT || at.Pool > A.Troops * .5f) continue;
            EndAttack(i); SetNap(at.From, at.To, 30); AddRel(at.From, at.To, 10, "relw.truce"); if (!AtWar(at.From, at.To)) EndWar(at.From, at.To);
            if (at.To == Player) Log(Loc.T("log.truce", A.Name));
        }
        var alive = N.Where(n => n.Alive && n.Id != Player).ToList();
        for (int k = 0; k < 6 && alive.Count > 0; k++)
        {
            var A = Pick(alive); var ns = NB[A.Id].Keys.Where(b => b >= 0 && b != Player && N[b].Alive).ToList(); if (ns.Count == 0) continue;
            foreach (int b in ns)
            {
                bool riv = A.Rival == b || N[b].Rival == A.Id;
                float bas = (riv ? -30 : A.Gov == N[b].Gov ? 15 : 0) - (A.Infamy + N[b].Infamy) * .4f;
                AddRel(A.Id, b, (bas - RelOf(A.Id, b)) * .03f - .1f);
            }
            if (Rand() < .04f) AddRel(A.Id, Pick(ns), -18, "relw.dispute");
            int t = Pick(ns);
            // AI끼리도 동맹을 맺고, 사이가 아주 좋으면 군사동맹으로 올린다. 동맹이 끝나 가면 다시 맺는다
            if (Allied(A.Id, t)) { if (MilPact != null && !Mil(A.Id, t) && Rand() < .08f && Willing(A.Id, t, "mil") && Willing(t, A.Id, "mil")) { SetMil(A.Id, t, true); if (NB[Player].ContainsKey(A.Id) || NB[Player].ContainsKey(t)) Log(Loc.T("mil.ai_formed", A.Name, N[t].Name)); } else if (AllyLeft(A.Id, t) < 20 && RelOf(A.Id, t) > 20) SetAlly(A.Id, t); continue; }
            if (Friends(A.Id, t)) continue;
            if (Rand() < .12f && Willing(A.Id, t, "ally") && Willing(t, A.Id, "ally")) { SetAlly(A.Id, t); if (NB[Player].ContainsKey(A.Id) || NB[Player].ContainsKey(t)) Log(Loc.T("ally.ai_formed", A.Name, N[t].Name)); continue; }
            if (Rand() < .5f)
            {
                if (!Willing(A.Id, t, "coal") || !Willing(t, A.Id, "coal")) continue;
                var cb = N[t].Coal; var ca = A.Coal;
                if (cb != null && ca == null && cb.Members.Count < 6) JoinCoal(A.Id, cb);
                else if (ca != null && cb == null && ca.Members.Count < 6) JoinCoal(t, ca);
                else if (ca == null && cb == null) FormCoal(A.Id, t);
            }
            else if (Willing(A.Id, t, "nap") && Willing(t, A.Id, "nap")) SetNap(A.Id, t, 60);
        }
        P("d.trade", AiTrade); P("d.peace", PeaceTick); P("d.counter", CounterTick);
    }

    /// <summary>위험에 처한 플레이어를 AI 동맹이 돕는다: 공격자를 치거나, 육로로 병력을, 아니면 자금을</summary>
    void AllyHelp()
    {
        if (Player < 0 || !N[Player].Alive) return; var me = N[Player];
        float threat = Attacks.Where(a => a.To == Player).Sum(a => a.Pool);
        if (threat <= 0 || (threat < me.Troops * .4f && me.Troops > .3f * me.CapT)) return;
        foreach (var A in N)
        {
            if (!A.Alive || A.Id == Player || !Allied(A.Id, Player) || A.HelpCd > Day || A.Troops < .5f * A.CapT || UnderAttack(A.Id)) continue;
            var atk = Attacks.Find(x => x.To == Player && NB[A.Id].ContainsKey(x.From) && !Friends(A.Id, x.From));
            string msg = null;
            if (atk != null) { LaunchQuiet(A.Id, atk.From, .35f); msg = Loc.T("help.strike", N[atk.From].Short); }
            else if (SendTroopsTo(A.Id, Player, .25f) is string sent) msg = sent;
            else if (A.Money > 60) { int m = (int)Math.Round(Math.Min(150, A.Money * .3f)); A.Money -= m; me.Money += m; msg = Loc.T("help.money", m); }
            if (msg != null) { A.HelpCd = Day + 30; Log(Loc.T("log.ally_help", A.Name, msg)); Toast(Loc.T("toast.ally_help", A.Short, msg)); }
        }
    }

    public bool UnderAttack(int n) => Attacks.Exists(a => a.To == n && !Friends(a.From, n));

    /// <summary>연합 회원이 공격받으면, 공격받지 않는 다른 회원들이 병력을 조금씩 보낸다</summary>
    void CoalHelp()
    {
        foreach (var c in Coals.ToList())
        {
            if (c.Members.Count < 2) continue;
            foreach (int m in c.Members.ToList())
            {
                if (!N[m].Alive) continue;
                float threat = Attacks.Where(a => a.To == m && !c.Members.Contains(a.From)).Sum(a => a.Pool);
                if (threat <= 0 || threat < N[m].Troops * .25f) continue;
                foreach (int h in c.Members)
                {
                    var A = N[h];
                    if (h == m || h == Player || !A.Alive || A.HelpCd > Day || A.Troops < .45f * A.CapT || UnderAttack(h) || RelOf(h, m) < -10) continue;
                    if (Rand() > .5f) continue;
                    var sent = SendTroopsTo(h, m, .12f + Rand() * .08f); if (sent == null) continue;
                    A.HelpCd = Day + 30; AddRel(m, h, 4, "relw.troops");
                    if (m == Player) { Log(Loc.T("log.coal_help", A.Name, c.Name, sent)); Toast(Loc.T("toast.ally_help", A.Short, sent)); }
                }
            }
        }
    }

    // ---------- the player's requests for help ----------
    /// <summary>상대가 무리 없이 내줄 만한 병력: 관계·연합·우리가 위험한지에 따라 정해지고, 자기가 공격받거나 병력이 모자라면 줄어든다</summary>
    public int AskTroopsLimit(int t)
    {
        var n = N[t]; float rel = RelOf(t, Player); if (rel < 0) return 0;
        float f = Math.Clamp(.05f + rel / 250f + (SameCoal(t, Player) ? .05f : 0) + (UnderAttack(Player) ? .1f : 0), 0, .4f);
        if (UnderAttack(t)) f *= .3f; if (n.Troops < .4f * n.CapT) f *= .5f;
        return (int)(n.Troops * f / 10) * 10;
    }
    /// <summary>상대가 무리 없이 내줄 만한 자금 (상인형은 더 후하다)</summary>
    public int AskMoneyLimit(int t)
    {
        var n = N[t]; float rel = RelOf(t, Player); if (rel < 0) return 0;
        float f = Math.Clamp(.05f + rel / 200f + (n.Pers == 1 ? .1f : 0) + (SameCoal(t, Player) ? .05f : 0) + (UnderAttack(Player) ? .05f : 0), 0, .5f);
        return (int)(n.Money * f / 10) * 10;
    }
    // 무리 없는 양이면 받아들이고, 1.3배까지는 반반, 그 이상은 거절
    bool AskOk(int amt, int lim) => amt <= lim || (amt <= lim * 1.3f && Rand() < .45f);
    public string AskTroops(int t, int amt)
    {
        var me = N[Player]; me.AskCd[t] = Day + 30; var n = N[t];
        return AskFor(t, Loc.T("ask.troops_n", amt.ToString("N0")),
            () => AskOk(amt, AskTroopsLimit(t)),
            () => { var r = SendTroopsTo(t, Player, Math.Min(1f, amt / Math.Max(1f, n.Troops))); if (r == null) Toast(Loc.T("ctx.troops_no_route")); else Log(Loc.T("log.ally_help", n.Name, r)); },
            Loc.T("ask.troops_hint"));
    }
    public string AskMoney(int t, int amt)
    {
        var me = N[Player]; me.AskCd[t] = Day + 30; var n = N[t];
        return AskFor(t, Loc.T("ask.money", amt),
            () => AskOk(amt, AskMoneyLimit(t)),
            () => { int m = (int)Math.Min(amt, n.Money); n.Money -= m; me.Money += m; AddRel(t, Player, -Math.Min(8, 1 + m / 50f), "relw.asked"); },
            Loc.T("ask.money_hint"));
    }

    // ---------- proposals to the player ----------
    /// <summary>제안할 이유: 국경, 가까운 수도, 같은 경계 대상, 같은 적. 없으면 null</summary>
    string NearWhy(Nation n)
    {
        if (NB[Player].ContainsKey(n.Id)) return Loc.T("why.border");
        if (WrapDist2(n.Cap, N[Player].Cap) < (long)(50 * RS * 50 * RS)) return Loc.T("why.near");
        if (n.Alert >= 0 && n.Alert == N[Player].Alert) return Loc.T("why.same_alert", N[n.Alert].Short);
        var foe = Attacks.Find(x => x.To == Player && x.From != n.Id && (n.Rival == x.From || RelOf(n.Id, x.From) < -30));
        return foe != null ? Loc.T("why.common_foe", N[foe.From].Short) : null;
    }
    /// <summary>제안할 만한 강한 이유: 함께 경계하는 나라나 공동의 적이 있거나, 국경을 맞대고 사이가 아주 좋을 때(+30). 없으면 null</summary>
    string StrongWhy(Nation n)
    {
        if (n.Alert >= 0 && n.Alert == N[Player].Alert) return Loc.T("why.same_alert", N[n.Alert].Short);
        var foe = Attacks.Find(x => x.To == Player && x.From != n.Id && (n.Rival == x.From || RelOf(n.Id, x.From) < -30));
        if (foe != null) return Loc.T("why.common_foe", N[foe.From].Short);
        if (NB[Player].ContainsKey(n.Id) && RelOf(n.Id, Player) > 30) return Loc.T("why.border");
        return null;
    }
    void AiPropose()
    {
        foreach (var p in Proposals) if (p.Exp <= Day) N[p.From].PropCd = Day + 45;
        Proposals.RemoveAll(p => p.Exp <= Day || !N[p.From].Alive);
        bool Ready(Nation n) => n.PropCd <= Day;
        foreach (var n in N)
            // 동맹 갱신은 이유가 있을 때만: 사이가 꽤 좋고(+25) 함께 경계하는 적·공동의 적·같은 연합 같은 까닭이 있어야 한다
            if (n.Alive && n.Id != Player && Ready(n) && Allied(n.Id, Player) && AllyLeft(n.Id, Player) < 20 && !Proposals.Exists(p => p.From == n.Id) && RelOf(n.Id, Player) > 25
                && (SameCoal(n.Id, Player) || (n.Alert >= 0 && n.Alert == N[Player].Alert) || Attacks.Exists(x => x.To == Player && (n.Rival == x.From || RelOf(n.Id, x.From) < -30))))
                Proposals.Add(new Proposal { From = n.Id, Kind = "renew", Exp = Day + 15, Why = SameCoal(n.Id, Player) ? Loc.T("why.same_coal") : NearWhy(n) ?? Loc.T("why.expiring") });
        AiPeaceOffers();
        if (Proposals.Count >= 3 || Rand() > .35f) return;
        var scored = N.Where(n => n.Alive && n.Id != Player && Ready(n) && !Proposals.Exists(p => p.From == n.Id) && !AtWar(n.Id, Player) && StrongWhy(n) != null)
            .Select(n => (n, s: RelOf(n.Id, Player) + (n.Gov == N[Player].Gov ? 10 : 0) + (n.Alert >= 0 && n.Alert == N[Player].Alert ? 20 : 0) + (NB[Player].ContainsKey(n.Id) ? 5 : 0)))
            .Where(x => x.s > 20).OrderByDescending(x => x.s).Take(5).ToList();
        if (scored.Count == 0) return; var (c, s) = Pick(scored);
        string kind = null;
        // 같은 연합이면 불가침은 의미가 없다 (연합이 이미 서로 지킨다): 동맹만 제안한다
        bool sameCoal = SameCoal(c.Id, Player);
        if (!NapActive(c.Id, Player) && !Allied(c.Id, Player)) kind = s > 40 ? "ally" : sameCoal ? null : "nap";
        else if (!Allied(c.Id, Player) && s > 40) kind = "ally";
        else if (c.Coal != null && N[Player].Coal == null && c.Coal.Members.Count < 6 && s > 35) kind = "coal";
        if (kind != null) { Proposals.Add(new Proposal { From = c.Id, Kind = kind, Exp = Day + 15, Why = StrongWhy(c) }); Toast(Loc.T("toast.proposal", c.Short)); Snd("letter"); }
    }
    public void AnswerProposal(Proposal p, bool yes)
    {
        if (!Proposals.Remove(p)) return; var n = N[p.From];
        if (!yes) { n.PropCd = Day + 45; AddRel(p.From, Player, -3, "relw.declined"); Toast(Loc.T("prop.declined", n.Short)); return; }
        if (p.Kind is "peace" or "peace_demand")
        {
            if (WarOf(Player, p.From) == null) { Toast(Loc.T("peace.no_war")); return; }
            foreach (var t in p.Terms) if (t.Give && t.Key == "give_s" && N[Player].Money < Priced(100)) { Toast(Loc.T("build.money", Priced(100))); Proposals.Add(p); return; }
            ApplyPeace(Player, p.From, p.Terms); return;
        }
        if (p.Kind == "nap") { SetNap(p.From, Player, 90); AddRel(p.From, Player, 5, "relw.pact"); }
        else if (p.Kind == "ally" || p.Kind == "renew") { SetAlly(p.From, Player); AddRel(p.From, Player, 8, "relw.ally"); }
        else if (p.Kind == "coal" && n.Coal != null) JoinCoal(Player, n.Coal);
        Toast(Loc.T("prop.accepted", n.Short)); Log(Loc.T("log.signed", n.Name, Loc.T($"prop.kind.{p.Kind}")));
    }

    // ---------- the player's own requests (answered after 2–5 days) ----------
    public string AskFor(int t, string label, Func<bool> test, Action yes, string hint = null, bool peace = false)
    {
        if (Asks.Exists(a => a.T == t && a.Label == label)) return Loc.T("ask.waiting", N[t].Short);
        int d = 2 + rng.Next(4); Asks.Add(new Ask { T = t, Label = label, Test = test, Yes = yes, Hint = hint, Due = Day + d, From = Day, D = d, Peace = peace });
        return Loc.T("ask.sent", N[t].Short, label, d);
    }
    void AskTick()
    {
        for (int i = Asks.Count - 1; i >= 0; i--)
        {
            var a = Asks[i]; if (a.Due > Day) continue; Asks.RemoveAt(i); var n = N[a.T]; if (!n.Alive) continue;
            if ((a.Peace || !AtWar(Player, a.T)) && a.Test()) { a.Yes(); Toast(Loc.T("ask.yes", n.Short, a.Label)); Log(Loc.T("ask.yes", n.Name, a.Label)); }
            else { Toast(Loc.T("ask.no", n.Short, a.Label) + (a.Hint != null ? $" ({a.Hint})" : "")); Log(Loc.T("ask.no", n.Name, a.Label)); }
        }
    }
    /// <summary>물가를 적용한 값 (원조·배상금처럼 돈을 주는 행동)</summary>
    public int Priced(int baseAmt) => (int)Math.Round(baseAmt * PriceIdx);
    /// <summary>돈·외교로 악명을 줄인다: 최근에 많이 줄였을수록 효과가 작다 (연타로 무한히 줄이지 못하게). 실제로 줄어든 양을 돌려준다</summary>
    public float CutInfamy(Nation n, float amt)
    {
        float d = Math.Min(n.Infamy, amt * Math.Max(.1f, 1 - n.InfRelief / 20f));
        n.Infamy -= d; n.InfRelief += amt; return d;
    }
    /// <summary>
    /// 괴뢰국 세우기: 우리가 가진 땅 가운데 망한 나라 b의 본토를 b에게 돌려주며 되살리고, 우리 보호국으로 둔다 (공물 10%, 관계 +50).
    /// 남의 본토라 불만이 높던 지역이 한 번에 풀린다. 정치력 60.
    /// </summary>
    /// <summary>제재받는 나라의 무역 수입 배율: 제재하는 살아 있는 나라 하나당 −20% (최대 −60%)</summary>
    public float SanctionMul(int o) { int c = 0; foreach (var n in N) if (n.Alive && n.Sanction.Contains(o)) c++; return Math.Max(.4f, 1 - .2f * c); }
    public void SetSanction(int a, int b, bool on)
    {
        if (on) { N[a].Sanction.Add(b); StopTrade(a, b); AddRel(b, a, -20, "relw.sanction"); } else { N[a].Sanction.Remove(b); AddRel(b, a, 5, "relw.sanction_off"); }
    }
    /// <summary>전쟁 없이 보호국으로 받아 달라고 한다: 우리 국력이 훨씬 크고(땅 3배), 관계 +40, 정치력 50. 받아들이면 보호국(공물 10%)</summary>
    public const int ProtOfferPp = 50;
    public string ProtOfferWhy(int a, int b) => N[b].Overlord >= 0 ? Loc.T("prot.has_lord") : N[a].Px < N[b].Px * 3 ? Loc.T("prot.too_strong") : RelOf(b, a) < 40 ? Loc.T("prot.rel") : null;
    public const int PuppetPp = 60;
    public string MakePuppet(int a, int b)
    {
        var A = N[a]; var B = N[b]; if (B.Alive) return Loc.T("pup.alive", B.Short);
        int held = HeldHomeland(a, b); if (held < 2 * K) return Loc.T("pup.small");
        if (!SpendPp(A, PuppetPp)) return Loc.T("pp.short", PuppetPp, (int)A.Pp);
        int moved = 0, cap = -1; foreach (int q in LandList) if (Home[q] == b && Owner[q] == a) { SetOwner(q, b); moved++; if (cap < 0 || q == B.Info.Cap) cap = q; }
        B.Alive = true; B.Cap = Owner[B.Info.Cap] == b ? B.Info.Cap : cap; B.Troops = moved / (float)K * 15; B.Money = 50; B.Equip = B.Troops / EquipPerTroop; B.Stab = B.StabT = 60; B.Infamy = 0;
        B.Overlord = a; B.ProtSince = Day; AddRel(b, a, 50, "relw.puppet"); SetNap(a, b, 3650);
        if (RegUnrest != null) for (int r = 0; r < Regions.Length; r++) if (Home[Regions[r].C] == b) RegUnrest[r] = 10;
        return null;
    }
    public bool SpendPp(Nation n, int c) { if (n.Pp < c) return false; n.Pp -= c; return true; }

    // ---------- infamy relief ----------
    public int HeldHomeland(int a, int b) { int c = 0; foreach (int q in LandList) if (Home[q] == b && Owner[q] == a) c++; return c; }   // 육지만 훑는다
    public float ReturnDrop(int px) => Math.Min(30, 5 + px / (float)K * .3f);
    /// <summary>a가 가진 b의 본토를 지역별로 (지역 번호 → 픽셀 수). 지역 없는 땅은 −1</summary>
    public Dictionary<int, int> HeldHomeByRegion(int a, int b)
    {
        var d = new Dictionary<int, int>(); foreach (int q in LandList) if (Home[q] == b && Owner[q] == a) { int r = RegionAt(q); d[r] = d.GetValueOrDefault(r) + 1; }
        return d;
    }
    /// <summary>점령지 반환: regs가 있으면 그 지역만 (영토 반환에서 고른 지역)</summary>
    public (float cells, float drop) ReturnLand(int a, int b, HashSet<int> regs = null)
    {
        int c = 0; foreach (int q in LandList) if (Home[q] == b && Owner[q] == a && (regs == null || regs.Contains(RegionAt(q)))) { SetOwner(q, b); c++; }
        for (int i = Attacks.Count - 1; i >= 0; i--) { var x = Attacks[i]; if ((x.From == a && x.To == b) || (x.From == b && x.To == a)) EndAttack(i); }
        EndWar(a, b);
        float d = ReturnDrop(c); N[a].Infamy = Math.Max(0, N[a].Infamy - d); AddRel(a, b, Math.Min(30, 5 + c / (float)K * .2f), "relw.returned"); SetNap(a, b, 30);
        return (c / (float)K, d);
    }
    public void MakePeace(int a, int b)
    {
        for (int i = Attacks.Count - 1; i >= 0; i--) { var x = Attacks[i]; if ((x.From == a && x.To == b) || (x.From == b && x.To == a)) EndAttack(i); }
        SetNap(a, b, 60); AddRel(a, b, 10, "relw.peace"); N[a].Infamy = Math.Max(0, N[a].Infamy - 5); EndWar(a, b);
    }

    // ---------- political power, government gauges, prices ----------
    public float PpRate(Nation n) => (n.Gov == 3 ? 1.2f : 1) * (n.Gov == 3 && n.G > 70 ? 1.2f : 1);
    void GaugeTick(Nation n)
    {
        float g = n.G, gain = n.GainT / (float)K, loss = n.LossT / (float)K, homeLoss = n.HomeLossT / (float)K; n.GainT = n.LossT = n.HomeLossT = 0;
        bool war = Attacks.Exists(x => (x.From == n.Id && x.To >= 0) || x.To == n.Id);
        if (n.Gov == 0) { g += (60 - g) * .003f - homeLoss * .6f; if (!Attacks.Exists(x => x.To == n.Id)) g += .015f; }
        else if (n.Gov == 1) g += gain * .08f - loss * .15f + (40 - g) * .002f;
        else if (n.Gov == 2) g += (Math.Min(100, 30 + n.Fac * 12) - g) * .01f;
        else
        {
            g += war ? -.03f : .01f; g -= loss * .2f; if (n.Weary > 50) g -= .02f;   // 전쟁 피로도
            if (Day >= n.NextElect)
            {
                n.NextElect += ElectDays;
                if (n.Id == Player) AutoPause("election", Loc.T("autopause.election"));
                if (g < 40) { n.Pp *= .5f; if (n.Id == Player) { Log(Loc.T("log.elect_lost", (int)g), true); Toast(Loc.T("toast.elect_lost")); } g = 55; }
                else { n.Pp = Math.Min(PpMax, n.Pp + 50); if (n.Id == Player) { Log(Loc.T("log.elect_won", (int)g)); Toast(Loc.T("toast.elect_won")); } }
            }
        }
        n.G = Math.Clamp(g, 0, 100);
        if (n.Gov == 1 && n.G < 25 && Rand() < .004f)
        {
            n.Troops *= .95f; n.UnrestUntil = Math.Max(n.UnrestUntil, Day + 10);
            if (n.Id == Player) { Log(Loc.T("log.revolt"), true); Toast(Loc.T("toast.revolt")); Snd("revolt"); }
        }
    }
    void PriceTick()
    {
        var top = N.Where(n => n.Alive).OrderByDescending(n => n.Px).Take(5).ToList();
        int wars = top.Count(n => Attacks.Exists(x => (x.From == n.Id && x.To >= 0) || x.To == n.Id));
        PriceWar = Math.Clamp(.94f + wars * .07f, .85f, 1.3f);
        // 세계에 돈이 많이 풀릴수록 물가가 오른다 (평균 보유 자금 500 → ×1.35, 5,000 → ×2.1, 30,000 → ×4): 쌓인 돈의 값이 떨어진다
        float avg = N.Where(n => n.Alive).Select(n => Math.Max(0, n.Money)).DefaultIfEmpty(0).Average();
        PriceMoney = Math.Clamp(1 + MathF.Sqrt(avg / 500f) * .35f, 1, 4);
        PriceTarget = Math.Clamp(PriceWar * PriceMoney, .85f, 4.5f);
    }
    public int OwnedOf(BType t, int o) { int c = 0; foreach (var b in Buildings) if (b.T == t && Owner[b.P] == o) c++; return c; }

    // ---------- AI pincers ----------
    /// <summary>b 땅 중 a와 맞닿은 폭 좁은 곳(주변에 b 땅이 적은 곳)</summary>
    int FindNeck(int a, int b)
    {
        int cnt = blist.Count; if (cnt == 0) return -1; int rad = (int)Math.Round(5 * RS); var cand = new List<int>();
        for (int i = 0; i < 6000 && cand.Count < 25; i++)
        {
            int p = blist[rng.Next(cnt)]; if (Owner[p] != b) continue;
            int l = L(p), r = R(p), u = U(p), d = D(p);
            if (Owner[l] == a || Owner[r] == a || (u >= 0 && Owner[u] == a) || (d >= 0 && Owner[d] == a)) cand.Add(p);
        }
        int best = -1; float bd = 2;
        foreach (int p in cand)
        {
            int x = p % W, y = p / W, own = 0, tot = 0;
            for (int dy = -rad; dy <= rad; dy += 2)
            {
                int yy = y + dy; if (yy < 0 || yy >= H) continue;
                for (int dx = -rad; dx <= rad; dx += 2) { int q = yy * W + ((x + dx + W) % W); if (!IsLand(q)) continue; tot++; if (Owner[q] == b) own++; }
            }
            float dd = tot > 0 ? own / (float)tot : 1; if (dd < bd) { bd = dd; best = p; }
        }
        return bd < .55f ? best : -1;
    }

    /// <summary>플레이어 공격: 누른 지점을 목표로, 전선 폭은 슬라이더 값 (0 좁게 ~ 1 넓게)</summary>
    public void AimPlayerAttack(int target, int aim, float width)
    {
        var at = Attacks.Find(x => x.From == Player && x.To == target);
        if (at != null && aim >= 0 && Owner[aim] == target) { at.Aim = aim; at.Width = width; at.GoalReg = RegionAt(aim); }
    }
    public void SetPlayerWidth(float width) { foreach (var at in Attacks) if (at.From == Player && at.Aim >= 0) at.Width = width; }
}
