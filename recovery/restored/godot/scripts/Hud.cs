using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 게임 화면 HUD. 웹 프로토타입과 같은 배치:
/// 왼쪽 위 제목·날짜·배속, 오른쪽 위 메뉴, 왼쪽 내 나라·진행 중인 공격, 오른쪽 영토 순위·기록,
/// 가운데 아래 자금 바와 병력 비율·건설 도구, 왼쪽 아래 지형 정보, 오른쪽 아래 확대 버튼, 위쪽 알림, 마우스를 따라오는 나라 카드.
/// </summary>
public partial class Hud : Control
{
    public World W;
    public Action<int> OnSpeed;
    public Action OnMenu, OnHome;
    public Action<float> OnZoom;
    public float Ratio => ratio == null ? .3f : (float)ratio.Value / 100f;

    int speed = 1;
    HSlider ratio;
    Label ratioVal, dateLbl, toast, hover;
    readonly List<Button> speedBtns = new();
    public bool ViewOnly; Button viewBtn;
    public int MapMode; ulong mapPickOpenMs; OptionButton mapPick; Label mapLegend; public Action<int> OnMapMode;
    /// <summary>지도 보기 모드를 바꾼다 (0 기본). 위쪽에 색 뜻을 한 줄로</summary>
    public void SetMapMode(int m)
    {
        MapMode = ((m % 5) + 5) % 5; mapPick?.Select(MapMode); OnMapMode?.Invoke(MapMode);
        if (mapLegend == null || !IsInstanceValid(mapLegend)) { mapLegend = Ui.L("", 13, Ui.Ink); mapLegend.AddThemeStyleboxOverride("normal", Ui.Box(new Color(.06f, .075f, .09f, .92f), Ui.Line, 6, 10, 4)); mapLegend.MouseFilter = MouseFilterEnum.Ignore; AddChild(mapLegend); }
        mapLegend.Visible = MapMode > 0; if (MapMode > 0) { mapLegend.Text = Loc.T($"mapmode.{MapMode}.legend") + "\n" + Loc.T($"mapmode.{MapMode}.desc"); mapLegend.ResetSize(); mapLegend.Position = new Vector2((GetViewportRect().Size.X - mapLegend.GetCombinedMinimumSize().X) / 2, 40); }
    }
    public void SetViewOnly(bool on) { ViewOnly = on; viewBtn?.SetPressedNoSignal(on); Toast(Loc.T(on ? "hud.view_on" : "hud.view_off")); }
    readonly List<(string text, bool warn, string cat)> logLines = new();
    // left panel
    Label meName, meChip, meTroops, meInf, meAlert, mePower, meLand;
    ProgressBar meTroopBar, meInfBar, meStabBar;
    Label meStab, meInteg, meRes, meEquip, meFood; Control meStabRow, meIntegRow; Color stabCol;
    Control widthPrev; float shownWidth; ScrollContainer leftScroll; Control bottomBox; Label wsBadge, arBadge, pequip, pfood, meRegs, meThreat; Control meResRow, meFoodRow, equipBox, foodBox; Label equipLbl; Button tankLock; VBoxContainer meMore;
    // 하단바 탭: 0 건설, 1 군사
    readonly List<Button> tabBtns = new(); readonly List<HBoxContainer> tabRows = new(); readonly List<List<int>> tabModes = new();
    Control tabStack; int curTab;
    public int CurTab => curTab;
    public int TabCount => tabRows.Count;
    /// <summary>탭 바꾸기: 지금 줄은 옆으로 밀려 사라지고 새 줄이 반대쪽에서 미끄러져 들어온다 (튕기듯 멈춤)</summary>
    public void SwitchTab(int t)
    {
        if (t == curTab || t < 0 || t >= tabRows.Count) { for (int i = 0; i < tabBtns.Count; i++) tabBtns[i].SetPressedNoSignal(i == curTab); return; }
        int dir = t > curTab ? 1 : -1; var old = tabRows[curTab]; var nw = tabRows[t]; curTab = t;
        for (int i = 0; i < tabBtns.Count; i++) tabBtns[i].SetPressedNoSignal(i == t);
        float w = tabStack.Size.X;
        var to = old.CreateTween().SetParallel(); to.TweenProperty(old, "position:x", -dir * w * .6f, .18f).SetEase(Tween.EaseType.In); to.TweenProperty(old, "modulate:a", 0f, .15f);
        to.Chain().TweenCallback(Callable.From(() => { old.Visible = false; old.Position = Vector2.Zero; old.Modulate = Colors.White; }));
        nw.Visible = true; nw.Position = new Vector2(dir * w * .6f, 0); nw.Modulate = new Color(1, 1, 1, 0);
        var tn = nw.CreateTween().SetParallel(); tn.TweenProperty(nw, "position:x", 0f, .28f).SetTrans(Tween.TransitionType.Back).SetEase(Tween.EaseType.Out); tn.TweenProperty(nw, "modulate:a", 1f, .2f);
        Sfx.Play("click", .05f, .5f);
    }
    /// <summary>숫자키 → 지금 탭의 n번째 도구 (없으면 −1)</summary>
    public int ToolForKey(int idx) => curTab < tabModes.Count && idx < tabModes[curTab].Count ? tabModes[curTab][idx] : -1;
    // 지금 탭에 있는 도구(항구는 두 탭 모두에 있다)면 탭을 그대로 둔다
    int TabOf(int mode) { if (curTab < tabModes.Count && tabModes[curTab].Contains(mode)) return curTab; for (int i = 0; i < tabModes.Count; i++) if (tabModes[i].Contains(mode)) return i; return -1; }
    /// <summary>안정도 풀이: 이유별 +/− 와 효과</summary>
    string StabTip(Nation n)
    {
        var sb = new System.Text.StringBuilder(Loc.T("stab.tip_head", n.StabT.ToString("0")));
        foreach (var (key, v) in n.StabWhy) sb.Append('\n').Append(Loc.T(key)).Append("  ").Append(v.ToString("+0;-0;0"));
        sb.Append('\n').Append(Loc.T("stab.tip_eff", World.StabMul(n).ToString("0.00"), World.RevoltAt));
        return sb.ToString();
    }
    TextureRect meFlag;
    VBoxContainer atkList, rankList, logList;
    Label money, income, ptroops;
    PanelContainer card;
    VBoxContainer cardBox;
    // build dock, buildings, government reform
    public Action<int> OnTool, OnSave;
    OptionButton slotPick;
    int tool = -1;
    readonly List<(Button b, int mode, int cost)> toolBtns = new();
    Label meGov, meB1, meB2, meRail;
    VBoxContainer meQueue; string queueSig = "";
    /// <summary>줄 맨 앞에 픽셀 아이콘을 붙인다.</summary>
    static void Ico(HBoxContainer row, string name)
    {
        var t = new TextureRect { Texture = Sprites.Big(name, 2), StretchMode = TextureRect.StretchModeEnum.KeepCentered, SizeFlagsVertical = SizeFlags.ShrinkCenter, MouseFilter = MouseFilterEnum.Ignore };
        row.AddChild(t); row.MoveChild(t, 0);
    }
    ProgressBar meGovBar;
    Control reformWin; VBoxContainer reformBox; string reformSig = "";
    double toastUntil;
    float shownMoney = -1, shownTroops = -1;
    double incE, incT; float incRate;

    public override void _Ready()
    {
        Theme = Ui.Theme;
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        MouseFilter = MouseFilterEnum.Ignore;
        Loc.Changed += Build;
        Build();
    }
    public override void _ExitTree() => Loc.Changed -= Build;

    static Control Corner(Control c, LayoutPreset p, int margin = 12) { c.SetAnchorsAndOffsetsPreset(p, LayoutPresetMode.Minsize, margin); return c; }

