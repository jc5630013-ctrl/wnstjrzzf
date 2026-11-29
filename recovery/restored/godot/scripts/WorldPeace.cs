using System;
using System.Collections.Generic;
using System.Linq;

namespace Frontline;

/// <summary>전쟁 기록: 누가 누구의 땅을 얼마나 가져갔는가 (전쟁 점수의 바탕)</summary>
public sealed class War
{
    public int A, B; public double Start;
    public int TakenA, TakenB;           // A가 B에게서, B가 A에게서 뺏은 픽셀
    public int PxA0, PxB0;               // 전쟁이 시작될 때 두 나라의 영토
    public int Quiet;                    // 싸움이 없는 외교 주기 수 (오래 조용하면 저절로 끝난다)
}

/// <summary>평화 조건 하나. Give = 우리가 내주는 것(양보), 아니면 요구</summary>
public sealed class Term { public string Key; public int Cost; public bool Give; public bool Ok = true; public string Arg = ""; }

/// <summary>
/// 평화 협상: 전쟁 점수(-100~+100)로 요구를 산다. 점령한 땅의 비율, 수도, 포위가 점수가 된다.
/// 요구: 배상금, 우리 본토 반환, 점령지 인정(통합 50%), 군비 축소, 보호국화. 양보: 배상금 주기, 상대 본토 돌려주기.
/// AI는 요구 합계 − 양보 합계가 자기에게 불리한 만큼(전쟁 점수 + 여유)을 넘지 않으면 받아들인다.
/// 보호국은 우방이 되어 수입의 10%를 바치고, 1년 뒤 병합할 수 있다.
/// </summary>
public sealed partial class World
{
    public readonly Dictionary<long, War> Wars = new();
    public const int PeaceNapDays = 365, ProtTribute = 10, AnnexDays = 365, AnnexPp = 80;
    static long WarKey(int a, int b) => a < b ? (long)a * 1024 + b : (long)b * 1024 + a;
    public War WarOf(int a, int b) => Wars.TryGetValue(WarKey(a, b), out var w) ? w : null;

    void StartWar(int a, int b)
    {
        if (a < 0 || b < 0 || WarOf(a, b) != null) return;
        Wars[WarKey(a, b)] = new War { A = a, B = b, Start = Day, PxA0 = N[a].Px, PxB0 = N[b].Px };
    }
    void WarTake(int taker, int loser)
    {
        if (!Wars.TryGetValue(WarKey(taker, loser), out var w)) return;
        if (w.A == taker) w.TakenA++; else w.TakenB++;
    }
    void EndWar(int a, int b) => Wars.Remove(WarKey(a, b));

    /// <summary>a 입장에서 본 b와의 전쟁 점수(-100~+100)와 그 내역</summary>
    public (int score, List<(string key, int v)> why) WarScore(int a, int b)
    {
        var why = new List<(string, int)>(); var w = WarOf(a, b); if (w == null) return (0, why);
        int took = w.A == a ? w.TakenA : w.TakenB, lost = w.A == a ? w.TakenB : w.TakenA;
        int px0a = Math.Max(1, w.A == a ? w.PxA0 : w.PxB0), px0b = Math.Max(1, w.A == a ? w.PxB0 : w.PxA0);
        int vt = (int)Math.Round(Math.Min(100, took * 250f / px0b)), vl = (int)Math.Round(Math.Min(100, lost * 250f / px0a));
        if (vt > 0) why.Add(("ws.took", vt)); if (vl > 0) why.Add(("ws.lost", -vl));
        if (Owner[N[b].Info.Cap] == a) why.Add(("ws.cap_they", 25));
        if (Owner[N[a].Info.Cap] == b) why.Add(("ws.cap_we", -25));
        int cb = (int)Math.Round(30 * Math.Min(1, N[b].CutPx / (float)Math.Max(1, N[b].Px))), ca = (int)Math.Round(30 * Math.Min(1, N[a].CutPx / (float)Math.Max(1, N[a].Px)));
        if (cb > 0) why.Add(("ws.cut_they", cb)); if (ca > 0) why.Add(("ws.cut_we", -ca));
        // 지친 쪽: 병력이 상한의 25% 아래면 협상에 더 기운다
        if (N[b].Troops < .25f * N[b].CapT) why.Add(("ws.tired_they", 10));
        if (N[a].Troops < .25f * N[a].CapT) why.Add(("ws.tired_we", -10));
        return (Math.Clamp(why.Sum(x => x.Item2), -100, 100), why);
    }

