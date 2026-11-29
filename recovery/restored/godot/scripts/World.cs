using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

public sealed class Nation
{
    public NationInfo Info;
    public int Id => Info.Id;
    public string Short => Loc.Short(Info);
    public string Name => Loc.Name(Info, Gov);
    public int Gov;                       // 0 왕국, 1 제국, 2 연방, 3 공화국
    public float Troops, Money, Earned, CapT = 100, RegenB = 1, Infamy;
    public bool Alive;
    public int Px, Conn, Cap, Last;
    public long Sx, Sy;
    public float Aggr, Amb;
    public int Rival = -1;
    public int Fac, Town, Fort, Ports, Outposts, Admins, Bases;   // 완공된 건물 수
    // 안정도·점령지 통합 (하루마다 다시 센다)
    public float Stab = 60, StabT = 60;            // 안정도와 그 목표값 (천천히 따라간다)
    public readonly List<(string key, float v)> StabWhy = new();
    public float IntegW = 1;                       // 통합도 합 (픽셀 단위, 다 통합되면 Px와 같다)
    public int OccPx, OccSample = -1;              // 통합이 덜 된 픽셀 수, 그중 하나(반란·행정청 자리)
    public double RevoltCd;
    public float EarnedPrev, IncAvg, Pow = 1;               // 하루 수입 평균 (경제 1위 목표)
    public int Overlord = -1;                      // 보호국이면 그 주인
    public int Pers;                               // AI 성격: 0 팽창가, 1 상인, 2 수호자, 3 기회주의자, 4 개발가
    public double ProtSince, PeaceCd;              // 보호국이 된 날, 플레이어가 다시 평화를 제안할 수 있는 날
    public Reform Reform;                          // 진행 중인 체제 개혁
    public double ReformCdUntil, UnrestUntil;      // 다시 개혁할 수 있는 날, 불안정(병력 회복 −30%)이 끝나는 날
    public string AtkWhy = "";                     // 지금 시작하는 공격의 이유 (기록에 남긴다)
    // 외교·정치
    public Coalition Coal;
    public int Alert = -1;                         // 경계 중인 (악명 높은) 이웃
    public float Pp = 20, G = 60;                  // 정치력, 체제별 게이지 0~100
    public double NextElect, TraitorUntil, HelpCd, PropCd;
    public Plot Plot;                              // 배신 계획 (30일 뒤 실행)
    public readonly Dictionary<int, double> MissionCd = new();
    public readonly Dictionary<int, double> AskCd = new(), AidCd = new();
    public float InfRelief;   // 원조·배상금·외교단으로 최근 줄인 악명 (많을수록 같은 행동의 효과가 줄어든다)
    public readonly HashSet<string> Techs = new(); public string Res; public float ResP, ResInv; public int Era;
    public float Iron = 20, Fuel = 20, Equip; public double AdminCd;
    public float Food = 60, FoodNet, FoodCap = 100, FoodImport, Shock; public double FreedAt = -9999; public bool Hungry, FoodWar; public int ColPx, ColSample = -1, FarmsB, DevSum, HQs; public float OccLoad, OccDrain; /* 점령 부담(통합 안 된 남의 본토), 하루 주둔으로 빠지는 병력 */ public double RiotCd;   // FarmsB: 곡창 지대의 농장 수
    public string Formed; public readonly HashSet<int> Cores = new();
    public readonly Dictionary<BType, double> BuildCdUntil = new();   // 건물 종류별 다음 착공 가능일
    public int Crisis; public double CrisisImmune, ChaosUntil, NextSucc, MobUntil; public float Weary;   // 혁명 위기 일수, 혼란기, 다음 왕위 계승, 총동원, 전쟁 피로도 (WorldCrisis)   // 결성한 묶음 id, 우리 본토로 치는 회원국들 (WorldForm)   // 식민지 픽셀 수와 표본 (AI 총독부 자리)   // 식량: 농장이 만들고 병력이 먹는다 (WorldSupply)
    public int Enemy = -1; public double EnemySince;
    public readonly HashSet<int> Sanction = new();   // 우리가 제재하는 나라들   // 적국 지정 (30일이 지나면 전쟁 명분이 된다)
    public int Munitions, Mines, Farms, Univs, Stations, Airfields, AAs, Colonials;   // 새 건물 수 (WorldSupply)
    public readonly Dictionary<int, double> Intel = new();   // 정보 수집으로 내부를 볼 수 있는 나라 → 그 기한
    // 국가 중점
    public Mod Mod = new();
    public string Focus; public float FProg;
    public readonly HashSet<string> Done = new();
    // 포위·게이지 계산용 (틱마다)
    public int CutPx, GainT, LossT, HomeLossT;
    public bool CutWarned;
    public float RegenCut = 1;
}

public sealed class Attack
{
    public int From, To;                  // To = -1 이면 빈 땅
    public float Pool, Acc;
    public int Stall;
    public bool Took;
    public readonly List<int> C = new();  // 이번 틱의 후보 픽셀
    public int Fp = -1;                   // 전선 꼬리표 위치
    public int Aim = -1;                  // 방향 공격 목표 픽셀 (-1 = 전선 전체를 고르게)
    public float Width = 1;               // 전선 폭: 0 좁게 ~ 1 넓게
    public int GoalReg = -1;              // 목표 지역: 다 먹으면 멈춘다 (플레이어가 누른 곳)
}

/// <summary>
/// 전선의 시뮬레이션 핵심. 웹 프로토타입(frontline.html)의 규칙을 그대로 옮겼다.
/// 1틱 = 0.1일. 영토는 픽셀 단위이고, 바뀐 픽셀만 DList에 쌓아 렌더러가 다시 그린다.
/// </summary>
public sealed partial class World
{
    public static readonly string[] Govs = { "왕국", "제국", "연방", "공화국" };
    public const byte T_SEA = 0, T_PLAIN = 1, T_MOUNT = 2, T_DESERT = 3, T_LAKE = 4;
    static readonly byte[] LandT = { 0, 1, 1, 1, 0 };

    public readonly MapData Map;
    public readonly int W, H, NP, K;
    public readonly float RS;
    public readonly byte[] Terr, River, Coast, Noise;
    public readonly short[] Home;
    public readonly short[] Owner;
    public readonly byte[] Cut, Border, InList, DFlag;
    readonly int[] seen, queue;
    int epoch, qt;

    public readonly List<int> DList = new();
    List<int> blist = new(), cutList = new();
    public Nation[] N;
    public readonly List<Attack> Attacks = new();
    public Dictionary<int, int>[] NB;
    public float[] Rel;
    public int Player = -1;
    public double Day;
    public int TickN;
    public int Diff = 1;
    public static readonly int[] Grace = { 365, 180, 60 };
    public static readonly float[] DiffAggr = { .55f, .8f, 1.1f };
    public static readonly float[] DiffHostile = { -35, -20, -5 };

    public event Action<string, bool> OnLog;
    public event Action<string> OnToast;
    readonly Random rng = new();

    public World(MapData m)
    {
        Map = m; W = m.W; H = m.H; NP = W * H; K = m.K; RS = m.S / 3f;
        Terr = m.Terr; River = m.River; Coast = m.Coast; Home = m.Home;
        Owner = new short[NP]; Array.Fill(Owner, (short)-1); Cut = new byte[NP]; Border = new byte[NP]; InList = new byte[NP]; DFlag = new byte[NP];
        seen = new int[NP]; queue = new int[NP]; Noise = new byte[NP];
        for (int i = 0; i < NP; i++) Noise[i] = (byte)rng.Next(4);
        N = new Nation[m.Nations.Count];
        for (int i = 0; i < N.Length; i++) N[i] = new Nation { Info = m.Nations[i], Gov = Gov1830(m.Nations[i]) };
        InitStab(); InitBuild(); InitRegions(); InitResources(); InitUnrest(); InitAir(); InitIslands();
    }