    void Build()
    {
        foreach (var c in GetChildren()) { RemoveChild(c); c.QueueFree(); }
        speedBtns.Clear();
        float keepRatio = ratio != null ? (float)ratio.Value : 30, keepWidth = widthSl != null ? (float)widthSl.Value : 100;
        int keepSlot = slotPick != null ? slotPick.Selected : 0;

        // ---- top-left: brand + date, speed ----
        var tl = new HBoxContainer(); tl.AddThemeConstantOverride("separation", 8); AddChild(tl); Corner(tl, LayoutPreset.TopLeft);
        var brand = new HBoxContainer(); brand.AddThemeConstantOverride("separation", 12);
        brand.AddChild(Ui.L(Loc.T("hud.brand"), 22, Ui.Brass, Ui.Display));
        dateLbl = Ui.L("", 15, Ui.Ink, Ui.Mono); dateLbl.SizeFlagsVertical = SizeFlags.ShrinkCenter; brand.AddChild(dateLbl);
        priceLbl = Ui.L("", 12, Ui.Muted, Ui.Mono); priceLbl.SizeFlagsVertical = SizeFlags.ShrinkCenter; priceLbl.TooltipText = Loc.T("price.tip"); priceLbl.MouseFilter = MouseFilterEnum.Pass; brand.AddChild(priceLbl);
        tl.AddChild(Ui.Glass(brand, 12, 6));
        var sp = new HBoxContainer(); sp.AddThemeConstantOverride("separation", 4);
        int[] sv = { 0, 1, 2, 4 };
        for (int i = 0; i < 4; i++)
        {
            int s = sv[i];
            var b = Ui.Btn(i == 0 ? "" : $"{s}x", () => { SetSpeed(s); OnSpeed?.Invoke(s); }, true, 13);
            if (i == 0) { b.Icon = Ui.PauseIcon; b.TooltipText = "Space"; }
            b.CustomMinimumSize = new Vector2(38, 30); speedBtns.Add(b); sp.AddChild(b);
        }
        sp.AddChild(new VSeparator());
        var fb = Ui.Btn(Loc.T("hud.focus"), OpenFocus, false, 13); fb.CustomMinimumSize = new Vector2(0, 30); fb.FocusMode = FocusModeEnum.None; sp.AddChild(fb); focusTopBtn = fb;
        var rb = Ui.Btn(Loc.T("tech.title"), OpenTech, false, 13); rb.CustomMinimumSize = new Vector2(0, 30); rb.FocusMode = FocusModeEnum.None; rb.TooltipText = Loc.T("tech.btn_tip"); sp.AddChild(rb);
        // 보기 전용: 켜면 왼쪽 클릭으로 공격·상륙하지 않는다 (V 키). 오른쪽 클릭 메뉴는 그대로
        viewBtn = Ui.Btn(Loc.T("hud.view_only"), () => SetViewOnly(!ViewOnly), true, 13); viewBtn.CustomMinimumSize = new Vector2(0, 30); viewBtn.FocusMode = FocusModeEnum.None;
        viewBtn.TooltipText = Loc.T("hud.view_only_tip"); viewBtn.SetPressedNoSignal(ViewOnly); sp.AddChild(viewBtn);
        // 지도 보기 모드: 기본·통합·불만·개발·보급 (M 키로 차례로)
        mapPick = new OptionButton { FocusMode = FocusModeEnum.None, CustomMinimumSize = new Vector2(0, 30), TooltipText = Loc.T("mapmode.tip") };
        for (int i = 0; i < 5; i++) mapPick.AddItem(Loc.T($"mapmode.{i}"), i);
        // 항목마다 한 줄 설명. 목록을 직접 열어 고른 것만 받는다 (휠 등으로 저절로 바뀌던 문제)
        for (int i = 1; i < 5; i++) mapPick.GetPopup().SetItemTooltip(i, Loc.T($"mapmode.{i}.desc"));
        mapPick.GetPopup().AboutToPopup += () => mapPickOpenMs = Time.GetTicksMsec();
        mapPick.Selected = MapMode; mapPick.ItemSelected += i => SetMapMode((int)i); sp.AddChild(mapPick);
        tl.AddChild(Ui.Glass(sp, 6, 5));
        SetSpeed(speed);

        // ---- top-right: menu ----
        // 저장 슬롯 고르기 + 저장 + 메뉴
        var trb = new HBoxContainer(); trb.AddThemeConstantOverride("separation", 4);
        slotPick = new OptionButton { FocusMode = FocusModeEnum.None }; for (int s = 1; s <= 3; s++) slotPick.AddItem(Loc.T("hud.slot", s), s); slotPick.Selected = keepSlot; trb.AddChild(slotPick);
        trb.AddChild(Ui.Btn(Loc.T("hud.save"), () => OnSave?.Invoke(slotPick.GetSelectedId())));
        trb.AddChild(Ui.Btn(Loc.T("hud.menu"), () => OnMenu?.Invoke()));
        var tr = Ui.Glass(trb, 6, 5); AddChild(tr); Corner(tr, LayoutPreset.TopRight);

        // ---- left: my nation + fronts ----
        // 왼쪽 열은 아래 독 위에서 끝나고, 넘치면 스크롤된다 (작은 화면에서 패널끼리 겹치지 않게)
        // 내 나라 칸은 스크롤 없이 전부 보인다 (외교·공격을 오른쪽으로 옮겨 자리가 생겼다)
        leftScroll = new ScrollContainer { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, VerticalScrollMode = ScrollContainer.ScrollMode.Disabled, Position = new Vector2(12, 64), MouseFilter = MouseFilterEnum.Pass };
        AddChild(leftScroll);
        var left = new VBoxContainer { CustomMinimumSize = new Vector2(270, 0) }; left.AddThemeConstantOverride("separation", 8); leftScroll.AddChild(left);
        var me = new VBoxContainer(); me.AddThemeConstantOverride("separation", 3);
        // "내 나라" 작은 제목은 뺀다 (나라 이름이 곧 제목, 세로 자리 아끼기)
        var nr = new HBoxContainer(); nr.AddThemeConstantOverride("separation", 8); me.AddChild(nr);
        meFlag = new TextureRect { ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered, CustomMinimumSize = new Vector2(33, 22), SizeFlagsVertical = SizeFlags.ShrinkCenter };
        nr.AddChild(meFlag);
        meName = Ui.L("", 20, Ui.Ink, Ui.Display); nr.AddChild(meName);
        meChip = Ui.L("", 11, Ui.Brass); meChip.SizeFlagsVertical = SizeFlags.ShrinkCenter; nr.AddChild(meChip);
        var (r1, v1) = Ui.Row(Loc.T("hud.troops")); Ico(r1, "troop"); me.AddChild(r1); meTroops = v1;
        meTroopBar = Ui.Meter(Ui.Good); me.AddChild(meTroopBar);
        var (r2, v2) = Ui.Row(Loc.T("hud.infamy")); Ico(r2, "skull"); me.AddChild(r2); meInf = v2;
        meInfBar = Ui.Meter(Ui.Danger, 6); me.AddChild(meInfBar);
        meAlert = Ui.L("", 12, Ui.Muted, null, true); meAlert.CustomMinimumSize = new Vector2(246, 0); me.AddChild(meAlert);
        BuildGoalRow(me); BuildFormRow(me);
        // 안정도: 마우스를 올리면 오르내리는 이유
        var (rs, vs) = Ui.Row(Loc.T("hud.stab")); Ico(rs, "stab"); me.AddChild(rs); meStab = vs; meStabRow = rs; rs.MouseFilter = MouseFilterEnum.Pass;
        meStabBar = Ui.Meter(Ui.Good, 5); me.AddChild(meStabBar);
        // 라이트 유저용: 자주 보는 줄만 기본으로 보이고, 나머지(국력·통합·자원·장비·건물 수·철도)는 [자세히]를 눌러야 펼쳐진다
        meMore = new VBoxContainer(); meMore.AddThemeConstantOverride("separation", 3);
        var (r3, v3) = Ui.Row(Loc.T("hud.power"), Ui.Brass); Ico(r3, "star"); meMore.AddChild(r3); mePower = v3;
        // 정치체제 + [개혁]
        var gr = new HBoxContainer(); gr.AddThemeConstantOverride("separation", 6); Ico(gr, "crown");
        var gl = Ui.L(Loc.T("hud.gov"), 13, Ui.Muted); gl.SizeFlagsHorizontal = SizeFlags.ExpandFill; gr.AddChild(gl);
        meGov = Ui.L("", 13, Ui.Ink); gr.AddChild(meGov);
        reformBtn = Ui.Btn(Loc.T("reform.btn"), OpenReform, false, 11); gr.AddChild(reformBtn);
        me.AddChild(gr);
        meGovBar = Ui.Meter(Ui.Brass, 5); meGovBar.Visible = false; me.AddChild(meGovBar);
        BuildPolitics(me);
        var (r4, v4) = Ui.Row(Loc.T("hud.territory")); Ico(r4, "land"); me.AddChild(r4); meLand = v4;
        // 지역: 가진 지역 수 / 무리 없이 다스릴 수 있는 수 (넘으면 불만이 오른다), 통째로 쥔 지역 수
        var (rgR, rgV) = Ui.Row(Loc.T("hud.regions")); Ico(rgR, "pin"); me.AddChild(rgR); meRegs = rgV; rgR.MouseFilter = MouseFilterEnum.Pass; rgR.TooltipText = Loc.T("regs.tip");
        // 견제 위협: 세계 땅 비율 × (1 + 악명/50). 6%를 넘으면 주변 나라들이 대항 동맹을 맺는다
        var (thR, thV) = Ui.Row(Loc.T("hud.threat")); Ico(thR, "skull"); me.AddChild(thR); meThreat = thV; threatRow = thR; thR.MouseFilter = MouseFilterEnum.Pass; thR.TooltipText = Loc.T("threat.tip", (int)(World.CounterAt * 100), (int)(World.CounterEnd * 100));
        var (ri, vi) = Ui.Row(Loc.T("hud.integ")); Ico(ri, "admin"); meMore.AddChild(ri); meInteg = vi; meIntegRow = ri; ri.MouseFilter = MouseFilterEnum.Pass; ri.TooltipText = Loc.T("integ.tip");
        // 자원(철·연료)과 장비율
        var (rr, vr) = Ui.Row(Loc.T("hud.res")); Ico(rr, "mine"); meMore.AddChild(rr); meRes = vr; meResRow = rr; rr.MouseFilter = MouseFilterEnum.Pass; rr.TooltipText = Loc.T("res.tip");
        var (rf, vf) = Ui.Row(Loc.T("hud.food")); Ico(rf, "farm"); me.AddChild(rf); meFood = vf; meFoodRow = rf; rf.MouseFilter = MouseFilterEnum.Pass; rf.TooltipText = Loc.T("food.tip");
        var (re, ve) = Ui.Row(Loc.T("hud.equip")); Ico(re, "munitions"); meEquip = ve;   // 장비는 아래 줄에 늘 보이니 여기선 뺀다 (자리 줄이기)
        var (r5, v5) = Ui.Row(Loc.T("hud.b1")); Ico(r5, "factory"); meMore.AddChild(r5); meB1 = v5;
        var (r6, v6) = Ui.Row(Loc.T("hud.b2")); Ico(r6, "fort"); meMore.AddChild(r6); meB2 = v6;
        var (r7, v7) = Ui.Row(Loc.T("hud.rail")); Ico(r7, "train"); meMore.AddChild(r7); meRail = v7;
        me.AddChild(meMore);   // [자세히 보기] 없이 늘 펼쳐 둔다
        // 진행 중: 내가 짓는 건물, 체제 개혁 (지난 일수 / 전체 일수)
        meQueue = new VBoxContainer(); meQueue.AddThemeConstantOverride("separation", 2); me.AddChild(meQueue);
        left.AddChild(Ui.Glass(me));
        var fr = new VBoxContainer(); fr.AddThemeConstantOverride("separation", 4);
        fr.AddChild(Ui.H(Loc.T("hud.attacks")));
        atkList = new VBoxContainer(); atkList.AddThemeConstantOverride("separation", 3); fr.AddChild(atkList);

        // ---- right: ranking + log ----
        var right = new VBoxContainer { CustomMinimumSize = new Vector2(250, 0) }; right.AddThemeConstantOverride("separation", 8); AddChild(right);
        right.SetAnchorsAndOffsetsPreset(LayoutPreset.TopRight); right.OffsetLeft = -262; right.OffsetRight = -12; right.OffsetTop = 64; right.GrowHorizontal = GrowDirection.Begin;
        var rk = new VBoxContainer(); rk.AddThemeConstantOverride("separation", 4);
        rk.AddChild(Ui.H(Loc.T("hud.rank")));
        rankList = new VBoxContainer(); rankList.AddThemeConstantOverride("separation", 3); rk.AddChild(rankList);
        right.AddChild(Ui.Glass(rk));
        // 외교·진행 중인 공격은 오른쪽으로 (왼쪽 칸에 너무 많았다)
        right.AddChild(Ui.Glass(BuildDiploPanel()));
        right.AddChild(Ui.Glass(fr));
        var lg = new VBoxContainer(); lg.AddThemeConstantOverride("separation", 4);
        var scroll = new ScrollContainer { CustomMinimumSize = new Vector2(226, 150), HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        logList = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill }; logList.AddThemeConstantOverride("separation", 4); scroll.AddChild(logList);
        BuildLogHeader(lg, scroll);   // 제목(눌러서 접기) + 분류 버튼
        lg.AddChild(scroll); right.AddChild(Ui.Glass(lg));
        RenderLog();

        // ---- bottom-center: purse + dock ----
        var bottom = new VBoxContainer(); bottom.AddThemeConstantOverride("separation", 6); bottom.Alignment = BoxContainer.AlignmentMode.Center; AddChild(bottom); bottomBox = bottom;
        var purse = new HBoxContainer(); purse.AddThemeConstantOverride("separation", 10);
        purse.AddChild(new TextureRect { Texture = Ui.CoinIcon, StretchMode = TextureRect.StretchModeEnum.KeepCentered, CustomMinimumSize = new Vector2(16, 16), SizeFlagsVertical = SizeFlags.ShrinkCenter });
        purse.AddChild(Ui.L(Loc.T("hud.money"), 13, Ui.Ink));
        money = Ui.L("0", 18, Ui.Brass, Ui.Mono); purse.AddChild(money);
        income = Ui.L("", 13, Ui.Good, Ui.Mono); income.SizeFlagsVertical = SizeFlags.ShrinkCenter; purse.AddChild(income);
        purse.AddChild(new VSeparator());
        purse.AddChild(Ui.L(Loc.T("hud.troops"), 13, Ui.Ink));
        ptroops = Ui.L("", 14, Ui.Ink, Ui.Mono); purse.AddChild(ptroops);
        purse.AddChild(new VSeparator());
        var ppl = Ui.L(Loc.T("hud.pp"), 13, Ui.Ink); ppl.TooltipText = Loc.T("pp.tip"); ppl.MouseFilter = MouseFilterEnum.Pass; purse.AddChild(ppl);
        ppurse = Ui.L("", 14, Ui.Ink, Ui.Mono); purse.AddChild(ppurse);
        // 장비율·식량도 늘 보이는 하단 줄에 (왼쪽 패널 [자세히 보기] 안에 숨어 있어 찾기 어려웠다)
        // 장비는 전쟁 중이거나 모자랄 때만, 식량은 모자랄 때만 보인다 (평소엔 자동으로 굴러간다)
        var eqb = new HBoxContainer(); eqb.AddThemeConstantOverride("separation", 10); purse.AddChild(eqb); equipBox = eqb; eqb.AddChild(new VSeparator());
        var eql = Ui.L(Loc.T("hud.equip"), 13, Ui.Ink); equipLbl = eql; eql.TooltipText = Loc.T("equip.tip"); eql.MouseFilter = MouseFilterEnum.Pass; eqb.AddChild(eql);
        pequip = Ui.L("", 14, Ui.Ink, Ui.Mono); eqb.AddChild(pequip);
        var fdb = new HBoxContainer(); fdb.AddThemeConstantOverride("separation", 10); purse.AddChild(fdb); foodBox = fdb; fdb.AddChild(new VSeparator());
        var fdl = Ui.L(Loc.T("hud.food"), 13, Ui.Ink); fdl.TooltipText = Loc.T("food.tip"); fdl.MouseFilter = MouseFilterEnum.Pass; fdb.AddChild(fdl);
        pfood = Ui.L("", 14, Ui.Ink, Ui.Mono); fdb.AddChild(pfood);
        var purseP = Ui.Glass(purse, 14, 5); purseP.SizeFlagsHorizontal = SizeFlags.ShrinkCenter; bottom.AddChild(purseP);

        var dock = new HBoxContainer(); dock.AddThemeConstantOverride("separation", 12);
        // 보낼 병력과 전선 폭: 한 줄씩 (이름 왼쪽, 슬라이더 오른쪽)
        var rv = new VBoxContainer { CustomMinimumSize = new Vector2(220, 0), Alignment = BoxContainer.AlignmentMode.Center }; rv.AddThemeConstantOverride("separation", 8);
        HBoxContainer SliderRow(string name, out Label val, out HSlider s, double min, double max, double step, double v)
        {
            var row = new HBoxContainer(); row.AddThemeConstantOverride("separation", 8);
            var lab = new VBoxContainer { CustomMinimumSize = new Vector2(84, 0) }; lab.AddThemeConstantOverride("separation", 0);
            lab.AddChild(Ui.L(name, 11, Ui.Muted)); val = Ui.L("", 13, Ui.Ink, Ui.Mono); lab.AddChild(val); row.AddChild(lab);
            s = new HSlider { MinValue = min, MaxValue = max, Step = step, Value = v, FocusMode = FocusModeEnum.None, SizeFlagsHorizontal = SizeFlags.ExpandFill, SizeFlagsVertical = SizeFlags.ShrinkCenter };
            row.AddChild(s); return row;
        }
        rv.AddChild(SliderRow(Loc.T("hud.ratio"), out ratioVal, out ratio, 10, 100, 5, keepRatio));
        ratio.ValueChanged += v => ratioVal.Text = $"{v:0}%"; ratioVal.Text = $"{keepRatio:0}%";
        var wrow = SliderRow(Loc.T("hud.width"), out widthVal, out widthSl, 0, 100, 10, keepWidth); wrow.TooltipText = Loc.T("width.tip"); rv.AddChild(wrow);
        widthSl.ValueChanged += v => { widthVal.Text = WidthWord((float)v / 100); OnWidth?.Invoke((float)v / 100); }; widthVal.Text = WidthWord(keepWidth / 100);
        // 전선 폭 미리보기 (그림판 펜 굵기처럼): 좁으면 가늘고 깊은 쐐기, 넓으면 얕고 넓은 띠. 값이 바뀌면 부드럽게 따라 변한다
        widthPrev = new Control { CustomMinimumSize = new Vector2(52, 34), MouseFilter = MouseFilterEnum.Ignore, TooltipText = Loc.T("width.tip") };
        shownWidth = (float)keepWidth / 100;
        widthPrev.Draw += () =>
        {
            var s = widthPrev.Size; float wv = shownWidth, baseY = s.Y - 4;
            widthPrev.DrawRect(new Rect2(0, 0, s.X, s.Y), new Color(.06f, .08f, .1f, .7f));
            widthPrev.DrawLine(new Vector2(2, baseY), new Vector2(s.X - 2, baseY), new Color("#e0574b"), 2);   // 지금 전선
            float half = Mathf.Lerp(3, s.X / 2 - 3, wv), depth = Mathf.Lerp(s.Y - 9, 7, wv), cx = s.X / 2;
            var col = new Color("#7fb0ff");
            widthPrev.DrawColoredPolygon(new[] { new Vector2(cx - half, baseY), new Vector2(cx - half * .35f, baseY - depth), new Vector2(cx, baseY - depth - 2), new Vector2(cx + half * .35f, baseY - depth), new Vector2(cx + half, baseY) }, new Color(col, .55f));
            widthPrev.DrawLine(new Vector2(cx, baseY - 1), new Vector2(cx, baseY - depth - 1), col, 1.5f);
        };
        wrow.AddChild(widthPrev);
        dock.AddChild(rv);
        dock.AddChild(new VSeparator());
        // 하단바 탭 4개 (2×2): [건설] 내정·교통, [육군] 방어·기지·기갑, [해군] 항구·전함, [공군] 활주로·비행기.
        // 탭을 누르거나 Tab 키로 차례로 바꾸고, 미끄러지듯 넘어간다. 아직 연구하지 않은 것은 자물쇠와 함께 흐리게 보인다
        var tabCol = new GridContainer { Columns = 2, SizeFlagsVertical = SizeFlags.ShrinkCenter }; tabCol.AddThemeConstantOverride("h_separation", 4); tabCol.AddThemeConstantOverride("v_separation", 4); dock.AddChild(tabCol);
        tabBtns.Clear();
        foreach (var (tk, ticon, ti) in new[] { ("tab.build", "factory", 0), ("tab.army", "tank", 1), ("tab.navy", "warship", 2), ("tab.air", "plane", 3) })
        {
            int idx = ti; var tb = Ui.Btn(Loc.T(tk), () => SwitchTab(idx), true, 12); tb.Icon = Sprites.Big(ticon, 2); tb.FocusMode = FocusModeEnum.None;
            tb.CustomMinimumSize = new Vector2(86, 40); tb.TooltipText = Loc.T("tab.tip"); tabCol.AddChild(tb); tabBtns.Add(tb);
        }
        var stack = new Control { ClipContents = true, MouseFilter = MouseFilterEnum.Pass }; dock.AddChild(stack); tabStack = stack;
        toolBtns.Clear(); tabRows.Clear(); tabModes.Clear();
        var tabsDefs = new[]
        {
            new (string key, string icon, int mode, int cost)[] { ("factory", "factory", 0, World.BCost[0]), ("town", "town", 1, World.BCost[1]), ("farm", "farm", (int)BType.Farm, World.BCost[(int)BType.Farm]), ("mine", "mine", (int)BType.Mine, World.BCost[(int)BType.Mine]), ("univ", "univ", (int)BType.Univ, World.BCost[(int)BType.Univ]), ("admin", "admin", 5, World.BCost[5]), ("colonial", "colonial", (int)BType.Colonial, World.BCost[(int)BType.Colonial]), ("port", "port", 4, World.BCost[4]), ("rail", "train", Overlay.RailMode, 0), ("demolish", "wrench", Overlay.DemolishMode, 0) },
            // mode -1 = 아직 없는 것 (연구로 열린다)
            new (string key, string icon, int mode, int cost)[] { ("fort", "fort", 2, World.BCost[2]), ("outpost", "outpost", 3, World.BCost[3]), ("base", "base", (int)BType.Base, World.BCost[(int)BType.Base]), ("hq", "hq", (int)BType.HQ, World.BCost[(int)BType.HQ]), ("munitions", "munitions", (int)BType.Munitions, World.BCost[(int)BType.Munitions]), ("armor", "tank", Overlay.ArmorMode, World.ArmorCost), ("tank_lock", "tank", -1, 0), ("station", "station", (int)BType.Station, World.BCost[(int)BType.Station]), ("atrain", "locoR", -1, 0) },
            new (string key, string icon, int mode, int cost)[] { ("port", "port", 4, World.BCost[4]), ("warship", "warship", Overlay.WarshipMode, World.WsCost), ("settle", "merchant", Overlay.SettleMode, World.SettleCost), ("sub", "ship", -1, 0),   /* 총독부는 행정 건물이라 건설 탭(행정청 옆)으로 */ ("transport", "merchant", -1, 0) },
            new (string key, string icon, int mode, int cost)[] { ("airfield", "airfield", (int)BType.Airfield, World.BCost[(int)BType.Airfield]), ("aa", "aa", (int)BType.AA, World.BCost[(int)BType.AA]), ("para", "plane", Overlay.ParaMode, World.ParaCost), ("missile", "bolt", Overlay.MissileMode, World.MissileCost) },
        };
        costLbls.Clear();
        for (int ti = 0; ti < tabsDefs.Length; ti++)
        {
        var tools = new HBoxContainer(); tools.AddThemeConstantOverride("separation", 6); stack.AddChild(tools); tabRows.Add(tools);
        var modes = new List<int>(); tabModes.Add(modes); int hk = 0;
        foreach (var (key, icon, mode, cost) in tabsDefs[ti])
        {
            int m = mode; hk++; modes.Add(m);
            // 묶음 사이 얇은 세로선: 철도·철거 앞, 기갑 앞
            if (key is "rail" or "armor") tools.AddChild(new VSeparator { CustomMinimumSize = new Vector2(4, 0) });
            var b = Ui.Btn(Loc.T($"tool.{key}"), m < 0 ? null : () => OnTool?.Invoke(m), true, 11);
            b.Icon = Sprites.Big(icon, 3); b.IconAlignment = HorizontalAlignment.Center; b.VerticalIconAlignment = VerticalAlignment.Top;
            b.CustomMinimumSize = new Vector2(72, 84); b.FocusMode = FocusModeEnum.None; b.AddThemeFontSizeOverride("font_size", 12);
            if (m < 0) b.Modulate = new Color(1, 1, 1, .45f);   // 아직 연구하지 않은 것: 흐리게
            // 가격(돈이 모자라면 빨강)은 버튼 아래쪽 따로, 단축키 번호는 왼쪽 위 구석에
            string sub = cost > 0 ? cost.ToString() : key == "rail" ? Loc.T("tool.by_len") : m < 0 ? Loc.T("tool.need_research") : Loc.T("tool.refund");
            var cl = Ui.L(sub, 11, Ui.Muted, Ui.Mono); cl.HorizontalAlignment = HorizontalAlignment.Center; cl.MouseFilter = MouseFilterEnum.Ignore;
            cl.SetAnchorsAndOffsetsPreset(LayoutPreset.BottomWide); cl.OffsetTop = -15; cl.OffsetBottom = -2; b.AddChild(cl); costLbls[b] = cl;
            var hl = Ui.L((hk % 10).ToString(), 9, Ui.Muted, Ui.Mono); hl.MouseFilter = MouseFilterEnum.Ignore; hl.Position = new Vector2(5, 2); b.AddChild(hl);
            if (key == "admin") adminToolBtn = b;
            if (key == "tank_lock") tankLock = b;   // 전차 연구 전에만 보이는 흐린 "전차 (연구 필요)" 버튼
            // 기갑 버튼: 오른쪽 위에 가진 사단 수 / 최대 ("2 / 3")
            if (m == Overlay.ArmorMode)
            {
                arBadge = Ui.L("", 9, new Color(.06f, .08f, .1f), Ui.Mono); arBadge.MouseFilter = MouseFilterEnum.Ignore; arBadge.Visible = false;
                arBadge.AddThemeStyleboxOverride("normal", Ui.Box(new Color("#9fe0bb"), new Color("#9fe0bb"), 3, 3, 0)); b.AddChild(arBadge);
                arBadge.SetAnchorsAndOffsetsPreset(LayoutPreset.TopRight); arBadge.OffsetTop = 2; arBadge.OffsetRight = -3; arBadge.GrowHorizontal = GrowDirection.Begin;
            }
            // 전함 버튼: 오른쪽 위에 건조 중인 척수 배지 ("건조 2")
            if (m == Overlay.WarshipMode)
            {
                wsBadge = Ui.L("", 9, new Color(.06f, .08f, .1f), Ui.Mono); wsBadge.MouseFilter = MouseFilterEnum.Ignore; wsBadge.Visible = false;
                wsBadge.AddThemeStyleboxOverride("normal", Ui.Box(new Color("#7fb0ff"), new Color("#7fb0ff"), 3, 3, 0)); b.AddChild(wsBadge);
                wsBadge.SetAnchorsAndOffsetsPreset(LayoutPreset.TopRight); wsBadge.OffsetTop = 2; wsBadge.OffsetRight = -3; wsBadge.GrowHorizontal = GrowDirection.Begin;
            }
            b.Text += "\n ";   // 가격 줄 자리
            if (m < 0) { b.Disabled = true; b.TooltipText = Loc.T($"tool.{key}") + ": " + Loc.T($"tool.{key}.tip") + "\n" + Loc.T("tool.locked"); b.MouseFilter = MouseFilterEnum.Pass; }
            else b.TooltipText = Loc.T($"tool.{key}.tip") + "\n" + Loc.T("tool.hotkey", hk);
            toolBtns.Add((b, m, cost)); tools.AddChild(b);
            // 마우스를 올리면 하단 설명 띠로 미리 보기 (Shift로 자세히가 바로 바뀐다). 기본 툴팁은 쓰지 않는다
            if (m >= 0) { b.MouseEntered += () => PreviewToolHint(m, true); b.MouseExited += () => PreviewToolHint(m, false); b.TooltipText = ""; }
        }
        }
        // 두 줄 중 넓은 쪽에 맞춰 자리를 잡고, 지금 탭만 보인다
        var ms = Vector2.Zero; foreach (var r in tabRows) { var s = r.GetCombinedMinimumSize(); ms = new Vector2(Math.Max(ms.X, s.X), Math.Max(ms.Y, s.Y)); }
        stack.CustomMinimumSize = ms;
        for (int i = 0; i < tabRows.Count; i++) { tabRows[i].Visible = i == curTab; tabRows[i].Position = Vector2.Zero; }
        for (int i = 0; i < tabBtns.Count; i++) tabBtns[i].SetPressedNoSignal(i == curTab);
        bottom.AddChild(Ui.Glass(dock, 10, 8));
        bottom.SetAnchorsAndOffsetsPreset(LayoutPreset.CenterBottom, LayoutPresetMode.Minsize, 12);
        bottom.GrowHorizontal = GrowDirection.Both; bottom.GrowVertical = GrowDirection.Begin;

        // ---- bottom-left: terrain line, bottom-right: zoom ----
        hover = Ui.L(Loc.T("hud.help"), 12, Ui.Ink);
        // 지형·도움말 줄은 아래 묶음 맨 위(자금 줄 위)에 둔다: 작은 화면에서도 독과 겹치지 않는다
        var hp = Ui.Glass(hover, 10, 6); hp.SizeFlagsHorizontal = SizeFlags.ShrinkCenter; hp.MouseFilter = MouseFilterEnum.Ignore;
        bottom.AddChild(hp); bottom.MoveChild(hp, 0);
        var zm = new VBoxContainer(); zm.AddThemeConstantOverride("separation", 4);
        foreach (var (txt, act) in new (string, Action)[] { ("+", () => OnZoom?.Invoke(1.5f)), ("−", () => OnZoom?.Invoke(1 / 1.5f)), ("⌂", () => OnHome?.Invoke()) })
        { var b = Ui.Btn(txt, act, false, 18); b.CustomMinimumSize = new Vector2(38, 38); zm.AddChild(b); }
        AddChild(zm); Corner(zm, LayoutPreset.BottomRight); zm.GrowHorizontal = GrowDirection.Begin; zm.GrowVertical = GrowDirection.Begin;

        // ---- toast + nation card ----
        toast = Ui.L("", 14, Ui.Ink); toast.HorizontalAlignment = HorizontalAlignment.Center;
        toast.AddThemeStyleboxOverride("normal", Ui.Box(new Color(.05f, .063f, .075f, .94f), Ui.Brass, 6, 14, 6));
        toast.Visible = false; AddChild(toast);
        toast.SetAnchorsAndOffsetsPreset(LayoutPreset.CenterTop); toast.OffsetTop = 64; toast.OffsetBottom = 64; toast.GrowHorizontal = GrowDirection.Both;
        card = new PanelContainer { MouseFilter = MouseFilterEnum.Ignore, Visible = false, CustomMinimumSize = new Vector2(250, 0) };
        cardBox = new VBoxContainer(); cardBox.AddThemeConstantOverride("separation", 4); card.AddChild(cardBox); AddChild(card);
        BuildProposals(); BuildFocusWindow(); BuildCtx(); BuildVictory(); BuildPeaceWindow();

        // ---- government reform window (hidden until [개혁]) ----
        var dimR = new ColorRect { Color = new Color(.02f, .027f, .035f, .55f) };
        dimR.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        var centerR = new CenterContainer(); centerR.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect); dimR.AddChild(centerR);
        var rp = Ui.Glass(null, 20, 16); rp.CustomMinimumSize = new Vector2(820, 0); centerR.AddChild(rp);
        reformBox = new VBoxContainer(); reformBox.AddThemeConstantOverride("separation", 10); rp.AddChild(reformBox);
        reformWin = dimR; reformWin.Visible = false; AddChild(reformWin); reformSig = "";

