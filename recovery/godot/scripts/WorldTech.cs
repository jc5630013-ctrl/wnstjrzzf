using System;
using System.Collections.Generic;
using System.Linq;

namespace Frontline;

/// <summary>연구 효과 하나: 어떤 값을 얼마나 (곱하기, stab·era는 더하기)</summary>
public readonly record struct TechEff(string Stat, float V);

/// <summary>
/// 연구 하나. 화면에서는 Col(열, 시대 순서)·Row(줄, 갈래)에 놓인다.
/// Br: 0 산업, 1 육군, 2 해군, 3 공군, 4 행정. Key = 다음 시대로 넘어가는 핵심 연구.
/// Soon = 아직 만들지 않은 건물·유닛을 여는 연구 (그 기능은 다음 업데이트에서).
/// </summary>
public sealed class Tech
{
    public string Id, Icon, Soon; public int Br, Era, Col, Row; public bool Key; public string[] Pre = Array.Empty<string>(); public TechEff[] Eff = Array.Empty<TechEff>();
}

/// <summary>
/// 연구와 시대. 나라마다 한 번에 하나씩 연구하고, 연구 점수(땅·공장·체제·전신 등)가 하루하루 쌓인다.
/// 시대는 나라마다 따로 간다: 핵심 연구(★)를 마치면 다음 시대의 연구가 열린다.
/// 핵심 연구는 역사보다 너무 앞서지 않게 연도 하한(다음 시대 10년 전)이 있고, 시대보다 앞선 연구는 더 비싸다.
/// 시뮬레이션은 결정적이다(난수는 World의 rng만 쓴다): 나중에 멀티플레이에서 같은 입력이면 같은 결과.
/// </summary>
public sealed partial class World
{
    public static readonly int[] EraYear = { 1830, 1850, 1900, 1930, 1950, 1990 };
    public static readonly int[] EraCost = { 60, 140, 260, 420 };
    public static readonly string[] BrIcon = { "factory", "troop", "warship", "plane", "admin" };

