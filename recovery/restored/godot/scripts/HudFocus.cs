using System;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 국가 중점 창: 연구 창과 같은 그림 트리. 줄 = 갈래(산업·군사·외교·해양), 열 = 1→2→3단계.
/// 마우스를 올리면 설명 카드가 펼쳐지고, 누르면 고정되어 [시작]을 누를 수 있다.
/// 내 나라 패널에 중점 줄과 [고르기] 버튼.
/// </summary>
public partial class Hud
{
    TreeWin focusTw; Label meFocus; Button focusPick; ProgressBar meFocusBar; Label focusCur;
    static readonly string[] FocusIcon = { "factory", "troop", "hand", "warship" };
    static readonly Color[] FocusCol = { new("#e2c25a"), new("#e0786b"), new("#9fe0bb"), new("#7fb0ff") };

    public bool FocusOpen => focusTw != null && focusTw.Root.Visible;
    public void CloseFocus() { if (focusTw != null) { focusTw.Root.Visible = false; focusTw.Card.Visible = false; focusTw.Pinned = false; } }
    public void OpenFocus()
    {
        if (W == null || W.Player < 0) return;
        focusTw ??= BuildFocusTw();
        RefreshFocusTw(); focusTw.Root.Visible = true;
        var r = focusTw.Root; r.Modulate = new Color(1, 1, 1, 0); r.CreateTween().TweenProperty(r, "modulate:a", 1f, .15f);
    }

    void BuildFocusRow(VBoxContainer me)
    {
        var fr = new HBoxContainer(); fr.AddThemeConstantOverride("separation", 6); Ico(fr, "flagI");
        var l = Ui.L(Loc.T("hud.focus"), 13, Ui.Muted); l.SizeFlagsHorizontal = SizeFlags.ExpandFill; fr.AddChild(l);
        meFocus = Ui.L("", 13, Ui.Ink); meFocus.ClipText = true; fr.AddChild(meFocus);
        focusPick = Ui.Btn(Loc.T("focus.pick"), OpenFocus, false, 11); fr.AddChild(focusPick);
        me.AddChild(fr);
        meFocusBar = Ui.Meter(Ui.Brass, 5); me.AddChild(meFocusBar);
    }
    void RefreshFocusRow()
    {
        var n = W.N[W.Player]; var f = n.Focus != null ? World.FocusById(n.Focus) : null;
        meFocus.Text = f != null ? $"{Loc.T($"focus.{f.Id}")} {(int)n.FProg} / {f.Days}" : Loc.T("none");
        focusPick.Visible = f == null; meFocusBar.Visible = f != null; if (f != null) meFocusBar.Value = n.FProg / f.Days * 100;
        if (FocusOpen) RefreshFocusTw();
    }

