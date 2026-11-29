using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 평화 협상 창: 전쟁 점수 막대와 내역, 요구·양보 체크, 합계와 "받아들일 것이다 / 거절할 것이다" 예상, [제안하기].
/// 받아들이면 정치력이 든다. 거절당하면 10일 동안 같은 나라에 다시 제안할 수 없다.
/// </summary>
public partial class Hud
{
    Control peaceWin; VBoxContainer peaceBox; int peaceT = -1;
    readonly HashSet<string> peacePick = new();
    public bool PeaceOpen => peaceWin != null && peaceWin.Visible;
    public void ClosePeace() { if (peaceWin != null) peaceWin.Visible = false; }

    void BuildPeaceWindow()
    {
        var dim = new ColorRect { Color = new Color(.02f, .027f, .035f, .55f) };
        dim.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        var center = new CenterContainer(); center.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect); dim.AddChild(center);
        var p = Ui.Glass(null, 20, 16); p.CustomMinimumSize = new Vector2(520, 0); center.AddChild(p);
        peaceBox = new VBoxContainer(); peaceBox.AddThemeConstantOverride("separation", 8); p.AddChild(peaceBox);
        peaceWin = dim; peaceWin.Visible = false; AddChild(peaceWin);
    }

    public void OpenPeace(int t)
    {
        if (W.WarOf(W.Player, t) == null) { Toast(Loc.T("peace.no_war")); return; }
        if (W.N[t].PeaceCd > W.Day) { Toast(Loc.T("peace.cd", W.N[t].Short, (int)Math.Ceiling(W.N[t].PeaceCd - W.Day))); return; }
        peaceT = t; peacePick.Clear(); RenderPeace(); peaceWin.Visible = true;
        var panel = peaceBox.GetParent<Control>(); panel.PivotOffset = panel.Size / 2; panel.Scale = new Vector2(.94f, .94f);
        panel.CreateTween().TweenProperty(panel, "scale", Vector2.One, .2f).SetTrans(Tween.TransitionType.Back).SetEase(Tween.EaseType.Out);
    }

    void RenderPeace()
    {
        foreach (var c in peaceBox.GetChildren()) { peaceBox.RemoveChild(c); c.QueueFree(); }
        int t = peaceT; var n = W.N[t]; var me = W.N[W.Player];
        var head = new HBoxContainer(); head.AddThemeConstantOverride("separation", 10); peaceBox.AddChild(head);
        head.AddChild(Ui.FlagRect(n.Info, 22));
        var tl = Ui.L(Loc.T("peace.title", n.Name), 20, Ui.Ink, Ui.Display); tl.SizeFlagsHorizontal = SizeFlags.ExpandFill; head.AddChild(tl);
        head.AddChild(Ui.Btn(Loc.T("peace.close"), ClosePeace, false, 12));

        // 전쟁 점수: 가운데가 0, 오른쪽(초록)이 우리에게 유리
        var (score, why) = W.WarScore(W.Player, t);
        peaceBox.AddChild(Ui.L(Loc.T("peace.score", score.ToString("+0;-0;0")), 15, score > 0 ? Ui.Good : score < 0 ? Ui.Danger : Ui.Ink));
        var bar = new Control { CustomMinimumSize = new Vector2(0, 14) }; peaceBox.AddChild(bar);
        bar.Draw += () =>
        {
            var s = bar.Size; bar.DrawRect(new Rect2(Vector2.Zero, s), new Color(.08f, .1f, .12f));
            float mid = s.X / 2, w = s.X / 2 * Math.Abs(score) / 100f;
            bar.DrawRect(score >= 0 ? new Rect2(mid, 2, w, s.Y - 4) : new Rect2(mid - w, 2, w, s.Y - 4), score >= 0 ? Ui.Good : Ui.Danger);
            bar.DrawLine(new Vector2(mid, 0), new Vector2(mid, s.Y), Ui.Ink, 1);
        };
        foreach (var (key, v) in why) { var (r, val) = Ui.Row("  " + Loc.T(key)); val.Text = v.ToString("+0;-0;0"); val.AddThemeColorOverride("font_color", v > 0 ? Ui.Good : Ui.Danger); peaceBox.AddChild(r); }
        if (why.Count == 0) peaceBox.AddChild(Ui.L(Loc.T("peace.even"), 12, Ui.Muted));

        var terms = W.PeaceTerms(W.Player, t);
        void Section(string title, bool give)
        {
            peaceBox.AddChild(Ui.H(title));
            foreach (var term in terms.Where(x => x.Give == give))
            {
                var k = term.Key;
                var cb = new CheckBox { Text = Loc.T($"term.{k}", term.Arg) + "   " + (give ? "+" : "−") + term.Cost, ButtonPressed = peacePick.Contains(k), Disabled = !term.Ok, FocusMode = FocusModeEnum.None };
                cb.TooltipText = Loc.T($"term.{k}.tip");
                cb.Toggled += on =>
                {
                    if (on) { peacePick.Add(k); if (k == "repar_s") peacePick.Remove("repar_l"); if (k == "repar_l") peacePick.Remove("repar_s"); }
                    else peacePick.Remove(k);
                    RenderPeace();
                };
                peaceBox.AddChild(cb);
            }
        }
        Section(Loc.T("peace.demands"), false);
        Section(Loc.T("peace.gives"), true);

        var picked = terms.Where(x => x.Ok && peacePick.Contains(x.Key)).ToList();
        int need = World.TermsNeed(picked), room = W.PeaceRoom(W.Player, t); bool yes = need <= room;
        peaceBox.AddChild(new HSeparator());
        var (sr, sv) = Ui.Row(Loc.T("peace.need")); sv.Text = Loc.T("peace.need_val", need, room); peaceBox.AddChild(sr);
        var guess = Ui.L(yes ? Loc.T("peace.will_yes", n.Short) : Loc.T("peace.will_no", n.Short), 13, yes ? Ui.Good : Ui.Danger, null, true); peaceBox.AddChild(guess);
        peaceBox.AddChild(Ui.L(picked.Count == 0 ? Loc.T("peace.white_note") : Loc.T("peace.infamy_note", picked.Where(x => !x.Give).Sum(x => x.Cost) / 10), 12, Ui.Muted, null, true));
        int pp = World.PPC["peace"];
        var go = Ui.Btn(Loc.T("peace.send", pp), () =>
        {
            if (me.Pp < pp) { Toast(Loc.T("pp.short", pp, (int)me.Pp)); return; }
            var err = W.ProposePeace(W.Player, t, picked);
            if (err != null) { Toast(err); Log(err, false); ClosePeace(); return; }
            me.Pp -= pp; ClosePeace(); Refresh();
        }, false, 15);
        go.CustomMinimumSize = new Vector2(0, 40); peaceBox.AddChild(go);
    }
}
