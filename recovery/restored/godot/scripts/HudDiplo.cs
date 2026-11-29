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
    PanelContainer ctx; VBoxContainer ctxBox;
    string logCat = "all"; bool logFolded; Control logScroll; readonly List<Button> logBtns = new(); Label logArrow;

    static string WidthWord(float w) => Loc.T(w < .35f ? "width.narrow" : w < .7f ? "width.mid" : "width.wide");

    // ---------- politics rows (gauge, political power) ----------
    void BuildPolitics(VBoxContainer me)
    {
        meGaugeRow = new HBoxContainer(); meGaugeRow.AddThemeConstantOverride("separation", 6); meGaugeRow.MouseFilter = MouseFilterEnum.Pass;
        meGaugeL = Ui.L("", 13, Ui.Muted); meGaugeL.SizeFlagsHorizontal = SizeFlags.ExpandFill; meGaugeRow.AddChild(meGaugeL);
        meGauge = Ui.L("", 13, Ui.Ink, Ui.Mono); meGaugeRow.AddChild(meGauge); Ico(meGaugeRow, "star"); me.AddChild(meGaugeRow);
        meGaugeBar = Ui.Meter(Ui.Brass, 5); me.AddChild(meGaugeBar);
        var (r, v) = Ui.Row(Loc.T("hud.pp")); Ico(r, "hand"); r.TooltipText = Loc.T("pp.tip"); me.AddChild(r); mePP = v;
        BuildFocusRow(me);
    }
    void RefreshPolitics()
    {
        var n = W.N[W.Player];
        meGaugeL.Text = Loc.T($"gauge.{n.Gov}"); meGauge.Text = $"{n.G:0} / 100"; meGaugeBar.Value = n.G;
        meGauge.AddThemeColorOverride("font_color", n.G < 30 ? Ui.Danger : n.G > 70 ? Ui.Good : Ui.Ink);
        meGaugeRow.TooltipText = Loc.T($"gauge.{n.Gov}.rule") + (n.Gov == 3 ? "\n" + Loc.T("gauge.next_elect", (int)Math.Ceiling(n.NextElect - W.Day)) : "");
        mePP.Text = $"{(int)n.Pp} / {World.PpMax} (+{W.PpRate(n):0.0}/{Loc.T("unit.day")})"; ppurse.Text = ((int)n.Pp).ToString();
        priceLbl.Text = Loc.T("price.label", W.PriceIdx.ToString("0.00"));
        priceLbl.AddThemeColorOverride("font_color", W.PriceIdx > 1.03f ? new Color("#ff9d93") : W.PriceIdx < .97f ? new Color("#9fe0bb") : Ui.Muted);
        RenderDiplo(); RenderProposals(); RefreshFocusRow();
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
                    else { W.SetAlly(W.Player, id); W.AddRel(id, W.Player, 8); W.Proposals.RemoveAll(p => p.From == id && p.Kind == "renew"); Toast(Loc.T("dip.renewed", W.N[id].Short)); }
                    diploSig = "";
                }, false, 10));
                h.AddChild(Ui.Btn(Loc.T("dip.drop"), () => { W.EndAlly(W.Player, id); W.N[id].PropCd = W.Day + 45; W.Proposals.RemoveAll(p => p.From == id); W.AddRel(id, W.Player, -5); Toast(Loc.T("dip.dropped", W.N[id].Short)); diploSig = ""; }, false, 10));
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
    void BuildCtx()
    {
        ctx = new PanelContainer { Visible = false, CustomMinimumSize = new Vector2(270, 0) };
        ctx.AddThemeStyleboxOverride("panel", Ui.Box(new Color(.06f, .075f, .09f, .97f), Ui.Line, 8, 10, 10));
        ctxBox = new VBoxContainer(); ctxBox.AddThemeConstantOverride("separation", 4); ctx.AddChild(ctxBox); AddChild(ctx);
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
            var body = new VBoxContainer(); body.AddThemeConstantOverride("separation", 3); body.Visible = open;
            var hb = Ui.Btn((open ? "▾ " : "▸ ") + Loc.T($"ctxsec.{key}") + extra, null, false, 13); hb.Alignment = HorizontalAlignment.Left; hb.AddThemeColorOverride("font_color", Ui.Brass);
            hb.Pressed += () => { body.Visible = !body.Visible; ctxSecOpen[key] = body.Visible; hb.Text = (body.Visible ? "▾ " : "▸ ") + Loc.T($"ctxsec.{key}") + extra; ctx.ResetSize(); };
            ctxBox.AddChild(hb); ctxBox.AddChild(body); cur = body;
        }
        void Item(string text, Action act, Color? col = null)
        {
            var b = Ui.Btn(text, act == null ? null : () => { CloseCtx(); act(); Refresh(); }, false, 12);
            b.Alignment = HorizontalAlignment.Left; b.Disabled = act == null; if (col != null) b.AddThemeColorOverride("font_color", col.Value);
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
        bool PP(string kind) { int c = World.PPC[kind]; if (W.SpendPp(me, c)) return true; Toast(Loc.T("pp.short", c, (int)me.Pp)); return false; }
        var warn = new Color("#ff9d93");
        if (t == W.Player)
        {
            ctxBox.AddChild(Ui.L(me.Name, 16, Ui.Ink, Ui.Display));
            if (me.Coal != null) Item(Loc.T("ctx.leave", me.Coal.Name), () => { var c = me.Coal; W.LeaveCoal(W.Player); Toast(Loc.T("dip.left", c.Name)); }, warn);
            else Item(Loc.T("ctx.own"), null);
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
            if (W.NB[W.Player].ContainsKey(t)) Item(fr ? Loc.T("ctx.attack_break", ratioPct) : Loc.T("ctx.attack", ratioPct), () => OnAttackAt?.Invoke(t, p), fr ? warn : null);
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
            if (W.NapActive(W.Player, t)) Item(Loc.T("ctx.nap_break", (int)Math.Ceiling(W.NapLeft(W.Player, t))), () => { W.NapT[t * W.N.Length + W.Player] = W.NapT[W.Player * W.N.Length + t] = 0; W.AddRel(W.Player, t, -30); Toast(Loc.T("ctx.nap_broken", n.Name)); }, warn);
            else if (!W.SameCoal(W.Player, t) && !W.Allied(W.Player, t)) Item(Loc.T("ctx.nap", World.PPC["nap"]), () => { if (PP("nap")) Toast(W.AskFor(t, Loc.T("ask.nap"), () => W.Willing(t, W.Player, "nap"), () => { W.SetNap(W.Player, t, 90); W.AddRel(W.Player, t, 5); })); });
            if (!W.SameCoal(W.Player, t))
            {
                if (me.Coal != null) Item(Loc.T("ctx.coal_invite", me.Coal.Name, World.PPC["coal"]), () => { if (n.Coal != null) { Toast(Loc.T("ctx.in_coal", n.Name, n.Coal.Name)); return; } if (PP("coal")) Toast(W.AskFor(t, Loc.T("ask.coal_invite", me.Coal.Name), () => n.Coal == null && me.Coal != null && W.Willing(t, W.Player, "coal"), () => W.JoinCoal(t, me.Coal))); });
                else if (n.Coal != null) { var c = n.Coal; Item(Loc.T("ctx.coal_join", c.Name, World.PPC["coal"]), () => { if (PP("coal")) Toast(W.AskFor(t, Loc.T("ask.coal_join", c.Name), () => n.Coal == c && me.Coal == null && c.Members.All(m => W.Willing(m, W.Player, "coal") || W.RelOf(m, W.Player) > 0) && W.Willing(t, W.Player, "coal"), () => W.JoinCoal(W.Player, c))); }); }
                else Item(Loc.T("ctx.coal_form", World.PPC["coal"]), () => { if (PP("coal")) Toast(W.AskFor(t, Loc.T("ask.coal_form"), () => n.Coal == null && me.Coal == null && W.Willing(t, W.Player, "coal"), () => W.FormCoal(W.Player, t))); });
            }
            if (W.Allied(W.Player, t))
            {
                int left = (int)Math.Ceiling(W.AllyLeft(W.Player, t));
                if (left < 60) Item(Loc.T("ctx.renew", left, World.AllyDays), () => Toast(W.AskFor(t, Loc.T("ask.renew"), () => W.Willing(t, W.Player, "ally") || W.RelOf(t, W.Player) > 10, () => { W.SetAlly(W.Player, t); W.AddRel(W.Player, t, 5); })));
                if (W.NB[W.Player].ContainsKey(t)) Item(Loc.T("ctx.send_troops", ratioPct), () => { int amt = (int)(me.Troops * Ratio); if (amt < 5) { Toast(Loc.T("atk.no_troops")); return; } me.Troops -= amt; n.Troops += amt; W.AddRel(W.Player, t, 6); Toast(Loc.T("ctx.sent_troops", n.Short, amt.ToString("N0"))); });
                Item(Loc.T("ctx.send_money"), () => { if (me.Money < 100) { Toast(Loc.T("build.money", 100)); return; } me.Money -= 100; n.Money += 100; W.AddRel(W.Player, t, 15); Toast(Loc.T("ctx.sent_money", n.Short)); });
            }
            else if (!W.AtWar(W.Player, t)) Item(Loc.T("ctx.ally", World.AllyDays, World.PPC["ally"]), () => { if (PP("ally")) Toast(W.AskFor(t, Loc.T("ask.ally"), () => W.Willing(t, W.Player, "ally"), () => { W.SetAlly(W.Player, t); W.AddRel(W.Player, t, 8); }, Loc.T("ask.ally_hint"))); });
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
            Item(mleft > 0 ? Loc.T("ctx.mission_cd", mleft) : Loc.T("ctx.mission", World.PPC["mission"]), mleft > 0 ? null : () => { if (!PP("mission")) return; me.MissionCd[t] = W.Day + 30; W.AddRel(W.Player, t, 12); me.Infamy = Math.Max(0, me.Infamy - 2); Toast(Loc.T("ctx.missioned", n.Short)); Log(Loc.T("ctx.missioned", n.Name), false); });
            Item(Loc.T("ctx.aid"), () => { if (me.Money < 50) { Toast(Loc.T("build.money", 50)); return; } me.Money -= 50; n.Money += 50; W.AddRel(W.Player, t, 12); me.Infamy = Math.Max(0, me.Infamy - 3); Toast(Loc.T("ctx.aided", n.Name)); });
            // 첩보 작전: 성공 확률은 국력 차이로 정해지고, 실패하면 관계 −20·악명 +3
            Section("spy", false, $" · {W.SpyChance(W.Player, t)}%");
            foreach (var k in World.SpyKinds)
            {
                string kk = k; bool running = W.SpyOps.Exists(x => x.O == W.Player && x.T == t && x.K == k);
                var label = Loc.T("ctx.spy_item", Loc.T($"spy.{k}"), World.SpyCost[k], World.SpyDays[k]) + (running ? Loc.T("ctx.spy_running") : "");
                Item(label, running ? null : () => { var e = W.StartSpy(W.Player, t, kk); Toast(e ?? Loc.T("spy.started", Loc.T($"spy.{kk}"), World.SpyDays[kk])); }, new Color("#d7c4ff"));
                ctxBox.GetChild<Button>(ctxBox.GetChildCount() - 1).TooltipText = Loc.T($"spy.{k}") + ": " + Loc.T($"spy.{k}.desc") + "\n" + Loc.T("spy.tip_odds", World.SpyCost[k], World.SpyDays[k], W.SpyChance(W.Player, t));
            }
            int held = W.HeldHomeland(W.Player, t); float inf = me.Infamy; bool war = W.AtWar(W.Player, t);
            if (inf > 0 || held > 0 || war) Sep(Loc.T("ctx.infamy_head", (int)inf, World.InfMax));
            if (held > 0) Item(Loc.T("ctx.return", (held / W.K).ToString("N0"), (int)W.ReturnDrop(held)), () => { var (cells, d) = W.ReturnLand(W.Player, t); Toast(Loc.T("ctx.returned", n.Short, cells.ToString("N0"), (int)d)); Log(Loc.T("ctx.returned", n.Name, cells.ToString("N0"), (int)d), false); });
            if (W.WarOf(W.Player, t) != null) Item(Loc.T("ctx.peace_talk", W.WarScore(W.Player, t).score.ToString("+0;-0;0")), () => OpenPeace(t), Ui.Brass);
            // 보호국: 1년이 지나고 관계 +30 이상이면 정치력으로 병합한다
            if (n.Overlord == W.Player) { var why = W.AnnexWhy(W.Player, t); Item(why == null ? Loc.T("ctx.annex", World.AnnexPp) : Loc.T("ctx.annex_no", why), why == null ? () => { var e = W.Annex(W.Player, t); if (e != null) Toast(e); else Toast(Loc.T("toast.annex", n.Short)); } : null); }
            if (inf > 0) Item(Loc.T("ctx.repar", World.Repar), () => { if (me.Money < World.Repar) { Toast(Loc.T("build.money", World.Repar)); return; } me.Money -= World.Repar; n.Money += World.Repar; me.Infamy = Math.Max(0, me.Infamy - 8); W.AddRel(W.Player, t, 10); Toast(Loc.T("ctx.repaid", n.Short)); });
        }
        ctx.Visible = true; ctx.ResetSize();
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
        foreach (var k in new[] { "all", "war", "dip", "eco" })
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
    void RenderLog()
    {
        if (logList == null) return;
        foreach (var c in logList.GetChildren()) { logList.RemoveChild(c); c.QueueFree(); }
        var shown = logLines.Where(l => logCat == "all" || l.cat == logCat || l.warn).ToList();
        var order = shown.Where(l => l.warn).Take(5).Concat(shown).Distinct().ToList();
        bool first = true;
        foreach (var l in order) { logList.AddChild(LogLabel(l.text, l.warn, first)); first = false; }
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
