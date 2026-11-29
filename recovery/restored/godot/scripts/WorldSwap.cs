using System;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 외교 남은 것 두 가지.
/// 1) 자치령: 빈 땅에서 시작한 우리 식민지 지역을 예비 슬롯의 새 나라로 내주고 보호국으로 둔다.
///    봉기로 잃기 전에 스스로 놓아주면 공물(수입 10%)은 계속 받고 관계도 좋다. 정치력 30.
///    AI도 식민지가 봉기하면 절반은 자치령으로 돌린다.
/// 2) 영토 교환: 상대 지역 하나와 우리 지역 하나를 맞바꾼다. 우리가 내줄 지역은 상대 본토인 우리 땅 중 상대에게 가장 가까운 것,
///    없으면 상대와 맞닿은 우리 지역 중 가장 가까운 것. 상대는 받는 값(본토면 1.5배)이 내주는 값 이상이고 사이가 나쁘지 않으면 받아들인다. 정치력 20.
/// </summary>
public sealed partial class World
{
    public const int DominionPp = 30, SwapPp = 20;

    public string DominionWhy(int r)
    {
        if (r < 0 || RegCtrl[r] != Player) return Loc.T("dom.not_ours");
        int c = Regions[r].C; if (Colony == null || Colony[c] != 1 || Home[c] >= 0) return Loc.T("dom.not_colony");
        if (!N.Any(x => x.Info.Reserve && !x.Alive)) return Loc.T("dom.no_slot");
        if (N[Player].Pp < DominionPp) return Loc.T("pp.short", DominionPp, (int)N[Player].Pp);
        return null;
    }
    /// <summary>식민지 지역 r을 자치령(보호국)으로 내준다. 새 나라 번호, 실패하면 −1</summary>
    public int MakeDominion(int r, int from)
    {
        int nb = BirthNation(r, from); if (nb < 0) return -1;
        var D = N[nb]; D.Overlord = from; D.ProtSince = Day; AddRel(nb, from, 70, "relw.dominion"); SetNap(nb, from, 3650);   // 독립 봉기의 −40을 덮고도 남는다
        return nb;
    }
    public string PlayerDominion(int r)
    {
        if (DominionWhy(r) is string why) return why;
        N[Player].Pp -= DominionPp; int nb = MakeDominion(r, Player); if (nb < 0) { N[Player].Pp += DominionPp; return Loc.T("dom.no_slot"); }
        Log(Loc.T("dom.log", RegionName(r), N[nb].Name), true); OnRegionFlash?.Invoke(r, new Color("#9fe0bb")); Snd("done");
        return Loc.T("dom.done", N[nb].Short);
    }

    // ---------- 영토 교환 ----------
    /// <summary>상대 지역 theirs와 바꿀 우리 지역 (없으면 −1)</summary>
    public int SwapPick(int theirs)
    {
        if (theirs < 0) return -1; int t = RegCtrl[theirs]; if (t < 0 || t == Player) return -1;
        int tc = Regions[theirs].C, best = -1; long bd = long.MaxValue; bool bestHome = false;
        for (int r = 0; r < Regions.Length; r++)
        {
            if (RegCtrl[r] != Player || r == theirs) continue; int c = Regions[r].C;
            if (c == N[Player].Cap || Owner[c] != Player) continue;
            bool home = Home[c] == t; long d = WrapDist2(c, tc);
            if (!home && d > (long)(25 * RS * 25 * RS)) continue;   // 상대 본토가 아니면 가까운 것만
            if ((home && !bestHome) || (home == bestHome && d < bd)) { best = r; bd = d; bestHome = home; }
        }
        return best;
    }
    int RegOwned(int r, int o) { int c = 0; foreach (int p in RegPix[r]) if (Owner[p] == o) c++; return c; }
    /// <summary>상대 t가 보기에 이 교환이 괜찮은가 (받는 값 ≥ 내주는 값 × 0.9, 관계 −10 이상)</summary>
    public bool SwapFair(int t, int theirs, int ours)
    {
        float get = RegOwned(ours, Player) * (Home[Regions[ours].C] == t ? 1.5f : 1);
        float give = RegOwned(theirs, t) * (Home[Regions[theirs].C] == t ? 1.5f : 1) * (Regions[theirs].C == N[t].Cap ? 3 : 1);
        return RelOf(t, Player) >= -10 && get >= give * .9f;
    }
    public void DoSwap(int t, int theirs, int ours)
    {
        foreach (int p in RegPix[theirs]) if (Owner[p] == t) SetOwner(p, Player);
        foreach (int p in RegPix[ours]) if (Owner[p] == Player) SetOwner(p, t);
        AddRel(t, Player, 5, "relw.swap"); OnRegionFlash?.Invoke(theirs, new Color("#9fe0bb")); OnRegionFlash?.Invoke(ours, new Color("#ffd166"));
        Log(Loc.T("swap.done_log", RegionName(theirs), RegionName(ours), N[t].Name));
    }
}
