using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// HUD의 외교·정치 부분: 정치력·체제 게이지 줄, 물가, 외교 패널(연합·동맹·불가침·답 기다림),
/// AI 제안 카드(핀·수락·거절 애니메이션), 오른쪽 클릭 메뉴, 기록 분류·접기, 간단한 나라 카드.
/// </summary>
public partial class Hud
{
    public Action<int, int> OnAttackAt;     // (대상 나라, 누른 픽셀) → Main이 방향 공격으로 처리
    public Action<int> OnPin;               // 나라 위치로 카메라 이동
    public Action<float> OnWidth;           // 전선 폭이 바뀜
    public float Width => widthSl == null ? 1 : (float)widthSl.Value / 100f;

    Label priceLbl, ppurse, widthVal, meGaugeL, meGauge, mePP;
    HSlider widthSl;
    ProgressBar meGaugeBar;
    HBoxContainer meGaugeRow;
    readonly Dictionary<Button, Label> costLbls = new();
    VBoxContainer diploBox, propsBox; string diploSig = "", propSig = ""; ScrollContainer diploScroll;
    PanelContainer ctx; VBoxContainer ctxBox; ScrollContainer ctxScroll;
    const float CtxW = 330;
    public bool ForceRegionAttack;   // 나라 창의 [지역만 공격]: 다음 공격 한 번은 그 지역만
    static readonly Dictionary<string, bool> ctxSecOpen = new();
    static readonly Dictionary<string, string> SecIcon = new() { ["war"] = "swords", ["treaty"] = "shield", ["press"] = "ban", ["support"] = "hand", ["econ"] = "merchant", ["peace"] = "shake", ["spy"] = "eye" };   // 나라 창 묶음별 펼침 상태 (기억)
    string logCat = "all"; bool logFolded; Control logScroll; readonly List<Button> logBtns = new(); Label logArrow;

    static string WidthWord(float w) => Loc.T(w < .35f ? "width.narrow" : w < .7f ? "width.mid" : "width.wide");

    // ---------- politics rows (gauge, political power) ----------
    VBoxContainer warBox; string warSig = ""; HBoxContainer occRow; Label occL;
    void RenderWarScores()
    {
        var wars = W.Wars.Values.Where(w => w.A == W.Player || w.B == W.Player).Select(w => w.A == W.Player ? w.B : w.A).Where(t => t >= 0 && W.N[t].Alive).ToList();
        var scores = wars.Select(t => (t, s: W.WarScore(W.Player, t).score)).ToList();
        string sig = string.Join(",", scores.Select(x => $"{x.t}:{x.s}")); if (sig == warSig) return; warSig = sig;
        foreach (var c in warBox.GetChildren()) { warBox.RemoveChild(c); c.QueueFree(); }
        if (scores.Count == 0) return;
        var hd = new HBoxContainer(); hd.AddThemeConstantOverride("separation", 6); Ico(hd, "swords"); var hl = Ui.L(Loc.T("hud.warscore"), 14, Ui.Muted); hl.TooltipText = Loc.T("ctx.warscore_tip"); hl.MouseFilter = MouseFilterEnum.Pass; hd.AddChild(hl); warBox.AddChild(hd);
        foreach (var (t, s) in scores)
        {
            int tt = t; var b = Ui.Btn($"{W.N[t].Short}   {s:+0;-0;0} / 100", () => OpenPeace(tt), false, 13); b.Alignment = HorizontalAlignment.Left; b.TooltipText = Loc.T("hud.warscore_click");
            b.AddThemeColorOverride("font_color", s >= 0 ? Ui.Good : Ui.Danger); warBox.AddChild(b);
        }
    }
    HBoxContainer crisisRow, mobRow; Label crisisL, mobL; Button crisisBtn, mobBtn;
    void BuildPolitics(VBoxContainer me)
    {
        meGaugeRow = new HBoxContainer(); meGaugeRow.AddThemeConstantOverride("separation", 6); meGaugeRow.MouseFilter = MouseFilterEnum.Pass;
        meGaugeL = Ui.L("", 13, Ui.Muted); meGaugeL.SizeFlagsHorizontal = SizeFlags.ExpandFill; meGaugeRow.AddChild(meGaugeL);
        meGauge = Ui.L("", 13, Ui.Ink, Ui.Mono); meGaugeRow.AddChild(meGauge); Ico(meGaugeRow, "star"); me.AddChild(meGaugeRow);
        meGaugeBar = Ui.Meter(Ui.Brass, 5); me.AddChild(meGaugeBar);
        var (r, v) = Ui.Row(Loc.T("hud.pp")); Ico(r, "hand"); r.TooltipText = Loc.T("pp.tip"); r.MouseFilter = MouseFilterEnum.Pass; me.AddChild(r); mePP = v;
        // 점령 주둔: 통합 안 된 남의 본토 때문에 날마다 빠지는 병력 (있을 때만)
        occRow = new HBoxContainer(); occRow.AddThemeConstantOverride("separation", 6); Ico(occRow, "fort");
        var ocl = Ui.L(Loc.T("occ.row"), 14, Ui.Muted); ocl.SizeFlagsHorizontal = SizeFlags.ExpandFill; occRow.AddChild(ocl);
        occL = Ui.L("", 14, Ui.Danger, Ui.Mono); occRow.AddChild(occL); occRow.TooltipText = Loc.T("occ.tip"); occRow.MouseFilter = MouseFilterEnum.Pass; me.AddChild(occRow);
        // 전쟁 점수: 전쟁 중일 때만, 상대마다 한 줄 "북한 +12 / 100" (누르면 평화 협상 창)
        warBox = new VBoxContainer(); warBox.AddThemeConstantOverride("separation", 2); me.AddChild(warBox);
        // 혁명 위기: 안정도가 바닥이면 빨간 줄 "혁명 위기 12 / 30일" + [진압]
        crisisRow = new HBoxContainer(); crisisRow.AddThemeConstantOverride("separation", 6); Ico(crisisRow, "skull");
        crisisL = Ui.L("", 14, Ui.Danger); crisisL.SizeFlagsHorizontal = SizeFlags.ExpandFill; crisisRow.AddChild(crisisL);
        crisisBtn = Ui.Btn(Loc.T("crisis.suppress_btn", World.SuppressPp), () => { var n = W.N[W.Player]; if (W.SuppressWhy(n) is string why) Toast(why); else { W.Suppress(n); Refresh(); } }, false, 11); crisisRow.AddChild(crisisBtn);
        crisisRow.MouseFilter = MouseFilterEnum.Pass; crisisRow.TooltipText = Loc.T("crisis.tip", World.CrisisStab, World.CrisisDays, World.SuppressPp); me.AddChild(crisisRow);
        // 총동원: "총동원 · 꺼짐" / "총동원 · 64일 남음" + [총동원]
        mobRow = new HBoxContainer(); mobRow.AddThemeConstantOverride("separation", 6); Ico(mobRow, "troop");
        var ml = Ui.L(Loc.T("mob.row"), 14, Ui.Muted); ml.SizeFlagsHorizontal = SizeFlags.ExpandFill; mobRow.AddChild(ml);
        mobL = Ui.L("", 14, Ui.Ink); mobRow.AddChild(mobL);
        mobBtn = Ui.Btn(Loc.T("mob.btn", World.MobPp), () => { var n = W.N[W.Player]; if (W.MobWhy(n) is string why) Toast(why); else { W.Mobilize(n); Refresh(); } }, false, 11); mobRow.AddChild(mobBtn);
        mobRow.MouseFilter = MouseFilterEnum.Pass; mobRow.TooltipText = Loc.T("mob.tip", World.MobPp, World.MobDays); me.AddChild(mobRow);
        BuildFocusRow(me); BuildTechRow(me);
    }
    void RefreshPolitics()
    {
        var n = W.N[W.Player];
        meGaugeL.Text = Loc.T($"gauge.{n.Gov}"); meGauge.Text = $"{n.G:0} / 100"; Ui.Ease(meGaugeBar, n.G);
        meGauge.AddThemeColorOverride("font_color", n.G < 30 ? Ui.Danger : n.G > 70 ? Ui.Good : Ui.Ink);
        meGaugeRow.TooltipText = Loc.T($"gauge.{n.Gov}.rule") + "\n" + Loc.T($"gauge.{n.Gov}.deep") + (n.Gov == 3 ? "\n" + Loc.T("gauge.next_elect", (int)Math.Ceiling(n.NextElect - W.Day)) + "\n" + Loc.T("gauge.weary", (int)n.Weary) : "") + (n.Gov == 0 && n.NextSucc > 0 ? "\n" + Loc.T("gauge.next_succ", (int)Math.Ceiling((n.NextSucc - W.Day) / 365)) : "");
        mePP.Text = $"{(int)n.Pp} / {World.PpMax} (+{W.PpRate(n):0.0}/{Loc.T("unit.day")})"; ppurse.Text = ((int)n.Pp).ToString();
        RenderWarScores();
        occRow.Visible = n.OccDrain > .05f; if (occRow.Visible) occL.Text = Loc.T("occ.val", n.OccDrain.ToString("0.0"));
        crisisRow.Visible = n.Crisis > 0; if (n.Crisis > 0) { crisisL.Text = Loc.T("crisis.row", n.Crisis, World.CrisisDays); crisisBtn.Disabled = W.SuppressWhy(n) != null; }
        bool mob = n.MobUntil > W.Day;
        mobRow.Visible = mob || W.Attacks.Exists(x => x.To == W.Player || (x.From == W.Player && x.To >= 0));   /* 총동원은 전쟁 중일 때만 보인다 */ mobL.Text = mob ? Loc.T("mob.left", (int)Math.Ceiling(n.MobUntil - W.Day)) : Loc.T("mob.off"); mobL.AddThemeColorOverride("font_color", mob ? Ui.Brass : Ui.Muted); mobBtn.Visible = !mob; mobBtn.Disabled = W.MobWhy(n) != null;
        if (n.ChaosUntil > W.Day) mobL.Text += " · " + Loc.T("chaos.tag", (int)Math.Ceiling(n.ChaosUntil - W.Day));
        priceLbl.Text = Loc.T("price.label", W.PriceIdx.ToString("0.00"));
        priceLbl.AddThemeColorOverride("font_color", W.PriceIdx > 1.03f ? new Color("#ff9d93") : W.PriceIdx < .97f ? new Color("#9fe0bb") : Ui.Muted);
        RenderDiplo(); RenderProposals(); RefreshFocusRow(); RefreshTechRow();
    }

