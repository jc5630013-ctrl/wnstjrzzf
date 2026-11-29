using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Godot;

namespace Frontline;

/// <summary>
/// 저장·불러오기: user://save_N.json (슬롯 1~3). 영토는 같은 값이 이어지는 구간으로 압축한다.
/// 길은 건물에서 다시 놓고, 철도는 양 끝 마디 위치로 되살린다.
/// </summary>
public sealed partial class World
{
    public const int SaveVersion = 1, AutoSlot = 0, AutoDays = 90;   // 0번 슬롯 = 자동 저장
    public static string SlotPath(int slot) => $"user://save_{slot}.json";

    /// <summary>슬롯 요약 (메뉴에 보여 줄 나라 이름·날짜·영토), 없으면 null</summary>
    public static (string name, string date, int cells)? SlotMeta(int slot)
    {
        if (!Godot.FileAccess.FileExists(SlotPath(slot))) return null;
        try
        {
            var j = JsonNode.Parse(Godot.FileAccess.GetFileAsString(SlotPath(slot)));
            if ((int)j["v"] != SaveVersion) return null;
            var m = j["meta"];
            if (m["day"] != null && m["ko"] != null)
                return (Loc.Name(new NationInfo { Short = (string)m["ko"], En = (string)m["en"] }, (int)m["gov"]), Loc.Date((double)m["day"]), (int)m["cells"]);
            return ((string)m["name"], (string)m["date"], (int)m["cells"]);
        }
        catch { return null; }
    }

    static string Rle(short[] a)
    {
        var sb = new StringBuilder(); int v = a[0], c = 1;
        for (int i = 1; i < a.Length; i++) { if (a[i] == v) c++; else { sb.Append(v).Append('*').Append(c).Append(','); v = a[i]; c = 1; } }
        sb.Append(v).Append('*').Append(c); return sb.ToString();
    }
    static void Unrle(string s, short[] a)
    {
        int i = 0;
        foreach (var part in s.Split(',')) { int k = part.IndexOf('*'); short v = short.Parse(part[..k]); int c = int.Parse(part[(k + 1)..]); Array.Fill(a, v, i, c); i += c; }
    }

