using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 연구 창과 트리 창 공용 틀. 그림 트리(TreeView) 위에 마우스를 올리면 설명 카드가 부드럽게 펼쳐지고,
/// 누르면 카드가 고정되어 [연구 시작] 같은 버튼을 누를 수 있다. 빈 곳을 누르면 카드가 접힌다.
/// 중점 창도 같은 틀을 쓴다 (HudFocus).
/// </summary>
public partial class Hud
{
    /// <summary>트리 창 하나 (연구·중점)</summary>
    sealed class TreeWin
    {
        public Control Root; public VBoxContainer Head; public TreeView Tree; public PanelContainer Card; public VBoxContainer CardBox;
        public bool Pinned; public TreeNodeView Shown; public Func<TreeNodeView, bool, VBoxContainer, bool> Fill;   // 카드 채우기 (pinned면 버튼도)
    }

    TreeWin MakeTreeWin(float w, float h)
    {
        var tw = new TreeWin();
        var dim = new ColorRect { Color = new Color(.02f, .027f, .035f, .6f) }; dim.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        var center = new CenterContainer(); center.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect); dim.AddChild(center);
        var panel = Ui.Glass(null, 18, 14); center.AddChild(panel);
        var v = new VBoxContainer(); v.AddThemeConstantOverride("separation", 10); panel.AddChild(v);
        tw.Head = new VBoxContainer(); tw.Head.AddThemeConstantOverride("separation", 6); v.AddChild(tw.Head);
        var sc = new ScrollContainer { CustomMinimumSize = new Vector2(w, h), HorizontalScrollMode = ScrollContainer.ScrollMode.Auto, VerticalScrollMode = ScrollContainer.ScrollMode.Auto };
        sc.AddThemeStyleboxOverride("panel", Ui.Box(new Color(.03f, .04f, .05f, .7f), Ui.Line, 10, 0, 0));
        v.AddChild(sc);
        tw.Tree = new TreeView(); sc.AddChild(tw.Tree);
        // 설명 카드 (창 위에 떠 있다)
        tw.Card = new PanelContainer { Visible = false, CustomMinimumSize = new Vector2(300, 0), MouseFilter = MouseFilterEnum.Stop };
        tw.Card.AddThemeStyleboxOverride("panel", Ui.Box(new Color(.07f, .09f, .11f, .98f), Ui.Brass, 10, 14, 12));
        tw.CardBox = new VBoxContainer(); tw.CardBox.AddThemeConstantOverride("separation", 6); tw.Card.AddChild(tw.CardBox);
        dim.AddChild(tw.Card);
        tw.Tree.Hovered += n => { if (!tw.Pinned) ShowTreeCard(tw, n, false); };
        tw.Tree.Clicked += n => { tw.Pinned = n != null; ShowTreeCard(tw, n, n != null); };
        tw.Root = dim; dim.Visible = false; AddChild(dim);
        return tw;
    }
    void ShowTreeCard(TreeWin tw, TreeNodeView n, bool pinned)
    {
        if (n == null) { if (tw.Card.Visible) { var tc = tw.Card.CreateTween(); tc.TweenProperty(tw.Card, "modulate:a", 0f, .1f); tc.TweenCallback(Callable.From(() => tw.Card.Visible = false)); } tw.Shown = null; return; }
        foreach (var c in tw.CardBox.GetChildren()) { tw.CardBox.RemoveChild(c); c.QueueFree(); }
        tw.Fill(n, pinned, tw.CardBox);
        bool fresh = !tw.Card.Visible || tw.Shown != n; tw.Shown = n;
        tw.Card.Visible = true; tw.Card.ResetSize();
        // 칸 오른쪽에, 화면 밖으로 나가면 왼쪽에
        var nc = tw.Tree.GetGlobalTransformWithCanvas() * tw.Tree.NodeCenter(n); var vs = GetViewportRect().Size; var cs = tw.Card.GetCombinedMinimumSize();
        var pos = nc + new Vector2(TreeView.Box / 2 + 14, -TreeView.Box / 2);
        if (pos.X + cs.X > vs.X - 10) pos.X = nc.X - TreeView.Box / 2 - 14 - cs.X;
        pos.Y = Math.Clamp(pos.Y, 10, vs.Y - cs.Y - 10);
        tw.Card.Position = pos;
        if (fresh)
        {
            // 위에서 아래로 쫙 펼쳐진다
            tw.Card.PivotOffset = new Vector2(0, 0); tw.Card.Scale = new Vector2(1, .2f); tw.Card.Modulate = new Color(1, 1, 1, 0);
            var t = tw.Card.CreateTween().SetParallel();
            t.TweenProperty(tw.Card, "scale", Vector2.One, .18f).SetTrans(Tween.TransitionType.Back).SetEase(Tween.EaseType.Out);
            t.TweenProperty(tw.Card, "modulate:a", 1f, .12f);
        }
        else tw.Card.Modulate = Colors.White;
        tw.Card.SelfModulate = pinned ? Colors.White : new Color(1, 1, 1, .97f);
    }

    // ---------- 연구 창 ----------
    TreeWin techWin; Label techCur, techRate, techEra; ProgressBar techBar; Button techInvest;
    Label meTech; Button techPick; ProgressBar meTechBar;
    public bool TechOpen => techWin != null && techWin.Root.Visible;
    public void CloseTech() { if (techWin != null) { techWin.Root.Visible = false; techWin.Card.Visible = false; techWin.Pinned = false; } }
    public void OpenTech()
    {
        if (W == null || W.Player < 0) return;
        techWin ??= BuildTechWin();
        RefreshTechWin(); techWin.Root.Visible = true;
        var r = techWin.Root; r.Modulate = new Color(1, 1, 1, 0); r.CreateTween().TweenProperty(r, "modulate:a", 1f, .15f);
    }
    static readonly Color[] BrCol = { new("#e2c25a"), new("#e0786b"), new("#7fb0ff"), new("#9fd6e8"), new("#b9a3ff") };

    TreeWin BuildTechWin()
    {
        var vs = GetViewportRect().Size;
        var tw = MakeTreeWin(Math.Min(1240, vs.X - 120), Math.Min(600, vs.Y - 230));
        var top = new HBoxContainer(); top.AddThemeConstantOverride("separation", 12); tw.Head.AddChild(top);
        top.AddChild(Ui.L(Loc.T("tech.title"), 24, Ui.Brass, Ui.Display));
        techEra = Ui.L("", 13, Ui.Ink); techEra.SizeFlagsVertical = SizeFlags.ShrinkCenter; techEra.AddThemeStyleboxOverride("normal", Ui.Box(new Color(Ui.Brass, .12f), Ui.Brass, 6, 8, 2)); top.AddChild(techEra);
        top.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill });
        techInvest = Ui.Btn(Loc.T("tech.invest", World.InvestAmt, World.InvestAmt / 4), () => { Toast(W.Invest(W.N[W.Player])); RefreshTechWin(); Refresh(); }, false, 12);
        techInvest.TooltipText = Loc.T("tech.invest_tip"); top.AddChild(techInvest);
        top.AddChild(Ui.Btn(Loc.T("reform.close"), CloseTech));
        var cur = new HBoxContainer(); cur.AddThemeConstantOverride("separation", 10); tw.Head.AddChild(cur);
        techCur = Ui.L("", 14, Ui.Ink); techCur.CustomMinimumSize = new Vector2(380, 0); cur.AddChild(techCur);
        techBar = Ui.Meter(Ui.Brass, 8); techBar.SizeFlagsHorizontal = SizeFlags.ExpandFill; techBar.SizeFlagsVertical = SizeFlags.ShrinkCenter; cur.AddChild(techBar);
        techRate = Ui.L("", 13, Ui.Good, Ui.Mono); cur.AddChild(techRate);
        tw.Head.AddChild(Ui.L(Loc.T("tech.hint"), 12, Ui.Muted));
        // 트리: 시대 띠 3개, 갈래 줄 6개 (육군은 보병·기병/포병 두 줄)
        var t = tw.Tree;
        t.Bands.Add((0, 2, Loc.T("era.0") + " · 1830")); t.Bands.Add((3, 7, Loc.T("era.1") + " · 1850")); t.Bands.Add((8, 12, Loc.T("era.2") + " · 1900"));
        t.RowLabels.Add((0, Loc.T("tech.br.0"), BrCol[0], "factory")); t.RowLabels.Add((1, Loc.T("tech.br.1a"), BrCol[1], "rifle")); t.RowLabels.Add((2, Loc.T("tech.br.1b"), BrCol[1], "cannon"));
        t.RowLabels.Add((3, Loc.T("tech.br.2"), BrCol[2], "warship")); t.RowLabels.Add((4, Loc.T("tech.br.3"), BrCol[3], "plane")); t.RowLabels.Add((5, Loc.T("tech.br.4"), BrCol[4], "admin"));
        foreach (var tc in World.Techs)
            t.Nodes.Add(new TreeNodeView { Id = tc.Id, Icon = tc.Icon, Title = Loc.T($"tech.{tc.Id}"), Col = tc.Col, Row = tc.Row, Tint = BrCol[tc.Br], Pre = tc.Pre, Key = tc.Key });
        t.Fit();
        tw.Fill = FillTechCard;
        return tw;
    }
    void RefreshTechWin()
    {
        if (techWin == null) return; var me = W.N[W.Player];
        foreach (var nv in techWin.Tree.Nodes)
        {
            var tc = World.TechById(nv.Id);
            nv.State = me.Techs.Contains(tc.Id) ? 3 : me.Res == tc.Id ? 2 : W.TechWhy(me, tc) == null ? 1 : 0;
            nv.Prog = nv.State == 2 ? me.ResP / W.TechCost(me, tc) : 0;
        }
        techWin.Tree.QueueRedraw();
        techEra.Text = Loc.T("tech.era_now", Loc.T($"era.{me.Era}"));
        var cur = World.TechById(me.Res); float rate = W.ResearchRate(me);
        techCur.Text = cur != null ? Loc.T("tech.cur", Loc.T($"tech.{cur.Id}"), (int)me.ResP, (int)W.TechCost(me, cur)) : Loc.T("tech.cur_none");
        techBar.Value = cur != null ? me.ResP / W.TechCost(me, cur) * 100 : 0;
        techRate.Text = Loc.T("tech.rate", rate.ToString("0.0"));
        techInvest.Disabled = cur == null || me.Money < World.InvestAmt;
        if (techWin.Pinned && techWin.Shown != null) ShowTreeCard(techWin, techWin.Shown, true);
    }
    bool FillTechCard(TreeNodeView nv, bool pinned, VBoxContainer box)
    {
        var me = W.N[W.Player]; var tc = World.TechById(nv.Id);
        var hh = new HBoxContainer(); hh.AddThemeConstantOverride("separation", 8);
        var ic = new TextureRect { Texture = Sprites.Big(tc.Icon, 2), StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered, CustomMinimumSize = new Vector2(28, 28), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize };
        hh.AddChild(ic); hh.AddChild(Ui.L((tc.Key ? "★ " : "") + Loc.T($"tech.{tc.Id}"), 17, Ui.Ink, Ui.Display)); box.AddChild(hh);
        box.AddChild(Ui.L($"{Loc.T($"era.{tc.Era}")} · {Loc.T($"tech.br.{(tc.Br == 1 ? (tc.Row == 1 ? "1a" : "1b") : tc.Br.ToString())}")}", 11, BrCol[tc.Br]));
        var fl = Ui.L(Loc.T($"tech.{tc.Id}.fl"), 12, Ui.Muted); fl.AutowrapMode = TextServer.AutowrapMode.WordSmart; fl.CustomMinimumSize = new Vector2(280, 0); box.AddChild(fl);
        var ef = Ui.L(World.TechEffText(tc), 13, Ui.Good); ef.AutowrapMode = TextServer.AutowrapMode.WordSmart; ef.CustomMinimumSize = new Vector2(280, 0); box.AddChild(ef);
        float cost = W.TechCost(me, tc), rate = Math.Max(.01f, W.ResearchRate(me));
        bool done = me.Techs.Contains(tc.Id), cur = me.Res == tc.Id; string why = W.TechWhy(me, tc);
        if (!done) box.AddChild(Ui.L(Loc.T("tech.cost", (int)cost, (int)Math.Ceiling((cost - (cur ? me.ResP : 0)) / rate)), 12, Ui.Ink));
        if (EraYearAhead(tc) is int ahead && ahead > 0 && !done) box.AddChild(Ui.L(Loc.T("tech.ahead", ahead), 11, Ui.Brass));
        if (done) box.AddChild(Ui.L(Loc.T("tech.done"), 13, Ui.Good));
        else if (cur) { var m = Ui.Meter(Ui.Brass, 6); m.Value = me.ResP / cost * 100; box.AddChild(m); box.AddChild(Ui.L(Loc.T("tech.going", (int)me.ResP, (int)cost), 12, Ui.Brass)); }
        else if (why != null) { var wl = Ui.L(why, 12, Ui.Danger); wl.AutowrapMode = TextServer.AutowrapMode.WordSmart; wl.CustomMinimumSize = new Vector2(280, 0); box.AddChild(wl); }
        else if (pinned)
        {
            string id = tc.Id; bool switching = me.Res != null && me.ResP > 0;
            box.AddChild(Ui.Btn(switching ? Loc.T("tech.switch", (int)me.ResP) : Loc.T("tech.start"), () =>
            {
                me.ResP = 0; W.PickTech(me, id); Snd("click"); Toast(Loc.T("tech.started", Loc.T($"tech.{id}"))); RefreshTechWin(); Refresh();
            }, true, 13));
        }
        else box.AddChild(Ui.L(Loc.T("tech.click_to_pin"), 11, Ui.Muted));
        return true;
    }
    int? EraYearAhead(Tech t) { int a = World.EraYear[t.Era] - W.Year; return a > 0 ? a : null; }
    void Snd(string s) => Sfx.I?.Play(s);

    // ---------- 내 나라 패널의 연구 줄 ----------
    void BuildTechRow(VBoxContainer me)
    {
        var fr = new HBoxContainer(); fr.AddThemeConstantOverride("separation", 6); Ico(fr, "gear");
        var l = Ui.L(Loc.T("tech.row"), 13, Ui.Muted); l.SizeFlagsHorizontal = SizeFlags.ExpandFill; fr.AddChild(l);
        meTech = Ui.L("", 13, Ui.Ink); meTech.ClipText = true; fr.AddChild(meTech);
        techPick = Ui.Btn(Loc.T("focus.pick"), OpenTech, false, 11); fr.AddChild(techPick);
        me.AddChild(fr);
        meTechBar = Ui.Meter(Ui.Brass, 5); me.AddChild(meTechBar);
    }
    void RefreshTechRow()
    {
        if (meTech == null) return; var n = W.N[W.Player]; var t = World.TechById(n.Res);
        meTech.Text = t != null ? $"{Loc.T($"tech.{t.Id}")} {(int)n.ResP} / {(int)W.TechCost(n, t)}" : Loc.T("none");
        techPick.Visible = t == null; meTechBar.Visible = t != null; if (t != null) meTechBar.Value = n.ResP / W.TechCost(n, t) * 100;
        if (TechOpen) RefreshTechWin();
    }
}