    // ---------- helpers ----------
    public bool IsLand(int p) => LandT[Terr[p]] == 1;
    // 이웃 넷: 같은 배열을 다시 써서 탐색 때마다 새 배열을 만들지 않는다 (중첩해서 쓰지 말 것)
    readonly int[] nb4 = new int[4];
    int[] Nb4(int p) { nb4[0] = L(p); nb4[1] = R(p); nb4[2] = U(p); nb4[3] = D(p); return nb4; }
    public int L(int p) { int x = p % W; return x > 0 ? p - 1 : p + W - 1; }
    public int R(int p) { int x = p % W; return x < W - 1 ? p + 1 : p - W + 1; }
    public int U(int p) => p >= W ? p - W : -1;
    public int D(int p) => p < NP - W ? p + W : -1;
    public float Rand() => (float)rng.NextDouble();
    T Pick<T>(IList<T> a) => a[rng.Next(a.Count)];
    public float RelOf(int a, int b) => Rel[a * N.Length + b];
    /// <summary>관계 변화. why(문구 키)를 주면 플레이어와의 관계 내역에 이유별로 쌓인다</summary>
    public void AddRel(int a, int b, float v, string why = null)
    {
        if (a < 0 || b < 0 || a == b) return;
        float old = Rel[a * N.Length + b], x = Math.Clamp(old + v, -100, 100);
        Rel[a * N.Length + b] = x; Rel[b * N.Length + a] = x;
        if (why != null && (a == Player || b == Player)) Book(a == Player ? b : a, why, x - old);
    }
    // 관계 내역: 플레이어와 나라 o의 관계가 왜 이렇게 됐는지 (이유 키 → 누적 변화)
    public readonly Dictionary<int, Dictionary<string, float>> RelBook = new();
    void Book(int o, string why, float d)
    {
        if (!RelBook.TryGetValue(o, out var bk)) RelBook[o] = bk = new();
        bk[why] = bk.GetValueOrDefault(why) + d;
    }
    /// <summary>나라 o와의 관계 내역 중 영향이 큰 순서로 최대 max개</summary>
    public List<(string why, float v)> RelLines(int o, int max = 5) =>
        RelBook.TryGetValue(o, out var bk) ? bk.Where(kv => Math.Abs(kv.Value) >= .5f).OrderByDescending(kv => Math.Abs(kv.Value)).Take(max).Select(kv => (kv.Key, kv.Value)).ToList() : new();
    void Log(string s, bool warn = false) => OnLog?.Invoke(s, warn);
    /// <summary>세계 소식: 우리와 먼 나라의 봉기·독립·혁명·결성·멸망. 기록의 "세계" 분류에만 (전체 기록을 덮지 않게 따로 쌓는다)</summary>
    public event Action<string> OnWorld;
    void WorldNews(string s) => OnWorld?.Invoke(s);
    /// <summary>우리와 맞닿은 나라 일이면 기록, 아니면 세계 소식</summary>
    void NewsAbout(int a, string s) { if (Player >= 0 && a >= 0 && NB != null && NB[Player] != null && NB[Player].ContainsKey(a)) Log(s); else WorldNews(s); }
    /// <summary>효과음 이름을 알린다 (Main이 Sfx로 넘긴다). 시뮬레이션은 소리를 직접 모른다</summary>
    public event Action<string> OnSfx;
    void Snd(string s) => OnSfx?.Invoke(s);
    public float EarlyTax => Day < 365 ? 1 : (float)Math.Max(.25, 1 - (Day - 365) / 730 * .75);
    public float EarnTax, EarnTrain, EarnTrade;   // 개발용 통계: 수입이 어디서 오는지
    void Toast(string s) => OnToast?.Invoke(s);
    public string DateText() => Loc.Date(Day);

    // ---------- incremental ownership ----------
    void DirtyMark(int p) { if (DFlag[p] == 0) { DFlag[p] = 1; DList.Add(p); } }
    bool Differs(int a, int q) => q >= 0 && LandT[Terr[q]] == 1 && Owner[q] != a;
    void MarkB(int p)
    {
        int a = Owner[p]; byte b = 0;
        if (a >= 0 && (Differs(a, L(p)) || Differs(a, R(p)) || Differs(a, U(p)) || Differs(a, D(p)))) b = 1;
        if (Border[p] != b) { Border[p] = b; DirtyMark(p); if (b == 1 && InList[p] == 0) { InList[p] = 1; blist.Add(p); } }
    }
    public void SetOwner(int p, int o)
    {
        int a = Owner[p]; if (a == o) return;
        int x = p % W, y = p / W;
        if (a >= 0) { var n = N[a]; n.Px--; n.Sx -= x; n.Sy -= y; if (o >= 0) { n.LossT++; if (Home[p] == a) n.HomeLossT++; } }
        Owner[p] = (short)o; Cut[p] = 0; if (Colony != null) Colony[p] = 0;   // 넘어간 땅은 포위·식민지 빗금을 바로 지운다 (다음 포위 계산이 다시 정한다)
        // 통합: 본토는 바로 100%, 다른 나라에게서 뺏은 땅은 0%, 빈 땅은 50%에서 시작
        Integ[p] = o < 0 || Home[p] == o ? IntegFull : a >= 0 ? (ushort)0 : (ushort)(IntegFull / 2);
        if (a >= 0 && o >= 0) WarTake(o, a);   // 전쟁 점수: 누가 누구의 땅을 가져갔는가
        if (o >= 0) { var n = N[o]; n.Px++; n.Sx += x; n.Sy += y; n.Last = p; if (a >= 0) n.GainT++; }   // 다른 나라와 주고받은 땅 (체제 게이지가 읽는다)
        DirtyMark(p); MarkB(p); MarkB(L(p)); MarkB(R(p));
        int u = U(p), d = D(p); if (u >= 0) MarkB(u); if (d >= 0) MarkB(d);
    }

    // ---------- new game ----------
    void StartVis(int q, int id) { if (q >= 0 && seen[q] != epoch && Home[q] == id) { seen[q] = epoch; queue[qt++] = q; } }

    /// <summary>새 게임. 모든 나라는 1830년의 정치체제로 출발하고, 게임 중 개혁으로 바꾼다.</summary>
    public void NewGame(int player, int diff)
    {
        Player = player; Diff = diff; Day = 0; TickN = 0; GoalDone = false; GoalDay = 0; EconStreak = 0;
        Array.Fill(Owner, (short)-1); Array.Clear(Cut); Array.Clear(Border); Array.Clear(InList); Array.Clear(DFlag); Array.Fill(Integ, IntegFull);
        blist.Clear(); DList.Clear(); cutList.Clear(); Attacks.Clear(); Wars.Clear();
        ResetBuild(); RecomputeAdmin();
        foreach (var n in N)
        {
            n.Gov = Gov1830(n.Info);
            n.Fac = n.Town = n.Fort = n.Ports = n.Outposts = n.Admins = 0; n.Reform = null; n.ReformCdUntil = 0; n.UnrestUntil = 0;
            n.Techs.Clear(); n.Res = null; n.ResP = 0; n.Era = 0; n.Iron = 20; n.Fuel = 20; n.Stab = n.StabT = 60; n.StabWhy.Clear(); n.IntegW = 0; n.OccPx = 0; n.OccSample = -1; n.RevoltCd = 0; n.EarnedPrev = 0; n.IncAvg = 0;
            n.Overlord = -1; n.ProtSince = 0; n.PeaceCd = 0;
            // 지난 판에서 남던 값: 행정청 대기, 식량, 적국 지정, 제재 (새 판은 Day가 0부터라 대기가 수십 년 남아 있었다)
            n.AdminCd = 0; n.RiotCd = 0; n.BuildCdUntil.Clear(); n.Crisis = 0; n.CrisisImmune = 0; n.ChaosUntil = 0; n.NextSucc = 0; n.MobUntil = 0; n.Weary = 0; n.Food = 60; n.FoodNet = 0; n.Hungry = false; n.ColPx = 0; n.ColSample = -1; n.Enemy = -1; n.EnemySince = 0; n.Sanction.Clear();
            n.Troops = 120 * n.Info.Power; n.Money = 40 * n.Info.Power; n.Pow = n.Info.Power; n.Equip = n.Troops / EquipPerTroop; n.Earned = 0; n.Infamy = 0; n.Alive = true;
            n.Cap = n.Info.Cap; n.Last = n.Cap; n.Px = 0; n.Sx = 0; n.Sy = 0; n.Conn = 0;
            if (n.Info.OrigShort != null && (n.Formed != null || n.Info.FormFlag)) { n.Info.Short = n.Info.OrigShort; n.Info.En = n.Info.OrigEn; n.Info.Iso = n.Info.OrigIso; n.Info.FormFlag = false; Ui.ResetFlag(n.Id); }   // 지난 판의 결성 이름을 되돌린다
            n.Formed = null;
            if (n.Info.Reserve) { n.Alive = false; n.Troops = 0; n.Money = 0; n.Info.Short = ""; n.Info.En = ""; }   // 예비 슬롯은 처음엔 없다
            n.Aggr = .6f + Rand() * .8f; n.Amb = Math.Min(1, Rand() * .8f + (n.Gov == 1 ? .3f : 0)); n.Rival = -1;
        }
        // 같은 출발선: 모든 나라가 수도 주변 같은 넓이의 본토에서 시작
        foreach (var n in N)
        {
            if (n.Info.Reserve) continue;
            epoch++; qt = 0; int h = 0, got = 0; queue[qt++] = n.Cap; seen[n.Cap] = epoch;
            while (h < qt && got < 25 * K)
            {
                int p = queue[h++];
                if (Owner[p] == -1) { SetOwner(p, n.Id); got++; }
                StartVis(L(p), n.Id); StartVis(R(p), n.Id); StartVis(U(p), n.Id); StartVis(D(p), n.Id);
            }
        }
        // 관계: 같은 정치체제 +15, 제국 −10, 첫인상 ±10, 숙적 −20
        int cnt = N.Length; Rel = new float[cnt * cnt]; RelBook.Clear();
        for (int a = 0; a < cnt; a++)
            for (int b = a + 1; b < cnt; b++)
            {
                float same = N[a].Gov == N[b].Gov ? 15 : 0, emp = N[a].Gov == 1 || N[b].Gov == 1 ? -10 : 0, first = Rand() * 20 - 10, v = same + emp + first;
                Rel[a * cnt + b] = v; Rel[b * cnt + a] = v;
                if (a == player || b == player)
                {
                    int o = a == player ? b : a;
                    if (same != 0) Book(o, "relw.same_gov", same); if (emp != 0) Book(o, "relw.empire", emp); Book(o, "relw.first", first);
                }
            }
        InitDiplo(); AssignPersonas();
        foreach (var n in N)
        {
            if (n.Id == player) continue;
            var cand = new List<int>();
            foreach (int b in n.Info.Nbrs)
                if ((b != player || diff == 2) && N[b].Info.HomePx > n.Info.HomePx * .4f && N[b].Info.HomePx < n.Info.HomePx * 2.5f) cand.Add(b);
            if (cand.Count > 0 && Rand() < .6f) { n.Rival = Pick(cand); AddRel(n.Id, n.Rival, -20, "relw.rival"); }
        }
        InitForm(); ScanBorders(); Encircle(); Encircle2();
        // 섬나라(육지 이웃이 없는 나라)는 처음부터 수도 근처에 완공된 항구 하나를 가진다: 바다를 건너야 넓힐 수 있으니
        foreach (var n in N) if (n.Alive && Islander(n)) { int sp = AiSpot(n, BType.Port); if (sp >= 0) PlaceBuilding(sp, BType.Port, true); }
        Economy(); foreach (var n in N) if (n.Alive) n.Troops = Math.Min(n.Troops, n.CapT);   // 시작 병력이 상한을 넘지 않게 ("132 / 100"으로 시작하던 것)
    }