    static TechEff E(string s, float v) => new(s, v);
    public static readonly Tech[] Techs =
    {
        // ---- 전산업 (열 0~2) ----
        new() { Id = "i_water", Br = 0, Era = 0, Col = 0, Row = 0, Icon = "factory", Eff = new[] { E("fac_regen", 1.1f) } },
        new() { Id = "i_steam", Br = 0, Era = 0, Col = 2, Row = 0, Icon = "gear", Key = true, Pre = new[] { "i_water" }, Eff = new[] { E("era", 1), E("train", 1.1f) } },
        new() { Id = "a_rifled", Br = 1, Era = 0, Col = 0, Row = 1, Icon = "rifle", Eff = new[] { E("atk", .95f) } },
        new() { Id = "a_fort", Br = 1, Era = 0, Col = 1, Row = 2, Icon = "fort", Pre = new[] { "a_rifled" }, Eff = new[] { E("fort_def", 1.2f) } },
        new() { Id = "a_cav", Br = 1, Era = 0, Col = 2, Row = 2, Icon = "horse", Pre = new[] { "a_fort" }, Eff = new[] { E("armor_pace", 1.15f) } },
        new() { Id = "n_gunnery", Br = 2, Era = 0, Col = 1, Row = 3, Icon = "warship", Eff = new[] { E("ws_reload", .85f) } },
        new() { Id = "g_bureau", Br = 4, Era = 0, Col = 0, Row = 5, Icon = "admin", Eff = new[] { E("integ", 1.2f) } },
        new() { Id = "g_census", Br = 4, Era = 0, Col = 1, Row = 5, Icon = "pin", Pre = new[] { "g_bureau" }, Eff = new[] { E("stab", 3) } },
        // ---- 산업 시대 (열 3~7) ----
        new() { Id = "i_loco", Br = 0, Era = 1, Col = 3, Row = 0, Icon = "locoR", Pre = new[] { "i_steam" }, Eff = new[] { E("train", 1.2f), E("rail_cost", .8f) } },
        new() { Id = "i_bessemer", Br = 0, Era = 1, Col = 4, Row = 0, Icon = "wrench", Pre = new[] { "i_loco" }, Eff = new[] { E("fac_cost", .9f) } },
        new() { Id = "i_telegraph", Br = 0, Era = 1, Col = 5, Row = 0, Icon = "bolt", Pre = new[] { "i_bessemer" }, Eff = new[] { E("research", 1.15f) } },
        new() { Id = "i_elec", Br = 0, Era = 1, Col = 7, Row = 0, Icon = "bolt", Key = true, Pre = new[] { "i_telegraph" }, Eff = new[] { E("era", 2), E("fac_regen", 1.1f) } },
        new() { Id = "a_breech", Br = 1, Era = 1, Col = 3, Row = 1, Icon = "rifle", Pre = new[] { "a_rifled" }, Eff = new[] { E("atk", .92f) } },
        new() { Id = "a_medic", Br = 1, Era = 1, Col = 5, Row = 1, Icon = "troop", Pre = new[] { "a_breech" }, Eff = new[] { E("def", 1.08f), E("regen", 1.05f) } },
        new() { Id = "a_arsenal", Br = 1, Era = 1, Col = 4, Row = 2, Icon = "base", Soon = "munitions", Pre = new[] { "a_breech" }, Eff = new[] { E("regen", 1.1f) } },
        new() { Id = "a_artillery", Br = 1, Era = 1, Col = 6, Row = 2, Icon = "cannon", Pre = new[] { "a_arsenal" }, Eff = new[] { E("siege", .8f) } },
        new() { Id = "n_steam", Br = 2, Era = 1, Col = 3, Row = 3, Icon = "ship", Pre = new[] { "n_gunnery" }, Eff = new[] { E("land", .85f) } },
        new() { Id = "n_transport", Br = 2, Era = 1, Col = 4, Row = 3, Icon = "merchant", Soon = "transport", Pre = new[] { "n_steam" }, Eff = new[] { E("land", .8f) } },
        new() { Id = "n_iron", Br = 2, Era = 1, Col = 5, Row = 3, Icon = "warship", Pre = new[] { "n_transport" }, Eff = new[] { E("ws_hp", 1.3f) } },
        new() { Id = "air_balloon", Br = 3, Era = 1, Col = 4, Row = 4, Icon = "balloon", Eff = new[] { E("recon", 1) } },
        new() { Id = "g_police", Br = 4, Era = 1, Col = 3, Row = 5, Icon = "hand", Pre = new[] { "g_census" }, Eff = new[] { E("stab", 4) } },
        new() { Id = "g_post", Br = 4, Era = 1, Col = 5, Row = 5, Icon = "clock", Pre = new[] { "g_police" }, Eff = new[] { E("integ", 1.25f) } },
        // ---- 대전쟁 (열 8~12) ----
        new() { Id = "i_assembly", Br = 0, Era = 2, Col = 8, Row = 0, Icon = "factory", Pre = new[] { "i_elec" }, Eff = new[] { E("fac_regen", 1.15f) } },
        new() { Id = "i_ice", Br = 0, Era = 2, Col = 10, Row = 0, Icon = "gear", Key = true, Pre = new[] { "i_assembly" }, Eff = new[] { E("era", 3), E("armor_pace", 1.2f) } },
        new() { Id = "a_bolt", Br = 1, Era = 2, Col = 8, Row = 1, Icon = "rifle", Pre = new[] { "a_medic" }, Eff = new[] { E("atk", .9f) } },
        new() { Id = "a_mg", Br = 1, Era = 2, Col = 9, Row = 1, Icon = "rifle", Pre = new[] { "a_bolt" }, Eff = new[] { E("def", 1.2f) } },
        new() { Id = "a_helmet", Br = 1, Era = 2, Col = 10, Row = 1, Icon = "helmet", Pre = new[] { "a_mg" }, Eff = new[] { E("def", 1.1f) } },
        new() { Id = "a_atrain", Br = 1, Era = 2, Col = 9, Row = 2, Icon = "locoR", Soon = "atrain", Pre = new[] { "a_artillery" }, Eff = new[] { E("def", 1.05f) } },
        new() { Id = "a_tank", Br = 1, Era = 2, Col = 11, Row = 2, Icon = "tank", Pre = new[] { "a_mg" }, Eff = new[] { E("armor_pace", 1.3f), E("tank", 1) } },
        new() { Id = "n_dread", Br = 2, Era = 2, Col = 9, Row = 3, Icon = "warship", Pre = new[] { "n_iron" }, Eff = new[] { E("ws_hp", 1.4f), E("ws_dmg", 1.2f) } },
        new() { Id = "n_sub", Br = 2, Era = 2, Col = 10, Row = 3, Icon = "ship", Soon = "sub", Pre = new[] { "n_dread" }, Eff = new[] { E("ws_dmg", 1.1f) } },
        new() { Id = "n_torpedo", Br = 2, Era = 2, Col = 11, Row = 3, Icon = "ship", Pre = new[] { "n_sub" }, Eff = new[] { E("ws_dmg", 1.2f) } },
        new() { Id = "air_biplane", Br = 3, Era = 2, Col = 8, Row = 4, Icon = "plane", Soon = "airfield", Pre = new[] { "air_balloon" }, Eff = new[] { E("atk", .97f) } },
        new() { Id = "air_aa", Br = 3, Era = 2, Col = 9, Row = 4, Icon = "cannon", Soon = "aa", Pre = new[] { "air_biplane" }, Eff = new[] { E("def", 1.03f) } },
        new() { Id = "air_bomber", Br = 3, Era = 2, Col = 10, Row = 4, Icon = "plane", Soon = "bomber", Pre = new[] { "air_aa" }, Eff = new[] { E("siege", .9f) } },
        new() { Id = "g_prop", Br = 4, Era = 2, Col = 8, Row = 5, Icon = "star", Pre = new[] { "g_post" }, Eff = new[] { E("stab", 5) } },
        new() { Id = "g_conscript", Br = 4, Era = 2, Col = 10, Row = 5, Icon = "troop", Pre = new[] { "g_prop" }, Eff = new[] { E("cap", 1.15f) } },
    };
    static readonly Dictionary<string, Tech> techById = Techs.ToDictionary(t => t.Id);
    public static Tech TechById(string id) => id != null && techById.TryGetValue(id, out var t) ? t : null;
    /// <summary>핵심 연구가 넘기려면 그 시대에서 먼저 마쳐야 하는 연구 수</summary>
    public static int KeyNeed(Tech t) => t.Era == 0 ? 3 : 5;

