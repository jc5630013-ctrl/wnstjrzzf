using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// AI의 평화 제안 창: 게임이 멈추고 화면 가운데에 크게 뜬다. 왼쪽 작은 지도에 두 나라와
/// 오갈 땅(우리가 얻는 땅 초록, 내주는 땅 빨강 줄무늬)을 칠하고, 오른쪽에 조건과 전쟁 점수, 아래에 수락·거절.
/// </summary>
public partial class Hud
{
    Control offerWin;
    public void ShowPeaceOffer(Proposal p, Action resume)
    {
        offerWin?.QueueFree();
        var n = W.N[p.From]; var me = W.N[W.Player];
        var dim = new ColorRect { Color = new Color(.02f, .027f, .035f, .62f) }; dim.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        var center = new CenterContainer(); center.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect); dim.AddChild(center);
        var panel = Ui.Glass(null, 22, 18); center.AddChild(panel);
        var v = new VBoxContainer(); v.AddThemeConstantOverride("separation", 12); panel.AddChild(v);
        var hh = new HBoxContainer(); hh.AddThemeConstantOverride("separation", 10); hh.AddChild(Ui.FlagRect(n.Info, 26));
        hh.AddChild(Ui.L(Loc.T(p.Kind == "peace_demand" ? "offer.title_demand" : "offer.title", n.Name), 24, Ui.Brass, Ui.Display)); v.AddChild(hh);
        var body = new HBoxContainer(); body.AddThemeConstantOverride("separation", 18); v.AddChild(body);
        // ---- 작은 지도 ----
        var mapBox = new VBoxContainer(); mapBox.AddThemeConstantOverride("separation", 6); body.AddChild(mapBox);
        var tex = OfferMap(p, 460, 320);
        mapBox.AddChild(new TextureRect { Texture = tex, StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered, CustomMinimumSize = new Vector2(460, 320), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, TextureFilter = TextureFilterEnum.Nearest });
        var leg = new HBoxContainer(); leg.AddThemeConstantOverride("separation", 12); mapBox.AddChild(leg);
        void Key(Color c, string t) { var h = new HBoxContainer(); h.AddThemeConstantOverride("separation", 4); h.AddChild(new ColorRect { Color = c, CustomMinimumSize = new Vector2(12, 12), SizeFlagsVertical = SizeFlags.ShrinkCenter }); h.AddChild(Ui.L(t, 11, Ui.Muted)); leg.AddChild(h); }
        Key(me.Info.Col, me.Short); Key(n.Info.Col, n.Short); Key(OfferGain, Loc.T("offer.gain")); Key(OfferLoss, Loc.T("offer.loss"));
        // ---- 조건 ----
        var right = new VBoxContainer { CustomMinimumSize = new Vector2(280, 0) }; right.AddThemeConstantOverride("separation", 8); body.AddChild(right);
        var (score, _) = W.WarScore(W.Player, p.From);
        right.AddChild(Ui.L(Loc.T("offer.score", score.ToString("+0;-0;0")), 14, score >= 0 ? Ui.Good : Ui.Danger));
        right.AddChild(Ui.L(Loc.T("offer.terms"), 12, Ui.Muted));
        if (p.Terms == null || p.Terms.Count == 0) right.AddChild(Ui.L(Loc.T("term.white"), 14, Ui.Ink));
        else foreach (var t in p.Terms)
            {
                // 플레이어 입장의 조건: Give = 우리가 내준다(빨강), 아니면 우리가 받는다(초록)
                var l = Ui.L((t.Give ? "− " : "+ ") + Loc.T($"term.{t.Key}.short", t.Arg), 14, t.Give ? Ui.Danger : Ui.Good);
                l.AutowrapMode = TextServer.AutowrapMode.WordSmart; l.CustomMinimumSize = new Vector2(270, 0); right.AddChild(l);
            }
        if (!string.IsNullOrEmpty(p.Why)) right.AddChild(Ui.L(Loc.T("offer.why", p.Why), 12, Ui.Muted));
        right.AddChild(Ui.L(Loc.T("offer.paused"), 11, Ui.Muted));
        // ---- 수락·거절 ----
        var act = new HBoxContainer { Alignment = BoxContainer.AlignmentMode.End }; act.AddThemeConstantOverride("separation", 10); v.AddChild(act);
        void Close(bool yes)
        {
            W.AnswerProposal(p, yes); propSig = ""; RenderProposals(); Refresh();
            var tw = dim.CreateTween(); tw.TweenProperty(dim, "modulate:a", 0f, .15f); tw.TweenCallback(Callable.From(() => { dim.QueueFree(); offerWin = null; resume?.Invoke(); }));
        }
        act.AddChild(Ui.Btn(Loc.T("prop.decline"), () => Close(false), false, 14));
        act.AddChild(Ui.Btn(Loc.T("prop.accept"), () => Close(true), true, 14));
        offerWin = dim; AddChild(dim);
        dim.Modulate = new Color(1, 1, 1, 0); dim.CreateTween().TweenProperty(dim, "modulate:a", 1f, .18f);
        panel.Scale = new Vector2(.92f, .92f); panel.PivotOffset = new Vector2(380, 240); panel.CreateTween().TweenProperty(panel, "scale", Vector2.One, .22f).SetTrans(Tween.TransitionType.Back).SetEase(Tween.EaseType.Out);
    }
    static readonly Color OfferGain = new("#5cf08a"), OfferLoss = new("#ff5a4a");

    /// <summary>두 나라를 둘러싼 네모를 잘라 작은 그림으로: 바다·빈 땅·두 나라 색, 오갈 땅은 초록/빨강 줄무늬</summary>
    ImageTexture OfferMap(Proposal p, int ow, int oh)
    {
        int a = W.Player, b = p.From; int W_ = W.W;
        bool gainHome = p.Terms?.Any(t => t.Key == "home" && !t.Give) == true, giveHome = p.Terms?.Any(t => t.Key == "give_home" && t.Give) == true;
        // 범위: 두 나라 땅 (날짜변경선은 a 수도 기준으로 펼친다)
        int ax = W.N[a].Cap % W_; int minX = int.MaxValue, maxX = int.MinValue, minY = int.MaxValue, maxY = int.MinValue;
        foreach (int q in W.LandList) { int o = W.Owner[q]; if (o != a && o != b) continue; int x = q % W_, y = q / W_; int dx = x - ax; if (dx > W_ / 2) dx -= W_; else if (dx < -W_ / 2) dx += W_; minX = Math.Min(minX, dx); maxX = Math.Max(maxX, dx); minY = Math.Min(minY, y); maxY = Math.Max(maxY, y); }
        if (minX == int.MaxValue) { minX = -50; maxX = 50; minY = W.N[a].Cap / W_ - 40; maxY = minY + 80; }
        int pad = 24; minX -= pad; maxX += pad; minY = Math.Max(0, minY - pad); maxY = Math.Min(W.H - 1, maxY + pad);
        float bw = maxX - minX + 1, bh = maxY - minY + 1; float s = Math.Max(bw / ow, bh / oh);
        int iw = Math.Max(1, (int)(bw / s)), ih = Math.Max(1, (int)(bh / s));
        var img = Image.CreateEmpty(iw, ih, false, Image.Format.Rgba8);
        Color sea = new(.06f, .14f, .2f), land = new(.29f, .32f, .25f);
        for (int iy = 0; iy < ih; iy++)
            for (int ix = 0; ix < iw; ix++)
            {
                int y = minY + (int)(iy * s), x = ((ax + minX + (int)(ix * s)) % W_ + W_) % W_; int q = y * W_ + x;
                Color c;
                if (!W.IsLand(q)) c = sea;
                else
                {
                    int o = W.Owner[q];
                    c = o == a ? W.N[a].Info.Col : o == b ? W.N[b].Info.Col : o >= 0 ? W.N[o].Info.Col.Darkened(.55f) : land;
                    bool stripe = ((ix + iy) & 3) < 2;
                    if (gainHome && W.Home[q] == a && o == b) c = stripe ? OfferGain : c.Lerp(OfferGain, .5f);
                    if (giveHome && W.Home[q] == b && o == a) c = stripe ? OfferLoss : c.Lerp(OfferLoss, .5f);
                }
                img.SetPixel(ix, iy, c);
            }
        return ImageTexture.CreateFromImage(img);
    }
}