    // ---------- borders and fronts ----------
    readonly Dictionary<long, Attack> attMap = new();
    // 렉 줄이기: 국경 픽셀마다 사전(Dictionary)을 네 번씩 만지던 것을 평평한 배열로 센다.
    // 칸 번호 = a × (나라 수 + 1) + (b + 1), b = −1은 빈 땅. 다 센 뒤 0이 아닌 칸만 NB 사전에 옮긴다. 사전은 매 틱 새로 만들지 않고 비워서 다시 쓴다.
    int[] nbCnt; Attack[] attIdx; readonly List<int> nbTouched = new();
    void Edge(int a, int q, int row)
    {
        if (q < 0 || LandT[Terr[q]] != 1) return;
        int b = Owner[q]; if (b == a) return;
        int k = row + b + 1; if (nbCnt[k]++ == 0) nbTouched.Add(k);
        var at = attIdx[k]; if (at != null) at.C.Add(q);
    }
    public void ScanBorders()
    {
        int nn = N.Length, st = nn + 1;
        if (NB == null || NB.Length != nn) { NB = new Dictionary<int, int>[nn]; for (int i = 0; i < nn; i++) NB[i] = new Dictionary<int, int>(); }
        else foreach (var d in NB) d.Clear();
        if (nbCnt == null || nbCnt.Length != nn * st) { nbCnt = new int[nn * st]; attIdx = new Attack[nn * st]; }
        attMap.Clear();
        foreach (var at in Attacks) { at.C.Clear(); attMap[(long)at.From * 1024 + at.To + 1] = at; if (at.From >= 0 && at.From < nn && at.To >= -1 && at.To < nn) attIdx[at.From * st + at.To + 1] = at; }
        int j = 0;
        for (int i = 0; i < blist.Count; i++)
        {
            int p = blist[i];
            if (Border[p] == 0) { InList[p] = 0; continue; }
            blist[j++] = p;
            int a = Owner[p], row = a * st;
            Edge(a, L(p), row); Edge(a, R(p), row); Edge(a, U(p), row); Edge(a, D(p), row);
        }
        blist.RemoveRange(j, blist.Count - j);
        foreach (int k in nbTouched) { NB[k / st][k % st - 1] = nbCnt[k]; nbCnt[k] = 0; }
        nbTouched.Clear();
        foreach (var at in Attacks) if (at.From >= 0 && at.From < nn && at.To >= -1 && at.To < nn) attIdx[at.From * st + at.To + 1] = null;
        // 지역만 공격: 목표 지역에 닿아 있으면 그 지역 픽셀만 민다 (예전엔 전선 폭대로 옆 지역까지 먹었다).
        // 아직 닿지 않았으면 가는 길을 열어야 하니 그대로 둔다
        if (Reg != null) foreach (var at in Attacks) { int g = at.GoalReg; if (g >= 0 && at.C.Exists(q => Reg[q] == g)) at.C.RemoveAll(q => Reg[q] != g); }
        foreach (var at in Attacks)
        {
            if ((at.From != Player && at.To != Player) || at.C.Count == 0) continue;
            long sx = 0, sy = 0; int n = 0, stp = Math.Max(1, at.C.Count / 200);
            for (int i = 0; i < at.C.Count; i += stp) { sx += at.C[i] % W; sy += at.C[i] / W; n++; }
            float mx = sx / (float)n, my = sy / (float)n; int best = at.C[0]; float bd = float.MaxValue;
            for (int i = 0; i < at.C.Count; i += stp) { int p = at.C[i]; float d = (p % W - mx) * (p % W - mx) + (p / W - my) * (p / W - my); if (d < bd) { bd = d; best = p; } }
            at.Fp = best;
        }
        foreach (var n in N)
            if (n.Alive && n.Px <= 0)
            {
                n.Alive = false; Attacks.RemoveAll(a => a.From == n.Id || a.To == n.Id);
                if (n.Id == Player) { Log(Loc.T("log.player_fell"), true); Snd("loss"); } else NewsAbout(n.Id, Loc.T("log.fell", n.Name));
            }
    }