    public string Save(int slot)
    {
        var j = new JsonObject
        {
            ["v"] = SaveVersion, ["n"] = N.Length, ["day"] = Day, ["tick"] = TickN, ["player"] = Player, ["diff"] = Diff, ["price"] = PriceIdx,
            ["goal"] = Goal, ["goalDone"] = GoalDone, ["goalDay"] = GoalDay, ["econ"] = EconStreak,
            // 슬롯 이름은 지금 고른 언어로 다시 만들 수 있게 원재료(한국어·영어 이름, 체제, 날짜)도 남긴다
            ["meta"] = new JsonObject { ["name"] = N[Player].Name, ["date"] = DateText(), ["cells"] = N[Player].Px / K, ["ko"] = N[Player].Info.Short, ["en"] = N[Player].Info.En, ["gov"] = N[Player].Gov, ["day"] = Day, ["auto"] = slot == AutoSlot },
            ["owner"] = Rle(Owner),
            ["integ"] = Rle(Array.ConvertAll(Integ, g => (short)(g / 300))),   // 0~100 (%)로 줄여 압축
        };
        var ns = new JsonArray();
        foreach (var n in N)
            ns.Add(new JsonObject
            {
                ["troops"] = n.Troops, ["money"] = n.Money, ["alive"] = n.Alive, ["cap"] = n.Cap, ["gov"] = n.Gov, ["aggr"] = n.Aggr, ["amb"] = n.Amb, ["rival"] = n.Rival,
                ["inf"] = n.Infamy, ["focus"] = n.Focus, ["fprog"] = n.FProg, ["done"] = new JsonArray(n.Done.Select(d => (JsonNode)d).ToArray()),
                ["reform"] = n.Reform == null ? null : new JsonArray(n.Reform.To, n.Reform.Prog), ["reformCd"] = n.ReformCdUntil, ["unrest"] = n.UnrestUntil,
                ["pp"] = n.Pp, ["g"] = n.G, ["elect"] = n.NextElect, ["traitor"] = n.TraitorUntil, ["stab"] = n.Stab, ["revoltCd"] = n.RevoltCd, ["inc"] = n.IncAvg, ["pow"] = n.Pow, ["over"] = n.Overlord, ["protSince"] = n.ProtSince, ["pers"] = n.Pers,
                ["techs"] = string.Join(",", n.Techs), ["infr"] = n.InfRelief, ["enemy"] = n.Enemy, ["enemySince"] = n.EnemySince, ["sanc"] = string.Join(",", n.Sanction), ["iron"] = n.Iron, ["fuel"] = n.Fuel, ["equip"] = n.Equip, ["food"] = n.Food, ["adminCd"] = n.AdminCd, ["res"] = n.Res, ["resP"] = n.ResP,
            });
        j["nations"] = ns;
        j["buildings"] = new JsonArray(Buildings.Select(b => (JsonNode)new JsonArray(b.P, (int)b.T, b.Prog, b.By)).ToArray());
        // 길: 양 끝 마디 위치와 철도 여부. 불러올 때 같은 두 곳을 다시 잇는다
        // 4번째 값: 길 모양 그대로 (예전엔 불러올 때 길을 다시 찾았는데, 그사이 땅 주인이 바뀌면 약 7%의 철도가 사라졌다)
        j["edges"] = new JsonArray(Edges.Where(e => !e.Dead).Select(e => (JsonNode)new JsonArray(Nodes[e.A].P, Nodes[e.B].P, e.Rail ? 1 : 0, string.Join(",", e.Pts), e.Build)).ToArray());
        j["attacks"] = new JsonArray(Attacks.Select(a => (JsonNode)new JsonArray(a.From, a.To, a.Pool)).ToArray());
        j["rel"] = string.Join(",", Rel.Select(v => ((int)Math.Round(v)).ToString()));
        var pacts = new JsonArray(); var allies = new JsonArray();
        for (int a = 0; a < N.Length; a++) for (int b = a + 1; b < N.Length; b++)
        {
            if (NapT[RI(a, b)] > Day) pacts.Add(new JsonArray(a, b, NapT[RI(a, b)]));
            if (AllyT[RI(a, b)] > Day) allies.Add(new JsonArray(a, b, AllyT[RI(a, b)], Mil(a, b) ? 1 : 0));
        }
        j["pacts"] = pacts; j["allies"] = allies;
        j["coals"] = new JsonArray(Coals.Select(c => (JsonNode)new JsonObject { ["name"] = c.Name, ["m"] = new JsonArray(c.Members.Select(m => (JsonNode)m).ToArray()), ["against"] = c.Against }).ToArray());
        j["armors"] = new JsonArray(Armors.Select(a => (JsonNode)new JsonArray(a.O, a.Home, a.P, a.Front, a.State is 1 or 5 ? 0 : a.State == 3 ? 4 : a.State, a.Hp, a.Hold ? 1 : 0)).ToArray());
        j["armorQ"] = new JsonArray(ArmorQueue.Select(q => (JsonNode)new JsonArray(q.O, q.Factory, q.Prog)).ToArray());
        j["wars"] = new JsonArray(Wars.Values.Select(w => (JsonNode)new JsonArray(w.A, w.B, w.Start, w.TakenA, w.TakenB, w.PxA0, w.PxB0)).ToArray());
        j["trades"] = new JsonArray(Trades.Select(t => (JsonNode)new JsonArray(t.A, t.B)).ToArray());
        j["warships"] = new JsonArray(Warships.Select(w => (JsonNode)new JsonArray(w.O, w.P, w.Hp, w.Home)).ToArray());
        var book = new JsonObject(); foreach (var kv in RelBook) { var o = new JsonObject(); foreach (var r in kv.Value) o[r.Key] = r.Value; book[kv.Key.ToString()] = o; }
        j["book"] = book;
        j["formed"] = new JsonArray(N.Where(n => n.Formed != null).Select(n => (JsonNode)new JsonArray(n.Id, n.Formed)).ToArray());
        j["rsv"] = new JsonArray(N.Where(n => n.Info.Reserve && n.Info.Short.Length > 0).Select(n => (JsonNode)new JsonArray(n.Id, n.Info.Short, n.Info.En, n.Info.Cap)).ToArray());
        if (RegUnrest != null) j["unrest"] = string.Join(",", RegUnrest.Select(u => ((int)u).ToString()));
        try
        {
            using var f = Godot.FileAccess.Open(SlotPath(slot), Godot.FileAccess.ModeFlags.Write);
            if (f == null) return Loc.T("save.fail");
            f.StoreString(j.ToJsonString()); return Loc.T("save.ok", slot, DateText());
        }
        catch (Exception e) { return Loc.T("save.fail") + " " + e.Message; }
    }

