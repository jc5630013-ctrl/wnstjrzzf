using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json.Nodes;

namespace Frontline;

/// <summary>
/// 개발용 도구 (게임 중에는 쓰지 않는다): Natural Earth 1차 행정구역(ne_10m_admin_1_states_provinces, 퍼블릭 도메인)의
/// .shp/.dbf를 읽어 지도와 같은 격자(4320×1608, 1도 = 12픽셀, 위도 78도가 맨 위)로 칠하고
/// data/region.bin (픽셀마다 지역 번호 short, 없으면 −1)과 data/regions.json (이름 7개 언어·나라 코드·중심·크기)을 만든다.
/// 바다는 지역이 없고, 경계 데이터가 닿지 않은 해안 픽셀은 가까운 지역으로 채운다. 너무 작은 지역(MinPx 미만)은 이웃에 합친다.
/// 실행: godot -- --buildregions=압축을_푼_폴더
/// </summary>
public static class RegionBuilder
{
    const int W = 4320, H = 1608, S = 12, LatTop = 78, MinPx = 24;
    static readonly string[] LangField = { "name_ko", "name_en", "name_ja", "name_zh", "name_de", "name_fr", "name_es" };

    public static string Build(string srcDir, string outDir)
    {
        var shp = File.ReadAllBytes(Path.Combine(srcDir, "ne_10m_admin_1_states_provinces.shp"));
        var dbf = ReadDbf(Path.Combine(srcDir, "ne_10m_admin_1_states_provinces.dbf"));
        var terr = File.ReadAllBytes(Path.Combine(outDir, "terrain.bin"));
        bool Land(int p) => terr[p] is 1 or 2 or 3;
        var reg = new int[W * H]; Array.Fill(reg, -1);

        // ---- 다각형 칠하기 (짝홀 규칙, 픽셀 중심) ----
        int pos = 100, rec = 0;
        while (pos + 8 <= shp.Length)
        {
            int len = BE(shp, pos + 4) * 2; int c = pos + 8; pos = c + len;
            int type = BitConverter.ToInt32(shp, c); if (type != 5) { rec++; continue; }
            int nParts = BitConverter.ToInt32(shp, c + 36), nPts = BitConverter.ToInt32(shp, c + 40);
            var parts = new int[nParts + 1]; for (int i = 0; i < nParts; i++) parts[i] = BitConverter.ToInt32(shp, c + 44 + i * 4); parts[nParts] = nPts;
            int pb = c + 44 + nParts * 4;
            var xs = new double[nPts]; var ys = new double[nPts]; double minY = 1e9, maxY = -1e9;
            for (int i = 0; i < nPts; i++)
            {
                double lon = BitConverter.ToDouble(shp, pb + i * 16), lat = BitConverter.ToDouble(shp, pb + i * 16 + 8);
                xs[i] = (lon + 180) * S; ys[i] = (LatTop - lat) * S; minY = Math.Min(minY, ys[i]); maxY = Math.Max(maxY, ys[i]);
            }
            int y0 = Math.Max(0, (int)Math.Floor(minY)), y1 = Math.Min(H - 1, (int)Math.Ceiling(maxY));
            var hits = new List<double>();
            for (int y = y0; y <= y1; y++)
            {
                double sy = y + .5; hits.Clear();
                for (int pi = 0; pi < nParts; pi++)
                    for (int i = parts[pi], j = parts[pi + 1] - 1; i < parts[pi + 1]; j = i++)
                    {
                        double ay = ys[i], by = ys[j]; if ((ay > sy) == (by > sy)) continue;
                        hits.Add(xs[i] + (sy - ay) / (by - ay) * (xs[j] - xs[i]));
                    }
                hits.Sort();
                for (int k = 0; k + 1 < hits.Count; k += 2)
                {
                    int xa = Math.Max(0, (int)Math.Ceiling(hits[k] - .5)), xb = Math.Min(W - 1, (int)Math.Floor(hits[k + 1] - .5));
                    for (int x = xa; x <= xb; x++) { int p = y * W + x; if (reg[p] < 0 && Land(p)) reg[p] = rec; }
                }
            }
            rec++;
        }
        // ---- 데이터가 닿지 않은 육지: 가까운 지역으로 (육지를 따라 넓혀 간다) ----
        var q = new Queue<int>(); for (int p = 0; p < reg.Length; p++) if (reg[p] >= 0) q.Enqueue(p);
        while (q.Count > 0)
        {
            int p = q.Dequeue(), x = p % W, y = p / W;
            foreach (int n in new[] { y * W + (x + 1) % W, y * W + (x + W - 1) % W, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1 })
                if (n >= 0 && reg[n] < 0 && Land(n)) { reg[n] = reg[p]; q.Enqueue(n); }
        }
        // ---- 너무 작은 지역은 가장 많이 맞닿은 이웃(같은 나라 우선)에 합친다 ----
        var pix = new Dictionary<int, List<int>>(); for (int p = 0; p < reg.Length; p++) if (reg[p] >= 0) { if (!pix.TryGetValue(reg[p], out var l)) pix[reg[p]] = l = new List<int>(); l.Add(p); }
        var size = pix.ToDictionary(kv => kv.Key, kv => kv.Value.Count);
        foreach (var small in size.Where(kv => kv.Value < MinPx).OrderBy(kv => kv.Value).Select(kv => kv.Key).ToList())
        {
            var touch = new Dictionary<int, int>(); var mine = pix[small];
            foreach (int p in mine)
            {
                int x = p % W, y = p / W;
                foreach (int n in new[] { y * W + (x + 1) % W, y * W + (x + W - 1) % W, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1 })
                    if (n >= 0 && reg[n] >= 0 && reg[n] != small) touch[reg[n]] = touch.GetValueOrDefault(reg[n]) + (dbf[reg[n]]["adm0_a3"] == dbf[small]["adm0_a3"] ? 4 : 1);
            }
            if (touch.Count == 0) continue;   // 섬 하나뿐인 작은 지역은 그대로 둔다
            int to = touch.OrderByDescending(kv => kv.Value).First().Key; foreach (int p in mine) reg[p] = to;
            pix[to].AddRange(mine); pix.Remove(small); size[to] += mine.Count; size.Remove(small);
        }
        // ---- 번호를 0부터 다시 매기고 저장 ----
        var used = size.Keys.OrderBy(k => k).ToList(); var remap = new Dictionary<int, int>(); for (int i = 0; i < used.Count; i++) remap[used[i]] = i;
        var outReg = new short[W * H]; var sx = new double[used.Count]; var sxs = new double[used.Count]; var syy = new double[used.Count]; var cnt = new int[used.Count];
        for (int p = 0; p < reg.Length; p++)
        {
            int r = reg[p] >= 0 && remap.TryGetValue(reg[p], out var m) ? m : -1; outReg[p] = (short)r; if (r < 0) continue;
            double a = (p % W) / (double)W * Math.PI * 2; sx[r] += Math.Cos(a); sxs[r] += Math.Sin(a); syy[r] += p / W; cnt[r]++;   // 날짜변경선을 넘는 지역도 중심이 맞게 원형 평균
        }
        var bytes = new byte[outReg.Length * 2]; Buffer.BlockCopy(outReg, 0, bytes, 0, bytes.Length); File.WriteAllBytes(Path.Combine(outDir, "region.bin"), bytes);
        var arr = new JsonArray();
        for (int i = 0; i < used.Count; i++)
        {
            var d = dbf[used[i]]; string Nm(string f) { var s = d.GetValueOrDefault(f, ""); return s.Length > 0 ? s : d.GetValueOrDefault("name_en", "").Length > 0 ? d["name_en"] : d.GetValueOrDefault("name", "?"); }
            double ang = Math.Atan2(sxs[i], sx[i]); if (ang < 0) ang += Math.PI * 2; int cx = (int)(ang / (Math.PI * 2) * W) % W, cy = (int)(syy[i] / cnt[i]);
            arr.Add(new JsonObject { ["n"] = new JsonArray(LangField.Select(f => (JsonNode)Nm(f)).ToArray()), ["a3"] = d.GetValueOrDefault("adm0_a3", ""), ["c"] = cy * W + cx, ["px"] = cnt[i] });
        }
        File.WriteAllText(Path.Combine(outDir, "regions.json"), arr.ToJsonString(), new UTF8Encoding(false));
        return $"regions={used.Count} (raw {rec}, merged small {rec - used.Count}) landWithoutRegion={outReg.Where((r, p) => r < 0 && Land(p)).Count()}";
    }

    static int BE(byte[] b, int o) => (b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3];

    /// <summary>dBase III 표: 필요한 칸만 (이름 7개, 나라 코드, name)</summary>
    static List<Dictionary<string, string>> ReadDbf(string path)
    {
        var b = File.ReadAllBytes(path); int n = BitConverter.ToInt32(b, 4), hl = BitConverter.ToInt16(b, 8), rl = BitConverter.ToInt16(b, 10);
        var fields = new List<(string name, int off, int len)>(); int o = 32, off = 1;
        while (b[o] != 0x0D) { string nm = Encoding.ASCII.GetString(b, o, 11).TrimEnd('\0'); int len = b[o + 16]; fields.Add((nm, off, len)); off += len; o += 32; }
        var want = new HashSet<string>(LangField) { "adm0_a3", "name" };
        var rows = new List<Dictionary<string, string>>(n);
        for (int i = 0; i < n; i++)
        {
            int r = hl + i * rl; var d = new Dictionary<string, string>();
            foreach (var f in fields) if (want.Contains(f.name)) d[f.name] = Encoding.UTF8.GetString(b, r + f.off, f.len).Trim().TrimEnd('\0');
            rows.Add(d);
        }
        return rows;
    }
}