    /// <summary>
    /// 체급 줄이기: 땅 400칸까지는 그대로, 넘는 땅은 35%만 병력 상한·회복·세금에 들어간다.
    /// (예전엔 땅이 곧 힘이라 러시아·중국처럼 큰 나라가 거의 늘 1등이었다)
    /// </summary>
    public static float SizeEff(float cells) => cells <= SizeKnee ? cells : SizeKnee + (cells - SizeKnee) * .35f;
    public const float SizeKnee = 400;
    /// <summary>빈 땅 넓히기 비용 배수: 600칸이 넘으면 1,500칸마다 +100% (거대해질수록 빈 땅을 삼키는 속도가 준다)</summary>
    /// <summary>빈 땅이 수도에서 멀수록 비싸다: 40칸까지 그대로, 그 뒤 40칸마다 +100% (시베리아·캐나다 북부처럼 넓은 본토를 금방 채우지 못하게)</summary>
    float FarMul(int q, int a) { if (a < 0) return 1; float d = MathF.Sqrt(WrapDist2(q, N[a].Cap)) / RS; return Islander(N[a]) ? 1 + Math.Max(0, d - 80) / 80f : 1 + Math.Max(0, d - 40) / 40f; }   // 섬나라는 바다 건너 땅이 덜 비싸다 (80칸부터, 80칸마다)
    /// <summary>섬나라: 1830년 지도에서 육지로 맞닿은 나라가 없다 (일본·대만·아이슬란드·뉴질랜드·필리핀·마다가스카르 등)</summary>
    public static bool Islander(Nation n) => ((n.Info.Nbrs == null || n.Info.Nbrs.Length == 0) || IslandShare.Contains(n.Info.Code)) && n.Info.HomePx < 40000;   // 호주처럼 대륙인 나라는 뺀다
    /// <summary>섬 하나를 나눠 가진 나라: 육지 이웃이 있어도 섬나라로 친다 (영국·아일랜드, 히스파니올라, 티모르, 뉴기니)</summary>
    static readonly HashSet<string> IslandShare = new() { "GBR", "IRL", "HTI", "DOM", "TLS", "PNG" };
    float ExpandMul(int a) => a < 0 ? 1 : 1 + Math.Max(0, N[a].Px / (float)K - 600) / 1500f;
    public float PixCost(int q, int a, int b)
    {
        byte t = Terr[q]; float m = t == T_MOUNT ? 3 : t == T_DESERT ? 1.6f : 1; if (River[q] == 1) m += 1.2f;
        if (b < 0) return m * (Home[q] == a ? .5f : 1.6f) / K * ExpandMul(a) * FarMul(q, a);
        var D = N[b]; float c = 1.2f + 1.4f * K * D.Troops / Math.Max(1, D.Px);
        if (Home[q] == b) { c *= 1.3f * D.Info.Small; if (D.Gov == 0) c *= 1.25f; }
        if (RegTrait != null && Reg[q] >= 0 && RegTrait[Reg[q]] == 2) c *= 1.2f;   // 산악 지대: 지키는 쪽 +20%
        if (HqNear(a, q)) c /= 1.15f; if (HqNear(b, q)) c *= 1.15f;   // 군지휘대 전선 지휘: 반경 안 공격·방어 +15%
        if (Home[q] == b && D.Gov == 0 && D.G > 70) c *= 1.1f;   // 귀족 충성도가 높은 왕국은 본토를 더 지킨다
        if (GuardCov[q] == b) c *= GuardMul[GuardStr[q]] * (GuardStr[q] == 2 ? D.Mod.FortDef : 1) * N[a].Mod.Siege;   // 초소 ×1.4, 요새 ×2 (연구: 축성술·야포)
        c *= D.Mod.Def;                                     // 연구: 기관총·철모·위생병
        c *= AirMul(q, a, b);
        c *= SupplyMul(b, q);   // 지키는 쪽 보급: 본토에서 먼 땅은 지키기도 어렵다
        if (TrainAt(q) == b) c *= 1.2f; else if (TrainAt(q) == a) c *= .92f;   // 장갑 열차: 역 주변 철도 지대 방어 +20%, 공격 지원                               // 제공권 (활주로 범위, 적 방공이 없을 때 −10%)
        c *= (1 + (1 - EquipRatio(N[a])) * .6f) * (.6f + .4f * EquipRatio(D));   // 장비가 모자란 쪽은 약하다 (공격 비용 최대 ×1.6, 방어 최소 ×0.6)
        if (ArmorGuards(q, b)) c *= 1.3f;                    // 근처에서 지키는 기갑 사단
        if (D.Alert == a) c *= 1.15f;                       // 이미 우리를 경계하던 나라
        if (Cut[q] == 1) c *= .4f;                          // 포위된 땅은 보급도 증원도 없어 싸다
        if (N[a].Gov == 1 && N[a].G > 70) c *= .93f;        // 위신이 높은 제국
        if (N[a].Gov == 1) c *= .9f; else if (N[a].Gov == 2) c *= 1.05f;
        c *= N[a].Mod.Atk;                                  // 중점 "참모 본부"
        return c * m / K;
    }

    /// <summary>매 프레임 호출: 지난 시간에 비례한 만큼 픽셀을 점령해서 전선이 부드럽게 움직인다.</summary>
    public void RunAttacks(float dt)
    {
        for (int i = Attacks.Count - 1; i >= 0; i--)
        {
            var at = Attacks[i]; var c = at.C; if (c.Count == 0) continue;
            // 방향 공격: 목표가 있으면 후보 k개 중 목표에 가장 가까운 픽셀을 고른다. 전선이 좁을수록 k가 크고(뾰족한 쐐기),
            // 속도가 빠르고, 방금 드러난 픽셀까지 이어서 먹어 한 번에 깊이 파고든다. 넓으면 예전처럼 고르게 민다
            float narrow = at.Aim >= 0 ? 1 - at.Width : 0; int aim = at.Aim;
            // 기갑 사단이 이 전선에 서 있으면: 진격 +50%(사단마다, 셋까지), 방향을 안 정했으면 상대 수도 쪽으로 쐐기
            int nA = at.To >= 0 ? ArmorOn(at.From, at.To) : 0;
            if (nA > 0 && aim < 0) { aim = N[at.To].Cap; narrow = .35f; }
            int k = 1 + (int)Math.Round(narrow * 30);
            // 좁은 전선은 목표에 가장 가까운 전선 칸 둘레만 민다 (뽑기만으로는 긴 전선에서 가끔 먼 곳을 먹었다).
            // 허용 반경 = 4칸 + 폭 × 40칸: 가장 좁으면 쐐기 하나, 넓을수록 띠가 넓어진다
            if (narrow > 0 && aim >= 0 && c.Count > 8)
            {
                long dmin = long.MaxValue; foreach (int q0 in c) { long d0 = WrapDist2(q0, aim); if (d0 < dmin) dmin = d0; }
                float band = (4 + at.Width * 40) * RS; long lim = (long)((Math.Sqrt(dmin) + band) * (Math.Sqrt(dmin) + band));
                c.RemoveAll(q0 => WrapDist2(q0, aim) > lim);
            }
            // 나라 침공은 천천히(하츠 오브 아이언과 비교됨), 빈 땅은 조금 빠르게
            // 좁은 전선은 맞붙는 폭이 좁아 하루에 뺏는 픽셀 수가 줄어든다(가장 좁으면 45%). 한곳에 모이니 깊이는 여전히 더 빨리 들어간다 (약 2배)
            at.Acc += Math.Min(50, 2 + (int)(Math.Sqrt(at.Pool) / 2)) * K * dt * (at.To >= 0 ? .4f : .7f) * (1 - narrow * .55f) * (1 + .5f * N[at.From].Mod.ArmorPace * Math.Min(3, nA));
            while (at.Acc >= 1 && c.Count > 0)
            {
                int j = rng.Next(c.Count);
                if (k > 1) { long bd = WrapDist2(c[j], aim); for (int s = 1; s < k; s++) { int jj = rng.Next(c.Count); long d = WrapDist2(c[jj], aim); if (d < bd) { bd = d; j = jj; } } }
                int q = c[j]; c[j] = c[^1]; c.RemoveAt(c.Count - 1);
                if (Owner[q] != at.To) continue;
                float cost = PixCost(q, at.From, at.To); if (nA > 0) cost *= ArmorTerrain(q, nA);   // 기갑: 평야·사막에서 싸다
                if (at.To >= 0) cost /= SupplyMul(at.From, q);   // 공격하는 쪽 보급: 거점에서 먼 전선은 약하다
                if (at.Pool < cost) { c.Clear(); break; }
                at.Acc--; at.Pool -= cost;
                if (at.To >= 0)
                {
                    var D = N[at.To]; D.Troops = Math.Max(0, D.Troops - D.Troops / Math.Max(1, D.Px));
                    if (N[at.From].Gov != 1) N[at.From].Infamy = Math.Min(100, N[at.From].Infamy + .02f / K);
                }
                SetOwner(q, at.From); at.Took = true;
                if (narrow > .4f) { int l = L(q), r = R(q), u = U(q), d = D(q); if (Owner[l] == at.To) c.Add(l); if (Owner[r] == at.To) c.Add(r); if (u >= 0 && Owner[u] == at.To) c.Add(u); if (d >= 0 && Owner[d] == at.To) c.Add(d); }
            }
            if (c.Count == 0) at.Acc = 0;
            if (at.Aim >= 0 && Owner[at.Aim] == at.From) { if (at.From == Player) Toast(Loc.T("toast.aim_reached")); at.Aim = -1; }
        }
    }
    void SettleAttacks()
    {
        for (int i = Attacks.Count - 1; i >= 0; i--)
        {
            var at = Attacks[i];
            if (at.Took) { at.Stall = 0; at.Took = false; } else at.Stall++;
            if (at.Pool < 1 || at.Stall > 3) EndAttack(i);
        }
    }
    public void EndAttack(int i) { var at = Attacks[i]; if (N[at.From].Alive) N[at.From].Troops += at.Pool; Attacks.RemoveAt(i); }

