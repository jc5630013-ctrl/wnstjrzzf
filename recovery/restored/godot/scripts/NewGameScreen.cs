using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 새 게임 화면: 1) 나라 고르기(추천·검색·목록) 2) 나라 정보 3) 정치체제 카드와 장단점 4) 시작.
/// 나라를 누르면 선택만 되고 뒤쪽 지도가 그 나라로 이동한다. 두 번 누르면 바로 시작.
/// </summary>
public partial class NewGameScreen : Control
{
    public World World;
    public Action OnBack;
    public Action<int> OnStart;           // 나라 (정치체제는 1830년 그대로)
    public Action<int> OnPreview;         // 지도를 그 나라로 이동
    int sel = -1, gov;
    public int Selected => sel;
    public int Goal;                      // 0 샌드박스, 1 세계 제패, 2 100년 생존, 3 경제 1위
    readonly List<Button> goalBtns = new();
    Label goalDesc;

    static readonly int[] ProCount = { 1, 2, 1, 1 }, ConCount = { 1, 1, 1, 1 };
    static readonly string[] Featured = { "KOR", "JPN", "GBR", "FRA", "DEU", "POL", "RUS", "USA", "BRA", "CHN" };

    ItemList list;
    LineEdit search;
    HFlowContainer featured;
    VBoxContainer detail, govDetail;
    readonly List<Button> govBtns = new();
    Button start;

    public override void _Ready()
    {
        Theme = Ui.Theme;
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        MouseFilter = MouseFilterEnum.Stop;
        Loc.Changed += Build;
        Build();
    }
    public override void _ExitTree() => Loc.Changed -= Build;