    void BuildFocusWindow() { }   // 창은 처음 열 때 만든다 (BuildFocusTw)
    TreeWin BuildFocusTw()
    {
        var tw = MakeTreeWin(TreeView.Left + 3 * TreeView.ColW + 30, 4 * TreeView.RowH + TreeView.Top + 12);
        var top = new HBoxContainer(); top.AddThemeConstantOverride("separation", 12); tw.Head.AddChild(top);
        top.AddChild(Ui.FlagRect(W.N[W.Player].Info, 18));
        top.AddChild(Ui.L(Loc.T("focus.title"), 24, Ui.Brass, Ui.Display));
        top.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill });
        top.AddChild(Ui.Btn(Loc.T("reform.close"), CloseFocus));
        focusCur = Ui.L("", 14, Ui.Ink); tw.Head.AddChild(focusCur);
        var hint = Ui.L(Loc.T("focus.hint"), 12, Ui.Muted); hint.AutowrapMode = TextServer.AutowrapMode.WordSmart; hint.CustomMinimumSize = new Vector2(TreeView.Left + 3 * TreeView.ColW, 0); tw.Head.AddChild(hint);
        var t = tw.Tree;
        for (int tier = 0; tier < 3; tier++) t.Bands.Add((tier, tier, Loc.T("focus.tier", tier + 1)));
        for (int br = 0; br < 4; br++) t.RowLabels.Add((br, Loc.T($"focus.br.{br}"), FocusCol[br], FocusIcon[br]));
        foreach (var f in World.Focuses)
        {
            var pre = World.Focuses.Where(g => g.Br == f.Br && g.Tier == f.Tier - 1).Select(g => g.Id).ToArray();
            t.Nodes.Add(new TreeNodeView { Id = f.Id, Icon = FocusIcon[f.Br], Title = Loc.T($"focus.{f.Id}"), Col = f.Tier, Row = f.Br, Tint = FocusCol[f.Br], Pre = pre });
        }
        t.Fit(); tw.Fill = FillFocusCard;
        return tw;
    }
    void RefreshFocusTw()
    {
        if (focusTw == null) return; var me = W.N[W.Player];
        foreach (var nv in focusTw.Tree.Nodes)
        {
            var f = World.FocusById(nv.Id);
            nv.State = me.Done.Contains(f.Id) ? 3 : me.Focus == f.Id ? 2 : World.FocusAvail(me, f) ? 1 : 0;
            nv.Prog = nv.State == 2 ? me.FProg / f.Days : 0;
        }
        focusTw.Tree.QueueRedraw();
        var cur = me.Focus != null ? World.FocusById(me.Focus) : null;
        focusCur.Text = cur != null ? Loc.T("focus.cur", Loc.T($"focus.{cur.Id}"), (int)me.FProg, cur.Days) : Loc.T("focus.cur_none");
        if (focusTw.Pinned && focusTw.Shown != null) ShowTreeCard(focusTw, focusTw.Shown, true);
    }
    bool FillFocusCard(TreeNodeView nv, bool pinned, VBoxContainer box)
    {
        var me = W.N[W.Player]; var f = World.FocusById(nv.Id);
        var hh = new HBoxContainer(); hh.AddThemeConstantOverride("separation", 8);
        hh.AddChild(new TextureRect { Texture = Sprites.Big(FocusIcon[f.Br], 2), StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered, CustomMinimumSize = new Vector2(28, 28), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize });
        hh.AddChild(Ui.L(Loc.T($"focus.{f.Id}"), 17, Ui.Ink, Ui.Display)); box.AddChild(hh);
        box.AddChild(Ui.L($"{Loc.T($"focus.br.{f.Br}")} · {Loc.T("focus.tier", f.Tier + 1)} · {Loc.T("focus.days", f.Days)}", 11, FocusCol[f.Br]));
        var d = Ui.L(Loc.T($"focus.{f.Id}.desc"), 13, Ui.Good); d.AutowrapMode = TextServer.AutowrapMode.WordSmart; d.CustomMinimumSize = new Vector2(280, 0); box.AddChild(d);
        bool done = me.Done.Contains(f.Id), cur = me.Focus == f.Id, av = World.FocusAvail(me, f);
        if (done) box.AddChild(Ui.L(Loc.T("focus.done"), 13, Ui.Good));
        else if (cur) { var m = Ui.Meter(Ui.Brass, 6); m.Value = me.FProg / f.Days * 100; box.AddChild(m); box.AddChild(Ui.L(Loc.T("focus.going", (int)me.FProg, f.Days), 12, Ui.Brass)); }
        else if (!av) box.AddChild(Ui.L(Loc.T("focus.locked"), 12, Ui.Danger));
        else if (me.Focus != null) box.AddChild(Ui.L(Loc.T("focus.busy"), 12, Ui.Muted));
        else if (pinned)
        {
            string id = f.Id;
            box.AddChild(Ui.Btn(Loc.T("focus.start"), () => { W.PickFocus(me, id); Snd("build"); Toast(Loc.T("focus.started", Loc.T($"focus.{id}"), World.FocusById(id).Days)); RefreshFocusTw(); Refresh(); }, true, 13));
        }
        else box.AddChild(Ui.L(Loc.T("tech.click_to_pin"), 11, Ui.Muted));
        return true;
    }
}