    public int Launch(int a, int b, float ratio) => Launch(a, b, ratio, false);
    void LaunchQuiet(int a, int b, float ratio) => Launch(a, b, ratio, true);
    /// <summary>공격 시작(또는 병력 추가). 우방을 치면 배신, 새 전쟁이면 관계·악명·연합 반격. quiet = 연합 연쇄 반격 없이</summary>
    int Launch(int a, int b, float ratio, bool quiet)
    {
        var A = N[a]; int send = (int)(A.Troops * ratio); if (send < 5) return 0;
        if (b >= 0 && Friends(a, b)) BreakTies(a, b);
        A.Troops -= send;
        var at = Attacks.Find(x => x.From == a && x.To == b);
        if (at != null) { at.Pool += send; at.Stall = 0; }
        else
        {
            Attacks.Add(new Attack { From = a, To = b, Pool = send });
            if (a == Player) Snd("march");
            if (b >= 0) OnWar(a, b, quiet);
        }
        return send;
    }

    /// <summary>플레이어 클릭: 이웃 나라나 빈 땅을 공격. 결과 메시지를 돌려준다.</summary>
    public string PlayerAttack(int p, float ratio)
    {
        if (p < 0 || !IsLand(p)) return Loc.T("atk.sea");
        int t = Owner[p];
        if (t == Player) return Loc.T("atk.own");
        if (!NB[Player].ContainsKey(t)) return t < 0 ? Loc.T("atk.no_border_empty") : Loc.T("atk.no_border", N[t].Name);
        int sent = Launch(Player, t, ratio);
        if (sent == 0) return Loc.T("atk.no_troops");
        return t < 0 ? Loc.T("atk.expand", sent.ToString("N0")) : Loc.T("atk.attack", N[t].Name, sent.ToString("N0"));
    }

    /// <summary>국력(별)은 시작 값에서 출발해 지금의 땅·병력·공장·수입 순위를 따라 하루하루 서서히 바뀐다</summary>
    void PowerTick()
    {
        var al = N.Where(n => n.Alive).ToList(); if (al.Count == 0) return;
        double aPx = al.Average(n => (double)n.Px) + 1, aTr = al.Average(n => (double)n.Troops) + 1, aFac = al.Average(n => (double)n.Fac) + 1, aEr = al.Average(n => n.IncAvg) + .01;
        var sc = al.Select(n => (n, s: Math.Pow(n.Px / aPx, .35) * Math.Pow((n.Troops + 1) / aTr, .25) * Math.Pow((n.Fac + 1) / aFac, .2) * Math.Pow((n.IncAvg + .01) / aEr, .2))).OrderBy(x => x.s).ToList();
        // 목표는 살아 있는 나라들의 1830년 국력 값을 지금 순위대로 다시 나눠 준 것 (전체 분포는 그대로)
        var bases = al.Select(n => n.Info.Power).OrderBy(v => v).ToList();
        for (int i = 0; i < sc.Count; i++) { var n = sc[i].n; n.Pow += (bases[i] - n.Pow) * .02f; }   // 하루 2%씩

    }

    // ---------- economy ----------
    void Economy()
    {
        foreach (var n in N) n.Fac = n.Town = n.Fort = n.Ports = n.Outposts = n.Admins = n.Bases = n.Munitions = n.Mines = n.Farms = n.FarmsB = n.Univs = n.Stations = n.Airfields = n.AAs = n.Colonials = n.HQs = 0;
        foreach (var b in Buildings)
        {
            int o = Owner[b.P]; if (o < 0 || b.Prog < 1) continue; var n = N[o];
            switch (b.T) { case BType.Factory: n.Fac++; break; case BType.Town: n.Town++; break; case BType.Fort: n.Fort++; break; case BType.Port: n.Ports++; break; case BType.Admin: n.Admins++; break; case BType.Base: n.Bases++; break; case BType.Munitions: n.Munitions++; break; case BType.Mine: n.Mines++; break; case BType.Farm: n.Farms++; if (RegTrait != null && Reg[b.P] >= 0 && RegTrait[Reg[b.P]] == 1) n.FarmsB++; break; case BType.Univ: n.Univs++; break; case BType.Station: n.Stations++; break; case BType.Airfield: n.Airfields++; break; case BType.AA: n.AAs++; break; case BType.Colonial: n.Colonials++; break; case BType.HQ: n.HQs++; break; default: n.Outposts++; break; }
        }
        if (TickN % 10 == 0) PowerTick();
        foreach (var n in N)
        {
            if (!n.Alive) continue;
            // 통합이 덜 된 땅은 그만큼만 세금·병력에 보탠다. 안정도는 세금과 회복에 ×0.75~1.25
            float pc = SizeEff((n.Conn > 0 ? n.Conn : n.Px) / (float)K * IntegShare(n)), sm = StabMul(n);   // 큰 나라는 땅이 늘수록 덜 강해진다 (SizeEff)
            n.Stab += (n.StabT - n.Stab) * .004f;
            n.CapT = MobCap(n) * (60 + pc * 1.6f + n.Town * 150 + n.DevSum * DevCap) *   /* 지역 개발도 단계마다 +8 */   /* 농장은 병력 상한 대신 식량 (WorldSupply) */ (n.Gov == 3 ? .9f : 1) * n.Mod.Cap;
            n.RegenB = 1 + (n.Info.Small - 1) * .5f * Math.Max(0, 1 - n.Px / (n.Info.HomePx * 3f));
            // 체제 게이지: 연방 주 자치는 공장 효과를, 왕국 귀족 충성도(30 미만)는 회복을 바꾼다
            float facG = n.Gov == 2 ? (n.G < 30 ? .8f : n.G > 70 ? 1.2f : 1) : 1, loyal = n.Gov == 0 && n.G < 30 ? .85f : 1;
            float regen = (.6f + pc * .006f + n.Fac * .9f * facG * n.Mod.FacRegen) * (n.Gov == 2 ? 1.2f : 1)   /* 마을은 회복에 관여하지 않는다(공장의 몫). 마을은 병력 상한·기차 수입·안정도 */ * n.RegenB * (.7f + .3f * n.Pow) * (n.UnrestUntil > Day ? .7f : 1) * loyal * n.Mod.Regen;
            FocusTick(n); if (TickN % 10 == 0) TechDaily(n);
            n.Pp = Math.Min(PpMax, n.Pp + .1f * PpRate(n)); GaugeTick(n);
            // 포위 보너스: 보급이 끊긴 땅의 비율만큼 병력이 굶주리고(하루 약 5%), 회복도 최대 절반까지 느려진다
            float cutShare = Math.Min(1, n.CutPx / (float)Math.Max(1, n.Px));
            if (cutShare > 0) { n.Troops -= n.Troops * cutShare * .005f; n.RegenCut = 1 - Math.Min(.5f, cutShare); } else n.RegenCut = 1;
            if (n.Hungry) regen *= .5f; else if (n.Food > n.FoodCap * .5f) regen *= 1.1f;   /* 배부른 군대: 창고가 절반 넘게 차 있으면 회복 +10% */
            regen *= ChaosRegen(n);   // 혁명 뒤 혼란기   // 굶주리면 병력 회복이 절반
            n.Troops += regen * sm * n.RegenCut * Math.Max(0, 1 - n.Troops / n.CapT);
            if (n.Troops > n.CapT) n.Troops -= (n.Troops - n.CapT) * .02f;
            if (n.Infamy > 0) n.Infamy = Math.Max(0, n.Infamy - .012f * n.Mod.InfDecay); if (n.InfRelief > 0) n.InfRelief = Math.Max(0, n.InfRelief - .005f);   // 하루 0.12, 돈으로 줄인 몫은 하루 0.05씩 풀린다
            ReformTick(n);
            // 땅에서 저절로 들어오는 돈은 초반(1년)에만 온전하다: 그 뒤 2년에 걸쳐 25%까지 줄고, 기차·무역이 주 수입이 된다
            float devInc = n.DevSum * DevIncome * .1f * PriceIdx * IncomeMul(n) * n.Mod.DevInc; n.Money += devInc; n.Earned += devInc;   // 지역 개발도: 단계마다 하루 +0.05×물가 (틱은 0.1일)
            float tax = IncomeMul(n) * pc * .0019f * EarlyTax * (n.Gov == 3 ? 1.2f : n.Gov == 0 ? .9f : 1) * (.6f + .4f * n.Pow) * sm;
            // 보호국은 수입의 10%를 주인에게 바친다
            if (n.Overlord >= 0 && N[n.Overlord].Alive) { float tr = tax * ProtTribute / 100f; tax -= tr; N[n.Overlord].Money += tr; N[n.Overlord].Earned += tr; }
            n.Money += tax; n.Earned += tax; EarnTax += tax;
        }
    }

