using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using Godot;

namespace Frontline;

/// <summary>나라 고정 정보 (data/nations.json, 웹 프로토타입에서 구운 값)</summary>
public sealed class NationInfo
{
    public int Id;
    public string Code, Iso, Short, En;
    public int HomePx, Cap;
    public float Small;
    public float Power = 1;               // 국력 0.7~1.6 (인구·경제 규모)
    public Color Col;
    public int[] Nbrs;
    public bool Coastal;
    public bool Reserve;                  // 예비 슬롯: 처음엔 없는 나라. 독립·결성으로 태어날 때 이름·수도를 얻는다
}

/// <summary>
/// 웹 프로토타입이 구워 둔 지도 데이터를 읽는다.
/// terrain/river/coast: 픽셀당 1바이트, home: 픽셀당 int16(리틀엔디언, -1 = 본토 없음).
/// </summary>
/// <summary>지역 하나: 이름(ko·en·ja·zh·de·fr·es), 나라 코드(ADM0_A3), 중심 픽셀, 육지 픽셀 수</summary>
public sealed class RegionDef { public string[] Names; public string A3; public int C, Px; }

public sealed class MapData
{
    public const int ReserveN = 24;
    public int W, H, S, K;
    public float LatTop;
    public byte[] Terr, River, Coast;
    public short[] Home, Region;
    public List<RegionDef> Regions = new();
    public List<NationInfo> Nations = new();
    public int[] Cities;

    public static MapData Load(string dir = "res://data")
    {
        var m = new MapData();
        using (var meta = JsonDocument.Parse(Godot.FileAccess.GetFileAsString($"{dir}/meta.json")))
        {
            var r = meta.RootElement;
            m.W = r.GetProperty("W").GetInt32();
            m.H = r.GetProperty("H").GetInt32();
            m.S = r.GetProperty("S").GetInt32();
            m.K = r.GetProperty("K").GetInt32();
            m.LatTop = r.GetProperty("LAT_TOP").GetSingle();
        }
        m.Terr = Godot.FileAccess.GetFileAsBytes($"{dir}/terrain.bin");
        m.River = Godot.FileAccess.GetFileAsBytes($"{dir}/river.bin");
        m.Coast = Godot.FileAccess.GetFileAsBytes($"{dir}/coast.bin");
        var homeBytes = Godot.FileAccess.GetFileAsBytes($"{dir}/home.bin");
        m.Home = new short[homeBytes.Length / 2];
        Buffer.BlockCopy(homeBytes, 0, m.Home, 0, homeBytes.Length);

        // 지역 (Natural Earth 1차 행정구역을 RegionBuilder로 구운 것): 픽셀마다 지역 번호, 지역마다 이름 7개 언어·나라 코드·중심
        if (Godot.FileAccess.FileExists($"{dir}/region.bin"))
        {
            var rb = Godot.FileAccess.GetFileAsBytes($"{dir}/region.bin"); m.Region = new short[rb.Length / 2]; Buffer.BlockCopy(rb, 0, m.Region, 0, rb.Length);
            using var rd = JsonDocument.Parse(Godot.FileAccess.GetFileAsString($"{dir}/regions.json"));
            foreach (var e in rd.RootElement.EnumerateArray())
                m.Regions.Add(new RegionDef { Names = e.GetProperty("n").EnumerateArray().Select(x => x.GetString()).ToArray(), A3 = e.GetProperty("a3").GetString(), C = e.GetProperty("c").GetInt32(), Px = e.GetProperty("px").GetInt32() });
        }
        int np = m.W * m.H;
        if (m.Terr.Length != np || m.Home.Length != np)
            throw new Exception($"지도 데이터 크기가 맞지 않는다 (terrain {m.Terr.Length}, home {m.Home.Length}, 기대 {np})");

        using (var nd = JsonDocument.Parse(Godot.FileAccess.GetFileAsString($"{dir}/nations.json")))
        {
            foreach (var e in nd.RootElement.EnumerateArray())
            {
                var col = e.GetProperty("col");
                var nbrs = new List<int>();
                foreach (var x in e.GetProperty("nbrs").EnumerateArray()) nbrs.Add(x.GetInt32());
                m.Nations.Add(new NationInfo
                {
                    Id = e.GetProperty("id").GetInt32(),
                    Code = e.GetProperty("code").GetString(),
                    Iso = e.GetProperty("iso").ValueKind == JsonValueKind.String ? e.GetProperty("iso").GetString() : null,
                    Short = e.GetProperty("short").GetString(),
                    En = e.TryGetProperty("en", out var en) ? en.GetString() : null,
                    HomePx = e.GetProperty("homePx").GetInt32(),
                    Cap = e.GetProperty("cap").GetInt32(),
                    Small = e.GetProperty("small").GetSingle(),
                    Col = Color.Color8((byte)col[0].GetInt32(), (byte)col[1].GetInt32(), (byte)col[2].GetInt32()),
                    Nbrs = nbrs.ToArray(),
                    Coastal = e.GetProperty("coastal").GetBoolean(),
                    Power = e.TryGetProperty("power", out var pw) ? pw.GetSingle() : 1f,
                });
            }
        }
        foreach (var ni in m.Nations) { ni.OrigShort = ni.Short; ni.OrigEn = ni.En; ni.OrigIso = ni.Iso; }
        // 예비 슬롯 24개: 식민지 독립·결성 국가가 이 자리에서 태어난다 (나라 수가 고정이라 미리 비워 둔다).
        // 반드시 진짜 나라들 뒤에 붙인다: home.bin의 나라 번호가 nations.json 순서이기 때문 (앞에 넣으면 모든 나라가 24칸 밀린다)
        for (int r = 0, b = m.Nations.Count; r < ReserveN; r++)
            m.Nations.Add(new NationInfo { Id = b + r, Code = $"RSV{r}", Short = "", En = "", Cap = 0, Small = 1, Power = .8f, Nbrs = Array.Empty<int>(), Coastal = true, Reserve = true, Col = Color.FromHsv((r * .618f) % 1, .5f, .78f) });
        using (var cd = JsonDocument.Parse(Godot.FileAccess.GetFileAsString($"{dir}/cities.json")))
        {
            var list = new List<int>();
            foreach (var x in cd.RootElement.EnumerateArray()) list.Add(x.GetInt32());
            m.Cities = list.ToArray();
        }
        return m;
    }
}
