using System;
using Godot;

namespace Frontline;

/// <summary>
/// 지역 개발도 0~5: 지역 안에 완공된 (지역 주인의) 건물이 모일수록 오른다.
/// 점수: 공장·마을·대학·군수공장·행정청 2, 항구·역·농장·광산·총독부·군사 기지·활주로 1 (요새·초소·방공은 0).
/// 단계: 2점 → 1, 4 → 2, 7 → 3, 11 → 4, 16 → 5.
/// 효과 (그 지역을 가진 나라): 단계마다 하루 자금 +0.05×물가, 병력 상한 +8, 그 지역 불만 −2.
/// 그래서 지역 단위로 키우고 지킬 이유가 생기고, 잘 키운 남의 지역은 빼앗을 값어치가 있다.
/// 하루 한 번 다시 센다.
/// </summary>
public sealed partial class World
{
    public byte[] RegDev;
    static readonly int[] DevStep = { 2, 4, 7, 11, 16 };
    public static int DevPoints(BType t) => t switch
    {
        BType.Factory or BType.Town or BType.Univ or BType.Munitions or BType.Admin => 2,
        BType.Port or BType.Station or BType.Farm or BType.Mine or BType.Colonial or BType.Base or BType.Airfield => 1,
        _ => 0,
    };
    int[] devPts;

    void DevDaily()
    {
        if (Reg == null) return;
        RegDev ??= new byte[Regions.Length]; devPts ??= new int[Regions.Length]; Array.Clear(devPts);
        foreach (var b in Buildings)
        {
            if (b.Prog < 1) continue; int r = Reg[b.P]; if (r < 0) continue;
            if (Owner[b.P] != RegCtrl[r]) continue;   // 지역을 쥔 나라의 건물만
            devPts[r] += DevPoints(b.T);
        }
        foreach (var n in N) n.DevSum = 0;
        for (int r = 0; r < Regions.Length; r++)
        {
            int lv = 0; while (lv < DevStep.Length && devPts[r] >= DevStep[lv]) lv++;
            if (lv > RegDev[r] && RegCtrl[r] == Player) { Toast(Loc.T("dev.up", RegionName(r), lv)); }
            RegDev[r] = (byte)lv; int o = RegCtrl[r]; if (o >= 0) N[o].DevSum += lv;
        }
    }
    /// <summary>다음 단계까지 남은 점수 (5단계면 0)</summary>
    public int DevNext(int r) { if (devPts == null || RegDev == null) return 0; int lv = RegDev[r]; return lv >= DevStep.Length ? 0 : DevStep[lv] - devPts[r]; }
    public int DevPts(int r) => devPts == null ? 0 : devPts[r];
    public const float DevIncome = .05f, DevCap = 8, DevUnrest = 2;
}