    // ---------- encirclement and pockets ----------
    // 포위(보급) 계산: 수도·해안(항구가 있으면)에서 자기 땅을 따라 너비 우선으로 퍼진다. 닿지 못한 땅이 포위된 땅.
    // 한 번에 다 하지 않고 틱마다 정해진 만큼(EncBudget 픽셀)만 퍼진 뒤, 다 끝나면 Encircle2로 결과를 적용한다 (렉 방지).
    // 전용 표시 배열·큐를 써서 사이에 다른 탐색(바다·길)이 돌아도 영향이 없다. 연결된 땅 수(Conn)는 끝날 때 한 번에 바꾼다.
    int[] encSeen, encQ, encConn, encLand; int encEp, encQt, encH; bool encRunning, encCoastAdded, encDepotAdded;
    public byte[] Colony;   // 1 = 식민지 (수도와 육지로 이어지지 않고 바다로만 닿는 우리 땅)
    const int EncBudget = 350000;
    void Vis(int q, int id) { if (q >= 0 && encSeen[q] != encEp && Owner[q] == id) { encSeen[q] = encEp; encQ[encQt++] = q; } }
    void EncircleStart()
    {
        encSeen ??= new int[NP]; encQ ??= new int[NP]; encLand ??= new int[NP]; Colony ??= new byte[NP]; if (encConn == null || encConn.Length != N.Length) encConn = new int[N.Length];
        encEp++; encQt = 0; encH = 0; Array.Clear(encConn); encCoastAdded = false; encDepotAdded = false;
        foreach (var n in N)
        {
            if (!n.Alive) continue;
            if (Owner[n.Cap] != n.Id) { int nc = InlandCapital(n); if (nc >= 0) { n.Cap = nc; if (n.Id == Player) { Log(Loc.T("log.capital_lost"), true); Snd("loss"); } } else continue; }
            if (encSeen[n.Cap] != encEp) { encSeen[n.Cap] = encEp; encQ[encQt++] = n.Cap; }
        }
        encRunning = true;   // 해안(항구가 있는 나라는 바다로 보급) 씨앗은 육지 탐색이 끝난 뒤에 넣는다
    }
    /// <summary>budget 픽셀만큼 퍼진다. 다 끝나면 true</summary>
    bool EncircleStep(int budget)
    {
        while (encH < encQt && budget-- > 0)
        {
            int p = encQ[encH++], o = Owner[p]; if (o < 0) continue;   // 사이에 빈 땅이 된 픽셀
            encConn[o]++; if (!encCoastAdded) encLand[p] = encEp; Vis(L(p), o); Vis(R(p), o); Vis(U(p), o); Vis(D(p), o);
        }
        if (encH < encQt) return false;
        // 육지로만 퍼지기가 끝났다: 이제 항구가 있는 나라의 해안에서 바다로 보급받는다 (여기서 닿는 땅은 식민지)
        if (!encCoastAdded) { encCoastAdded = true; foreach (int p in CoastList) { int o = Owner[p]; if (o >= 0 && N[o].Ports > 0 && encSeen[p] != encEp && SeaAdj(p)) { encSeen[p] = encEp; encQ[encQt++] = p; } } if (encH < encQt) return false; }
        // 보급 거점: 공장·군사 기지·행정청·총독부·군수공장이 있는 땅은 끊겨도 스스로 보급한다 (산업이 있는 곳은 포위로 치지 않는다)
        if (!encDepotAdded) { encDepotAdded = true; foreach (var b in Buildings) { if (b.Prog < 1 || b.T is not (BType.Factory or BType.Base or BType.Admin or BType.Colonial or BType.Munitions)) continue; int o = Owner[b.P]; if (o >= 0 && encSeen[b.P] != encEp) { encSeen[b.P] = encEp; encQ[encQt++] = b.P; } } if (encH < encQt) return false; }
        encRunning = false; foreach (var n in N) n.Conn = n.Alive ? encConn[n.Id] : 0; return true;
    }
    // 호숫가는 해안이 아니다: 바다 픽셀이 바로 옆에 있어야 바다 보급을 받는다 (호수 낀 포위망이 안 끊기던 버그)
    bool SeaAdj(int p) => Terr[L(p)] == T_SEA || Terr[R(p)] == T_SEA || (U(p) >= 0 && Terr[U(p)] == T_SEA) || (D(p) >= 0 && Terr[D(p)] == T_SEA);
    /// <summary>한 번에 끝까지 (새 게임·불러오기 때)</summary>
    void Encircle() { EncircleStart(); EncircleStep(int.MaxValue); }
    /// <summary>포위 계산 2단계 (다음 틱): 끊긴 땅 표시, 통합 진행(이틀치), 안정도, 포위 소식. 1단계(BFS)와 나눠 렉을 반으로</summary>
    void Encircle2()
    {

        cutList.Clear(); foreach (var n in N) { n.CutPx = 0; n.OccPx = 0; n.IntegW = 0; n.OccSample = -1; n.ColPx = 0; n.ColSample = -1; n.OccLoad = 0; }
        if (cutAt == null || cutAt.Length != N.Length) cutAt = new int[N.Length]; Array.Fill(cutAt, -1);
        // 포위망 안에 완공된 건물(요새·마을·공장 등)이 있는 지역은 버틴다: 건물이 물자를 쌓아 두었다
        held.Clear(); if (Reg != null) foreach (var b in Buildings) { if (b.Prog < 1) continue; int o = Owner[b.P], r = Reg[b.P]; if (o >= 0 && r >= 0 && Cut[b.P] == 1) held.Add((long)o << 20 | (uint)r); }
        AddAirHeld();
        foreach (int p in LandList)
        {
            int o = Owner[p]; if (o < 0) continue;
            byte c = encSeen[p] == encEp ? (byte)0 : (byte)1;
            if (Cut[p] != c) { Cut[p] = c; DirtyMark(p); }
            // 식민지 = 바다로만 이어지고 수도에서 30칸(약 1,100km) 넘게 떨어진 땅 (영국의 아일랜드 같은 가까운 섬은 본토로 본다)
            byte col = c == 0 && encLand[p] != encEp && WrapDist2(p, N[o].Cap) > (long)(30 * RS * 30 * RS) ? (byte)1 : (byte)0; if (Colony[p] != col) { Colony[p] = col; DirtyMark(p); }   // 바다로만 이어진 땅 = 식민지
            if (col == 1) { var cn = N[o]; cn.ColPx++; if (rng.Next(cn.ColPx) == 0) cn.ColSample = p; }
            if (c == 1) { cutList.Add(p); N[o].CutPx++; if (cutAt[o] < 0 || rng.Next(N[o].CutPx) == 0) cutAt[o] = p; }
            // 통합: 하루에 1/300, 행정청 근처는 1/90 (포위된 땅은 멈춘다)
            int g = Integ[p];
            if (g < IntegFull)
            {
                if (c == 0) { g = Math.Min(IntegFull, g + (int)(2 * (AdminAt(p) == o ? IntegFull / AdminDays : IntegFull / IntegDays) * N[o].Mod.Integ * WeakInteg(o) * (Colony[p] == 1 ? N[o].Mod.ColInteg : 1))); Integ[p] = (ushort)g; }   // 이틀에 한 번이니 2배
                if (g < IntegFull) { var n = N[o]; n.OccPx++; if (rng.Next(n.OccPx) == 0) n.OccSample = p;
                    // 점령 부담: 남의 본토이면서 통합이 덜 된 만큼. 행정청·요새·초소 범위는 절반, 그 지역 불만이 높으면 최대 2배
                    int hm = Home[p]; if (hm >= 0 && !IsCore(o, hm)) { float wgt = 1 - g / (float)IntegFull; if (AdminAt(p) == o || GuardCov[p] == o) wgt *= .5f; if (RegUnrest != null && Reg[p] >= 0) wgt *= 1 + RegUnrest[Reg[p]] / 100f; n.OccLoad += wgt; } }
            }
            N[o].IntegW += g * (1f / IntegFull);
        }
        StabDaily(); RecomputeSupply();   // 보급 거리 격자도 이틀에 한 번
        // 포위 소식: 20칸 넘는 포위망이 우리나 우리와 싸우는 나라에 생기면 알린다
        foreach (var n in N)
        {
            if (!n.Alive) continue;
            if (n.CutPx >= 20 * K && !n.CutWarned)
            {
                n.CutWarned = true;
                // 어디가 포위됐는지: 지역 이름을 붙이고, 지도 위 그 자리에 글씨를 띄우고 지역 테두리를 번쩍인다
                int cp = cutAt[n.Id], cr = cp >= 0 && Reg != null ? Reg[cp] : -1; string where = cr >= 0 ? RegionName(cr) : Loc.T("enc.somewhere");
                if (n.Id == Player)
                {
                    Toast(Loc.T("toast.we_cut_at", where)); Log(Loc.T("log.we_cut_at", n.CutPx / K, where), true); Snd("alarm"); AutoPause("cut", Loc.T("toast.we_cut_at", where));
                    if (cp >= 0) AddFloater(cp, Loc.T("enc.float_us"), new Color("#ff9d93")); if (cr >= 0) OnRegionFlash?.Invoke(cr, new Color("#ff9d93"));
                }
                else if (AtWar(Player, n.Id))
                {
                    Toast(Loc.T("toast.enc_ok_at", n.Short, where)); Log(Loc.T("log.enc_ok_at", n.Name, n.CutPx / K, where)); Snd("encircle");
                    if (cp >= 0) AddFloater(cp, Loc.T("enc.float_them"), new Color("#9fe0bb")); if (cr >= 0) OnRegionFlash?.Invoke(cr, new Color("#9fe0bb"));
                }
            }
            else if (n.CutPx == 0) n.CutWarned = false;
        }
    }
    /// <summary>수도를 잃으면 옮길 곳: 남은 땅 한가운데에 가까운 내륙 도시, 없으면 해안·국경이 아닌 안쪽 땅, 그것도 없으면 마지막 땅</summary>
    int InlandCapital(Nation n)
    {
        if (n.Px <= 0) return -1;
        float cx = n.Sx / (float)n.Px, cy = n.Sy / (float)n.Px; int best = -1; float bd = float.MaxValue;
        bool Inland(int p) => Owner[p] == n.Id && Coast[p] == 0 && Border[p] == 0;
        float D(int p) { float dx = p % W - cx, dy = p / W - cy; return dx * dx + dy * dy; }
        for (int i = 0; i < CityN; i++) { int p = Nodes[i].P; if (Inland(p) && D(p) < bd) { bd = D(p); best = p; } }
        if (best >= 0) return best;
        float r = (float)Math.Sqrt(n.Px) * 1.2f;
        for (int k = 0; k < 600; k++)
        {
            int x = ((int)(cx + (Rand() * 2 - 1) * r) % W + W) % W, y = (int)(cy + (Rand() * 2 - 1) * r); if (y < 0 || y >= H) continue;
            int p = y * W + x; if (Inland(p) && D(p) < bd) { bd = D(p); best = p; }
        }
        return best >= 0 ? best : Owner[n.Last] == n.Id ? n.Last : -1;
    }
    bool Flip(int p, int a, int q)
    {
        if (q < 0) return false; int b = Owner[q];
        if (a >= 0 && Day - N[a].FreedAt < 365) return false;   // 갓 독립한 나라(봉기·분리·결성 독립)는 1년 동안 포위로 땅을 잃지 않는다: 떨어진 지역이 곧바로 흡수되던 것
        // 포위된 땅은 포위한(전쟁 중인) 나라에게 넘어간다. 아무와도 싸우지 않는 나라의 끊긴 땅만 아무 이웃에게
        if (b >= 0 && b != a && Cut[q] == 0 && (Wars.ContainsKey(WarKey(a, b)) || !warring.Contains(a)) && Rand() < (HqNear(b, p) ? .9f : .6f)) { SetOwner(p, b); return true; }   /* 군지휘대 포위 작전: 반경 안 포위망이 빨리 무너진다 */
        return false;
    }
    readonly HashSet<int> warring = new();
    readonly HashSet<long> held = new(); int[] cutAt;
    void Collapse()
    {
        if (cutList.Count == 0) return;
        warring.Clear(); foreach (var x in Wars.Values) { warring.Add(x.A); warring.Add(x.B); }
        int j = 0;
        for (int i = 0; i < cutList.Count; i++)
        {
            int p = cutList[i]; if (Cut[p] == 0) continue; int a = Owner[p];
            // 건물이 있는 지역은 하루에 조금씩만 무너진다 (빈 들판은 금방)
            if (a >= 0 && Reg != null && Reg[p] >= 0 && held.Contains((long)a << 20 | (uint)Reg[p]) && Rand() > (HqNearAny(p, a) ? .16f : .08f)) { cutList[j++] = p; continue; }
            if (!(Flip(p, a, L(p)) || Flip(p, a, R(p)) || Flip(p, a, U(p)) || Flip(p, a, D(p)))) cutList[j++] = p;
        }
        cutList.RemoveRange(j, cutList.Count - j);
    }
    // 둘러싸인 빈 땅: 한 번에 다 보지 않고 틱마다 정해진 만큼(픽셀 방문 예산)만 보고 다음에 이어서 본다.
    // 사막처럼 큰 빈 땅을 매번 통째로 훑던 40ms 렉을 없앤다. 가장 큰 주머니보다 커지거나 주인이 둘이면 바로 멈추고
    // -pkEp("주머니 아님")로 표시하며, 뒤의 탐색은 그 표시를 또 다른 주인처럼 본다.
    int pkO, pkEp = 1, pkI; bool pkM; int[] pkSeen;
    void Pk(int q)
    {
        if (q < 0 || LandT[Terr[q]] != 1) return; int b = Owner[q];
        if (b >= 0) { if (pkO == -2) pkO = b; else if (pkO != b) pkM = true; }
        else { int s = pkSeen[q]; if (s == pkEp) return; if (s == -pkEp) { pkM = true; return; } pkSeen[q] = pkEp; queue[qt++] = q; }
    }
    void Pockets()
    {
        pkSeen ??= new int[NP]; int cap = 1500 * K, budget = 60000;
        if (pkI >= LandList.Length) { pkI = 0; pkEp++; }
        for (; pkI < LandList.Length && budget > 0; pkI++)
        {
            int s = LandList[pkI];
            if (Owner[s] != -1 || pkSeen[s] == pkEp || pkSeen[s] == -pkEp) continue;
            qt = 0; int h = 0; queue[qt++] = s; pkSeen[s] = pkEp; pkO = -2; pkM = false;
            while (h < qt && !pkM && qt <= cap) { int p = queue[h++]; Pk(L(p)); Pk(R(p)); Pk(U(p)); Pk(D(p)); }
            budget -= qt;
            if (pkM || qt > cap) { for (int i = 0; i < qt; i++) pkSeen[queue[i]] = -pkEp; continue; }
            int o = pkO;
            if (o >= 0 && qt <= N[o].Px * .6f)
            {
                int n = qt; for (int i = 0; i < n; i++) SetOwner(queue[i], o);
                if (o == Player && n >= K) Toast(Loc.T("toast.pocket", n / K));
            }
        }
    }