    /// <summary>a가 b에게 걸 수 있는 조건들 (요구와 양보)</summary>
    public List<Term> PeaceTerms(int a, int b)
    {
        var A = N[a]; var B = N[b]; var ts = new List<Term>();
        int heldOurs = HeldHomeland(b, a), heldTheirs = HeldHomeland(a, b);
        int occ = 0; for (int p = 0; p < NP; p++) if (Owner[p] == a && Home[p] == b && Integ[p] < IntegFull / 2) occ++;
        ts.Add(new Term { Key = "repar_s", Cost = 15, Ok = B.Money >= 100, Arg = "100" });
        ts.Add(new Term { Key = "repar_l", Cost = 35, Ok = B.Money >= 250, Arg = "250" });
        string Cells(int px) => (px <= 0 ? 0 : Math.Max(1, (int)Math.Round(px / (float)K))).ToString("N0");   // 조금이라도 있으면 1칸으로
        ts.Add(new Term { Key = "home", Cost = Math.Clamp(10 + (int)(50f * heldOurs / Math.Max(1, A.Info.HomePx)), 10, 60), Ok = heldOurs > 0, Arg = Cells(heldOurs) });
        ts.Add(new Term { Key = "recog", Cost = 20, Ok = occ > 0, Arg = Cells(occ) });
        ts.Add(new Term { Key = "disarm", Cost = 20 });
        ts.Add(new Term { Key = "prot", Cost = 60, Ok = B.Px < A.Px * .6f && B.Overlord < 0 && A.Overlord < 0 && !N.Any(x => x.Alive && x.Overlord == b) });
        ts.Add(new Term { Key = "give_s", Cost = 15, Give = true, Ok = A.Money >= 100, Arg = "100" });
        ts.Add(new Term { Key = "give_home", Cost = Math.Clamp(10 + (int)(50f * heldTheirs / Math.Max(1, B.Info.HomePx)), 10, 60), Give = true, Ok = heldTheirs > 0, Arg = Cells(heldTheirs) });
        return ts;
    }

    /// <summary>조건 합계: 요구 − 양보 (상대가 내줘야 하는 전쟁 점수)</summary>
    public static int TermsNeed(IEnumerable<Term> picked) => picked.Sum(t => t.Give ? -t.Cost : t.Cost);
    /// <summary>b(AI)가 받아들일 수 있는 최대치: a가 본 전쟁 점수 + 여유 10</summary>
    public int PeaceRoom(int a, int b) => WarScore(a, b).score + 10;

    /// <summary>a가 b에게 조건을 내민다. 받아들이면 null, 아니면 거절 이유</summary>
    public string ProposePeace(int a, int b, List<Term> picked)
    {
        if (WarOf(a, b) == null) return Loc.T("peace.no_war");
        int need = TermsNeed(picked), room = PeaceRoom(a, b);
        if (need > room) { N[b].PeaceCd = Day + 10; return Loc.T("peace.refused", N[b].Short, need, room); }
        ApplyPeace(a, b, picked);
        return null;
    }

