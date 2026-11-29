using System;
using System.Collections.Generic;
using Godot;

namespace Frontline;

/// <summary>
/// 보급선과 점령 비용: "무작정 크면 약해진다".
/// 보급: 16픽셀 격자로, 각 칸이 자기 주인의 가장 가까운 보급 거점(수도·공장·군사 기지·행정청·총독부·항구)까지 우리 땅을 따라 몇 칸인지.
///   완공된 철도가 지나는 칸은 거점에서 2칸으로 친다 (철도가 보급선). 이틀에 한 번 다시 센다.
///   보급률: 30칸까지 100%, 그 뒤 10칸마다 −10%, 최저 40%. 공격(공격 비용 ÷ 보급률)과 방어(그 땅을 지키는 힘 × 보급률) 모두.
/// 점령 비용: 통합 안 된 남의 본토 1칸마다 하루 병력 −0.08 (통합될수록 줄고, 행정청·요새·초소 범위는 절반, 그 지역 불만이 높으면 최대 2배).
///   한 번에 많이 먹으면 병력이 묶여 다음 전쟁을 못 한다. 하루 병력의 5%를 넘지 않는다.
/// </summary>
public sealed partial class World
{
    const int SupG = 16; int supW, supH; short[] supOwner; ushort[] supDist; bool[] cellCoast;
    public const float SupFull = 30, SupStep = 10, SupMin = .4f, OccPerCell = .08f;

    void RecomputeSupply()
    {
        supW = (W + SupG - 1) / SupG; supH = (H + SupG - 1) / SupG; int nc = supW * supH;
        if (supOwner == null || supOwner.Length != nc) { supOwner = new short[nc]; supDist = new ushort[nc]; }
        for (int c = 0; c < nc; c++) { int x = (c % supW) * SupG + SupG / 2, y = (c / supW) * SupG + SupG / 2; if (x >= W) x = W - 1; if (y >= H) y = H - 1; supOwner[c] = Owner[y * W + x]; supDist[c] = ushort.MaxValue; }
        var q = new Queue<int>();
        void Seed(int p, ushort d) { int c = (p / W / SupG) * supW + (p % W) / SupG; if (c < 0 || c >= nc || supOwner[c] != Owner[p] || supOwner[c] < 0) return; if (supDist[c] > d) { supDist[c] = d; q.Enqueue(c); } }
        foreach (var n in N) if (n.Alive && n.Cap >= 0 && Owner[n.Cap] == n.Id) Seed(n.Cap, 0);
        foreach (var b in Buildings) if (b.Prog >= 1 && b.T is BType.Factory or BType.Base or BType.Admin or BType.Colonial or BType.Port && Owner[b.P] >= 0) Seed(b.P, 0);
        // 철도: 완공된 철도가 지나는 칸은 거점에서 2칸 (4점마다 하나만 본다)
        foreach (var e in Edges) { if (!e.Rail || e.Build < 1 || e.Dead || e.Pts == null) continue; for (int i = 0; i < e.Pts.Length; i += 4) Seed(e.Pts[i], 2); }
        // 두 단계 너비 우선: 같은 주인 칸으로만 퍼진다 (철도 씨앗은 2에서 시작해 순서가 조금 어긋날 수 있지만 큰 차이는 없다)
        while (q.Count > 0)
        {
            int c = q.Dequeue(), o = supOwner[c]; ushort nd = (ushort)(supDist[c] + 1);
            int cx = c % supW, cy = c / supW;
            for (int k = 0; k < 4; k++)
            {
                int nx = k == 0 ? (cx + 1) % supW : k == 1 ? (cx - 1 + supW) % supW : cx, ny = k == 2 ? cy + 1 : k == 3 ? cy - 1 : cy;
                if (ny < 0 || ny >= supH) continue; int c2 = ny * supW + nx;
                if (supOwner[c2] == o && supDist[c2] > nd) { supDist[c2] = nd; q.Enqueue(c2); }
            }
        }
    }
    /// <summary>나라 o의 p 근처 보급 거리 (칸 단위, 격자 1칸 = 16픽셀). p가 o 땅이 아니면 둘레 o 땅에서</summary>
    public float SupplyDist(int o, int p)
    {
        if (supDist == null || o < 0 || p < 0) return 0;
        int cx = (p % W) / SupG, cy = p / W / SupG; int best = ushort.MaxValue;
        for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++)
        {
            int y = cy + dy; if (y < 0 || y >= supH) continue; int c = y * supW + ((cx + dx) % supW + supW) % supW;
            if (supOwner[c] == o) best = Math.Min(best, supDist[c] + (dx != 0 || dy != 0 ? 1 : 0));
        }
        return best == ushort.MaxValue ? 999 : best * SupG / RS;
    }
    /// <summary>보급률 0.4~1</summary>
    public float SupplyMul(int o, int p) { float d = SupplyDist(o, p); return d <= SupFull ? 1 : Math.Max(SupMin, 1 - (d - SupFull) / SupStep * .1f); }

    /// <summary>하루 한 번: 점령 주둔 병력이 빠진다 (Encircle2가 센 OccLoad)</summary>
    void OccupationDaily()
    {
        foreach (var n in N)
        {
            if (!n.Alive || n.OccLoad <= 0) { n.OccDrain = 0; continue; }
            float k = Math.Max(.5f, 1 + n.Mod.ForeignUnrest / 30f) * n.Mod.SuppressMul;   // 중점 "다민족 국가"·"강권 통치"가 줄인다
            n.OccDrain = Math.Min(n.Troops * .05f, n.OccLoad / K * OccPerCell * k);
            n.Troops = Math.Max(0, n.Troops - n.OccDrain);
        }
    }
}
