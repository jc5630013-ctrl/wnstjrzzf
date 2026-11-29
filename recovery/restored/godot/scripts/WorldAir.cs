using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 공군과 방공 (부대를 하나하나 움직이지 않고, 활주로가 반경 안의 하늘을 맡는다):
/// - 활주로("활주로" 연구로 열림): 반경 안에서 전투기가 제공권을 쥔다 → 그 안에서 우리 공격 비용 −10%, 적 폭격 효과 절반.
/// - 폭격기("폭격기" 연구): 활주로마다 하루 한 번, 반경 안에서 싸우는 적에게 병력 −0.6%·장비 −1% (활주로 수만큼, 최대 5배).
/// - 방공 진지("대공포" 연구): 반경 안에서 적 제공권을 지우고, 적 폭격을 절반으로.
/// 반경 = 20칸. 하늘 지도는 16픽셀 격자로 하루에 한 번 다시 칠한다.
/// </summary>
public sealed partial class World
{
    short[] airGrid, aaGrid; int airW, airH; const int AirG = 16;
    public float AirR => 20 * RS;

    void InitAir() { airW = (W + AirG - 1) / AirG; airH = (H + AirG - 1) / AirG; airGrid = new short[airW * airH]; aaGrid = new short[airW * airH]; }
    /// <summary>나라 o가 p에서 제공권을 갖나 (활주로 범위, 적 방공이 없을 때)</summary>
    public int AirAt(int p) => airGrid == null ? -1 : airGrid[(p / W / AirG) * airW + (p % W) / AirG];
    public int AaAt(int p) => aaGrid == null ? -1 : aaGrid[(p / W / AirG) * airW + (p % W) / AirG];

    void RecomputeAir()
    {
        if (airGrid == null) InitAir();
        Array.Fill(airGrid, (short)-1); Array.Fill(aaGrid, (short)-1); float R = AirR / AirG;
        foreach (var b in Buildings)
        {
            if (b.Prog < 1 || (b.T != BType.Airfield && b.T != BType.AA)) continue; int o = Owner[b.P]; if (o < 0) continue;
            var g = b.T == BType.Airfield ? airGrid : aaGrid; float bx = b.P % W / (float)AirG, by = b.P / W / (float)AirG;
            for (int gy = (int)(by - R); gy <= by + R; gy++)
            {
                if (gy < 0 || gy >= airH) continue;
                for (int gx = (int)(bx - R); gx <= bx + R; gx++) { float dx = gx + .5f - bx, dy = gy + .5f - by; if (dx * dx + dy * dy > R * R) continue; g[gy * airW + ((gx % airW) + airW) % airW] = (short)o; }
            }
        }
    }
    /// <summary>공격 비용에 곱하는 하늘 보정: 공격하는 쪽이 제공권을 쥐면 −10% (방어하는 쪽 방공이 있으면 없음)</summary>
    public float AirMul(int q, int a, int b) => AirAt(q) == a && AaAt(q) != b ? .9f : 1;

    /// <summary>하루마다: 폭격기가 반경 안에서 싸우는 적을 때린다</summary>
    void AirDaily()
    {
        RecomputeAir();
        foreach (var n in N)
        {
            if (!n.Alive || n.Airfields == 0 || !n.Techs.Contains("air_bomber")) continue;
            foreach (var at in Attacks)
            {
                int foe = at.From == n.Id ? at.To : at.To == n.Id ? at.From : -2; if (foe < 0) continue;
                // 적 수도 쪽 국경 하나만 본다: 우리 활주로 범위에 적 땅이 닿아 있으면 폭격
                int fields = Buildings.Count(b => b.T == BType.Airfield && b.Prog >= 1 && Owner[b.P] == n.Id && WrapDist2(b.P, N[foe].Cap) < (long)(AirR * AirR * 9));
                if (fields == 0) continue;
                float k = Math.Min(5, fields) * (AaAt(N[foe].Cap) == foe ? .5f : 1);
                var F = N[foe]; F.Troops -= F.Troops * .006f * k; F.Equip = Math.Max(0, F.Equip - F.Equip * .01f * k);
                if (foe == Player && TickN % 50 == 0) OnBanner?.Invoke(Loc.T("air.bombed_us", n.Short), new Color("#ff9d93"));
            }
        }
    }
}