    public int Year => 1830 + (int)(Day / 365);

    /// <summary>연구할 수 있으면 null, 아니면 이유 문구</summary>
    public string TechWhy(Nation n, Tech t)
    {
        if (n.Techs.Contains(t.Id)) return Loc.T("tech.done");
        if (t.Era > n.Era) return Loc.T("tech.need_era", Loc.T($"era.{t.Era}"));
        foreach (var p in t.Pre) if (!n.Techs.Contains(p)) return Loc.T("tech.need_pre", Loc.T($"tech.{p}"));
        if (t.Key)
        {
            int done = Techs.Count(x => x.Era == t.Era && !x.Key && n.Techs.Contains(x.Id));
            if (done < KeyNeed(t)) return Loc.T("tech.need_count", KeyNeed(t), Loc.T($"era.{t.Era}"), done);
            int floor = EraYear[t.Era + 1] - 10; if (Year < floor) return Loc.T("tech.need_year", floor);
        }
        return null;
    }
    /// <summary>값: 시대 기본값 × (핵심이면 1.5) × (이미 마친 연구 하나마다 +6%) × (시대보다 이르면 더 비싸다)</summary>
    public float TechCost(Nation n, Tech t)
    {
        float c = EraCost[t.Era] * (t.Key ? 1.5f : 1) * (1 + .06f * n.Techs.Count);
        int ahead = EraYear[t.Era] - Year; if (ahead > 0) c *= 1 + Math.Min(1, ahead / 10f);
        return MathF.Round(c);
    }
    /// <summary>하루 연구 점수: 땅(통합된 만큼)·공장·체제(공화국 +20%, 왕국 −10%)·연구 효과</summary>
    public float ResearchRate(Nation n)
    {
        float pc = (n.Conn > 0 ? n.Conn : n.Px) / (float)K * IntegShare(n);
        float r = .4f + pc * .006f + n.Fac * .12f;
        r *= n.Gov == 3 ? 1.2f : n.Gov == 0 ? .9f : 1;
        return r * n.Mod.Research;
    }
    public void PickTech(Nation n, string id) { if (TechWhy(n, TechById(id)) == null) { n.Res = id; } }
    /// <summary>자금을 넣어 지금 연구를 앞당긴다: 자금 4당 연구 1</summary>
    public const int InvestAmt = 100;
    public string Invest(Nation n)
    {
        if (n.Res == null) return Loc.T("tech.invest_none");
        if (n.Money < InvestAmt) return Loc.T("build.money", InvestAmt);
        n.Money -= InvestAmt; n.ResP += InvestAmt / 4f; return Loc.T("tech.invested", InvestAmt / 4);
    }