    void ApplyPeace(int a, int b, List<Term> picked)
    {
        var A = N[a]; var B = N[b]; var said = new List<string>();
        foreach (var t in picked)
        {
            switch (t.Key)
            {
                case "repar_s": case "repar_l": { int m = t.Key == "repar_s" ? 100 : 250; m = (int)Math.Min(m, B.Money); B.Money -= m; A.Money += m; break; }
                case "give_s": { int m = (int)Math.Min(100, A.Money); A.Money -= m; B.Money += m; break; }
                case "home": for (int q = 0; q < NP; q++) if (Home[q] == a && Owner[q] == b) SetOwner(q, a); break;
                case "give_home": for (int q = 0; q < NP; q++) if (Home[q] == b && Owner[q] == a) SetOwner(q, b); break;
                case "recog": for (int q = 0; q < NP; q++) if (Owner[q] == a && Home[q] == b && Integ[q] < IntegFull / 2) Integ[q] = IntegFull / 2; break;
                case "disarm": B.Troops *= .5f; break;
                case "prot": B.Overlord = a; B.ProtSince = Day; break;
            }
            said.Add(Loc.T($"term.{t.Key}.short", t.Arg));
        }
        for (int i = Attacks.Count - 1; i >= 0; i--) { var x = Attacks[i]; if ((x.From == a && x.To == b) || (x.From == b && x.To == a)) EndAttack(i); }
        Ships.RemoveAll(s => !s.Aid && ((s.O == a && s.To == b) || (s.O == b && s.To == a)));
        EndWar(a, b); SetNap(a, b, PeaceNapDays);
        int demand = picked.Where(t => !t.Give).Sum(t => t.Cost);
        if (demand > 0) { GainInfamy(a, demand / 10f); AddRel(a, b, 10 - demand / 3f, "relw.peace_terms"); }
        else { A.Infamy = Math.Max(0, A.Infamy - 5); AddRel(a, b, 10, "relw.peace"); }
        string terms = said.Count > 0 ? string.Join(", ", said) : Loc.T("term.white");
        if (a == Player || b == Player) { Log(Loc.T("log.peace", N[a == Player ? b : a].Name, terms)); Toast(Loc.T("toast.peace", N[a == Player ? b : a].Short)); Snd("peace"); }
        else if (NB[Player].ContainsKey(a) || NB[Player].ContainsKey(b)) Log(Loc.T("log.peace_other", A.Name, B.Name, terms));
        if (picked.Exists(t => t.Key == "prot") && (a == Player || NB[Player].ContainsKey(b))) Log(Loc.T("log.prot", B.Name, A.Name));
    }

