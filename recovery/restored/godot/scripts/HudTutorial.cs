using System;
using System.Collections.Generic;
using System.Linq;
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
    PanelContainer toolHint; RichTextLabel toolHintL; int hintMode = -1; bool hintShift;
    // 속성 꼬리표: 무엇이 오르고(▲) 내리는지(▼) + 수치. 좋은 쪽은 초록, 나쁜 쪽은 빨강. 자세한 설명은 Shift
    // (속성, 수치, 화살표 +1/−1, 좋은가)
    static readonly Dictionary<string, (string a, string v, int d, bool good)[]> ToolTags = new()
    {
        ["factory"] = new[] { ("regen", "+9/d", 1, true), ("train", "+1", 1, true) },
        ["town"] = new[] { ("cap", "+150", 1, true), ("money", "+5/train", 1, true), ("stab", "+3", 1, true) },
        ["farm"] = new[] { ("food", "+5/d", 1, true), ("stab", "+1", 1, true) },
        ["mine"] = new[] { ("res", "+0.3~2/d", 1, true) },
        ["univ"] = new[] { ("research", "+0.5/d", 1, true) },
        ["admin"] = new[] { ("unrest", "−30", -1, true), ("integ", "×3.3", 1, true), ("regions", "+5", 1, true) },
        ["port"] = new[] { ("money", "+6/train", 1, true), ("trade", "+1", 1, true) },
        ["fort"] = new[] { ("def", "×2", 1, true) }, ["outpost"] = new[] { ("def", "×1.4", 1, true) },
        ["base"] = new[] { ("armor", "+2", 1, true) },
        ["munitions"] = new[] { ("equip", "+10/d", 1, true), ("res", "−1/d", -1, false) },
        ["station"] = new[] { ("money", "+7/train", 1, true) },
        ["airfield"] = new[] { ("atkcost", "−10%", -1, true) }, ["aa"] = new[] { ("bomb", "×½", -1, true) },
        ["colonial"] = new[] { ("regions", "+5", 1, true), ("unrest", "−", -1, true) },
        ["rail"] = new[] { ("money", "×2.5", 1, true) },
        ["warship"] = new[] { ("sea", "+1", 1, true), ("equip", "−40", -1, false) },
        ["armor"] = new[] { ("attack", "+50%", 1, true), ("equip", "−30", -1, false) },
        ["settle"] = new[] { ("colony", "+1", 1, true), ("troops", "−25", -1, false) },
        ["para"] = new[] { ("attack", "+1", 1, true), ("troops", "−15%", -1, false) },
        ["missile"] = new[] { ("rails", "−", -1, true), ("enemy", "−3%", -1, true), ("equip", "−20", -1, false) },
        ["demolish"] = new[] { ("money", "+25~50%", 1, true) },
        ["hq"] = new[] { ("attack", "+15%", 1, true), ("def", "+15%", 1, true), ("encircle", "×1.5", 1, true) },
    };
    static string Unit(string v) => v.Replace("/d", "/" + Loc.T("unit.day")).Replace("/train", "/" + Loc.T("attr.train"));
    /// <summary>글자만: "▲ 병력 회복 +9/일   ▲ 기차 +1" (툴팁 등)</summary>
    public static string TagLine(string key) => ToolTags.TryGetValue(key, out var tags) ? string.Join("   ", tags.Select(x => (x.d > 0 ? "▲" : "▼") + " " + Loc.T($"attr.{x.a}") + " " + Unit(x.v))) : "";
    /// <summary>색 입힌 줄 (BBCode): 좋은 쪽 초록, 나쁜 쪽 빨강</summary>
    static string TagBb(string key) => ToolTags.TryGetValue(key, out var tags) ? string.Join("    ", tags.Select(x => $"[color={(x.good ? "#7ee0a0" : "#ff8f85")}]{(x.d > 0 ? "▲" : "▼")} {Loc.T($"attr.{x.a}")} [b]{Unit(x.v)}[/b][/color]")) : "";
    int hintSel = -1;   // 고른 도구 (버튼 위에 마우스를 올려 미리 보는 동안에도 기억)
    public void ShowToolHint(int mode) { hintSel = mode; ShowHintFor(mode); }
    /// <summary>하단 바 버튼에 마우스를 올리면 그 도구 설명을 미리, 떠나면 고른 도구로 돌아간다</summary>
    public void PreviewToolHint(int mode, bool on) => ShowHintFor(on ? mode : hintSel);
    void ShowHintFor(int mode)
    {
        hintMode = mode; hintShift = Input.IsKeyPressed(Key.Shift);
        if (toolHint == null || !IsInstanceValid(toolHint))
        {
            toolHint = new PanelContainer { MouseFilter = MouseFilterEnum.Ignore }; toolHint.AddThemeStyleboxOverride("panel", Ui.Box(new Color(.06f, .075f, .09f, .96f), Ui.Line, 8, 16, 9));
            toolHintL = new RichTextLabel { BbcodeEnabled = true, FitContent = true, ScrollActive = false, MouseFilter = MouseFilterEnum.Ignore, AutowrapMode = TextServer.AutowrapMode.Off };
            toolHintL.AddThemeFontSizeOverride("normal_font_size", 14); toolHintL.AddThemeFontSizeOverride("bold_font_size", 14); toolHintL.AddThemeColorOverride("default_color", Ui.Ink);
            toolHint.AddChild(toolHintL); AddChild(toolHint);
        }
        string key = mode < 0 ? null : mode == Overlay.RailMode ? "rail" : mode == Overlay.DemolishMode ? "demolish" : mode == Overlay.WarshipMode ? "warship" : mode == Overlay.ArmorMode ? "armor" : mode == Overlay.SettleMode ? "settle" : mode == Overlay.ParaMode ? "para" : mode == Overlay.MissileMode ? "missile" : mode < 20 ? World.BKey((BType)mode) : null;
        if (key == null) { toolHint.Visible = false; return; }
        // 첫 줄: 이름 · 가격 · 걸리는 날 (+ 건설 대기), 둘째 줄: 꼬리표(수치·색) 또는 Shift면 긴 설명
        string head = $"[b]{Loc.T($"tool.{key}")}[/b]   [color=#c9b27a]{HintPrice(mode)}[/color]";
        string tip = Loc.T($"tool.{key}.tip"); int nl = tip.IndexOf('\n'); if (nl > 0 && tip.StartsWith(Loc.T($"tool.{key}"))) tip = tip[(nl + 1)..];   // 첫 줄(이름·가격)은 위에 이미 있다
        string body = hintShift ? tip : TagBb(key) + "      [color=#8a949e]" + Loc.T("hint.shift") + "[/color]";
        toolHintL.AutowrapMode = hintShift ? TextServer.AutowrapMode.WordSmart : TextServer.AutowrapMode.Off;
        toolHintL.CustomMinimumSize = new Vector2(hintShift ? 560 : 0, 0);
        toolHintL.Text = head + "\n" + body;
        toolHint.Visible = true; toolHint.ResetSize(); toolHint.Size = toolHint.GetCombinedMinimumSize();
        var vs = GetViewportRect().Size; var sz = toolHint.GetCombinedMinimumSize(); float top = bottomBox != null ? bottomBox.GlobalPosition.Y : vs.Y - 200;
        toolHint.Position = new Vector2((vs.X - sz.X) / 2, top - sz.Y - 10);
    }
    string HintPrice(int mode)
    {
        if (W == null || W.Player < 0) return "";
        int c = mode switch { Overlay.WarshipMode => W.WsCostOf(W.Player), Overlay.ArmorMode => W.ArmorCostOf(W.Player), Overlay.SettleMode => W.Priced(World.SettleCost), Overlay.ParaMode => W.Priced(World.ParaCost), Overlay.MissileMode => W.Priced(World.MissileCost), Overlay.RailMode or Overlay.DemolishMode => 0, _ => W.CostOf((BType)mode) };
        string s = c > 0 ? Loc.T("hint.price", c) : "";
        if (mode >= 0 && mode < 20) { s += " · " + Loc.T("hint.days", World.BDays[mode]); double cd = W.BuildCdLeft(W.N[W.Player], (BType)mode); if (cd > 0) s += " · " + Loc.T("tool.cd_short", (int)Math.Ceiling(cd)); }
        return s;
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
        tut.Visible = true; tut.ResetSize(); var vs = GetViewportRect().Size; tut.Position = new Vector2((vs.X - tut.GetCombinedMinimumSize().X) / 2, 112);   // 알림(토스트) 줄 아래: 예전엔 알림을 가렸다 Ui.Pop(tut); Sfx.Play("letter");
    }
    void EndTutorial(bool done = false)
    {
        tutStep = -1; if (tut != null) tut.Visible = false;
        var cfg = new ConfigFile(); cfg.Load("user://settings.cfg"); cfg.SetValue("general", "tutorial_done", true); cfg.Save("user://settings.cfg");
        if (done) Banner(Loc.T("tut.done"), Ui.Good);
    }
    public void NoteCtxOpened() { tutCtxSeen = true; }
    public int TutStepDev => tutStep;
    public void DevTutStep(int s) { StartTutorial(); if (tut != null && s >= 0) { tutStep = s; ShowTutStep(); } }
    /// <summary>공장을 짓기 전(1·2단계)에는 더 싼 마을 등에 돈을 먼저 써 버리지 않게 공장 말고는 막는다. 막으면 이유, 아니면 null</summary>
    public string TutBlock(int mode)
    {
        if (tutStep < 0 || tutStep > 1 || mode == (int)BType.Factory || mode == Overlay.DemolishMode) return null;
        return Loc.T("tut.block_factory");
    }
    /// <summary>공장·마을 단계에서 아직 돈이 모자라면 필요한 금액 (그동안은 멈추지 않고 돈이 모이길 기다린다), 아니면 0</summary>
    int TutNeedMoney()
    {
        if (W == null || W.Player < 0) return 0; float m = W.N[W.Player].Money;
        int need = tutStep == 1 ? W.CostOf(BType.Factory) : tutStep == 2 ? Math.Max(W.CostOf(BType.Town), W.CostOf(BType.Farm)) /* 마을(60)까지 모이면 띄운다: 둘 중 무엇을 골라도 지을 수 있게 */ : tutStep == 3 ? RailNeed() : 0;
        return need > 0 && m < need ? need : 0;
    }
    /// <summary>철도 단계: 길이 놓인 우리 건물 중 가장 싼 철도 값 (길이 아직 없으면 0 → 길을 기다린다)</summary>
    int RailNeed()
    {
        int best = 0;
        foreach (var b in W.Buildings)
        {
            if (b.Node < 0 || W.Owner[b.P] != W.Player) continue;
            int c = W.Nodes[b.Node].Edges.Select(i => W.Edges[i]).Where(e => e.Ok && !e.Rail).Sum(W.RailCost);
            if (c > 0 && (best == 0 || c < best)) best = c;
        }
        return best;
    }
    bool tutWaiting;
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
