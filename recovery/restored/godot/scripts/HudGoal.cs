using System;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>목표 모드: 내 나라 패널의 목표 줄(현재 / 목표 + 막대)과 승리 창.</summary>
public partial class Hud
{
    Label goalVal; ProgressBar goalBar; Control goalRow;
    Control victoryWin; VBoxContainer victoryBox;
    public Action OnVictoryClose;
    public bool VictoryOpen => victoryWin != null && victoryWin.Visible;

    void BuildGoalRow(VBoxContainer me)
    {
        var (r, v) = Ui.Row(Loc.T("hud.goal"), Ui.Brass); Ico(r, "star"); me.AddChild(r); goalVal = v; goalRow = r; r.MouseFilter = MouseFilterEnum.Pass;
        goalBar = Ui.Meter(Ui.Brass, 5); me.AddChild(goalBar);
    }

    /// <summary>목표 줄 문구: "12% / 40%", "23 / 100년", "120 / 365일 (지금 3위)"</summary>
    public static string GoalText(World w)
    {
        var (cur, max, _) = w.GoalProgress();
        string s = w.Goal switch
        {
            1 => $"{cur:0.0}% / {max:0}%",
            2 => Loc.T("goal.val.2", (int)cur, (int)max),
            3 => Loc.T("goal.val.3", (int)cur, (int)max, w.EconRank(w.Player)),
            _ => "",
        };
        return w.GoalDone ? Loc.T("goal.done_tag") + " · " + s : s;
    }

    void RefreshGoal()
    {
        bool on = W.Goal > 0; goalRow.Visible = on; goalBar.Visible = on; if (!on) return;
        goalVal.Text = GoalText(W);
        goalBar.Value = W.GoalProgress().frac * 100;
        goalRow.TooltipText = Loc.T($"goal.{W.Goal}") + "\n" + Loc.T($"goal.{W.Goal}.desc");
    }

    void BuildVictory()
    {
        var dim = new ColorRect { Color = new Color(.02f, .027f, .035f, .6f) };
        dim.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        var center = new CenterContainer(); center.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect); dim.AddChild(center);
        var p = Ui.Glass(null, 28, 22); p.CustomMinimumSize = new Vector2(460, 0); center.AddChild(p);
        victoryBox = new VBoxContainer(); victoryBox.AddThemeConstantOverride("separation", 10); p.AddChild(victoryBox);
        victoryWin = dim; victoryWin.Visible = false; AddChild(victoryWin);
    }

    /// <summary>승리 창: 목표, 날짜, 걸린 햇수, 영토·순위, [계속하기] [메뉴로]. 살짝 커지며 나타난다</summary>
    public void ShowVictory()
    {
        foreach (var c in victoryBox.GetChildren()) { victoryBox.RemoveChild(c); c.QueueFree(); }
        var n = W.N[W.Player];
        var crown = new TextureRect { Texture = Sprites.Big("crown", 6), StretchMode = TextureRect.StretchModeEnum.KeepCentered }; victoryBox.AddChild(crown);
        var t = Ui.L(Loc.T("victory.title"), 34, Ui.Brass, Ui.Display); t.HorizontalAlignment = HorizontalAlignment.Center; victoryBox.AddChild(t);
        var g = Ui.L(Loc.T("victory.goal", Loc.T($"goal.{W.Goal}"), n.Name), 15, Ui.Ink, null, true); g.HorizontalAlignment = HorizontalAlignment.Center; victoryBox.AddChild(g);
        void Row(string k, string v) { var (r, val) = Ui.Row(k); val.Text = v; victoryBox.AddChild(r); }
        int rank = W.N.Where(x => x.Alive).OrderByDescending(x => x.Px).ToList().IndexOf(n) + 1;
        Row(Loc.T("victory.date"), W.DateText());
        Row(Loc.T("victory.years"), Loc.T("victory.years_val", (W.Day / 365.25).ToString("0.0")));
        Row(Loc.T("hud.territory"), Loc.T("victory.land", (n.Px / W.K).ToString("N0"), (n.Px * 100f / W.LandTotal).ToString("0.0"), rank));
        Row(Loc.T("victory.econ"), Loc.T("victory.econ_val", W.EconRank(W.Player), n.IncAvg.ToString("0.0")));
        var hint = Ui.L(Loc.T("victory.hint"), 12, Ui.Muted, null, true); hint.HorizontalAlignment = HorizontalAlignment.Center; victoryBox.AddChild(hint);
        var bs = new HBoxContainer { Alignment = BoxContainer.AlignmentMode.Center }; bs.AddThemeConstantOverride("separation", 10); victoryBox.AddChild(bs);
        var go = Ui.Btn(Loc.T("victory.continue"), () => { victoryWin.Visible = false; OnVictoryClose?.Invoke(); }, false, 15); go.CustomMinimumSize = new Vector2(150, 40); bs.AddChild(go);
        bs.AddChild(Ui.Btn(Loc.T("victory.menu"), () => { victoryWin.Visible = false; OnMenu?.Invoke(); }, false, 15));
        victoryWin.Visible = true;
        // 살짝 작게 시작해 튀어 오르듯 커진다
        var panel = victoryBox.GetParent<Control>(); panel.PivotOffset = panel.Size / 2; panel.Scale = new Vector2(.85f, .85f); panel.Modulate = new Color(1, 1, 1, 0);
        var tw = panel.CreateTween().SetParallel();
        tw.TweenProperty(panel, "scale", Vector2.One, .35f).SetTrans(Tween.TransitionType.Back).SetEase(Tween.EaseType.Out);
        tw.TweenProperty(panel, "modulate:a", 1f, .25f);
    }
}
