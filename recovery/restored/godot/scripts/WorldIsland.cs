using System;
using System.Collections.Generic;
using Godot;

namespace Frontline;

/// <summary>
/// 작은 섬 자동 차지: 아주 작은 섬(40칸 이하)을 하나하나 상륙해 먹기는 번거롭다.
/// 빈 작은 섬 둘레 약 15칸 안에 어느 나라 땅이 있으면, 5일마다 가장 많이 닿아 있는 나라가 그 섬을 통째로 갖는다.
/// 이미 일부를 가진 나라가 있으면 나머지 빈 땅을 채운다. 섬 목록은 새 게임·불러오기 때 한 번 찾는다.
/// </summary>
public sealed partial class World
{
    List<(int[] px, int c)> islands;
    public const int IslandMaxCells = 40, IslandReach = 15;

    void InitIslands()
    {
        islands = new List<(int[], int)>(); var seen = new bool[NP]; var q = new List<int>(); int cap = IslandMaxCells * K;
        foreach (int s in LandList)
        {
            if (seen[s]) continue;
            q.Clear(); q.Add(s); seen[s] = true; bool big = false;
            for (int h = 0; h < q.Count; h++)
            {
                int p = q[h];
                foreach (int nb in new[] { L(p), R(p), U(p), D(p) })
                    if (nb >= 0 && !seen[nb] && IsLand(nb)) { seen[nb] = true; if (!big) q.Add(nb); }
                if (q.Count > cap) big = true;   // 큰 땅: 더 넣지 않고 표시만 이어 간다
            }
            if (big) { FloodMark(s, seen); continue; }
            long sx = 0, sy = 0; foreach (int p in q) { sx += p % W; sy += p / W; }
            int c = (int)(sy / q.Count) * W + (int)(sx / q.Count); if (!IsLand(c)) c = q[0];
            islands.Add((q.ToArray(), c));
        }
    }
    // 큰 땅덩이는 끝까지 표시만 해서 다시 세지 않게
    void FloodMark(int s, bool[] seen)
    {
        var st = new Stack<int>(); st.Push(s);
        while (st.Count > 0) { int p = st.Pop(); foreach (int nb in new[] { L(p), R(p), U(p), D(p) }) if (nb >= 0 && IsLand(nb) && !seen[nb]) { seen[nb] = true; st.Push(nb); } }
    }

    /// <summary>5일마다: 빈 작은 섬을 가까운 나라에게</summary>
    void IslandTick()
    {
        if (islands == null) return; int R = (int)(IslandReach * RS), step = Math.Max(2, (int)(3 * RS));
        var cnt = new Dictionary<int, int>();
        foreach (var (px, c) in islands)
        {
            int owned = -1; bool empty = false, mixed = false;
            foreach (int p in px) { int o = Owner[p]; if (o < 0) empty = true; else if (owned < 0) owned = o; else if (owned != o) mixed = true; }
            if (!empty || mixed) continue;
            int taker = owned;
            if (taker < 0)
            {
                cnt.Clear(); int cx = c % W, cy = c / W;
                for (int dy = -R; dy <= R; dy += step)
                    for (int dx = -R; dx <= R; dx += step)
                    {
                        int y = cy + dy; if (y < 0 || y >= H || dx * dx + dy * dy > R * R) continue; int p = y * W + ((cx + dx) % W + W) % W;
                        int o = Owner[p]; if (o >= 0) cnt[o] = cnt.GetValueOrDefault(o) + 1;
                    }
                int best = 0; foreach (var kv in cnt) if (kv.Value > best) { best = kv.Value; taker = kv.Key; }
            }
            if (taker < 0) continue;
            int got = 0; foreach (int p in px) if (Owner[p] < 0) { SetOwner(p, taker); got++; }
            if (taker == Player && got >= K) { Toast(Loc.T("island.got", Math.Max(1, got / K))); AddFloater(c, Loc.T("island.float"), new Color("#9fe0bb")); }
        }
    }
}
