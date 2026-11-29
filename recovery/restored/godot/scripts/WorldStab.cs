using System;
using System.Collections.Generic;
using System.Linq;

namespace Frontline;

/// <summary>
/// 안정도와 점령지 통합. 뺏은 땅은 통합이 0%에서 시작해 약 300일(행정청 근처는 90일)에 걸쳐 100%가 된다.
/// 통합이 덜 된 땅은 그만큼만 세금·병력에 보탠다. 안정도(0~100)는 세금과 병력 회복에 ×0.75~1.25로 곱해지고,
/// 25 아래로 떨어지면 통합이 덜 된 땅에서 반란이 일어나 그 땅이 떨어져 나간다.
/// </summary>
public sealed partial class World
{
    public const ushort IntegFull = 30000;
    public const int IntegDays = 300, AdminDays = 90, RevoltAt = 25;
    public ushort[] Integ;
    public int AdminR => (int)(15 * RS);
    // 행정청 범위는 16픽셀 격자로 잡는다 (매일 다시 계산해도 싸다). 칸에 그 땅 주인의 행정청이 닿으면 범위 안이다
    const int AG = 16; int agW, agH; short[] adminGrid;
    public int[] LandList;                         // 육지 픽셀만 (하루 계산이 바다를 건너뛴다: 지도의 약 3분의 2)

    void InitStab()
    {
        Integ = new ushort[NP]; Array.Fill(Integ, IntegFull);
        agW = (W + AG - 1) / AG; agH = (H + AG - 1) / AG; adminGrid = new short[agW * agH]; Array.Fill(adminGrid, (short)-1);
        var l = new List<int>(); for (int p = 0; p < NP; p++) if (IsLand(p)) l.Add(p); LandList = l.ToArray();
    }
    public int AdminAt(int p) { int x = p % W; return adminGrid[(p / W / AG) * agW + x / AG]; }

    /// <summary>픽셀 p의 통합도 0~100</summary>
    public int IntegPct(int p) => Integ[p] * 100 / IntegFull;
    /// <summary>나라 전체의 통합 비율 0~1</summary>
    public float IntegShare(Nation n) => n.Px > 0 ? Math.Clamp(n.IntegW / n.Px, 0, 1) : 1;
    /// <summary>안정도가 세금·병력 회복에 곱하는 값: 0 → ×0.75, 50 → ×1, 100 → ×1.25</summary>
    public static float StabMul(Nation n) => .75f + .005f * n.Stab;

    /// <summary>완공된 행정청 주변의 내 땅 (통합이 빨라진다)</summary>
    public void RecomputeAdmin()
    {
        Array.Fill(adminGrid, (short)-1); float R = AdminR / (float)AG;
        foreach (var b in Buildings)
        {
            if ((b.T != BType.Admin && b.T != BType.Colonial) || b.Prog < 1) continue;   // 총독부도 행정 범위
            int o = Owner[b.P]; if (o < 0) continue;
            float bx = b.P % W / (float)AG, by = b.P / W / (float)AG;
            for (int gy = (int)Math.Floor(by - R); gy <= by + R; gy++)
            {
                if (gy < 0 || gy >= agH) continue;
                for (int gx = (int)Math.Floor(bx - R); gx <= bx + R; gx++)
                {
                    float dx = gx + .5f - bx, dy = gy + .5f - by; if (dx * dx + dy * dy > R * R) continue;
                    adminGrid[gy * agW + ((gx % agW) + agW) % agW] = (short)o;
                }
            }
        }
    }

    /// <summary>하루마다: 안정도 목표값과 그 이유들, 그리고 반란</summary>
    void StabDaily()
    {
        if (N == null || Rel == null) return;
        var foes = new HashSet<int>();
        foreach (var n in N)
        {
            if (!n.Alive) continue;
            var w = n.StabWhy; w.Clear();
            w.Add(("stab.base", 60));
            if (n.Town > 0) w.Add(("stab.towns", Math.Min(15, n.Town * 3)));
            if (n.Admins > 0) w.Add(("stab.admin", Math.Min(6, n.Admins * 2)));
            if (n.Mod.Stab > 0) w.Add(("stab.tech", n.Mod.Stab));
            if (n.Farms > 0) w.Add(("stab.farms", Math.Min(5, n.Farms)));
            if (n.Hungry) w.Add(("stab.hunger", -10));
            if (n.Infamy >= 1) w.Add(("stab.infamy", -Math.Min(25, n.Infamy * .25f)));
            foes.Clear();
            foreach (var a in Attacks) { if (a.From == n.Id && a.To >= 0) foes.Add(a.To); else if (a.To == n.Id) foes.Add(a.From); }
            if (foes.Count > 0) w.Add(("stab.war", -Math.Min(15, foes.Count * 5)));
            float un = 1 - IntegShare(n);
            if (un > .01f) w.Add(("stab.occ", -40 * un));
            float cut = Math.Min(1, n.CutPx / (float)Math.Max(1, n.Px));
            if (cut > .01f) w.Add(("stab.cut", -20 * cut));
            if (n.UnrestUntil > Day) w.Add(("stab.unrest", -15));
            if (n.G < 30) w.Add(("stab.gauge", -(30 - n.G) * .5f));
            if (PriceWar > 1.01f) w.Add(("stab.price", -Math.Min(10, (PriceWar - 1) * 30)));   // 전쟁으로 오른 물가만 불만이 된다
            n.StabT = Math.Clamp(w.Sum(x => x.v), 0, 100);
            // 반란: 25 아래에서 낮을수록 자주. 한 번 일어나면 20일은 잠잠하다
            if (n.Stab < RevoltAt && n.OccSample >= 0 && Day >= n.RevoltCd && Rand() < (RevoltAt - n.Stab) / RevoltAt * .08f) Revolt(n);
        }
    }

    /// <summary>통합이 덜 된 땅 한 덩어리(최대 30칸)가 떨어져 나간다. 본래 주인이 살아 있으면 그 나라로, 아니면 빈 땅으로.</summary>
    void Revolt(Nation n)
    {
        int seed = n.OccSample; if (seed < 0 || Owner[seed] != n.Id || Integ[seed] >= IntegFull) return;
        epoch++; qt = 0; int h = 0; queue[qt++] = seed; seen[seed] = epoch;
        int max = 30 * K;
        while (h < qt && qt < max)
        {
            int p = queue[h++];
            foreach (int q in Nb4(p))
                if (q >= 0 && seen[q] != epoch && Owner[q] == n.Id && Integ[q] < IntegFull && q != n.Cap && qt < max) { seen[q] = epoch; queue[qt++] = q; }
        }
        int home = Home[seed], to = home >= 0 && home != n.Id && N[home].Alive ? home : -1, cnt = qt;
        var take = new int[cnt]; Array.Copy(queue, take, cnt);
        foreach (int p in take) SetOwner(p, to);
        n.RevoltCd = Day + 20; n.Stab = Math.Min(100, n.Stab + 4); n.OccSample = -1;
        int cells = Math.Max(1, cnt / K);
        if (n.Id == Player)
        {
            Toast(Loc.T("toast.srevolt")); Snd("revolt"); Log(Loc.T(to >= 0 ? "log.srevolt_to" : "log.srevolt", cells, to >= 0 ? N[to].Name : ""), true);
            if (cnt > 0) AddFloater(seed, Loc.T("fl.revolt"), new Godot.Color(1, .62f, .58f));
        }
        else if (to == Player) Log(Loc.T("log.revolt_back", n.Name, cells));
        else if (NB != null && NB[Player].ContainsKey(n.Id)) Log(Loc.T("log.revolt_other", n.Name, cells));
    }
}