    // ---------- AI ----------
    void AiThink(Nation n)
    {
        if (n.Id == Player || !n.Alive) return;
        AiBuild(n); AiArmor(n);
        if (n.Troops < .35f * n.CapT) return;
        if (Attacks.FindAll(a => a.From == n.Id).Count >= 2) return;
        var nb = NB[n.Id];
        // 체제별 성향: 제국은 빈 땅이 남아 있어도 절반쯤은 약한 이웃부터 노린다 (나머지 체제는 빈 땅부터)
        bool hunt = n.Gov == 1 && Rand() < .5f && n.Troops >= GovReady[1] * n.CapT;
        if (nb.ContainsKey(-1) && !hunt) { Launch(n.Id, -1, .35f); return; }
        if (n.Troops < GovReady[n.Gov] * n.CapT) return;
        // 배신: 30일 전에 세운 계획을, 상대가 아직 우방이고 약하면 실행한다
        if (n.Plot != null)
        {
            var P = n.Plot;
            if (!N[P.T].Alive || !Friends(n.Id, P.T) || !nb.ContainsKey(P.T)) n.Plot = null;
            else if (Day >= P.At) { n.Plot = null; if (n.Troops * .5f > N[P.T].Troops * 1.3f) { n.AtkWhy = Loc.T("why.betray"); Launch(n.Id, P.T, .5f); n.AtkWhy = ""; return; } }
        }
        int best = -1; float score = 0; string bestWhy = "";
        foreach (var kv in nb)
        {
            int b = kv.Key; if (b < 0) continue; bool me = b == Player;
            if (me && Day < Grace[Diff]) continue;
            float r = RelOf(n.Id, b), ratio = n.Troops * .5f / (N[b].Troops + 1);
            if (Friends(n.Id, b))
            {
                // 야심 크고 사이가 식은 우방이 훨씬 강해지면 배신을 꾸민다. 징후로 관계가 눈에 띄게 식는다
                if (n.Plot == null && n.Amb > .65f && r < 10 && ratio > 2 && Rand() < (n.Pers == 3 ? .16f : .08f))   // 기회주의자는 배신을 두 배로 꾸민다
                { n.Plot = new Plot { T = b, At = Day + 30 }; AddRel(n.Id, b, -15, "relw.cooling"); if (me) Log(Loc.T("log.plot", n.Name), true); }
                continue;
            }
            bool busy = Attacks.Exists(x => x.To == b && x.From != n.Id);
            // 동기마다 이유를 함께 적어 둔다. 플레이어에게는 관계가 +10 미만일 때만 기회주의·야망으로 공격한다
            bool cool = !me || r < 10; var ms = new List<(float w, string key)>();
            if (r < (me ? DiffHostile[Diff] : -10)) ms.Add((1 - r / 40, "why.hostile"));
            if (n.Rival == b) ms.Add((.8f, "why.rival"));
            // 공화국은 적대가 아니면 기회주의·야망 전쟁을 거의 하지 않고, 왕국은 야망이 아주 클 때만
            // 성격: 상인은 공화국처럼 전쟁을 꺼리고, 팽창가는 체제와 상관없이 야망 전쟁을, 기회주의자는 남의 전쟁에 더 쉽게 끼어든다
            bool peaceful = n.Gov == 3 || n.Pers == 1;
            bool opportunist = !peaceful || r < -20, ambitious = n.Pers == 0 || (peaceful ? r < -20 : n.Gov == 0 ? n.Amb > .8f : true);
            bool opp = n.Pers == 3;
            if (busy && ratio > (opp ? 1.2f : 1.5f) && cool && opportunist && (!me || Diff >= 1)) ms.Add((opp ? 1.4f : .7f, "why.opportunity"));
            if (n.Amb > .6f && ratio > 2 && cool && ambitious && (!me || Diff == 2)) ms.Add((.6f * n.Amb, "why.ambition"));
            // 제국: 약한 이웃(병력 1.3배 이상 우세, 관계 +30 미만)을 팽창 대상으로 본다. 위신이 50 아래면 더 서두른다
            if (n.Gov == 1 && ratio > 1.3f && r < 30 && cool && (!me || Diff >= 1 || r < 0)) ms.Add((.7f + (n.G < 50 ? .4f : 0), "why.empire"));
            if (ms.Count == 0) continue;
            float motive = ms.Sum(m => m.w), s = motive * ratio * (.6f + Rand() * .6f);
            if (s > score) { score = s; best = b; bestWhy = string.Join(", ", ms.OrderByDescending(m => m.w).Select(m => Loc.T(m.key))); }
        }
        if (best >= 0 && score > 1.6f / (n.Aggr * DiffAggr[Diff] * GovAggr[n.Gov] * PersAggr[n.Pers]))
        {
            n.AtkWhy = bestWhy; Launch(n.Id, best, .5f); n.AtkWhy = "";
            // 포위: 난이도가 높을수록 AI가 상대 땅의 폭 좁은 곳을 좁게 찔러 들어간다
            // 전선 폭도 성격대로: 팽창가·기회주의자는 잘록한 곳을 좁게 찔러 포위를 자주 노리고, 수호자는 거의 넓게 민다
            float pinc = AiPincer[Diff] * (n.Pers is 0 or 3 ? 2f : n.Pers == 2 ? .3f : 1f);
            if (Rand() < pinc) { var at = Attacks.Find(x => x.From == n.Id && x.To == best); int nk = FindNeck(n.Id, best); if (at != null && nk >= 0 && at.Aim < 0) { at.Aim = nk; at.Width = n.Pers is 0 or 3 ? .2f : .35f; } }
        }
        else if (hunt && nb.ContainsKey(-1)) Launch(n.Id, -1, .35f);   // 노릴 이웃이 없던 제국은 빈 땅으로
    }
    /// <summary>체제별 AI 성향: 공격성 배수와 나라를 칠 때 필요한 병력(상한 대비). 왕국 수비적, 제국 팽창적, 연방 건설 위주, 공화국 평화적</summary>
    public static readonly float[] GovAggr = { .85f, 1.35f, .9f, .65f }, GovReady = { .6f, .5f, .6f, .7f };