    /// <summary>불러오기. 성공하면 null, 실패하면 이유</summary>
    public string Load(int slot)
    {
        JsonNode j;
        try { j = JsonNode.Parse(Godot.FileAccess.GetFileAsString(SlotPath(slot))); } catch { return Loc.T("load.none", slot); }
        if (j == null || (int)j["v"] != SaveVersion || (int)j["n"] > N.Length) return Loc.T("load.none", slot);   // 예비 슬롯이 생기기 전의 저장(나라 수가 적음)도 읽는다
        int player = (int)j["player"], diff = (int)j["diff"];
        NewGame(player, diff);                          // 배열·외교·바다를 비우고
        Day = (double)j["day"]; TickN = (int)j["tick"];
        Goal = j["goal"] != null ? (int)j["goal"] : 0; GoalDone = j["goalDone"] != null && (bool)j["goalDone"];
        GoalDay = j["goalDay"] != null ? (double)j["goalDay"] : 0; EconStreak = j["econ"] != null ? (int)j["econ"] : 0; PriceIdx = PriceTarget = (float)(double)j["price"];
        Array.Fill(Owner, (short)-1); Array.Clear(Cut); Array.Clear(Border); Array.Clear(InList); blist.Clear(); DList.Clear();
        foreach (var n in N) { n.Px = 0; n.Sx = 0; n.Sy = 0; }
        var own = new short[NP]; Unrle((string)j["owner"], own);
        for (int p = 0; p < NP; p++) if (own[p] >= 0) SetOwner(p, own[p]);
        if (j["integ"] is JsonNode ig) { var gi = new short[NP]; Unrle((string)ig, gi); for (int p = 0; p < NP; p++) Integ[p] = (ushort)Math.Min(IntegFull, gi[p] * 300); }
        var ns = j["nations"].AsArray();
        if (j["rsv"] is JsonArray rv2) foreach (var x in rv2) { var R = N[(int)x[0]]; R.Info.Short = (string)x[1]; R.Info.En = (string)x[2]; R.Info.Cap = (int)x[3]; Ui.ResetFlag(R.Id); }
        RestoreForms(j["formed"] is JsonArray fa ? fa.Select(x => ((int)x[0], (string)x[1])).ToList() : new List<(int, string)>());
        for (int i = 0; i < N.Length && i < ns.Count; i++)
        {
            var v = ns[i]; var n = N[i];
            n.Troops = (float)(double)v["troops"]; n.Money = (float)(double)v["money"]; n.Alive = (bool)v["alive"]; n.Cap = (int)v["cap"]; n.Gov = (int)v["gov"];
            n.Aggr = (float)(double)v["aggr"]; n.Amb = (float)(double)v["amb"]; n.Rival = (int)v["rival"]; n.Infamy = (float)(double)v["inf"];
            n.Focus = (string)v["focus"]; n.FProg = (float)(double)v["fprog"]; n.Done.Clear(); foreach (var d in v["done"].AsArray()) n.Done.Add((string)d);
            n.Reform = v["reform"] is JsonArray ra ? new Reform { To = (int)ra[0], Prog = (float)(double)ra[1] } : null;
            n.ReformCdUntil = (double)v["reformCd"]; n.UnrestUntil = (double)v["unrest"]; n.Pp = (float)(double)v["pp"]; n.G = (float)(double)v["g"];
            n.NextElect = (double)v["elect"]; n.TraitorUntil = (double)v["traitor"];
            if (v["stab"] != null) { n.Stab = (float)(double)v["stab"]; n.RevoltCd = (double)v["revoltCd"]; }
            if (v["inc"] != null) n.IncAvg = (float)(double)v["inc"]; n.Pow = v["pow"] != null ? (float)(double)v["pow"] : n.Info.Power;
            if (v["over"] != null) { n.Overlord = (int)v["over"]; n.ProtSince = (double)v["protSince"]; }
            if (v["pers"] != null) n.Pers = (int)v["pers"];
            n.EarnedPrev = n.Earned;
            n.Techs.Clear(); if (v["techs"] is JsonNode tv && ((string)tv).Length > 0) foreach (var id in ((string)tv).Split(",")) n.Techs.Add(id);
            n.InfRelief = v["infr"] != null ? (float)(double)v["infr"] : 0;
            if (v["enemy"] != null) { n.Enemy = (int)v["enemy"]; n.EnemySince = (double)v["enemySince"]; }
            n.Sanction.Clear(); if (v["sanc"] is JsonNode sv && ((string)sv).Length > 0) foreach (var x in ((string)sv).Split(",")) n.Sanction.Add(int.Parse(x));
            if (v["iron"] != null) { n.Iron = (float)(double)v["iron"]; n.Fuel = (float)(double)v["fuel"]; n.Equip = (float)(double)v["equip"]; } else n.Equip = n.Troops / EquipPerTroop;
            if (v["food"] != null) n.Food = (float)(double)v["food"];
            n.AdminCd = v["adminCd"] != null ? (double)v["adminCd"] : 0;
            n.Res = (string)v["res"]; n.ResP = v["resP"] != null ? (float)(double)v["resP"] : 0;
            ReapplyFocus(n);   // 중점과 연구 효과를 다시 적용하고 시대도 다시 계산한다
        }
        foreach (var b in j["buildings"].AsArray()) { var a = b.AsArray(); var nb = PlaceBuilding((int)a[0], (BType)(int)a[1], false); if (nb != null) { nb.Prog = (float)(double)a[2]; nb.By = (int)a[3]; } }
        foreach (var e in j["edges"].AsArray())
        {
            int na = NodeAt[(int)e[0]] - 1, nb = NodeAt[(int)e[1]] - 1; if (na < 0 || nb < 0) continue;
            var ea = e.AsArray(); bool rail = (int)ea[2] == 1;
            if (ea.Count >= 4 && (string)ea[3] is string ps && ps.Length > 0)
            {
                var te = new TEdge { A = na, B = nb, Pts = Array.ConvertAll(ps.Split(','), int.Parse), Rb = 1, Rail = rail, Build = ea.Count >= 5 ? (float)(double)ea[4] : 1 };
                Edges.Add(te); Nodes[na].Edges.Add(Edges.Count - 1); Nodes[nb].Edges.Add(Edges.Count - 1);
            }
            else { var te = ConnectPair(na, nb); if (te != null && rail) { te.Rail = true; te.Build = 1; } }   // 예전 저장 파일
        }
        Attacks.Clear(); foreach (var at in j["attacks"].AsArray()) Attacks.Add(new Attack { From = (int)at[0], To = (int)at[1], Pool = (float)(double)at[2] });
        var rv = ((string)j["rel"]).Split(','); for (int i = 0; i < rv.Length && i < Rel.Length; i++) Rel[i] = float.Parse(rv[i]);
        foreach (var x in j["pacts"].AsArray()) NapT[RI((int)x[0], (int)x[1])] = NapT[RI((int)x[1], (int)x[0])] = (float)(double)x[2];
        MilPact = new bool[N.Length * N.Length];
        foreach (var x in j["allies"].AsArray()) { AllyT[RI((int)x[0], (int)x[1])] = AllyT[RI((int)x[1], (int)x[0])] = (float)(double)x[2]; if (x.AsArray().Count > 3 && (int)x[3] == 1) SetMil((int)x[0], (int)x[1], true); }
        foreach (var c in j["coals"].AsArray()) { var co = new Coalition { Name = (string)c["name"], Against = c["against"] != null ? (int)c["against"] : -1 }; foreach (var m in c["m"].AsArray()) { co.Members.Add((int)m); N[(int)m].Coal = co; } Coals.Add(co); }
        Wars.Clear();
        if (j["wars"] is JsonArray wa) foreach (var x in wa) Wars[WarKey((int)x[0], (int)x[1])] = new War { A = (int)x[0], B = (int)x[1], Start = (double)x[2], TakenA = (int)x[3], TakenB = (int)x[4], PxA0 = (int)x[5], PxB0 = (int)x[6] };
        if (RegUnrest != null && j["unrest"] is JsonNode un) { var a = ((string)un).Split(","); for (int i = 0; i < a.Length && i < RegUnrest.Length; i++) RegUnrest[i] = int.Parse(a[i]); }
        RelBook.Clear();
        foreach (var kv in j["book"].AsObject()) { var d = new Dictionary<string, float>(); foreach (var r in kv.Value.AsObject()) d[r.Key] = (float)(double)r.Value; RelBook[int.Parse(kv.Key)] = d; }
        RecomputeAdmin(); ScanBorders(); Economy(); Encircle(); Encircle2(); RecomputeGuard();
        foreach (var t in j["trades"].AsArray()) StartTrade((int)t[0], (int)t[1]);
        // 기갑: 움직이던 사단은 서 있던 자리에서 다시 길을 잡는다 (귀환 중이면 그 자리에서 수리)
        if (j["armors"] is JsonArray aa) foreach (var x in aa) { var a = SpawnArmor((int)x[0], (int)x[1]); a.P = (int)x[2]; a.Front = (int)x[3]; a.State = (int)x[4]; a.Hp = (float)(double)x[5]; a.Hold = x.AsArray().Count > 6 && (int)x[6] == 1; }
        if (j["armorQ"] is JsonArray aq) foreach (var x in aq) ArmorQueue.Add(new ArmorBuild { O = (int)x[0], Factory = (int)x[1], Prog = (float)(double)x[2] });
        foreach (var w in j["warships"].AsArray()) { var ws = SpawnWarship((int)w[0], (int)w[3]); if (ws != null) ws.Hp = (float)(double)w[2]; }
        return null;
    }
}
