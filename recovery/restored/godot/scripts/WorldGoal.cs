using System;
using System.Linq;

namespace Frontline;

/// <summary>
/// 목표 모드: 새 게임에서 승리 조건을 하나 고른다 (없으면 샌드박스). 달성하면 승리 창이 뜨고, 그 뒤에도 계속할 수 있다.
/// 1 세계 제패: 세계 육지의 40%를 차지한다.
/// 2 100년 생존: 1930년 1월 1일까지 살아남는다.
/// 3 경제 1위: 하루 수입 1위를 365일 이어서 지킨다.
/// </summary>
public sealed partial class World
{
    public const int GoalCount = 4;                 // 0 샌드박스, 1~3 목표
    public const float WorldShare = .4f;
    public const int SurviveDays = 36525, EconDays = 365;
    public int Goal;                                // 고른 목표
    public bool GoalDone;                           // 달성했고, 승리 창을 이미 보여 줬다
    public double GoalDay;                          // 달성한 날
    public int EconStreak;                          // 경제 1위를 이어서 지킨 날 수
    public event Action OnVictory;
    int landTotal;
    public int LandTotal { get { if (landTotal == 0) for (int p = 0; p < NP; p++) if (IsLand(p)) landTotal++; return landTotal; } }

    /// <summary>나라별 하루 수입 (10일 이동 평균). 경제 1위 판정과 순위에 쓴다</summary>
    public int EconRank(int id)
    {
        float me = N[id].IncAvg; int r = 1;
        foreach (var n in N) if (n.Alive && n.Id != id && n.IncAvg > me) r++;
        return r;
    }

    /// <summary>목표 진행: (지금 값, 목표 값, 0~1)</summary>
    public (float cur, float max, float frac) GoalProgress()
    {
        var me = N[Player];
        switch (Goal)
        {
            case 1: { float s = me.Px / (float)LandTotal * 100; return (s, WorldShare * 100, Math.Min(1, s / (WorldShare * 100))); }
            case 2: { float y = (float)(Day / 365.25); return (y, 100, (float)Math.Min(1, Day / SurviveDays)); }
            case 3: return (EconStreak, EconDays, Math.Min(1, EconStreak / (float)EconDays));
            default: return (0, 0, 0);
        }
    }

    /// <summary>하루마다: 수입 평균을 갱신하고 목표를 확인한다</summary>
    void GoalDaily()
    {
        foreach (var n in N)
        {
            float inc = n.Earned - n.EarnedPrev; n.EarnedPrev = n.Earned;
            n.IncAvg = n.IncAvg <= 0 ? inc : n.IncAvg * .9f + inc * .1f;
        }
        if (Player < 0 || !N[Player].Alive) return;
        if (Goal == 3) EconStreak = EconRank(Player) == 1 ? EconStreak + 1 : 0;
        if (Goal == 0 || GoalDone) return;
        if (GoalProgress().frac >= 1) { GoalDone = true; GoalDay = Day; Log(Loc.T("goal.log", Loc.T($"goal.{Goal}"))); OnVictory?.Invoke(); }
    }
}