    // ---------- tick ----------
    // ---------- 개발용 성능 측정 (--prof): 함수별 평균·최대 ms ----------
    public static bool Profile;
    static readonly Dictionary<string, (double sum, double max, int n)> prof = new();
    public static void P(string k, Action a)
    {
        if (!Profile) { a(); return; }
        long t = System.Diagnostics.Stopwatch.GetTimestamp(); a(); double ms = System.Diagnostics.Stopwatch.GetElapsedTime(t).TotalMilliseconds;
        var v = prof.GetValueOrDefault(k); prof[k] = (v.sum + ms, Math.Max(v.max, ms), v.n + 1);
    }
    public static string ProfReport(int ticks) => string.Join("  ", prof.OrderByDescending(kv => kv.Value.max).Take(12).Select(kv => $"{kv.Key}:{kv.Value.sum / ticks:0.00}/{kv.Value.max:0.0}"));

    public void Tick()
    {
        P("settle", SettleAttacks); P("scan", ScanBorders); P("collapse", Collapse); P("construct", ConstructTick); P("economy", Economy); P("vehicles", SpawnVehicles); P("region", RegionTick);
        var alive = new List<Nation>(); foreach (var n in N) if (n.Alive && n.Id != Player) alive.Add(n);
        P("ai", () => { for (int i = 0; i < 12 && alive.Count > 0; i++) AiThink(Pick(alive)); });
        TickN++;
        // 포위(보급) 계산은 전 세계를 훑어 무겁다: 이틀에 한 번, 다른 하루 계산과 다른 틱에
        // 포위 계산: 이틀마다 시작해 틱마다 조금씩 퍼지고, 끝난 틱에 결과를 적용한다
        if (TickN % 20 == 7 && !encRunning) P("encircle", EncircleStart);
        if (encRunning) P("encircle", () => { if (EncircleStep(EncBudget)) Encircle2(); });
        if (TickN % 10 == 3) P("supply", () => { SupplyDaily(); AirDaily(); AiStrikeDaily(); OccupationDaily(); foreach (var n in N) if (n.Alive && n.Id != Player) AiResourceTrade(n); });
        if (TickN % 50 == 25) P("islands", IslandTick);   // 5일마다 작은 섬
        if (TickN % 10 == 0) { P("dev", DevDaily); P("form", FormDaily); P("crisis", CrisisDaily); P("admin", RecomputeAdmin); P("edges", RefreshEdges); P("guard", RecomputeGuard); P("goal", GoalDaily); }
        // 길이 모자란 건물은 가끔 다시 이을 곳을 찾는다 (영토가 넓어졌을 수 있다)
        if (TickN % 40 == 0) P("reconnect", () => { foreach (var b in Buildings) if (b.Node >= 0 && b.Prog >= 1 && Owner[b.P] >= 0 && Nodes[b.Node].Edges.Count(ei => Edges[ei].Ok) < Links) Connect(b.Node); });
        if (TickN % 5 == 3) P("pockets", Pockets);          // 하루 단위 계산(TickN % 10 == 0)과 겹치지 않게
        if (TickN % 25 == 17) P("aidiplo", AiDiplomacy);
        if (TickN % 25 == 12) P("propose", () => { AiPropose(); AllyHelp(); CoalHelp(); AiSpy(); });
        if (TickN % 20 == 0) P("trades", CheckTrades);
        if (TickN % 30 == 0) P("ainaval", AiNaval);
        P("spy", SpyTick); P("warship", WarshipTick); P("armor", ArmorTick);
        if (TickN % 25 == 5) PriceTick();
        PriceIdx += (PriceTarget - PriceIdx) * .01f;
        AskTick();
        Day += .1;
    }
}