    // ---------- protectorates ----------
    public bool IsProt(int a, int b) => a >= 0 && b >= 0 && (N[a].Overlord == b || N[b].Overlord == a);
    public string AnnexWhy(int over, int p)
    {
        var P = N[p]; if (P.Overlord != over) return Loc.T("annex.not_prot");
        if (Day - P.ProtSince < AnnexDays) return Loc.T("annex.wait", (int)Math.Ceiling(AnnexDays - (Day - P.ProtSince)));
        if (RelOf(over, p) < 30) return Loc.T("annex.rel", (int)RelOf(over, p));
        if (N[over].Pp < AnnexPp) return Loc.T("pp.short", AnnexPp, (int)N[over].Pp);
        return null;
    }
    /// <summary>보호국 병합: 땅이 모두 넘어오고(통합 50%에서 시작), 그 나라는 사라진다</summary>
    public string Annex(int over, int p)
    {
        var why = AnnexWhy(over, p); if (why != null) return why;
        N[over].Pp -= AnnexPp; int c = 0;
        for (int q = 0; q < NP; q++) if (Owner[q] == p) { SetOwner(q, over); if (Home[q] != over) Integ[q] = IntegFull / 2; c++; }
        foreach (var b in Buildings) if (b.By == p) b.By = over;
        GainInfamy(over, 5); N[p].Overlord = -1;
        Log(Loc.T("log.annex", N[p].Name, N[over].Name, c / K));
        return null;
    }
    /// <summary>외교 주기마다: 주인이 망했거나 사이가 아주 나빠진 보호국은 독립한다. 오래 조용한 전쟁은 끝난다. AI끼리의 평화</summary>
    void PeaceTick()
    {
        foreach (var n in N)
        {
            if (!n.Alive || n.Overlord < 0) continue;
            if (!N[n.Overlord].Alive || RelOf(n.Id, n.Overlord) < -40)
            {
                int o = n.Overlord; n.Overlord = -1;
                if (o == Player || n.Id == Player) Log(Loc.T("log.prot_free", n.Name), true);
            }
        }
        foreach (var w in Wars.Values.ToList())
        {
            if (!N[w.A].Alive || !N[w.B].Alive) { EndWar(w.A, w.B); continue; }
            if (AtWar(w.A, w.B)) w.Quiet = 0; else if (++w.Quiet > 24) { EndWar(w.A, w.B); continue; }
            if (w.A == Player || w.B == Player) continue;
            // AI끼리: 한쪽이 크게 밀리면 조건을 붙여 끝낸다
            var (s, _) = WarScore(w.A, w.B); int win = s >= 0 ? w.A : w.B, lose = win == w.A ? w.B : w.A; int sc = Math.Abs(s);
            if (sc < 40 || Rand() > .2f) continue;
            var ts = PeaceTerms(win, lose); var pick = new List<Term>(); int room = sc + 10;
            foreach (var key in new[] { "prot", "home", "repar_l", "repar_s", "recog" })
            {
                var t = ts.Find(x => x.Key == key); if (t == null || !t.Ok || TermsNeed(pick) + t.Cost > room) continue;
                if (key == "repar_s" && pick.Exists(x => x.Key == "repar_l")) continue;
                if (key == "prot" && (sc < 80 || Rand() > .5f)) continue;
                pick.Add(t);
            }
            ApplyPeace(win, lose, pick);
        }
    }

    /// <summary>AI가 플레이어에게 평화를 제안한다: 밀리면 배상금과 우리 본토를 내놓고, 이기고 있으면 배상금을 요구한다</summary>
    void AiPeaceOffers()
    {
        foreach (var w in Wars.Values.ToList())
        {
            if (w.A != Player && w.B != Player) continue; int t = w.A == Player ? w.B : w.A; var n = N[t];
            if (!n.Alive || Proposals.Exists(p => p.From == t) || n.PropCd > Day) continue;
            int s = WarScore(t, Player).score;
            if (s <= -35 && Rand() < .3f)
            {
                var terms = PeaceTerms(Player, t).Where(x => !x.Give && x.Ok && (x.Key == "repar_s" || x.Key == "home")).ToList();
                if (-s >= 50) { var l = PeaceTerms(Player, t).Find(x => x.Key == "repar_l"); if (l.Ok) { terms.RemoveAll(x => x.Key == "repar_s"); terms.Add(l); } }
                Proposals.Add(new Proposal { From = t, Kind = "peace", Exp = Day + 15, Why = Loc.T("why.losing"), Terms = terms, Text = Loc.T("prop.text.peace", n.Name, TermsText(terms)) });
                Toast(Loc.T("toast.proposal", n.Short));
            }
            else if (s >= 45 && Rand() < .2f && N[Player].Money >= 100)
            {
                var terms = PeaceTerms(Player, t).Where(x => x.Give && x.Ok).ToList();
                Proposals.Add(new Proposal { From = t, Kind = "peace_demand", Exp = Day + 15, Why = Loc.T("why.winning"), Terms = terms, Text = Loc.T("prop.text.peace_demand", n.Name, TermsText(terms)) });
                Toast(Loc.T("toast.proposal", n.Short));
            }
        }
    }
    public string TermsText(List<Term> ts) => ts.Count == 0 ? Loc.T("term.white") : string.Join(", ", ts.Select(t => Loc.T($"term.{t.Key}.short", t.Arg)));
}
