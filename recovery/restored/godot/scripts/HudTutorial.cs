using System;
using Godot;

namespace Frontline;

/// <summary>
/// 라이트 유저를 위한 두 가지:
/// 1) 건물 설명 띠: 하단 바에서 도구를 고르면 하단 바 바로 위에 "이 건물은 무엇을 하나" 한 줄이 뜬다.
/// 2) 튜토리얼: 새 게임 첫 10분을 따라 하는 7단계 (확장 → 공장 → 마을·농장 → 철도 → 연구 → 외교 → 공격).
///    단계를 해내면 저절로 다음으로 넘어간다. 언제든 [건너뛰기]. 한 번 끝내면 설정에 기록해 다시 뜨지 않는다.
/// </summary>
public partial class Hud
{
    PanelContainer toolHint; Label toolHintL;
    public void ShowToolHint(int mode)
    {
        if (toolHint == null)
        {
            toolHint = new PanelContainer { MouseFilter = MouseFilterEnum.Ignore }; toolHint.AddThemeStyleboxOverride("panel", Ui.Box(new Color(.06f, .075f, .09f, .94f), Ui.Line, 8, 14, 7));
            toolHintL = Ui.L("", 13, Ui.Ink); toolHintL.AutowrapMode = TextServer.AutowrapMode.WordSmart; toolHintL.CustomMinimumSize = new Vector2(520, 0); toolHint.AddChild(toolHintL); AddChild(toolHint);
        }
        string key = mode < 0 ? null : mode == Overlay.RailMode ? "rail" : mode == Overlay.DemolishMode ? "demolish" : mode == Overlay.WarshipMode ? "warship" : mode == Overlay.ArmorMode ? "armor" : mode < 20 ? World.BKey((BType)mode) : null;
        if (key == null) { toolHint.Visible = false; return; }
        toolHintL.Text = Loc.T($"tool.{key}.tip"); toolHint.Visible = true; toolHint.ResetSize();
        var vs = GetViewportRect().Size; var sz = toolHint.GetCombinedMinimumSize(); float top = bottomBox != null ? bottomBox.GlobalPosition.Y : vs.Y - 200;
        toolHint.Position = new Vector2((vs.X - sz.X) / 2, top - sz.Y - 10); Ui.Pop(toolHint);
    }

    // ---------- 튜토리얼 ----------
    PanelContainer tut; Label tutTitle, tutText; int tutStep = -1; bool tutCtxSeen; double tutCheck;
    const int TutSteps = 8; float tutWidth0;
    public void StartTutorial()
    {
        var cfg = new ConfigFile(); cfg.Load("user://settings.cfg"); if ((bool)cfg.GetValue("general", "tutorial_done", false)) return;
        if (tut == null)
        {
            tut = new PanelContainer(); tut.AddThemeStyleboxOverride("panel", Ui.Box(new Color(.07f, .09f, .11f, .96f), Ui.Brass, 10, 16, 12, 2));
            var v = new VBoxContainer(); v.AddThemeConstantOverride("separation", 6); tut.AddChild(v);
            var h = new HBoxContainer(); tutTitle = Ui.L("", 14, Ui.Brass, Ui.Display); tutTitle.SizeFlagsHorizontal = SizeFlags.ExpandFill; h.AddChild(tutTitle);
            h.AddChild(Ui.Btn(Loc.T("tut.skip"), () => EndTutorial(), false, 11)); v.AddChild(h);
            tutText = Ui.L("", 13, Ui.Ink); tutText.AutowrapMode = TextServer.AutowrapMode.WordSmart; tutText.CustomMinimumSize = new Vector2(400, 0); v.AddChild(tutText);
            AddChild(tut);
        }
        tutStep = 0; tutCtxSeen = false; ShowTutStep();
    }
    void ShowTutStep()
    {
        if (tutStep == 6) tutWidth0 = Width;
        tutTitle.Text = Loc.T("tut.title", tutStep + 1, TutSteps); tutText.Text = Loc.T($"tut.{tutStep}");
        tut.Visible = true; tut.ResetSize(); var vs = GetViewportRect().Size; tut.Position = new Vector2((vs.X - tut.GetCombinedMinimumSize().X) / 2, 70); Ui.Pop(tut); Sfx.Play("letter");
    }
    void EndTutorial(bool done = false)
    {
        tutStep = -1; if (tut != null) tut.Visible = false;
        var cfg = new ConfigFile(); cfg.Load("user://settings.cfg"); cfg.SetValue("general", "tutorial_done", true); cfg.Save("user://settings.cfg");
        if (done) Banner(Loc.T("tut.done"), Ui.Good);
    }
    public void NoteCtxOpened() { tutCtxSeen = true; }
    /// <summary>공장을 짓기 전(1·2단계)에는 더 싼 마을 등에 돈을 먼저 써 버리지 않게 공장 말고는 막는다. 막으면 이유, 아니면 null</summary>
    public string TutBlock(int mode)
    {
        if (tutStep < 0 || tutStep > 1 || mode == (int)BType.Factory || mode == Overlay.DemolishMode) return null;
        return Loc.T("tut.block_factory");
    }
    /// <summary>_Process에서 0.5초마다: 지금 단계를 해냈으면 다음으로</summary>
    void TutorialTick()
    {
        if (tutStep < 0 || W == null || W.Player < 0 || Time.GetTicksMsec() < tutCheck) return; tutCheck = Time.GetTicksMsec() + 500;
        var n = W.N[W.Player];
        bool ok = tutStep switch
        {
            0 => n.Px > n.Info.HomePx + 2 * W.K || W.Attacks.Exists(a => a.From == W.Player && a.To < 0),
            1 => W.Buildings.Exists(b => b.T == BType.Factory && b.By == W.Player),
            2 => W.Buildings.Exists(b => (b.T == BType.Town || b.T == BType.Farm) && b.By == W.Player),
            3 => W.Edges.Exists(e => e.Rail && W.Owner[W.Nodes[e.A].P] == W.Player),
            4 => n.Res != null || n.Techs.Count > 0,
            5 => tutCtxSeen,
            6 => Math.Abs(Width - tutWidth0) > .05f,
            _ => W.Attacks.Exists(a => a.From == W.Player && a.To >= 0) || n.Px > n.Info.HomePx * 2,
        };
        if (!ok)
        {
            // 아직이면: 돈이 모자랄 때는 시간이 흐르게 두고 모으는 중이라고만 보여 주다가, 다 모이면 지시하고 멈춘다
            // (먼저 해냈는지를 본다: 공장을 짓고 돈이 0이 되면 "두 번째 공장 돈을 모으는 중"에 갇히던 버그)
            int need = TutNeedMoney();
            if (need > 0) { tutText.Text = Loc.T("tut.wait_money", (int)n.Money, need); tutWaiting = true; return; }
            if (tutWaiting) { tutWaiting = false; ShowTutStep(); }
            return;
        }
        tutWaiting = false; Sfx.Play("done"); tutStep++;
        if (tutStep >= TutSteps) EndTutorial(true); else ShowTutStep();
    }
}
