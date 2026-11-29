using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 단계적으로 열기 (라이트 유저용): 처음엔 자금·병력·건물·공격·외교·연구만 보인다.
///   focus   중점: 첫 연구를 끝내거나 1년이 지나면
///   reform  개혁·총동원: 정치력이 50을 넘거나 2년이 지나면
///   threat  견제 위협·행정청: 지역 6개를 넘게 가지거나 견제 위협 3% 이상
///   navy    해군 탭: 바다에 닿은 나라(처음부터), 내륙이면 항구가 생기면
/// 게임 중에 처음 열리면 배너 한 줄. 불러오기·새 게임 직후 첫 검사는 조용히 연다.
/// 설정 "모든 기능 처음부터 보기"(GameCfg.ShowAll)를 켜면 다 보인다.
/// </summary>
public partial class Hud
{
    Button focusTopBtn, reformBtn, adminToolBtn; Control threatRow;
    readonly HashSet<string> unlocked = new(); World unlockW; int unlockPlayer = -2; bool unlockSilent;

    static readonly string[] UnlockKeys = { "focus", "reform", "threat", "navy" };

    bool UnlockCond(string k, Nation n)
    {
        switch (k)
        {
            case "focus": return n.Techs.Count > 0 || W.Day >= 365 || n.Done.Count > 0;
            case "reform": return n.Pp >= 50 || W.Day >= 730 || n.Reform != null || n.MobUntil > 0;
            case "threat":
                int r = 0; if (W.RegCtrl != null) foreach (short o in W.RegCtrl) if (o == n.Id) r++;
                return r > 6 || W.Threat(n) >= .03f || W.Buildings.Exists(b => b.T == BType.Admin && W.Owner[b.P] == n.Id);
            case "navy": return n.Info.Coastal || W.Buildings.Exists(b => b.T == BType.Port && W.Owner[b.P] == n.Id);
        }
        return true;
    }
    public bool Unlocked(string k) => GameCfg.ShowAll || unlocked.Contains(k);

    void RefreshUnlocks()
    {
        if (W == null || W.Player < 0) return;
        if (unlockW != W || unlockPlayer != W.Player) { unlockW = W; unlockPlayer = W.Player; unlocked.Clear(); unlockSilent = true; }
        var n = W.N[W.Player];
        foreach (var k in UnlockKeys)
        {
            if (unlocked.Contains(k) || !UnlockCond(k, n)) continue;
            unlocked.Add(k);
            if (!unlockSilent && !GameCfg.ShowAll) { Banner(Loc.T("unlock.banner", Loc.T($"unlock.{k}")), Ui.Brass); W.Log(Loc.T("unlock.log", Loc.T($"unlock.{k}"), Loc.T($"unlock.{k}.tip"))); }
        }
        unlockSilent = false;
        if (focusTopBtn != null) focusTopBtn.Visible = Unlocked("focus");
        if (reformBtn != null) reformBtn.Visible = Unlocked("reform");
        if (mobRow != null && !Unlocked("reform")) mobRow.Visible = false;
        if (threatRow != null) threatRow.Visible = Unlocked("threat");
        if (adminToolBtn != null) adminToolBtn.Visible = Unlocked("threat");
        if (tabBtns.Count > 2) { tabBtns[2].Visible = Unlocked("navy"); if (!Unlocked("navy") && curTab == 2) SwitchTab(0); }
    }
}