    void Build()
    {
        foreach (var c in GetChildren()) { RemoveChild(c); c.QueueFree(); }
        govBtns.Clear();
        var dim = new ColorRect { Color = new Color(.02f, .027f, .035f, .5f), MouseFilter = MouseFilterEnum.Ignore };
        dim.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect); AddChild(dim);
        var center = new CenterContainer(); center.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect); AddChild(center);
        var panel = Ui.Glass(null, 20, 18); panel.CustomMinimumSize = new Vector2(1000, Math.Clamp(GetViewportRect().Size.Y - 100, 560, 760)); center.AddChild(panel);
        var root = new VBoxContainer(); root.AddThemeConstantOverride("separation", 12); panel.AddChild(root);

        var head = new HBoxContainer(); head.AddThemeConstantOverride("separation", 12); root.AddChild(head);
        head.AddChild(Ui.Btn(Loc.T("ng.back"), () => OnBack?.Invoke()));
        head.AddChild(Ui.L(Loc.T("ng.title"), 26, Ui.Brass, Ui.Display));
        var hint = Ui.L(Loc.T("ng.hint"), 13, Ui.Muted); hint.SizeFlagsVertical = SizeFlags.ShrinkCenter; head.AddChild(hint);

        var grid = new HBoxContainer { SizeFlagsVertical = SizeFlags.ExpandFill }; grid.AddThemeConstantOverride("separation", 18); root.AddChild(grid);

        // ---- left: nation list ----
        var left = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill }; left.AddThemeConstantOverride("separation", 8); grid.AddChild(left);
        left.AddChild(Ui.H(Loc.T("ng.pick")));
        featured = new HFlowContainer(); featured.AddThemeConstantOverride("h_separation", 6); featured.AddThemeConstantOverride("v_separation", 6); left.AddChild(featured);
        search = new LineEdit { PlaceholderText = Loc.T("ng.search") }; left.AddChild(search);
        list = new ItemList { SizeFlagsVertical = SizeFlags.ExpandFill, MaxColumns = 3, SameColumnWidth = true, FixedIconSize = new Vector2I(21, 14), FixedColumnWidth = 170 };
        left.AddChild(list);
        search.TextChanged += t => Fill(t.Trim());
        list.ItemSelected += i => Select((int)list.GetItemMetadata((int)i));
        list.ItemActivated += i => { Select((int)list.GetItemMetadata((int)i)); Start(); };

        // ---- right: detail, government, start ----
        var rightCol = new VBoxContainer { CustomMinimumSize = new Vector2(400, 0) }; rightCol.AddThemeConstantOverride("separation", 10); grid.AddChild(rightCol);
        var rightScroll = new ScrollContainer { SizeFlagsVertical = SizeFlags.ExpandFill, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        rightCol.AddChild(rightScroll);
        var right = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill }; right.AddThemeConstantOverride("separation", 10); rightScroll.AddChild(right);
        detail = new VBoxContainer(); detail.AddThemeConstantOverride("separation", 8); right.AddChild(detail);
        // 목표: 샌드박스 또는 승리 조건 셋 중 하나. 달성한 뒤에도 계속할 수 있다
        right.AddChild(Ui.H(Loc.T("ng.goal")));
        var gg = new HBoxContainer(); gg.AddThemeConstantOverride("separation", 6); right.AddChild(gg);
        goalBtns.Clear();
        for (int i = 0; i < World.GoalCount; i++)
        {
            int k = i; var b = Ui.Btn(Loc.T($"goal.{i}"), () => SetGoal(k), true, 12);
            b.SizeFlagsHorizontal = SizeFlags.ExpandFill; b.CustomMinimumSize = new Vector2(0, 32); b.FocusMode = FocusModeEnum.None;
            b.TooltipText = Loc.T($"goal.{i}.desc"); goalBtns.Add(b); gg.AddChild(b);
        }
        goalDesc = Ui.L("", 12, Ui.Muted, null, true); right.AddChild(goalDesc);
        SetGoal(Goal);
        right.AddChild(Ui.H(Loc.T("ng.gov")));
        var gb = new HBoxContainer(); gb.AddThemeConstantOverride("separation", 6); right.AddChild(gb);
        for (int i = 0; i < 4; i++)
        {
            int g = i;
            // 정치체제는 1830년 그대로 정해진다. 카드는 보여주기만 하고, 다른 체제는 게임 중 개혁 조건을 알려 준다
            var b = Ui.Btn(Loc.T($"gov.{i}"), null, true, 13);
            b.SizeFlagsHorizontal = SizeFlags.ExpandFill; b.CustomMinimumSize = new Vector2(0, 54);
            b.FocusMode = FocusModeEnum.None; b.MouseFilter = MouseFilterEnum.Pass;
            govBtns.Add(b); gb.AddChild(b);
        }
        var gd = new PanelContainer(); gd.AddThemeStyleboxOverride("panel", Ui.Box(Ui.Panel2, Ui.Line, 8, 12, 10)); right.AddChild(gd);
        govDetail = new VBoxContainer(); govDetail.AddThemeConstantOverride("separation", 4); gd.AddChild(govDetail);
        start = Ui.Btn(Loc.T("ng.choose"), Start, false, 16); start.CustomMinimumSize = new Vector2(0, 46);
        start.AddThemeStyleboxOverride("normal", Ui.Box(Ui.Brass, Ui.Brass, 6, 10, 10));
        start.AddThemeStyleboxOverride("hover", Ui.Box(Ui.Brass.Lightened(.08f), Ui.Brass, 6, 10, 10));
        start.AddThemeColorOverride("font_color", new Color(.106f, .078f, .02f)); start.AddThemeColorOverride("font_hover_color", new Color(.106f, .078f, .02f));
        rightCol.AddChild(start);

        SetGov(gov, false);
        if (sel < 0) { var kor = World.N.FirstOrDefault(n => n.Info.Code == "KOR"); if (kor != null) sel = kor.Id; }
        Fill("");
        if (sel >= 0) Select(sel);
    }

    static int SizeIdx(NationInfo n, int k) { float c = n.HomePx / (float)k; return c < 150 ? 0 : c < 800 ? 1 : 2; }

    void Fill(string q)
    {
        list.Clear();
        foreach (var n in World.N.OrderBy(n => n.Short, StringComparer.Ordinal))
        {
            if (q.Length > 0 && n.Short.IndexOf(q, StringComparison.OrdinalIgnoreCase) < 0) continue;
            int idx = list.AddItem($"{n.Short}   {Loc.T($"size.{SizeIdx(n.Info, World.K)}")}", Ui.Flag(n.Info));
            list.SetItemMetadata(idx, n.Id);
            if (n.Id == sel) list.Select(idx);
        }
        foreach (var c in featured.GetChildren()) { featured.RemoveChild(c); c.QueueFree(); }
        foreach (var code in Featured)
        {
            var n = World.N.FirstOrDefault(x => x.Info.Code == code); if (n == null) continue;
            int id = n.Id;
            var b = Ui.Btn(n.Short, () => Select(id), true, 13);
            b.Icon = Ui.Flag(n.Info); b.AddThemeConstantOverride("icon_max_width", 21);
            b.SetPressedNoSignal(id == sel);
            featured.AddChild(b);
        }
    }

    static void Clear(Container c) { foreach (var x in c.GetChildren()) { c.RemoveChild(x); x.QueueFree(); } }

    void Select(int id)
    {
        sel = id; var n = World.N[id]; var info = n.Info; float cells = info.HomePx / (float)World.K;
        SetGov(World.Gov1830(info), false);
        string size = Loc.T($"size.{SizeIdx(info, World.K)}");
        Clear(detail);
        var head = new HBoxContainer(); head.AddThemeConstantOverride("separation", 12); detail.AddChild(head);
        head.AddChild(Ui.FlagRect(info, 44));
        var hv = new VBoxContainer(); head.AddChild(hv);
        hv.AddChild(Ui.L(Loc.Name(info, gov), 24, Ui.Ink, Ui.Display));
        hv.AddChild(Ui.L(Loc.T("ng.sub", size), 13, Ui.Muted));

        var stats = new GridContainer { Columns = 2 }; stats.AddThemeConstantOverride("h_separation", 6); stats.AddThemeConstantOverride("v_separation", 6); detail.AddChild(stats);
        void Stat(string k, string v)
        {
            var p = new PanelContainer(); p.AddThemeStyleboxOverride("panel", Ui.Box(Ui.Panel2, Ui.Line, 6, 8, 6)); p.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            var b = new VBoxContainer(); b.AddThemeConstantOverride("separation", 0); p.AddChild(b);
            b.AddChild(Ui.L(k, 12, Ui.Muted)); b.AddChild(Ui.L(v, 14, Ui.Ink)); stats.AddChild(p);
        }
        Stat(Loc.T("stat.home"), Loc.T("cells", cells.ToString("N0")));
        Stat(Loc.T("stat.size"), size);
        Stat(Loc.T("stat.power"), $"{Ui.Stars(info.Power)} ×{info.Power:0.00}");
        Stat(Loc.T("stat.power_eff"), Loc.T("power.eff", info.Power.ToString("0.0"), (.6f + .4f * info.Power).ToString("0.00")));
        Stat(Loc.T("stat.small"), info.Small > 1.05f ? Loc.T("small.val", info.Small.ToString("0.0")) : Loc.T("none"));
        Stat(Loc.T("stat.coast"), info.Coastal ? Loc.T("coast.yes") : Loc.T("coast.no"));

        detail.AddChild(Ui.H(Loc.T("ng.neighbors", info.Nbrs.Length)));
        var nb = new HFlowContainer(); nb.AddThemeConstantOverride("h_separation", 10); nb.AddThemeConstantOverride("v_separation", 4); detail.AddChild(nb);
        foreach (var b in info.Nbrs.Select(x => World.N[x]).OrderByDescending(x => x.Info.HomePx).Take(12))
        {
            var h = new HBoxContainer(); h.AddThemeConstantOverride("separation", 4);
            h.AddChild(Ui.FlagRect(b.Info, 12)); h.AddChild(Ui.L(b.Short, 12, Ui.Muted)); nb.AddChild(h);
        }
        if (info.Nbrs.Length == 0) nb.AddChild(Ui.L(Loc.T("ng.no_neighbors"), 12, Ui.Muted));

        var tip = new PanelContainer();
        tip.AddThemeStyleboxOverride("panel", new StyleBoxFlat { BgColor = new Color(Ui.Brass, .1f), BorderColor = Ui.Brass, BorderWidthLeft = 3, ContentMarginLeft = 10, ContentMarginRight = 10, ContentMarginTop = 6, ContentMarginBottom = 6, CornerRadiusTopRight = 4, CornerRadiusBottomRight = 4 });
        int si = SizeIdx(info, World.K);
        string tipText = si == 0 ? Loc.T("tip.0", info.Small.ToString("0.0")) : si == 1 ? Loc.T("tip.1") + (info.Coastal ? Loc.T("tip.1.coast") : "") : Loc.T("tip.2");
        tip.AddChild(Ui.L(tipText, 13, Ui.Ink, null, true)); detail.AddChild(tip);

        start.Text = Loc.T("ng.start", Loc.Name(info, gov));
        start.Disabled = false;
        foreach (var c in featured.GetChildren()) if (c is Button b) b.SetPressedNoSignal(false);
        if (IsVisibleInTree()) OnPreview?.Invoke(id);
    }

    void SetGov(int g, bool refresh = true)
    {
        gov = g;
        for (int k = 0; k < govBtns.Count; k++)
        {
            var b = govBtns[k]; bool cur = k == g;
            b.SetPressedNoSignal(cur); b.Disabled = !cur;
            b.MouseFilter = cur ? MouseFilterEnum.Ignore : MouseFilterEnum.Pass;   // 지금 체제 카드는 눌러도 꺼지지 않게
            b.Text = $"{Loc.T($"gov.{k}")}\n{(cur ? Loc.T($"gov.tag.{k}") : Loc.T($"reform.need.{k}"))}";
            b.TooltipText = cur ? Loc.T("ng.gov_now") : Loc.T("ng.gov_later", Loc.T($"reform.need.{k}"));
        }
        Clear(govDetail);
        for (int i = 0; i < ProCount[g]; i++) govDetail.AddChild(Ui.L("• " + Loc.T($"gov.{g}.pro.{i}"), 13, Ui.Good, null, true));
        for (int i = 0; i < ConCount[g]; i++) govDetail.AddChild(Ui.L("• " + Loc.T($"gov.{g}.con.{i}"), 13, Ui.Danger, null, true));
        govDetail.AddChild(Ui.L(Loc.T($"gov.{g}.play"), 13, Ui.Muted, null, true));
        govDetail.AddChild(Ui.L(Loc.T("gov.same"), 12, Ui.Muted, null, true));
        govDetail.AddChild(Ui.L(Loc.T("ng.reform_hint", World.ReformDays), 12, Ui.Muted, null, true));
        if (refresh && sel >= 0) Select(sel);
    }

    void SetGoal(int g)
    {
        Goal = g;
        for (int k = 0; k < goalBtns.Count; k++) goalBtns[k].SetPressedNoSignal(k == g);
        if (goalDesc != null) goalDesc.Text = Loc.T($"goal.{g}.desc") + (g > 0 ? " " + Loc.T("goal.after") : "");
    }

    void Start() { if (sel >= 0) OnStart?.Invoke(sel); }
}