        foreach (var c in new Control[] { tl, left, right, bottom, zm }) c.MouseFilter = MouseFilterEnum.Ignore;
        SetTool(tool);
        if (W != null && W.Player >= 0) Refresh();
    }

    /// <summary>하단 바 도구 칸 넓이를 지금 버튼들에 맞춘다 (글꼴·가격 글씨가 나중에 넓어져 맨 끝 [철거]가 잘리던 것)</summary>
    void FitDock()
    {
        if (tabStack == null) return; var ms = Vector2.Zero;
        foreach (var r in tabRows) { if (!IsInstanceValid(r)) continue; var s = r.GetCombinedMinimumSize(); ms = new Vector2(Math.Max(ms.X, s.X), Math.Max(ms.Y, s.Y)); }
        if (ms.X > tabStack.CustomMinimumSize.X + .5f || ms.Y > tabStack.CustomMinimumSize.Y + .5f) tabStack.CustomMinimumSize = new Vector2(Math.Max(ms.X, tabStack.CustomMinimumSize.X), Math.Max(ms.Y, tabStack.CustomMinimumSize.Y));
    }
    public void SetTool(int m)
    {
        tool = m;
        if (m >= 0) { int t = TabOf(m); if (t >= 0 && t != curTab) SwitchTab(t); }   // 다른 탭의 도구를 고르면 그 탭으로
        // 고른 도구는 눌린 상태 + 살짝 위로 + 금색 테두리
        foreach (var (b, mode, _) in toolBtns)
        {
            bool on = mode >= 0 && mode == m; b.SetPressedNoSignal(on);
            b.Position = new Vector2(b.Position.X, 0); b.PivotOffset = b.Size / 2;
            if (on) b.AddThemeStyleboxOverride("pressed", Ui.Box(new Color(Ui.Brass, .22f), Ui.Brass, 8, 4, 6, 2)); else b.RemoveThemeStyleboxOverride("pressed");
            var tw = b.CreateTween(); tw.TweenProperty(b, "scale", on ? new Vector2(1.06f, 1.06f) : Vector2.One, .12f);
        }
    }

    // ---------- government reform window ----------
    public bool ReformOpen => reformWin != null && reformWin.Visible;
    /// <summary>화면을 가리는 큰 창이 열려 있나 (연구·중점·개혁·평화 협상·영토 반환·평화 제안): 열려 있는 동안 게임이 멈춘다</summary>
    public bool ModalOpen => (tutStep >= 0 && tutStep != 3 && TutNeedMoney() == 0) ||   /* 튜토리얼이 지시하는 동안은 그 행동을 할 때까지 멈춰 있다 (철도 단계는 공장·마을이 지어지고 길이 놓여야 하니 시간이 흐른다) */ TechOpen || FocusOpen || ReformOpen || PeaceOpen || CtxOpen /* 외교(나라 창)를 여는 동안도 멈춘다 */ || (retWin != null && IsInstanceValid(retWin)) || (offerWin != null && IsInstanceValid(offerWin));
    public void CloseReform() { if (reformWin != null) reformWin.Visible = false; }
    public void OpenReformDev() => OpenReform();
    void OpenReform() { if (W == null || W.Player < 0) return; reformSig = ""; BuildReform(); reformWin.Visible = true; Ui.PopPanel(reformWin); }
    void BuildReform()
    {
        var me = W.N[W.Player];
        string sig = string.Join("|", Enumerable.Range(0, 4).Select(g => W.ReformWhy(me, g))) + (me.Reform != null ? ((int)me.Reform.Prog).ToString() : "") + me.Gov;
        if (sig == reformSig) return; reformSig = sig;
        foreach (var c in reformBox.GetChildren()) { reformBox.RemoveChild(c); c.QueueFree(); }
        var head = new HBoxContainer(); head.AddThemeConstantOverride("separation", 12);
        head.AddChild(Ui.L(Loc.T("reform.title"), 24, Ui.Brass, Ui.Display));
        var sp = new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill }; head.AddChild(sp);
        head.AddChild(Ui.Btn(Loc.T("reform.close"), CloseReform));
        reformBox.AddChild(head);
        var hint = Ui.L(me.Reform != null
            ? Loc.T("reform.hint_going", Loc.T($"gov.{me.Reform.To}"), (int)me.Reform.Prog, World.ReformDays)
            : Loc.T("reform.hint", World.ReformCost(me), World.ReformDays, World.ReformCd, World.ReformPp), 13, Ui.Muted, null, true);
        hint.CustomMinimumSize = new Vector2(780, 0); reformBox.AddChild(hint);
        var row = new HBoxContainer(); row.AddThemeConstantOverride("separation", 8); reformBox.AddChild(row);
        for (int g = 0; g < 4; g++)
        {
            int gg = g; bool cur = me.Gov == g, going = me.Reform != null && me.Reform.To == g; string why = W.ReformWhy(me, g);
            var card = new PanelContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
            var border = cur ? Ui.Good : going ? Ui.Brass : Ui.Line;
            card.AddThemeStyleboxOverride("panel", Ui.Box(cur ? new Color(Ui.Good, .1f) : going ? new Color(Ui.Brass, .1f) : Ui.Panel2, border, 8, 10, 10));
            var v = new VBoxContainer(); v.AddThemeConstantOverride("separation", 4); card.AddChild(v);
            v.AddChild(Ui.L(Loc.T($"gov.{g}") + (cur ? Loc.T("reform.now") : ""), 17, Ui.Ink, Ui.Display));
            v.AddChild(Ui.L($"{Loc.T($"gov.tag.{g}")} · {Loc.T("reform.need_label")}{Loc.T($"reform.need.{g}")}", 11, Ui.Muted, null, true));
            v.AddChild(Ui.L(Loc.T($"gov.{g}.pro.0"), 12, Ui.Good, null, true));
            v.AddChild(Ui.L(Loc.T($"gov.{g}.con.0"), 12, Ui.Danger, null, true));
            if (going) { var m = Ui.Meter(Ui.Brass, 6); m.Value = me.Reform.Prog / World.ReformDays * 100; v.AddChild(m); }
            if (!cur && !going)
            {
                if (why != null) v.AddChild(Ui.L(why, 11, Ui.Muted, null, true));
                else v.AddChild(Ui.Btn(Loc.T("reform.go", Loc.T($"gov.{g}")), () =>
                {
                    var r = W.StartReform(me, gg);
                    Toast(r ?? Loc.T("reform.started", Loc.T($"gov.{gg}"), World.ReformDays));
                    if (r == null) Log(Loc.T("reform.log_start", Loc.T($"gov.{gg}")), false);
                    reformSig = ""; BuildReform(); Refresh();
                }, false, 12));
            }
            row.AddChild(card);
        }
    }

    public void SetSpeed(int s)
    {
        speed = s; int[] sv = { 0, 1, 2, 4 };
        for (int i = 0; i < speedBtns.Count; i++) speedBtns[i].SetPressedNoSignal(sv[i] == s);
        ShowPaused(s == 0);
    }
    // 일시정지 표시: 화면 가장자리에 얇은 금색 테두리 + 위쪽 가운데 작은 "일시정지" 띠 (화면은 가리지 않고 마우스도 통과)
    Panel pauseFrame; PanelContainer pausePill; Tween pauseTw;
    void ShowPaused(bool on)
    {
        if (pauseFrame == null || !IsInstanceValid(pauseFrame))
        {
            pauseFrame = new Panel { MouseFilter = MouseFilterEnum.Ignore }; pauseFrame.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
            var sb = new StyleBoxFlat { BgColor = new Color(0, 0, 0, 0), BorderColor = new Color(Ui.Brass, .85f) }; sb.SetBorderWidthAll(4); pauseFrame.AddThemeStyleboxOverride("panel", sb); AddChild(pauseFrame);
            pausePill = new PanelContainer { MouseFilter = MouseFilterEnum.Ignore }; pausePill.AddThemeStyleboxOverride("panel", Ui.Box(new Color(Ui.Brass, .92f), Ui.Brass, 12, 14, 3));
            pausePill.AddChild(Ui.L(Loc.T("hud.paused"), 13, new Color(.08f, .09f, .1f), Ui.Display)); AddChild(pausePill);
            pausePill.SetAnchorsAndOffsetsPreset(LayoutPreset.CenterTop); pausePill.OffsetTop = 6; pausePill.GrowHorizontal = GrowDirection.Both;
        }
        pauseFrame.Visible = pausePill.Visible = on; pauseTw?.Kill();
        if (on) { pauseFrame.Modulate = Colors.White; pauseTw = pauseFrame.CreateTween().SetLoops(); pauseTw.TweenProperty(pauseFrame, "modulate:a", .45f, .9f); pauseTw.TweenProperty(pauseFrame, "modulate:a", 1f, .9f); }   // 천천히 숨 쉬듯
    }

    /// <summary>자동 일시정지 때 화면이 한 번 하얗게 살짝 번쩍인다 (투명도 0.18 → 0, 0.45초). 마우스는 통과</summary>
    public void FlashScreen()
    {
        var r = new ColorRect { Color = new Color(1, 1, 1, .18f), MouseFilter = MouseFilterEnum.Ignore };
        r.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect); AddChild(r);
        var tw = r.CreateTween(); tw.TweenProperty(r, "color:a", 0f, .45f).SetEase(Tween.EaseType.Out); tw.TweenCallback(Callable.From(r.QueueFree));
    }
    public string LastToast = "";
    public void Toast(string s)
    {
        if (!string.IsNullOrEmpty(s)) LastToast = s;
        if (string.IsNullOrEmpty(s)) return;
        toast.Text = s; toast.Visible = true; toastUntil = Time.GetTicksMsec() + 2600;
    }

    Label LogLabel(string s, bool warn, bool fresh)
    {
        var l = Ui.L(s, 12, warn ? Ui.Danger : fresh ? Ui.Ink : Ui.Muted, null, true);
        l.CustomMinimumSize = new Vector2(220, 0); return l;
    }
    // 세계 소식은 따로 40줄까지 (기록 "세계" 분류)
    readonly List<(string text, bool warn, string cat)> worldLines = new();
    public void WorldLog(string s) { worldLines.Insert(0, ($"{W.DateText()} {s}", false, "world")); if (worldLines.Count > 40) worldLines.RemoveAt(worldLines.Count - 1); if (logCat == "world") RenderLog(); }
    public void Log(string s, bool warn)
    {
        logLines.Insert(0, ($"{W.DateText()} {s}", warn, CatOf(s))); if (logLines.Count > 60) logLines.RemoveAt(logLines.Count - 1);
        RenderLog();
    }
    public void ClearLog() { logLines.Clear(); RenderLog(); }

    public void SetHover(string s) => hover.Text = string.IsNullOrEmpty(s) ? Loc.T("hud.help") : s;

    float lastMoney = -1, lastTroops = -1, lastPp = -1;
    public override void _Process(double delta)
    {
        if (toast.Visible && Time.GetTicksMsec() > toastUntil) toast.Visible = false;
        CardTick(); TutorialTick(); TipsTick();
        if (hintMode >= 0 && toolHint != null && toolHint.Visible && Input.IsKeyPressed(Key.Shift) != hintShift) ShowHintFor(hintMode);   // Shift를 누르고 떼면 설명을 바꿔 보여 준다
        if (W == null || W.Player < 0) return;
        // 돈·병력 숫자는 목표값까지 부드럽게 굴러간다
        var n = W.N[W.Player]; float k = (float)Math.Min(1, delta * 12);
        shownMoney = shownMoney < 0 ? n.Money : shownMoney + (n.Money - shownMoney) * k;
        shownTroops = shownTroops < 0 ? n.Troops : shownTroops + (n.Troops - shownTroops) * k;
        // 크게 늘면 초록, 크게 줄면 빨강으로 잠깐 깜빡이며 살짝 튄다 (자금 20 또는 5%, 병력 5% 넘게 한 번에)
        if (lastMoney >= 0 && Math.Abs(n.Money - lastMoney) >= Math.Max(20, Math.Abs(lastMoney) * .05f)) Ui.Flash(money, n.Money > lastMoney, Ui.Brass);
        if (lastTroops >= 0 && Math.Abs(n.Troops - lastTroops) >= Math.Max(10, lastTroops * .05f)) Ui.Flash(ptroops, n.Troops > lastTroops, Ui.Ink);
        if (lastPp >= 0 && Math.Abs(n.Pp - lastPp) >= 5) Ui.Flash(ppurse, n.Pp > lastPp, Ui.Ink);
        lastMoney = n.Money; lastTroops = n.Troops; lastPp = n.Pp;
        money.Text = shownMoney.ToString("N0");
        ptroops.Text = $"{shownTroops:N0} / {n.CapT:N0}";
        meTroops.Text = ptroops.Text;
        meTroopBar.Value = Mathf.Lerp(meTroopBar.Value, Math.Min(100, n.Troops / Math.Max(1, n.CapT) * 100), k);
        meInfBar.Value = Mathf.Lerp(meInfBar.Value, n.Infamy, k);
        meStabBar.Value = Mathf.Lerp(meStabBar.Value, n.Stab, k);
        // 왼쪽 열 높이: 화면 높이 − 위쪽 − 아래 독 (독과 겹치지 않게)
        if (leftScroll != null) { var ms = leftScroll.GetCombinedMinimumSize(); var sz = new Vector2(284, ms.Y); if (leftScroll.Size != sz) leftScroll.Size = sz; }   // 내용만큼 (스크롤 없음)
        float wt = (float)widthSl.Value / 100; if (Math.Abs(wt - shownWidth) > .002f) { shownWidth += (wt - shownWidth) * k; widthPrev.QueueRedraw(); }
    }

    /// <summary>0.25초마다: 날짜, 내 나라, 진행 중인 공격, 순위.</summary>
    public void Refresh()
    {
        dateLbl.Text = W.DateText();
        if (W.Player < 0) return;
        var n = W.N[W.Player];
        meFlag.Texture = Ui.Flag(n.Info);
        meName.Text = n.Name;
        meChip.Text = n.Info.Small > 1.05f ? $"×{n.Info.Small:0.0}" : "";
        meInf.Text = $"{n.Infamy:0} / 100";
        int watchers = 0; // 경계 상태는 다음 단계에서 이식
        meAlert.Text = W.Day < World.Grace[W.Diff] ? Loc.T("hud.grace", Math.Ceiling(World.Grace[W.Diff] - W.Day)) : watchers > 0 ? Loc.T("hud.watchers", watchers) : "";
        meAlert.Visible = meAlert.Text.Length > 0;
        mePower.Text = $"{Ui.Stars(n.Pow)} ×{n.Pow:0.00}";
        meLand.Text = $"{n.Px / W.K:N0} ({n.Conn / W.K:N0})";
        // 안정도 "52 / 100 ↑" (목표로 오르는 중이면 ↑, 내리는 중이면 ↓), 25 미만은 빨강
        string arrow = n.StabT > n.Stab + 1 ? " ↑" : n.StabT < n.Stab - 1 ? " ↓" : "";
        meStab.Text = $"{n.Stab:0} / 100{arrow}";
        var sc = n.Stab < World.RevoltAt ? Ui.Danger : n.Stab < 45 ? new Color("#e0b35a") : Ui.Good;
        meStab.AddThemeColorOverride("font_color", sc);
        if (sc != stabCol) { stabCol = sc; meStabBar.AddThemeStyleboxOverride("fill", Ui.Box(sc, sc, 4, 0, 0, 0)); }
        meStabRow.TooltipText = StabTip(n);
        RefreshGoal(); RefreshForm(); FitDock();
        meInteg.Text = n.OccPx > 0 ? Loc.T("integ.val", (int)(W.IntegShare(n) * 100), n.OccPx / W.K) : "100%";
        meRes.Text = Loc.T("res.val", (int)n.Iron, (int)n.Fuel);
        { float th = W.Threat(n) * 100, lim = World.CounterAt * 100; bool coal = W.Coals.Exists(c => c.Against == W.Player);
          meThreat.Text = coal ? Loc.T("threat.val_coal", th.ToString("0.0"), lim.ToString("0")) : Loc.T("threat.val", th.ToString("0.0"), lim.ToString("0"));
          meThreat.AddThemeColorOverride("font_color", coal || th >= lim ? Ui.Danger : th >= lim * .7f ? Ui.Brass : Ui.Muted); }
        { int rc = W.RegCount(n), cap = W.AdminCap(n); meRegs.Text = Loc.T("regs.val", rc, cap, W.WholeCount(n), n.DevSum); meRegs.AddThemeColorOverride("font_color", rc > cap ? Ui.Danger : rc >= cap - 1 ? Ui.Brass : Ui.Ink); }
        // 식량: "창고 / 최대 · 하루 +n" (굶주리면 빨강, 줄고 있으면 호박색)
        meFood.Text = Loc.T("food.val", (int)n.Food, (int)n.FoodCap, (n.FoodNet >= 0 ? "+" : "") + n.FoodNet.ToString("0.0")); meFood.AddThemeColorOverride("font_color", n.Hungry ? Ui.Danger : n.FoodNet < 0 ? Ui.Brass : Ui.Ink);
        float er = W.EquipRatio(n); meEquip.Text = $"{(int)(er * 100)}% · {(int)n.Equip}"; meEquip.AddThemeColorOverride("font_color", er < .5f ? Ui.Danger : er < .85f ? Ui.Brass : Ui.Ink);
        if (equipLbl != null) equipLbl.Text = Loc.T("equip.weap", Loc.T("hud.equip"), World.WeaponName(n));   /* 시대·나라별 소총 이름 */
        pequip.Text = $"{(int)(er * 100)}%"; pequip.AddThemeColorOverride("font_color", er < .5f ? Ui.Danger : er < .85f ? Ui.Brass : Ui.Ink);
        pfood.Text = $"{(int)n.Food}" + (n.FoodImport > 0 ? " · " + Loc.T("food.importing", (n.FoodImport * World.FoodPrice).ToString("0.0")) : n.FoodNet < 0 ? " ▼" : ""); pfood.AddThemeColorOverride("font_color", n.Hungry ? Ui.Danger : n.FoodNet < 0 ? Ui.Brass : Ui.Ink);
        meGov.Text = n.Reform != null ? $"{Loc.T($"gov.{n.Gov}")} → {Loc.T($"gov.{n.Reform.To}")} {(int)n.Reform.Prog}/{World.ReformDays}" : Loc.T($"gov.{n.Gov}");
        meGovBar.Visible = n.Reform != null; if (n.Reform != null) Ui.Ease(meGovBar, n.Reform.Prog / World.ReformDays * 100);
        meB1.Text = $"{n.Fac}·{n.Town}·{n.Ports}";
        meB2.Text = $"{n.Fort}·{n.Outposts}";
        int rails = 0; foreach (var e in W.Edges) if (e.Rail && W.Owner[W.Nodes[e.A].P] == W.Player) rails++;
        int trains = 0; foreach (var v in W.Vehicles) if (v.O == W.Player) trains++;
        meRail.Text = $"{rails} · {trains}";
        // 가격은 물가·보유 수에 따라 바뀐다. 돈이 모자라면 가격을 빨갛게
        foreach (var (b, mode, _) in toolBtns)
        {
            // 모든 건물(0~19)과 값이 있는 도구(전함·기갑·개척단·공수부대·미사일). 예전엔 새 건물·유닛이 빠져 돈이 모자라도 빨개지지 않았다
            bool unit = mode is Overlay.WarshipMode or Overlay.ArmorMode or Overlay.SettleMode or Overlay.ParaMode or Overlay.MissileMode;
            if (mode < 0 || (mode >= 20 && !unit)) continue;
            int c = mode switch { Overlay.WarshipMode => W.WsCostOf(W.Player), Overlay.ArmorMode => W.ArmorCostOf(W.Player), Overlay.SettleMode => W.Priced(World.SettleCost), Overlay.ParaMode => W.Priced(World.ParaCost), Overlay.MissileMode => W.Priced(World.MissileCost), _ => W.CostOf((BType)mode) };
            var cl = costLbls[b]; int eq = mode == Overlay.WarshipMode ? World.WsEquip : mode == Overlay.ArmorMode ? World.ArmorEquip : mode == Overlay.MissileMode ? World.MissileEquip : 0; cl.Text = eq > 0 ? Loc.T("tool.cost_eq", c, eq) : c.ToString();
            // 돈이 모자라면 빨강, 기본 가격보다 올랐으면 호박색 (마우스를 올리면 지금 가격과 이유)
            int baseC = mode switch { Overlay.WarshipMode => World.WsCost, Overlay.ArmorMode => World.ArmorCost, Overlay.SettleMode => World.SettleCost, Overlay.ParaMode => World.ParaCost, Overlay.MissileMode => World.MissileCost, _ => World.BCost[mode] };
            // 건설 대기 중이면 가격 대신 "대기 n일"
            double cdl = mode < 20 ? W.BuildCdLeft(n, (BType)mode) : 0; if (cdl > 0) cl.Text = Loc.T("tool.cd_short", (int)Math.Ceiling(cdl));
            bool poor = n.Money < c || n.Equip < eq || cdl > 0; cl.AddThemeColorOverride("font_color", poor ? new Color("#ff6b5e") : c > baseC ? new Color("#e0b35a") : Ui.Muted); b.Modulate = new Color(1, 1, 1, poor ? .8f : 1);
            var key = mode switch { Overlay.WarshipMode => "warship", Overlay.ArmorMode => "armor", Overlay.SettleMode => "settle", Overlay.ParaMode => "para", Overlay.MissileMode => "missile", _ => World.BKey((BType)mode) };
            // 툴팁: 꼬리표 한 줄 + 지금 가격 (Shift를 누르고 있으면 긴 설명)
            string head = Input.IsKeyPressed(Key.Shift) ? Loc.T($"tool.{key}.tip") : Loc.T($"tool.{key}") + "   " + TagLine(key) + "\n" + Loc.T("hint.shift");
            b.TooltipText = "";   // 설명은 하단 띠로 (마우스를 올리면 미리 보기)
        }
        if (wsBadge != null) { int nb = W.WsQueue.Count(q => q.O == W.Player); int wh = W.WsCount(W.Player); wsBadge.Visible = wh > 0; wsBadge.Text = (nb > 0 ? Loc.T("ws.building", nb) + " · " : "") + $"{wh} / {W.WsCap(W.Player)}"; }
        // 연구가 있어야 짓는 건물(활주로·방공)은 연구 전엔 흐리게 잠근다
        foreach (var (tb, tm, _) in toolBtns) if (tm >= 0 && tm < 20 && World.TechFor((BType)tm) is string need) { bool ok = W.N[W.Player].Techs.Contains(need); tb.Disabled = !ok; tb.Modulate = new Color(1, 1, 1, ok ? 1 : .45f); }
        // 기갑 버튼: "전차" 연구 전에는 기병대 (이름·그림)
        foreach (var (tb, tm, _) in toolBtns) if (tm == Overlay.ArmorMode) { bool tk = W.N[W.Player].Mod.Tank; string nm = Loc.T(tk ? "tool.armor" : "tool.cav") + "\n "; if (tb.Text != nm) { tb.Text = nm; tb.Icon = Sprites.Big(tk ? "tank" : "horse", 3); } }
        // 공수부대·미사일: 연구 전엔 흐리게 잠근다
        foreach (var (tb, tm, _) in toolBtns) if (tm == Overlay.ParaMode || tm == Overlay.MissileMode) { bool ok = W.N[W.Player].Techs.Contains(tm == Overlay.ParaMode ? "air_para" : "air_rocket"); tb.Disabled = !ok; tb.Modulate = new Color(1, 1, 1, ok ? 1 : .45f); }
        if (tankLock != null) tankLock.Visible = !W.N[W.Player].Mod.Tank;
        if (arBadge != null) { int have = W.ArmorCount(W.Player); arBadge.Visible = have > 0; arBadge.Text = $"{have} / {W.ArmorCap(W.Player)}"; }
        RefreshPolitics(); RefreshUnlocks();
        if (ReformOpen) BuildReform();
        // 진행 중 목록 (내용이 바뀔 때만 다시 만든다)
        var q = new List<(string icon, string text)>();
        foreach (var b in W.Buildings)
            if (b.Prog < 1 && b.By == W.Player && W.Owner[b.P] == W.Player)
            { int d = World.BDays[(int)b.T]; q.Add(("clock", Loc.T("queue.build", Loc.T($"tool.{World.BKey(b.T)}"), (int)(b.Prog * d), d))); }
        if (n.Reform != null) q.Add(("crown", Loc.T("queue.reform", Loc.T($"gov.{n.Reform.To}"), (int)n.Reform.Prog, World.ReformDays)));
        foreach (var wq in W.WsQueue) if (wq.O == W.Player) { int d = Math.Max(1, World.WsDays + n.Mod.WsDays); q.Add(("clock", Loc.T("queue.ws", (int)(wq.Prog * d), d))); }
        foreach (var aq in W.ArmorQueue) if (aq.O == W.Player) q.Add(("clock", Loc.T("queue.ar", (int)(aq.Prog * World.ArmorDays), World.ArmorDays)));
        if (n.Focus != null) { var fc = World.FocusById(n.Focus); q.Add(("flagI", Loc.T("queue.focus", Loc.T($"focus.{fc.Id}"), (int)n.FProg, fc.Days))); }
        foreach (var op in W.SpyOps) if (op.O == W.Player) q.Add(("skull", Loc.T("queue.spy", Loc.T($"spy.{op.K}"), W.N[op.T].Short, (int)op.Prog, World.SpyDays[op.K])));
        string qs = string.Join("|", q.Select(x => x.text));
        if (qs != queueSig)
        {
            queueSig = qs;
            foreach (var c in meQueue.GetChildren()) { meQueue.RemoveChild(c); c.QueueFree(); }
            if (q.Count > 0) meQueue.AddChild(Ui.L(Loc.T("queue.title"), 11, Ui.Muted));
            foreach (var (ic, text) in q)
            {
                var h = new HBoxContainer(); h.AddThemeConstantOverride("separation", 5);
                h.AddChild(Ui.L(text, 12, Ui.Ink)); Ico(h, ic); meQueue.AddChild(h);
            }
        }
        if (W.TickN - incT >= 20 || n.Earned < incE) { incRate = (float)((n.Earned - incE) / Math.Max(1, W.TickN - incT) * 10); incE = n.Earned; incT = W.TickN; }
        income.Text = Loc.T("hud.income", incRate.ToString("0.0"));
        income.TooltipText = Loc.T("hud.income_tip", (int)Math.Round(W.EarlyTax * 100)); income.MouseFilter = MouseFilterEnum.Pass;

        foreach (var c in atkList.GetChildren()) { atkList.RemoveChild(c); c.QueueFree(); }
        bool any = false;
        foreach (var at in W.Attacks)
        {
            if (at.From != W.Player && at.To != W.Player) continue; any = true;
            bool ours = at.From == W.Player;
            var h = new HBoxContainer();
            var name = ours ? (at.To < 0 ? Loc.T("hud.empty_land") : W.N[at.To].Name) : W.N[at.From].Name;
            var l = Ui.L((ours ? "▲ " : "▼ ") + name, 13, ours ? new Color(.5f, .69f, 1f) : Ui.Danger); l.SizeFlagsHorizontal = SizeFlags.ExpandFill; h.AddChild(l);
            // 이 전선을 끄는 기갑 사단 수 (우리 쪽이든 상대 쪽이든)
            int nar = at.To >= 0 ? W.ArmorOn(at.From, at.To) : 0;
            if (nar > 0) h.AddChild(Ui.L(Loc.T("ar.count", nar), 11, ours ? new Color("#9fe0bb") : Ui.Danger));
            // 보급률: 우리 공격이면 우리 보급, 받는 공격이면 상대 보급 (낮으면 빨강)
            if (at.To >= 0 && at.Fp >= 0) { float sm = W.SupplyMul(at.From, at.Fp); var sl = Ui.L(Loc.T("hud.supply_short", (int)(sm * 100)), 11, sm >= .99f ? Ui.Muted : sm >= .7f ? Ui.Brass : Ui.Danger); sl.TooltipText = Loc.T("supply.tip"); sl.MouseFilter = MouseFilterEnum.Pass; h.AddChild(sl); }
            h.AddChild(Ui.L(at.Pool.ToString("N0"), 13, Ui.Ink, Ui.Mono));
            if (ours) { var a = at; var rb = Ui.Btn(Loc.T("hud.retreat"), () => { int i = W.Attacks.IndexOf(a); if (i >= 0) W.EndAttack(i); Refresh(); }, false, 11); h.AddChild(rb); }
            atkList.AddChild(h);
        }
        foreach (var s in W.Ships)
        {
            if (s.O != W.Player && s.To != W.Player) continue; if (s.To == W.Player && s.Aid) continue; any = true;
            bool ours = s.O == W.Player; var h = new HBoxContainer();
            string txt = ours ? Loc.T(s.Aid ? "fleet.aid" : "fleet.landing", s.To < 0 ? Loc.T("hud.empty_land") : W.N[s.To].Short) : Loc.T("fleet.enemy", W.N[s.O].Short);
            var l = Ui.L(txt, 13, ours ? new Color(.5f, .69f, 1f) : Ui.Danger); l.SizeFlagsHorizontal = SizeFlags.ExpandFill; h.AddChild(l);
            h.AddChild(Ui.L(((int)s.Pool).ToString("N0"), 13, Ui.Ink, Ui.Mono)); atkList.AddChild(h);
        }
        if (!any) atkList.AddChild(Ui.L(Loc.T("none"), 12, Ui.Muted));

        foreach (var c in rankList.GetChildren()) { rankList.RemoveChild(c); c.QueueFree(); }
        var top = W.N.Where(x => x.Alive).OrderByDescending(x => x.Px).ToList();
        int myRank = top.IndexOf(n) + 1;
        void RankRow(int i, Nation x)
        {
            var h = new HBoxContainer(); h.AddThemeConstantOverride("separation", 6);
            bool me = x.Id == W.Player; var col = me ? Ui.Brass : Ui.Ink;
            h.AddChild(Ui.L($"{i}.", 12, col, Ui.Mono));
            h.AddChild(Ui.FlagRect(x.Info, 11));
            var l = Ui.L(x.Name, 12, col); l.SizeFlagsHorizontal = SizeFlags.ExpandFill; l.ClipText = true; h.AddChild(l);
            h.AddChild(Ui.L((x.Px / W.K).ToString("N0"), 12, col, Ui.Mono));
            rankList.AddChild(h);
        }
        for (int i = 0; i < Math.Min(5, top.Count); i++) RankRow(i + 1, top[i]);   // 오른쪽 칸에 외교가 들어와 5위까지만
        if (myRank > 8) RankRow(myRank, n);
    }

    // 카드는 한 나라 위에 0.15초 머물러야 뜬다 (지도를 훑을 때 번쩍이지 않게). Shift를 누르면 자세히
    int cardWho = -2; double cardSince; Vector2 cardMouse; bool cardFull; int cardP = -1, cardReg = -1;
    /// <summary>카드 아래 "이 지역" 칸: 지역 이름·특성, 불만 n / 100, 통합(우리 땅), 개발, 장악 (지도에 숫자를 띄우는 대신)</summary>
    void RegionBlock()
    {
        int rg = W.RegionAt(cardP); cardReg = rg; if (rg < 0) return;
        cardBox.AddChild(new HSeparator());
        string tr = W.TraitName(rg); cardBox.AddChild(Ui.L(W.RegionName(rg) + (tr != null ? "  (" + tr + ")" : ""), 14, Ui.Brass, Ui.Display));
        void Row(string k, string v, Color? col = null) { var (r, val) = Ui.Row(k, col); val.Text = v; cardBox.AddChild(r); }
        int o = W.RegCtrl[rg];
        if (o >= 0 && W.RegUnrest != null) { float u = W.RegUnrest[rg]; Row(Loc.T("card.r_unrest"), $"{(int)u} / 100", u >= 90 ? Ui.Danger : u >= 60 ? new Color(1f, .65f, .3f) : u >= 25 ? Ui.Brass : Ui.Good);
            /* 왜 오르는지 한 줄: 흔들림(위기) */ if (W.N[o].Shock >= 1 && !W.IsCore(o, W.Home[W.Regions[rg].C])) Row(Loc.T("card.r_shock"), Loc.T("card.r_shock_v", (int)W.N[o].Shock), Ui.Danger); }
        if (o == W.Player) { var ig = W.RegIntegText(rg, o); if (ig != null) Row(Loc.T("card.r_integ"), ig); }
        if (o >= 0 && W.SupplyMul(o, cardP) < .999f) { float sm = W.SupplyMul(o, cardP); Row(Loc.T("card.r_supply"), $"{(int)(sm * 100)}%", sm >= .7f ? Ui.Brass : Ui.Danger); }
        if (W.RegDev != null) Row(Loc.T("card.r_dev"), W.RegDev[rg] >= 5 ? "5 / 5" : Loc.T("card.r_dev_val", W.RegDev[rg], W.DevNext(rg)));
        if (o >= 0 && W.RegWhole != null && W.RegWhole[rg] != 0) Row(Loc.T("card.r_ctrl"), Loc.T(W.RegWhole[rg] == 1 ? "reg.whole" : "reg.split"), W.RegWhole[rg] == 1 ? Ui.Good : Ui.Brass);
    }
    public bool DevFullCard;   // 개발용: Shift 없이 전체 카드
    public void ShowCardNow(int a, Vector2 pos) { cardWho = a; cardSince = 0; cardMouse = pos; RenderCard(a, pos); }
    /// <summary>마우스를 올린 나라의 카드. 화면 밖으로 나가지 않게 위치를 잡는다.</summary>
    public void ShowCard(int a, Vector2 mouse, int p = -1)
    {
        if (a < 0 || W.Player < 0) { HideCard(); return; }
        cardMouse = mouse; cardP = p;
        int rg = W.RegionAt(p); if (a == cardWho && card.Visible && rg != cardReg) { RenderCard(a, mouse); return; }   // 같은 나라 안에서 지역이 바뀌면 지역 칸만 새로
        if (a != cardWho) { cardWho = a; cardSince = Time.GetTicksMsec(); card.Visible = false; return; }
        if (Time.GetTicksMsec() - cardSince < 150) return;
        RenderCard(a, mouse);
    }
    void CardTick()
    {
        bool full = Input.IsKeyPressed(Key.Shift);
        if (cardWho >= 0 && ((!card.Visible && Time.GetTicksMsec() - cardSince >= 150) || (card.Visible && full != cardFull))) RenderCard(cardWho, cardMouse);
    }
    void RenderCard(int a, Vector2 mouse)
    {
        foreach (var c in cardBox.GetChildren()) { cardBox.RemoveChild(c); c.QueueFree(); }
        var n = W.N[a]; var me = W.N[W.Player]; bool mine = a == W.Player; cardFull = Input.IsKeyPressed(Key.Shift) || DevFullCard;
        var head = new HBoxContainer(); head.AddThemeConstantOverride("separation", 8);
        head.AddChild(Ui.FlagRect(n.Info, 16)); head.AddChild(Ui.L(n.Name, 16, Ui.Ink, Ui.Display)); cardBox.AddChild(head);
        if (!cardFull) { CompactCard(n, me, mine); RegionBlock(); PlaceCard(mouse); return; }
        var tags = new HFlowContainer(); tags.AddThemeConstantOverride("h_separation", 4);
        void Tag(string t, Color c) { var l = Ui.L(t, 11, c); l.AddThemeStyleboxOverride("normal", Ui.Box(new Color(c, .12f), c, 4, 6, 1)); tags.AddChild(l); }
        bool atk = W.Attacks.Exists(x => x.From == a && x.To == W.Player), def = W.Attacks.Exists(x => x.From == W.Player && x.To == a);
        if (mine) Tag(Loc.T("card.mine"), Ui.Brass);
        if (atk) Tag(Loc.T("card.attacking_us"), Ui.Danger); else if (def) Tag(Loc.T("card.we_attack"), Ui.Danger);
        else if (!mine && W.NB[W.Player].ContainsKey(a)) Tag(Loc.T("card.border"), Ui.Muted);
        if (n.Infamy >= 10) Tag(Loc.T("card.infamy", n.Infamy.ToString("0")), Ui.Danger);
        if (n.Overlord >= 0) Tag(Loc.T("card.prot", W.N[n.Overlord].Short), Ui.Brass);
        if (n.Id != W.Player && W.WarOf(W.Player, n.Id) != null) Tag(Loc.T("card.warscore", W.WarScore(W.Player, n.Id).score.ToString("+0;-0;0")), Ui.Danger);
        if (!mine && W.Allied(a, W.Player)) Tag(Loc.T("card.ally", (int)Math.Ceiling(W.AllyLeft(a, W.Player)), World.AllyDays), Ui.Good);
        if (!mine && W.SameCoal(a, W.Player)) Tag(Loc.T("card.coal"), Ui.Good);
        else if (!mine && W.NapActive(a, W.Player)) Tag(Loc.T("card.nap", (int)Math.Ceiling(W.NapLeft(a, W.Player))), Ui.Good);
        if (n.Alert == W.Player) Tag(Loc.T("card.alert_us"), Ui.Danger); else if (n.Alert >= 0 && !mine) Tag(Loc.T("card.alert", W.N[n.Alert].Short), Ui.Muted);
        if (n.TraitorUntil > W.Day) Tag(Loc.T("card.traitor"), Ui.Danger);
        if (!mine && n.Plot != null && n.Plot.T == W.Player) Tag(Loc.T("card.plot"), Ui.Danger);
        if (tags.GetChildCount() > 0) cardBox.AddChild(tags);
        void Row(string k, string v, Color? col = null) { var (r, val) = Ui.Row(k, col); val.Text = v; cardBox.AddChild(r); }
        Row(Loc.T("card.troops"), $"{n.Troops:N0} / {n.CapT:N0}");
        if (!mine)
        {
            float ratio = n.Troops / Math.Max(1, me.Troops);
            Row(Loc.T("card.vs"), Loc.T("card.vs_val", ratio.ToString("0.0")), ratio > 1.2f ? Ui.Danger : ratio < .8f ? Ui.Good : Ui.Ink);
            float r = W.RelOf(a, W.Player); int ri = r > 40 ? 0 : r > 10 ? 1 : r > -10 ? 2 : r > -40 ? 3 : 4;
            Row(Loc.T("card.rel"), $"{Loc.T($"rel.{ri}")} {r:+0;-0;0} / 100", r > 10 ? Ui.Good : r > -10 ? Ui.Ink : Ui.Danger);
            // 관계 내역: 왜 이 관계가 됐는지, 영향이 큰 이유부터
            var lines = W.RelLines(a);
            if (lines.Count > 0)
            {
                var book = new VBoxContainer(); book.AddThemeConstantOverride("separation", 0);
                foreach (var (why, v) in lines)
                {
                    var h = new HBoxContainer(); var l = Ui.L("  " + Loc.T(why), 11, v > 0 ? new Color("#9fe0bb") : new Color("#ff9d93")); l.SizeFlagsHorizontal = SizeFlags.ExpandFill; h.AddChild(l);
                    h.AddChild(Ui.L($"{v:+0;-0;0}", 11, v > 0 ? new Color("#9fe0bb") : new Color("#ff9d93"), Ui.Mono)); book.AddChild(h);
                }
                cardBox.AddChild(book);
            }
            // 정보 수집에 성공한 나라는 내부 정보가 보인다
            if (W.HasIntel(W.Player, a))
            {
                cardBox.AddChild(Ui.L(Loc.T("card.intel", (int)Math.Ceiling(me.Intel[a] - W.Day)), 11, new Color("#d7c4ff")));
                Row(Loc.T("card.i_money"), n.Money.ToString("N0"));
                Row(Loc.T("card.i_rival"), n.Rival >= 0 ? W.N[n.Rival].Short : Loc.T("none"));
                var al = W.N.Where(x => x.Alive && x.Id != a && W.Allied(a, x.Id)).Select(x => x.Short).ToList();
                Row(Loc.T("card.i_allies"), al.Count > 0 ? string.Join(", ", al) : Loc.T("none"));
                Row(Loc.T("card.i_alert"), n.Alert >= 0 ? W.N[n.Alert].Short : Loc.T("none"));
                if (n.Plot != null) Row(Loc.T("card.i_plot"), W.N[n.Plot.T].Short, Ui.Danger);
            }
        }
        Row(Loc.T("hud.power"), Ui.Stars(n.Pow), Ui.Brass);
        if (n.Id != W.Player) Row(Loc.T("card.style"), Loc.T($"pers.{n.Pers}") + " · " + Loc.T($"ai.style.{n.Gov}"), n.Pers is 0 or 3 || n.Gov == 1 ? Ui.Danger : n.Pers == 1 || n.Gov == 3 ? Ui.Good : Ui.Ink);
        Row(Loc.T($"gauge.{n.Gov}"), $"{n.G:0} / 100", n.G < 30 ? Ui.Danger : n.G > 70 ? Ui.Good : Ui.Ink);
        Row(Loc.T("hud.stab"), $"{n.Stab:0} / 100", n.Stab < World.RevoltAt ? Ui.Danger : n.Stab > 60 ? Ui.Good : Ui.Ink);
        if (n.OccPx > 0) Row(Loc.T("hud.integ"), Loc.T("integ.val", (int)(W.IntegShare(n) * 100), n.OccPx / W.K));
        Row(Loc.T("card.land"), Loc.T("cells", (n.Px / W.K).ToString("N0")));
        if (n.Coal != null) Row(Loc.T("card.coal_name"), n.Coal.Name);
        var desc = Ui.L($"{Loc.T($"gov.{n.Gov}")}: {Loc.T($"gov.{n.Gov}.pro.0")} / {Loc.T($"gov.{n.Gov}.con.0")}", 11, Ui.Muted, null, true);
        desc.CustomMinimumSize = new Vector2(226, 0); cardBox.AddChild(desc);
        RegionBlock(); PlaceCard(mouse);
    }
    void PlaceCard(Vector2 mouse)
    {
        card.Visible = true; card.ResetSize();
        var vs = GetViewportRect().Size; var sz = card.Size;
        var p = mouse + new Vector2(26, 26);
        if (p.X + sz.X > vs.X - 8) p.X = mouse.X - sz.X - 26;
        if (p.Y + sz.Y > vs.Y - 8) p.Y = mouse.Y - sz.Y - 26;
        card.Position = new Vector2(Math.Max(8, p.X), Math.Max(8, p.Y));
    }
    public void HideCard() { card.Visible = false; cardWho = -2; }
}