    /// <summary>하루마다 (Economy의 하루 계산에서): 연구 진행, AI는 다음 연구를 고른다</summary>
    void TechDaily(Nation n)
    {
        if (n.Res == null) { if (n.Id != Player) AiPickTech(n); if (n.Res == null) return; }
        var t = TechById(n.Res); if (t == null || TechWhy(n, t) != null) { n.Res = null; return; }
        n.ResP += ResearchRate(n);
        if (n.ResP >= TechCost(n, t)) FinishTech(n, t);
        // 관측 기구: 이웃 나라의 병력이 보인다
        if (n.Mod.Recon && n.Id == Player && TickN % 100 == 0) foreach (var nb in NB[n.Id].Keys) if (nb >= 0) n.Intel[nb] = Day + 12;
    }
    void FinishTech(Nation n, Tech t)
    {
        n.Techs.Add(t.Id); n.Res = null; n.ResP = 0; ApplyTech(n.Mod, n, t);
        if (n.Id == Player)
        {
            Snd("done"); Toast(Loc.T("tech.done_toast", Loc.T($"tech.{t.Id}"))); Log(Loc.T("tech.done_log", Loc.T($"tech.{t.Id}"), TechEffText(t)));
        }
        if (t.Eff.Any(e => e.Stat == "era"))
        {
            if (n.Id == Player) { Toast(Loc.T("era.new_toast", Loc.T($"era.{n.Era}"))); Log(Loc.T("era.new_log", Loc.T($"era.{n.Era}"))); }
            else if (NB[Player].ContainsKey(n.Id) || n.Px > N[Player].Px) Log(Loc.T("era.ai_log", n.Name, Loc.T($"era.{n.Era}")));
        }
    }
    /// <summary>효과를 Mod에 더한다 (불러오기 때도 같은 함수로 다시 적용)</summary>
    static void ApplyTech(Mod m, Nation n, Tech t)
    {
        foreach (var e in t.Eff)
            switch (e.Stat)
            {
                case "fac_regen": m.FacRegen *= e.V; break;
                case "train": m.Train *= e.V; break;
                case "rail_cost": m.Rail *= e.V; break;
                case "fac_cost": m.Fac *= e.V; break;
                case "research": m.Research *= e.V; break;
                case "atk": m.Atk *= e.V; break;
                case "def": m.Def *= e.V; break;
                case "siege": m.Siege *= e.V; break;
                case "fort_def": m.FortDef *= e.V; break;
                case "armor_pace": m.ArmorPace *= e.V; break;
                case "ws_reload": m.WsReload *= e.V; break;
                case "ws_hp": m.WsHp *= e.V; break;
                case "ws_dmg": m.WsDmg *= e.V; break;
                case "land": m.Land *= e.V; break;
                case "integ": m.Integ *= e.V; break;
                case "stab": m.Stab += e.V; break;
                case "cap": m.Cap *= e.V; break;
                case "regen": m.Regen *= e.V; break;
                case "recon": m.Recon = true; break;
                case "tank": m.Tank = true; break;
                case "era": n.Era = Math.Max(n.Era, (int)e.V); break;
            }
    }
    void ReapplyTech(Nation n) { n.Era = 0; foreach (var id in n.Techs) { var t = TechById(id); if (t != null) ApplyTech(n.Mod, n, t); } }

    /// <summary>효과를 사람이 읽는 문구로 (공격 +5%, 안정도 +3, 다음 시대 …)</summary>
    public static string TechEffText(Tech t)
    {
        var parts = new List<string>();
        foreach (var e in t.Eff)
        {
            string s = e.Stat;
            if (s == "era") { parts.Add(Loc.T("teff.era", Loc.T($"era.{(int)e.V}"))); continue; }
            if (s is "recon" or "tank") { parts.Add(Loc.T($"teff.{s}")); continue; }
            if (s == "stab") { parts.Add(Loc.T("teff.stab", (int)e.V)); continue; }
            // 곱하기 값을 %로: 값이 작아질수록 좋은 것(공격 비용·건설비·재장전·상륙 비용·요새 돌파)은 거꾸로 읽는다
            bool lowGood = s is "atk" or "fac_cost" or "rail_cost" or "ws_reload" or "land" or "siege";
            int pct = (int)Math.Round((lowGood ? 1 / e.V - 1 : e.V - 1) * 100);
            if (s is "fac_cost" or "rail_cost" or "land") pct = (int)Math.Round((1 - e.V) * 100);
            parts.Add(Loc.T($"teff.{s}", pct));
        }
        if (t.Soon != null) parts.Add(Loc.T("teff.soon", Loc.T($"tech.soon.{t.Soon}")));
        return string.Join(" · ", parts);
    }

    /// <summary>AI: 성격에 맞는 갈래를 더 자주 고른다 (팽창가·기회주의자 육군, 개발가 산업, 상인 해군·산업, 수호자 행정·육군)</summary>
    void AiPickTech(Nation n)
    {
        var av = Techs.Where(t => TechWhy(n, t) == null).ToList(); if (av.Count == 0) return;
        float W(Tech t)
        {
            float w = t.Key ? 2.5f : 1;
            int[] fav = n.Pers switch { 0 or 3 => new[] { 1 }, 4 => new[] { 0 }, 1 => new[] { 0, 2 }, 2 => new[] { 4, 1 }, _ => new[] { 0 } };
            if (fav.Contains(t.Br)) w *= 2.2f;
            return w;
        }
        float sum = av.Sum(W), r = Rand() * sum;
        foreach (var t in av) { r -= W(t); if (r <= 0) { n.Res = t.Id; return; } }
        n.Res = av[^1].Id;
    }
}