    // ---------- diplomacy panel ----------
    Control BuildDiploPanel()
    {
        var v = new VBoxContainer(); v.AddThemeConstantOverride("separation", 4);
        v.AddChild(Ui.H(Loc.T("dip.title")));
        // 조약이 많아지면 패널이 화면 밖으로 삐져나오지 않게 최대 높이까지만 늘고 그다음은 스크롤된다
        diploScroll = new ScrollContainer { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, CustomMinimumSize = new Vector2(246, 20) }; v.AddChild(diploScroll);
        diploBox = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill }; diploBox.AddThemeConstantOverride("separation", 3); diploScroll.AddChild(diploBox);
        diploSig = ""; return v;
    }
    void RenderDiplo()
    {
        var me = W.N[W.Player];
        var allies = W.N.Where(x => x.Alive && x.Id != W.Player && W.Allied(W.Player, x.Id)).ToList();
        var naps = W.N.Where(x => x.Alive && x.Id != W.Player && W.NapActive(W.Player, x.Id) && !W.Allied(W.Player, x.Id) && !W.SameCoal(W.Player, x.Id)).ToList();
        string sig = (me.Coal?.Name ?? "") + (me.Coal?.Members.Count ?? 0) + "|" + string.Join(",", allies.Select(x => x.Id + ":" + (int)W.AllyLeft(W.Player, x.Id)))
            + "|" + string.Join(",", naps.Select(x => x.Id + ":" + (int)W.NapLeft(W.Player, x.Id))) + "|" + string.Join(",", W.Asks.Select(a => a.T + a.Label + (int)(W.Day - a.From))) + "|" + W.N.Count(x => x.Alive && x.Overlord == W.Player) + me.Overlord;
        if (sig == diploSig) return; diploSig = sig;
        foreach (var c in diploBox.GetChildren()) { diploBox.RemoveChild(c); c.QueueFree(); }
        HBoxContainer Line(Nation x, string text, Color col)
        {
            var h = new HBoxContainer(); h.AddThemeConstantOverride("separation", 5);
            if (x != null) h.AddChild(Ui.FlagRect(x.Info, 11));
            var l = Ui.L(text, 12, col); l.SizeFlagsHorizontal = SizeFlags.ExpandFill; l.ClipText = true; h.AddChild(l); diploBox.AddChild(h); return h;
        }
        if (me.Coal != null)
        {
            var h = Line(null, $"{me.Coal.Name} · {Loc.T("dip.members", me.Coal.Members.Count)}", Ui.Ink);
            h.AddChild(Ui.Btn(Loc.T("dip.leave"), () => { var c = me.Coal; W.LeaveCoal(W.Player); Toast(Loc.T("dip.left", c.Name)); diploSig = ""; }, false, 10));
            // 연합 회원 국기 (우리 빼고), 마우스를 올리면 나라 이름
            var flags = new HFlowContainer(); flags.AddThemeConstantOverride("h_separation", 4); flags.AddThemeConstantOverride("v_separation", 3);
            foreach (int m in me.Coal.Members) { if (m == W.Player) continue; var f = Ui.FlagRect(W.N[m].Info, 12); f.TooltipText = W.N[m].Name; f.MouseFilter = MouseFilterEnum.Pass; flags.AddChild(f); }
            diploBox.AddChild(flags);
        }
        foreach (var x in allies)
        {
            int left = (int)Math.Ceiling(W.AllyLeft(W.Player, x.Id)); var id = x.Id;
            var h = Line(x, Loc.T("dip.ally_line", x.Short, left, World.AllyDays) + (W.Mil(W.Player, x.Id) ? " · " + Loc.T("mil.tag") : ""), left < 30 ? new Color("#ff9d93") : Ui.Ink);
            if (left < 30)
            {
                h.AddChild(Ui.Btn(Loc.T("dip.renew"), () =>
                {
                    if (W.RelOf(id, W.Player) < -10) Toast(Loc.T("dip.renew_no", W.N[id].Short));
                    else { W.SetAlly(W.Player, id); W.AddRel(id, W.Player, 8, "relw.renew"); W.Proposals.RemoveAll(p => p.From == id && p.Kind == "renew"); Toast(Loc.T("dip.renewed", W.N[id].Short)); }
                    diploSig = "";
                }, false, 10));
                h.AddChild(Ui.Btn(Loc.T("dip.drop"), () => { W.EndAlly(W.Player, id); W.N[id].PropCd = W.Day + 45; W.Proposals.RemoveAll(p => p.From == id); W.AddRel(id, W.Player, -5, "relw.ally_end"); Toast(Loc.T("dip.dropped", W.N[id].Short)); diploSig = ""; }, false, 10));
            }
        }
        foreach (var x in naps) Line(x, Loc.T("dip.nap_line", x.Short, (int)Math.Ceiling(W.NapLeft(W.Player, x.Id))), Ui.Ink);
        foreach (var a in W.Asks) Line(W.N[a.T], Loc.T("dip.wait", W.N[a.T].Short, a.Label, Math.Min(a.D, (int)(W.Day - a.From)), a.D), Ui.Muted);
        foreach (var x in W.N.Where(x => x.Alive && x.Overlord == W.Player)) Line(x, Loc.T("dip.prot_line", x.Short), Ui.Brass);
        if (me.Overlord >= 0) Line(W.N[me.Overlord], Loc.T("card.prot", W.N[me.Overlord].Short), Ui.Brass);
        if (me.Coal == null && allies.Count == 0 && naps.Count == 0 && W.Asks.Count == 0) diploBox.AddChild(Ui.L(Loc.T("dip.none"), 12, Ui.Muted, null, true));
        // 내용 높이만큼 늘고 150px부터 스크롤 (줄바꿈된 글도 잘리지 않게 다음 프레임에 실제 높이를 잰다)
        Callable.From(() => diploScroll.CustomMinimumSize = new Vector2(246, Math.Min(150, diploBox.GetCombinedMinimumSize().Y))).CallDeferred();
    }

    // ---------- AI proposals (cards with a pin, accept / decline with a small bounce) ----------
    void BuildProposals()
    {
        propsBox = new VBoxContainer { CustomMinimumSize = new Vector2(320, 0) }; propsBox.AddThemeConstantOverride("separation", 6);
        AddChild(propsBox); propsBox.SetAnchorsAndOffsetsPreset(LayoutPreset.TopRight); propsBox.OffsetLeft = -600; propsBox.OffsetRight = -272; propsBox.OffsetTop = 64;
        propsBox.MouseFilter = MouseFilterEnum.Ignore; propSig = "";
    }
    void RenderProposals()
    {
        if (propsBox.GetChildren().Any(c => c.HasMeta("leaving"))) return;   // 나가는 카드가 애니메이션을 끝낼 때까지
        string sig = string.Join("|", W.Proposals.Select(p => p.From + p.Kind));
        if (sig != propSig)
        {
            propSig = sig;
            foreach (var c in propsBox.GetChildren()) { propsBox.RemoveChild(c); c.QueueFree(); }
            foreach (var p in W.Proposals.ToList())
            {
                var n = W.N[p.From]; var pp = p;
                var h = new HBoxContainer(); h.AddThemeConstantOverride("separation", 8);
                var pin = Ui.Btn("", () => OnPin?.Invoke(pp.From), false, 10); pin.Icon = Sprites.Big("pin", 2); pin.TooltipText = Loc.T("prop.pin"); pin.SizeFlagsVertical = SizeFlags.ShrinkCenter; h.AddChild(pin);
                h.AddChild(Ui.FlagRect(n.Info, 14));
                var tv = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill }; tv.AddThemeConstantOverride("separation", 1);
                tv.AddChild(Ui.L(p.Text ?? Loc.T($"prop.text.{p.Kind}", n.Name, World.AllyDays), 12, Ui.Ink, null, true));
                var info = Ui.L("", 11, Ui.Muted, null, true); info.Name = "info"; tv.AddChild(info); h.AddChild(tv);
                var acts = new VBoxContainer(); acts.AddThemeConstantOverride("separation", 4);
                var glass = Ui.Glass(h, 10, 8); glass.SetMeta("key", p.From + p.Kind);
                acts.AddChild(Ui.Btn(Loc.T("prop.accept"), () => Answer(glass, pp, true), false, 11));
                acts.AddChild(Ui.Btn(Loc.T("prop.decline"), () => Answer(glass, pp, false), false, 11));
                h.AddChild(acts); propsBox.AddChild(glass);
            }
        }
        foreach (var c in propsBox.GetChildren())
        {
            if (c is not Control g || !g.HasMeta("key")) continue;
            var p = W.Proposals.Find(x => x.From + x.Kind == (string)g.GetMeta("key")); if (p == null) continue;
            var info = g.FindChild("info", true, false) as Label; float r = W.RelOf(p.From, W.Player);
            if (info != null) info.Text = Loc.T("prop.info", p.Why ?? "", $"{r:+0;-0;0}", Math.Max(0, (int)Math.Ceiling(p.Exp - W.Day)));
        }
    }
    /// <summary>답은 바로 적용하고, 카드는 살짝 커졌다가 작아지며 사라진다</summary>
    void Answer(Control card, Proposal p, bool yes)
    {
        if (card.HasMeta("leaving")) return; card.SetMeta("leaving", true);
        W.AnswerProposal(p, yes); diploSig = "";
        card.PivotOffset = card.Size / 2; card.MouseFilter = MouseFilterEnum.Ignore;
        if (yes) card.Modulate = new Color(.85f, 1.15f, .9f);
        var tw = card.CreateTween();
        tw.TweenProperty(card, "scale", new Vector2(1.06f, 1.06f), .12f).SetTrans(Tween.TransitionType.Quad).SetEase(Tween.EaseType.Out);
        tw.TweenProperty(card, "scale", new Vector2(.55f, .55f), .3f).SetTrans(Tween.TransitionType.Back).SetEase(Tween.EaseType.In);
        tw.Parallel().TweenProperty(card, "modulate:a", 0f, .3f);
        tw.TweenCallback(Callable.From(() => { card.QueueFree(); propSig = ""; RenderProposals(); }));
    }

    // ---------- right-click menu ----------
    public bool CtxOpen => ctx != null && ctx.Visible;
    public void ShowCtxDev(int p, Vector2 screen) => ShowCtx(p, screen);
    public void CloseCtx() { if (ctx != null) ctx.Visible = false; }
    /// <summary>나라 창 항목에 작은 그림: 문구 틀({0} 앞까지)로 어떤 항목인지 알아내 아이콘을 붙인다</summary>
    static readonly (string key, string icon)[] CtxIconMap =
    {
        ("ctx.attack_region", "target"), ("ctx.attack_region_break", "target"), ("ctx.attack_all", "swords"), ("ctx.attack", "swords"), ("ctx.attack_break", "swords"), ("ctx.expand", "land"),
        ("ctx.landing", "ship"), ("ctx.landing_break", "ship"), ("ctx.armor_send", "tank"), ("ctx.nap", "shake"), ("ctx.nap_break", "shake"),
        ("ctx.coal_invite", "crown"), ("ctx.coal_join", "crown"), ("ctx.coal_form", "crown"), ("ctx.leave", "crown"), ("ctx.ally", "shield"), ("ctx.renew", "shield"),
        ("ctx.mil", "milshield"), ("ctx.mil_end", "milshield"), ("ctx.prot_offer", "chain"), ("ctx.prot_offer_no", "chain"), ("ctx.sanction_on", "ban"), ("ctx.sanction_off", "ban"),
        ("ctx.enemy_on", "flagX"), ("ctx.enemy_off", "flagX"), ("ctx.swap", "swap"), ("ctx.dominion", "flagI"), ("ctx.dominion_no", "flagI"), ("ctx.puppet", "crown"),
        ("ctx.trade", "merchant"), ("ctx.trade_stop", "merchant"), ("ctx.trade_need", "merchant"), ("ctx.mission", "letter"), ("ctx.mission_cd", "letter"),
        ("ctx.aid_n", "coin"), ("ctx.aid_cd", "coin"), ("ctx.repar", "coin"), ("ctx.buy_iron", "ingot"), ("ctx.buy_fuel", "barrel"), ("ctx.return_pick", "land"),
        ("ctx.peace_talk", "shake"), ("ctx.annex", "crown"), ("ctx.annex_no", "crown"), ("ctx.spy_item", "eye"), ("ctx.ask_cd", "clock"),
    };
    void CtxIcons()
    {
        // 문구가 {0}으로 시작하면(예: "{0} 지역만 공격") 그 뒤 글자가 들어 있는지로 찾는다
        var pre = CtxIconMap.Select(m =>
        {
            var s = Loc.T(m.key); bool mid = s.StartsWith("{"); if (mid) { int a = s.IndexOf('}') + 1, b2 = s.IndexOf('{', a); s = b2 > a ? s[a..b2] : s[a..]; }
            else { int i = s.IndexOf('{'); if (i >= 0) s = s[..i]; }
            return (p: s.Trim(), m.icon, mid);
        }).Where(x => x.p.Length >= 1).OrderByDescending(x => x.p.Length).ToList();
        // 묶음(접히는 칸) 안의 버튼까지 모두 (예전엔 맨 위 칸만 봐서 묶음을 만든 뒤 그림이 사라졌다)
        var all = new List<Button>(); void Walk(Node nd) { foreach (var c in nd.GetChildren()) { if (c is Button bb) all.Add(bb); Walk(c); } } Walk(ctxBox);
        foreach (var b in all)
        {
            if (b.Icon != null) continue;
            var hit = pre.FirstOrDefault(x => x.mid ? b.Text.Contains(x.p) : b.Text.StartsWith(x.p)); if (hit.p == null) continue;
            b.Icon = Sprites.Big(hit.icon, 2); b.ExpandIcon = false; b.AddThemeConstantOverride("h_separation", 6);
        }
    }
    void BuildCtx()
    {
        // 여백을 넉넉히: 창 안쪽 18·14, 줄 사이 6, 묶음 사이 10 (빽빽해서 읽기 힘들었다)
        // 창 크기는 고정: 묶음을 펴고 접어도 상자는 그대로, 안에서 스크롤된다 (상자가 늘었다 줄었다 하면 보기 나빴다)
        ctx = new PanelContainer { Visible = false };
        ctx.AddThemeStyleboxOverride("panel", Ui.Box(new Color(.06f, .075f, .09f, 1f), Ui.Line, 10, 18, 14));
        ctxScroll = new ScrollContainer { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled }; ctx.AddChild(ctxScroll);
        ctxBox = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill }; ctxBox.AddThemeConstantOverride("separation", 6); ctxScroll.AddChild(ctxBox); AddChild(ctx);
    }
    /// <summary>오른쪽 클릭한 픽셀의 주인에 따라 공격·외교·악명 줄이기 메뉴를 연다</summary>
    public void ShowCtx(int p, Vector2 screen)
    {
        if (W == null || W.Player < 0 || p < 0) { CloseCtx(); return; }
        foreach (var c in ctxBox.GetChildren()) { ctxBox.RemoveChild(c); c.QueueFree(); }
        HideCard();
        int t = W.Owner[p]; var me = W.N[W.Player]; int ratioPct = (int)(Ratio * 100);
        Container cur = ctxBox;
        // 접히는 묶음: 머리글을 누르면 펼치고 접는다 (상태는 기억한다). 자주 안 쓰는 묶음은 처음엔 접혀 있다
        void Section(string key, bool defOpen, string extra = "")
        {
            bool open = ctxSecOpen.TryGetValue(key, out var o) ? o : defOpen;
            var body = new VBoxContainer(); body.AddThemeConstantOverride("separation", 5); body.Visible = open;
            ctxBox.AddChild(new Control { CustomMinimumSize = new Vector2(0, 4) });   // 묶음 사이 빈 줄
            var hb = Ui.Btn((open ? "▾ " : "▸ ") + Loc.T($"ctxsec.{key}") + extra, null, false, 14); hb.Alignment = HorizontalAlignment.Left; hb.AddThemeColorOverride("font_color", Ui.Brass);
            foreach (var st in new[] { "normal", "hover", "pressed", "focus" }) hb.AddThemeStyleboxOverride(st, new StyleBoxEmpty());   // 머리글은 상자 없이 (항목과 구분)
            if (SecIcon.TryGetValue(key, out var si)) { hb.Icon = Sprites.Big(si, 2); hb.ExpandIcon = false; hb.AddThemeConstantOverride("h_separation", 8); }
            hb.Pressed += () => { body.Visible = !body.Visible; ctxSecOpen[key] = body.Visible; hb.Text = (body.Visible ? "▾ " : "▸ ") + Loc.T($"ctxsec.{key}") + extra; };
            // 묶음 안 항목은 왼쪽으로 조금 들여 쓴다 (머리글과 항목이 한눈에 구분되게)
            var mc = new MarginContainer(); mc.AddThemeConstantOverride("margin_left", 14); mc.AddChild(body);
            ctxBox.AddChild(hb); ctxBox.AddChild(mc); cur = body;
        }
        void Item(string text, Action act, Color? col = null)
        {
            var b = Ui.Btn(text, act == null ? null : () => { CloseCtx(); act(); Refresh(); }, false, 13);
            b.CustomMinimumSize = new Vector2(0, 34); b.Alignment = HorizontalAlignment.Left; b.Disabled = act == null; if (col != null) b.AddThemeColorOverride("font_color", col.Value);
            cur.AddChild(b);
        }
        void Sep(string text) => cur.AddChild(Ui.L(text, 11, Ui.Muted));
        // 슬라이더 한 줄: 위에 "얼마나", 아래에 [슬라이더][보내기]
        void SupportRow(bool ok, Func<int, string> label, int min, int max, int step, int v0, Action<int> send, string btn = null, Color? col = null)
        {
            var lb = Ui.L(label(v0), 12, col ?? Ui.Ink); cur.AddChild(lb);
            var row = new HBoxContainer(); row.AddThemeConstantOverride("separation", 6);
            var s = new HSlider { MinValue = min, MaxValue = max, Step = step, Value = v0, FocusMode = FocusModeEnum.None, SizeFlagsHorizontal = SizeFlags.ExpandFill, SizeFlagsVertical = SizeFlags.ShrinkCenter, Editable = ok };
            s.ValueChanged += v => lb.Text = label((int)v);
            var b = Ui.Btn(btn ?? Loc.T("ctx.sup_send"), () => { int v = (int)s.Value; CloseCtx(); send(v); Refresh(); }, false, 11); b.Disabled = !ok;
            row.AddChild(s); row.AddChild(b); cur.AddChild(row);
        }
        bool PP(string kind) { int c = (int)Math.Round(World.PPC[kind] * (kind is "nap" or "coal" or "ally" or "mil" or "swap" or "mission" ? me.Mod.PpMul : 1)); /* 중점 "국제 협력": 조약 정치력 절반 */ if (W.SpendPp(me, c)) return true; Toast(Loc.T("pp.short", c, (int)me.Pp)); return false; }
        var warn = new Color("#ff9d93");
        if (t == W.Player)
        {
            ctxBox.AddChild(Ui.L(me.Name, 16, Ui.Ink, Ui.Display));
            if (me.Coal != null) Item(Loc.T("ctx.leave", me.Coal.Name), () => { var c = me.Coal; W.LeaveCoal(W.Player); Toast(Loc.T("dip.left", c.Name)); }, warn);
            else Item(Loc.T("ctx.own"), null);
            // 자치령: 빈 땅에서 시작한 우리 식민지 지역을 보호국으로 내준다
            int dr = W.RegionAt(p); if (dr >= 0 && W.Colony != null && W.Colony[W.Regions[dr].C] == 1 && W.Home[W.Regions[dr].C] < 0)
            { string dw = W.DominionWhy(dr); Item(dw == null ? Loc.T("ctx.dominion", W.RegionName(dr), World.DominionPp) : Loc.T("ctx.dominion_no", dw), dw != null ? null : () => Toast(W.PlayerDominion(dr)), Ui.Brass); }
            // 괴뢰국 세우기: 우리 땅이 망한 나라의 본토이면 그 나라를 되살려 보호국으로
            int hm = W.Home[p]; if (hm >= 0 && hm != W.Player && !W.N[hm].Alive)
                Item(Loc.T("ctx.puppet", W.N[hm].Short, World.PuppetPp), () => { var e = W.MakePuppet(W.Player, hm); if (e != null) Toast(e); else { Toast(Loc.T("pup.done", W.N[hm].Name)); Log(Loc.T("pup.done", W.N[hm].Name), false); } }, Ui.Brass);
        }
        else if (t < 0)
        {
            if (!W.IsLand(p)) { CloseCtx(); return; }
            ctxBox.AddChild(Ui.L(Loc.T("hud.empty_land"), 16, Ui.Ink, Ui.Display));
            if (W.NB[W.Player].ContainsKey(-1)) Item(Loc.T("ctx.expand", ratioPct), () => OnAttackAt?.Invoke(-1, p)); else Item(Loc.T("atk.no_border_empty"), null);
            if (me.Ports > 0 && W.NearestCoastOf(p) >= 0) Item(Loc.T("ctx.landing", ratioPct), () => Toast(W.PlayerLanding(p, Ratio)));
        }
        else
        {
            var n = W.N[t]; float r = W.RelOf(t, W.Player); bool fr = W.Friends(W.Player, t);
            var hh = new HBoxContainer(); hh.AddThemeConstantOverride("separation", 8); hh.AddChild(Ui.FlagRect(n.Info, 16)); hh.AddChild(Ui.L(n.Name, 16, Ui.Ink, Ui.Display)); ctxBox.AddChild(hh);
            ctxBox.AddChild(Ui.L(Loc.T("ctx.rel", $"{r:+0;-0;0}") + (n.Coal != null ? $" · {n.Coal.Name}" : ""), 12, r > 10 ? Ui.Good : r < -10 ? Ui.Danger : Ui.Muted));
            // 성격·성향과 그 뜻 (마우스를 따라다니는 카드와 달리 이 창은 멈춰 있어서 읽을 수 있다)
            // 성격은 이름 한 줄만, 뜻은 마우스를 올리면 (읽을 것을 줄였다)
            var pl = Ui.L($"{Loc.T($"pers.{n.Pers}")} · {Loc.T($"ai.style.{n.Gov}")}", 12, Ui.Muted); pl.MouseFilter = MouseFilterEnum.Pass;
            pl.TooltipText = $"{Loc.T($"pers.{n.Pers}")}: {Loc.T($"pers.{n.Pers}.desc")}\n{Loc.T($"ai.style.{n.Gov}")}: {Loc.T($"ai.style.{n.Gov}.desc")}"; ctxBox.AddChild(pl);
            // 전쟁 중이면 맨 위에 전쟁 점수 (100이면 원하는 대로 평화를 맺을 수 있다)
            if (W.WarOf(W.Player, t) != null) { int ws = W.WarScore(W.Player, t).score; var wl = Ui.L(Loc.T("ctx.warscore_line", ws.ToString("+0;-0;0")), 14, ws >= 0 ? Ui.Good : Ui.Danger, Ui.Display); wl.TooltipText = Loc.T("ctx.warscore_tip"); wl.MouseFilter = MouseFilterEnum.Pass; ctxBox.AddChild(wl); }
            // 공격: [이 지역만] 은 누른 곳의 지역을 다 먹으면 멈추고, [전면 공격] 은 목표 없이 국경 전체로 민다
            int crg = W.RegionAt(p);
            Section("war", W.NB[W.Player].ContainsKey(t) || W.AtWar(W.Player, t));
            // 왼쪽 클릭이 지역 공격이면(설정) 여기서는 전면 공격을, 아니면 지역 공격을 고른다
            bool regDef = GameCfg.RegionAttack;
            if (!regDef && W.NB[W.Player].ContainsKey(t) && crg >= 0) Item(Loc.T(fr ? "ctx.attack_region_break" : "ctx.attack_region", W.RegionName(crg), ratioPct), () => { ForceRegionAttack = true; OnAttackAt?.Invoke(t, p); }, fr ? warn : new Color("#ffb3a8"));
            if (regDef && W.NB[W.Player].ContainsKey(t)) Item(fr ? Loc.T("ctx.attack_break", ratioPct) : Loc.T("ctx.attack_all", ratioPct), () => { OnAttackAt?.Invoke(t, p); var at = W.Attacks.Find(x => x.From == W.Player && x.To == t); if (at != null) { at.GoalReg = -1; at.Aim = -1; } }, fr ? warn : null);
            // 기갑 부대: 다른 방면에 있는 내 사단을 모두 이 나라 방면으로 (국경이 맞닿아야 한다)
            var myAr = W.Armors.Where(a => a.O == W.Player && a.Front != t).ToList();
            if (W.NB[W.Player].ContainsKey(t) && myAr.Count > 0) Item(Loc.T("ctx.armor_send", myAr.Count), () => { foreach (var a in myAr) W.AssignArmor(a, t); Toast(Loc.T("ar.sent_all", myAr.Count, n.Name)); }, new Color("#9fe0bb"));
            // 영토 교환: 누른 상대 지역과 우리 지역 하나를 맞바꾼다 (전쟁 중이 아닐 때)
            if (crg >= 0 && W.RegCtrl[crg] == t && !W.AtWar(W.Player, t) && W.SwapPick(crg) is int sw && sw >= 0)
            { int theirs = crg; Item(Loc.T("ctx.swap", W.RegionName(theirs), W.RegionName(sw), World.PPC["swap"]), () => { if (PP("swap")) Toast(W.AskFor(t, Loc.T("ask.swap"), () => W.RegCtrl[theirs] == t && W.RegCtrl[sw] == W.Player && W.SwapFair(t, theirs, sw), () => W.DoSwap(t, theirs, sw), Loc.T("ask.swap_hint"))); }); }
            if (me.Ports > 0 && W.NearestCoastOf(p) >= 0) Item(fr ? Loc.T("ctx.landing_break", ratioPct) : Loc.T("ctx.landing", ratioPct), () => Toast(W.PlayerLanding(p, Ratio)), fr ? warn : null);
            // 조약·동맹
            Section("treaty", true);
            if (!W.Allied(W.Player, t) && !W.AtWar(W.Player, t)) Item(Loc.T("ctx.ally", World.AllyDays, World.PPC["ally"]), () => { if (PP("ally")) Toast(W.AskFor(t, Loc.T("ask.ally"), () => W.Willing(t, W.Player, "ally"), () => { W.SetAlly(W.Player, t); W.AddRel(W.Player, t, 8, "relw.ally"); }, Loc.T("ask.ally_hint"))); });
            if (W.NapActive(W.Player, t)) Item(Loc.T("ctx.nap_break", (int)Math.Ceiling(W.NapLeft(W.Player, t))), () => { W.NapT[t * W.N.Length + W.Player] = W.NapT[W.Player * W.N.Length + t] = 0; W.AddRel(W.Player, t, -30, "relw.pact_broken"); Toast(Loc.T("ctx.nap_broken", n.Name)); }, warn);
            else if (!W.SameCoal(W.Player, t) && !W.Allied(W.Player, t)) Item(Loc.T("ctx.nap", World.PPC["nap"]), () => { if (PP("nap")) Toast(W.AskFor(t, Loc.T("ask.nap"), () => W.Willing(t, W.Player, "nap"), () => { W.SetNap(W.Player, t, 90); W.AddRel(W.Player, t, 5, "relw.pact"); })); });
            if (!W.SameCoal(W.Player, t))
            {
                if (me.Coal != null) Item(Loc.T("ctx.coal_invite", me.Coal.Name, World.PPC["coal"]), () => { if (n.Coal != null) { Toast(Loc.T("ctx.in_coal", n.Name, n.Coal.Name)); return; } if (PP("coal")) Toast(W.AskFor(t, Loc.T("ask.coal_invite", me.Coal.Name), () => n.Coal == null && me.Coal != null && W.Willing(t, W.Player, "coal"), () => W.JoinCoal(t, me.Coal))); });
                else if (n.Coal != null) { var c = n.Coal; Item(Loc.T("ctx.coal_join", c.Name, World.PPC["coal"]), () => { if (PP("coal")) Toast(W.AskFor(t, Loc.T("ask.coal_join", c.Name), () => n.Coal == c && me.Coal == null && c.Members.All(m => W.Willing(m, W.Player, "coal") || W.RelOf(m, W.Player) > 0) && W.Willing(t, W.Player, "coal"), () => W.JoinCoal(W.Player, c))); }); }
                else Item(Loc.T("ctx.coal_form", World.PPC["coal"]), () => { if (PP("coal")) Toast(W.AskFor(t, Loc.T("ask.coal_form"), () => n.Coal == null && me.Coal == null && W.Willing(t, W.Player, "coal"), () => W.FormCoal(W.Player, t))); });
            }
            if (W.Allied(W.Player, t))
            {
                int left = (int)Math.Ceiling(W.AllyLeft(W.Player, t));
                if (left < 60) Item(Loc.T("ctx.renew", left, World.AllyDays), () => Toast(W.AskFor(t, Loc.T("ask.renew"), () => W.Willing(t, W.Player, "ally") || W.RelOf(t, W.Player) > 10, () => { W.SetAlly(W.Player, t); W.AddRel(W.Player, t, 5, "relw.renew"); })));
                // 군사동맹: 한쪽이 전쟁을 시작하면 국경이 닿는 쪽도 함께 싸운다
                if (!W.Mil(W.Player, t)) Item(Loc.T("ctx.mil", World.PPC["mil"]), () => { if (PP("mil")) Toast(W.AskFor(t, Loc.T("ask.mil"), () => W.Willing(t, W.Player, "mil"), () => { W.SetMil(W.Player, t, true); W.AddRel(W.Player, t, 6, "relw.ally"); }, Loc.T("ask.mil_hint"))); });
                else Item(Loc.T("ctx.mil_end"), () => { W.SetMil(W.Player, t, false); W.AddRel(t, W.Player, -5, "relw.ally_end"); Toast(Loc.T("mil.ended", n.Short)); });
            }
            // 압박: 보호국 제안, 제재, 적국 지정 (자주 안 쓰니 접어 둔다)
            Section("press", false);
            if (!W.AtWar(W.Player, t) && n.Overlord < 0 && me.Overlord < 0)
            {
                var pw = W.ProtOfferWhy(W.Player, t);
                Item(pw == null ? Loc.T("ctx.prot_offer", World.ProtOfferPp) : Loc.T("ctx.prot_offer_no", pw), pw != null ? null : () => { if (PP("prot")) Toast(W.AskFor(t, Loc.T("ask.prot"), () => W.ProtOfferWhy(W.Player, t) == null && W.Rand() < .6f, () => { n.Overlord = W.Player; n.ProtSince = W.Day; W.AddRel(t, W.Player, 5, "relw.prot"); })); });
            }
            if (me.Sanction.Contains(t)) Item(Loc.T("ctx.sanction_off"), () => { W.SetSanction(W.Player, t, false); Toast(Loc.T("sanc.off", n.Short)); });
            else Item(Loc.T("ctx.sanction_on"), () => { W.SetSanction(W.Player, t, true); Toast(Loc.T("sanc.on", n.Short)); }, new Color("#ff9d93"));
            // 적국 지정: 30일이 지나면 전쟁 명분이 되어 선전포고 악명이 절반
            if (me.Enemy == t) Item(Loc.T("ctx.enemy_off"), () => { me.Enemy = -1; Toast(Loc.T("enemy.off", n.Short)); });
            else Item(Loc.T("ctx.enemy_on"), () => { me.Enemy = t; me.EnemySince = W.Day; W.AddRel(t, W.Player, -15, "relw.enemy"); Toast(Loc.T("enemy.on", n.Short)); }, new Color("#ff9d93"));
            // 지원과 요청: 동맹이거나 같은 연합이면 병력·자금을 원하는 만큼 보내고, 거꾸로 요청도 한다
            if (W.Allied(W.Player, t) || W.SameCoal(W.Player, t))
            {
                Section("support", true);
                SupportRow(true, v => Loc.T("ctx.sup_troops", v, ((int)(me.Troops * v / 100f)).ToString("N0")), 5, 100, 5, Math.Clamp(ratioPct, 5, 100), v =>
                {
                    var r = W.SendTroopsTo(W.Player, t, v / 100f); if (r == null) { Toast(Loc.T("ctx.troops_no_route")); return; }
                    W.AddRel(W.Player, t, 6, "relw.troops"); Toast($"{n.Short}: {r}");
                });
                int mMax = Math.Max(10, (int)(me.Money / 10) * 10);
                SupportRow(me.Money >= 10, v => Loc.T("ctx.sup_money", v, (int)me.Money), 10, mMax, 10, Math.Min(100, mMax), v =>
                {
                    if (me.Money < v) { Toast(Loc.T("build.money", v)); return; }
                    me.Money -= v; n.Money += v; W.AddRel(W.Player, t, Math.Min(25, 3 + v / 10f / W.PriceIdx), "relw.money"); Toast(Loc.T("ctx.sent_money_n", n.Short, v));
                });
                me.AskCd.TryGetValue(t, out var acd); int aleft = (int)Math.Ceiling(acd - W.Day);
                if (aleft > 0) Item(Loc.T("ctx.ask_cd", aleft), null);
                else
                {
                    // 요청도 슬라이더로 얼마나 받고 싶은지 정한다. 많이 달라고 할수록 거절하기 쉽다
                    var ask = new Color("#9fe0bb");
                    int tMax = Math.Max(10, (int)(n.Troops * .5f / 10) * 10), tMin = Math.Min(10, tMax);
                    SupportRow(n.Troops >= 20, v => Loc.T("ctx.ask_troops_n", v.ToString("N0"), W.AskTroopsLimit(t).ToString("N0")), tMin, tMax, 10, Math.Min(tMax, Math.Max(tMin, W.AskTroopsLimit(t))), v => Toast(W.AskTroops(t, v)), Loc.T("ctx.ask_send"), ask);
                    int qMax = Math.Max(10, (int)(n.Money * .6f / 10) * 10);
                    SupportRow(n.Money >= 20, v => Loc.T("ctx.ask_money_n", v, W.AskMoneyLimit(t)), 10, qMax, 10, Math.Min(qMax, Math.Max(10, W.AskMoneyLimit(t))), v => Toast(W.AskMoney(t, v)), Loc.T("ctx.ask_send"), ask);
                }
            }
            // 관계·무역: 자원 사기, 무역, 외교단, 원조
            Section("econ", false);
            if (!W.AtWar(W.Player, t))
            {
                int rp = W.ResPrice(W.Player, t);
                Item(Loc.T("ctx.buy_iron", World.TradeAmt, rp, (int)n.Iron), () => { var e = W.BuyResource(W.Player, t, "iron"); Toast(e ?? Loc.T("res.bought", World.TradeAmt, Loc.T("res.iron"), n.Short)); }, new Color("#c9d1d9"));
                Item(Loc.T("ctx.buy_fuel", World.TradeAmt, rp, (int)n.Fuel), () => { var e = W.BuyResource(W.Player, t, "fuel"); Toast(e ?? Loc.T("res.bought", World.TradeAmt, Loc.T("res.fuel"), n.Short)); }, new Color("#c9d1d9"));
            }
            // 무역: 양쪽 모두 완공된 항구가 있어야 한다. 상선이 오갈 때마다 양쪽이 돈을 번다
            if (W.HasPort(W.Player) && W.HasPort(t))
            {
                if (W.Trading(W.Player, t)) Item(Loc.T("ctx.trade_stop"), () => { W.StopTrade(W.Player, t); W.AddRel(W.Player, t, -5, "relw.trade_stop"); Toast(Loc.T("ctx.trade_stopped", n.Name)); }, warn);
                else Item(Loc.T("ctx.trade"), () =>
                {
                    if (W.AtWar(W.Player, t) || W.RelOf(t, W.Player) < (me.Gov == 3 ? -30 : -10)) { Toast(Loc.T("ctx.trade_refused", n.Name)); return; }
                    if (W.StartTrade(W.Player, t)) { W.AddRel(W.Player, t, 5, "relw.trade"); Toast(Loc.T("ctx.trade_started", n.Name)); } else Toast(Loc.T("ctx.trade_no_route"));
                });
            }
            else Item(Loc.T("ctx.trade_need"), null);
            me.MissionCd.TryGetValue(t, out var mcd); int mleft = (int)Math.Ceiling(mcd - W.Day);
            Item(mleft > 0 ? Loc.T("ctx.mission_cd", mleft) : Loc.T("ctx.mission", World.PPC["mission"]), mleft > 0 ? null : () => { if (!PP("mission")) return; me.MissionCd[t] = W.Day + 30; W.AddRel(W.Player, t, 12, "relw.mission"); W.CutInfamy(me, 2); Toast(Loc.T("ctx.missioned", n.Short)); Log(Loc.T("ctx.missioned", n.Name), false); });
            // 원조: 물가를 적용한 값, 같은 나라에는 30일에 한 번, 악명은 최근에 많이 줄였을수록 덜 준다
            int aidC = W.Priced(50); me.AidCd.TryGetValue(t, out var acd2); int aidLeft = (int)Math.Ceiling(acd2 - W.Day);
            Item(aidLeft > 0 ? Loc.T("ctx.aid_cd", aidLeft) : Loc.T("ctx.aid_n", aidC, (3 * Math.Max(.1f, 1 - me.InfRelief / 20f)).ToString("0.#")), aidLeft > 0 ? null : () => { if (me.Money < aidC) { Toast(Loc.T("build.money", aidC)); return; } me.Money -= aidC; n.Money += aidC; me.AidCd[t] = W.Day + 30; W.AddRel(W.Player, t, 12, "relw.aid"); W.CutInfamy(me, 3); Toast(Loc.T("ctx.aided", n.Name)); });
            // 첩보 작전: 성공 확률은 국력 차이로 정해지고, 실패하면 관계 −20·악명 +3
            Section("spy", false, $" · {W.SpyChance(W.Player, t)}%");
            foreach (var k in World.SpyKinds)
            {
                string kk = k; bool running = W.SpyOps.Exists(x => x.O == W.Player && x.T == t && x.K == k);
                var label = Loc.T("ctx.spy_item", Loc.T($"spy.{k}"), World.SpyCost[k], World.SpyDays[k]) + (running ? Loc.T("ctx.spy_running") : "");
                Item(label, running ? null : () => { var e = W.StartSpy(W.Player, t, kk); Toast(e ?? Loc.T("spy.started", Loc.T($"spy.{kk}"), World.SpyDays[kk])); }, new Color("#d7c4ff"));
                var spyB = cur.GetChild<Button>(cur.GetChildCount() - 1); spyB.Icon = Sprites.Big("eye", 2); spyB.TooltipText = Loc.T($"spy.{k}") + ": " + Loc.T($"spy.{k}.desc") + "\n" + Loc.T("spy.tip_odds", World.SpyCost[k], World.SpyDays[k], W.SpyChance(W.Player, t));
            }
            // 전쟁 끝내기·악명: 평화 협상(전쟁 점수), 점령지 돌려주기, 보호국 병합, 배상 (전쟁 중이거나 돌려줄 땅이 있으면 펼쳐 둔다)
            int held = W.HeldHomeland(W.Player, t); float inf = me.Infamy; bool war = W.AtWar(W.Player, t);
            if (inf > 0 || held > 0 || war || W.WarOf(W.Player, t) != null || n.Overlord == W.Player) Section("peace", war || held > 0, " · " + Loc.T("ctx.infamy_short", (int)inf, World.InfMax));
            if (held > 0) Item(Loc.T("ctx.return_pick", (held / W.K).ToString("N0")), () => OpenReturn(t));   // 돌려줄 지역을 고르는 창
            if (W.WarOf(W.Player, t) != null) Item(Loc.T("ctx.peace_talk", W.WarScore(W.Player, t).score.ToString("+0;-0;0")), () => OpenPeace(t), Ui.Brass);
            // 보호국: 1년이 지나고 관계 +30 이상이면 정치력으로 병합한다
            if (n.Overlord == W.Player) { var why = W.AnnexWhy(W.Player, t); Item(why == null ? Loc.T("ctx.annex", World.AnnexPp) : Loc.T("ctx.annex_no", why), why == null ? () => { var e = W.Annex(W.Player, t); if (e != null) Toast(e); else Toast(Loc.T("toast.annex", n.Short)); } : null); }
            int repC = W.Priced(World.Repar);
            if (inf > 0) Item(Loc.T("ctx.repar", repC), () => { if (me.Money < repC) { Toast(Loc.T("build.money", repC)); return; } me.Money -= repC; n.Money += repC; W.CutInfamy(me, 8); W.AddRel(W.Player, t, 10, "relw.repar"); Toast(Loc.T("ctx.repaid", n.Short)); });
        }
        CtxIcons(); if (t != W.Player && t >= 0) NoteCtxOpened();
        // 나라 창은 늘 같은 높이(화면에 맞춤), 내 땅·빈 땅 창은 내용만큼 (그 창들은 접는 묶음이 없다)
        float maxH = Math.Min(560, GetViewportRect().Size.Y - 120);
        float h = t >= 0 && t != W.Player ? maxH : Math.Min(maxH, ctxBox.GetCombinedMinimumSize().Y + 4);
        ctxScroll.CustomMinimumSize = new Vector2(CtxW, h); ctxScroll.ScrollVertical = 0;
        ctx.Visible = true; ctx.ResetSize();
        // 창은 살짝 튀어나오고, 항목은 위에서부터 차례로 나타난다
        {
            int i = 0;
            foreach (var c in ctxBox.GetChildren())
                if (c is CanvasItem ci) { ci.Modulate = new Color(1, 1, 1, 0); var tw = ci.CreateTween(); tw.TweenInterval(.01 * i++); tw.TweenProperty(ci, "modulate:a", 1f, .1f); }
            ctx.Scale = new Vector2(.98f, .98f); ctx.PivotOffset = Vector2.Zero; ctx.CreateTween().TweenProperty(ctx, "scale", Vector2.One, .14f).SetTrans(Tween.TransitionType.Quad).SetEase(Tween.EaseType.Out);
        }
        // 위치: 누른 곳 오른쪽, 마우스가 창 머리(나라 이름) 근처에 오게 조금 위로. 화면 밖이면 왼쪽으로 뒤집고, 위 바(64) 아래·화면 안에 둔다
        var vs = GetViewportRect().Size; var sz = ctx.GetCombinedMinimumSize(); var pos = new Vector2(screen.X + 16, screen.Y - 110);
        if (pos.X + sz.X > vs.X - 8) pos.X = screen.X - sz.X - 16;
        pos.Y = Math.Clamp(pos.Y, 64, Math.Max(64, vs.Y - sz.Y - 8));
        ctx.Position = new Vector2(Math.Max(8, pos.X), pos.Y);
    }

    // ---------- log: fold and filter ----------
    static string CatOf(string s)
    {
        bool Has(params string[] k) => k.Any(s.Contains);
        if (Has("공격", "멸망", "포위", "함대", "상륙", "휴전", "배신", "반란", "수도", "전쟁", "attack", "fell", "encircl", "truce", "betray", "revolt", "capital")) return "war";
        if (Has("동맹", "조약", "연합", "제안", "외교단", "배상금", "무역", "관계", "선거", "개혁", "경계", "평화", "점령지", "체제", "alliance", "pact", "coalition", "election", "reform", "peace", "relation")) return "dip";
        if (Has("공사", "완공", "철도", "철거", "중점", "자금", "건물", "항구", "공장", "마을", "built", "rail", "demolish", "funds", "factory", "town", "port")) return "eco";
        return "etc";
    }
    void BuildLogHeader(VBoxContainer lg, Control scroll)
    {
        logScroll = scroll; logBtns.Clear();
        var head = new Button { Flat = true, FocusMode = FocusModeEnum.None, Alignment = HorizontalAlignment.Left, Text = Loc.T("hud.log").ToUpper() };
        head.AddThemeFontSizeOverride("font_size", 11); head.AddThemeColorOverride("font_color", Ui.Muted); head.TooltipText = Loc.T("log.fold_tip");
        var hb = new HBoxContainer(); hb.AddChild(head); head.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        logArrow = Ui.L(logFolded ? "▸" : "▾", 11, Ui.Muted); hb.AddChild(logArrow); lg.AddChild(hb);
        var f = new HBoxContainer(); f.AddThemeConstantOverride("separation", 3);
        foreach (var k in new[] { "all", "war", "dip", "eco", "world" })
        {
            string kk = k; var b = Ui.Btn(Loc.T($"log.cat.{k}"), () => { logCat = kk; foreach (var x in logBtns) x.SetPressedNoSignal((string)x.GetMeta("cat") == kk); RenderLog(); }, true, 10);
            b.SetMeta("cat", k); b.SetPressedNoSignal(k == logCat); b.FocusMode = FocusModeEnum.None; logBtns.Add(b); f.AddChild(b);
        }
        lg.AddChild(f);
        head.Pressed += () => { logFolded = !logFolded; ApplyLogFold(f); };
        ApplyLogFold(f);
    }
    void ApplyLogFold(Control filters) { logScroll.Visible = !logFolded; filters.Visible = !logFolded; if (logArrow != null) logArrow.Text = logFolded ? "▸" : "▾"; }
    /// <summary>분류에 맞는 줄만. 빨간 줄(위험)은 어느 분류에서든 맨 위에</summary>
    string lastTopLog;
    void RenderLog()
    {
        if (logList == null) return;
        foreach (var c in logList.GetChildren()) { logList.RemoveChild(c); c.QueueFree(); }
        var shown = logCat == "world" ? worldLines.ToList() : logLines.Where(l => logCat == "all" || l.cat == logCat || l.warn).ToList();
        var order = shown.Where(l => l.warn).Take(5).Concat(shown).Distinct().ToList();
        bool first = true;
        foreach (var l in order)
        {
            var lab = LogLabel(l.text, l.warn, first); logList.AddChild(lab);
            // 새로 생긴 맨 윗줄은 왼쪽에서 미끄러져 들어온다
            if (first && l.text != lastTopLog && lab is CanvasItem ci) { ci.Modulate = new Color(1, 1, 1, 0); var tw = ci.CreateTween(); tw.TweenProperty(ci, "modulate:a", 1f, .25f); }
            if (first) lastTopLog = l.text; first = false;
        }
        if (order.Count == 0) logList.AddChild(Ui.L(Loc.T("none"), 12, Ui.Muted));
    }

    // ---------- compact nation card ----------
    void CompactCard(Nation n, Nation me, bool mine)
    {
        void Row(string k, string v, Color? col = null) { var (r, val) = Ui.Row(k, col); val.Text = v; cardBox.AddChild(r); }
        if (mine)
        {
            Row(Loc.T("card.troops"), $"{n.Troops:N0} / {n.CapT:N0}");
            Row(Loc.T($"gauge.{n.Gov}"), $"{n.G:0} / 100", n.G < 30 ? Ui.Danger : n.G > 70 ? Ui.Good : Ui.Ink);
            Row(Loc.T("hud.pp"), $"{(int)n.Pp} / {World.PpMax}");
        }
        else
        {
            var tags = new HFlowContainer(); tags.AddThemeConstantOverride("h_separation", 4);
            void Tag(string t, Color c, string tip = null) { var l = Ui.L(t, 11, c); l.AddThemeStyleboxOverride("normal", Ui.Box(new Color(c, .12f), c, 4, 6, 1)); if (tip != null) { l.TooltipText = t + ": " + tip; l.MouseFilter = MouseFilterEnum.Pass; } tags.AddChild(l); }
            if (W.Attacks.Exists(x => x.From == n.Id && x.To == W.Player)) Tag(Loc.T("card.attacking_us"), Ui.Danger);
            if (W.Allied(n.Id, W.Player)) Tag(Loc.T("card.ally", (int)Math.Ceiling(W.AllyLeft(n.Id, W.Player)), World.AllyDays), Ui.Good);
            if (n.TraitorUntil > W.Day) Tag(Loc.T("card.traitor"), Ui.Danger);
            if (n.Plot != null && n.Plot.T == W.Player) Tag(Loc.T("card.plot"), Ui.Danger);
            if (n.Infamy >= 10) Tag(Loc.T("card.infamy", n.Infamy.ToString("0")), Ui.Danger);
            // 체제에 따른 AI 성향 (팽창적인 제국은 붉게)
            Tag(Loc.T($"pers.{n.Pers}"), n.Pers is 0 or 3 ? new Color("#ff9d93") : n.Pers == 1 ? Ui.Good : Ui.Muted, Loc.T($"pers.{n.Pers}.desc"));
            Tag(Loc.T($"ai.style.{n.Gov}"), n.Gov == 1 ? new Color("#ff9d93") : n.Gov == 3 ? Ui.Good : Ui.Muted, Loc.T($"ai.style.{n.Gov}.desc"));
            if (n.Coal != null && n.Coal.Against == W.Player) Tag(Loc.T("card.counter_us"), Ui.Danger);
            if (tags.GetChildCount() > 0) cardBox.AddChild(tags);
            // 성격·성향 짧은 설명 (카드는 커서를 따라다녀 툴팁을 볼 수 없으니 바로 보여 준다)
            var pd = Ui.L(Loc.T($"pers.{n.Pers}.desc") + " · " + Loc.T($"ai.style.{n.Gov}.desc"), 10, Ui.Muted); pd.AutowrapMode = TextServer.AutowrapMode.WordSmart; pd.CustomMinimumSize = new Vector2(220, 0); cardBox.AddChild(pd);
            float ratio = n.Troops / Math.Max(1, me.Troops), r = W.RelOf(n.Id, W.Player); int ri = r > 40 ? 0 : r > 10 ? 1 : r > -10 ? 2 : r > -40 ? 3 : 4;
            Row(Loc.T("card.troops_vs"), $"{n.Troops:N0} ({ratio:0.0}×)", ratio > 1.2f ? Ui.Danger : ratio < .8f ? Ui.Good : Ui.Ink);
            Row(Loc.T("card.rel"), $"{Loc.T($"rel.{ri}")} {r:+0;-0;0} / 100", r > 10 ? Ui.Good : r > -10 ? Ui.Ink : Ui.Danger);
        }
        cardBox.AddChild(Ui.L(Loc.T(mine ? "card.more" : "card.more_other"), 10, Ui.Muted));
    }
}
