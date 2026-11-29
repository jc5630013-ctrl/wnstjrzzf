using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 점령지 반환 창: 우리가 가진 상대 본토를 지역별로 보여 주고, 돌려줄 지역을 골라 돌려준다.
/// 고른 만큼 악명이 줄고 관계가 오른다 (많이 돌려줄수록 크게).
/// </summary>
public partial class Hud
{
    Control retWin;
    public void OpenReturn(int t)
    {
        retWin?.QueueFree();
        var held = W.HeldHomeByRegion(W.Player, t).OrderByDescending(kv => kv.Value).ToList(); if (held.Count == 0) return;
        var dim = new ColorRect { Color = new Color(.02f, .027f, .035f, .55f) }; dim.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        var center = new CenterContainer(); center.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect); dim.AddChild(center);
        var panel = Ui.Glass(null, 18, 14); center.AddChild(panel);
        var v = new VBoxContainer(); v.AddThemeConstantOverride("separation", 8); v.CustomMinimumSize = new Vector2(380, 0); panel.AddChild(v);
        var n = W.N[t];
        var hh = new HBoxContainer(); hh.AddThemeConstantOverride("separation", 8); hh.AddChild(Ui.FlagRect(n.Info, 18)); hh.AddChild(Ui.L(Loc.T("ret.title", n.Name), 20, Ui.Brass, Ui.Display)); v.AddChild(hh);
        var hint = Ui.L(Loc.T("ret.hint"), 12, Ui.Muted); hint.AutowrapMode = TextServer.AutowrapMode.WordSmart; v.AddChild(hint);
        var sc = new ScrollContainer { CustomMinimumSize = new Vector2(360, Math.Min(320, 30 * held.Count + 8)), HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled }; v.AddChild(sc);
        var list = new VBoxContainer(); list.AddThemeConstantOverride("separation", 2); list.SizeFlagsHorizontal = SizeFlags.ExpandFill; sc.AddChild(list);
        var boxes = new List<(CheckBox cb, int r, int px)>();
        var sum = Ui.L("", 13, Ui.Good);
        void Upd()
        {
            int px = boxes.Where(b => b.cb.ButtonPressed).Sum(b => b.px);
            sum.Text = px == 0 ? Loc.T("ret.none") : Loc.T("ret.sum", (px / W.K).ToString("N0"), (int)W.ReturnDrop(px), (int)Math.Min(30, 5 + px / (float)W.K * .2f));
        }
        foreach (var (r, px) in held)
        {
            var cb = new CheckBox { Text = $"{(r >= 0 ? W.RegionName(r) : Loc.T("ret.other"))} · {Loc.T("ret.cells", (px / W.K).ToString("N0"))}", ButtonPressed = false, FocusMode = FocusModeEnum.None };
            cb.AddThemeFontSizeOverride("font_size", 13); cb.Toggled += _ => Upd(); list.AddChild(cb); boxes.Add((cb, r, px));
        }
        var row = new HBoxContainer(); row.AddThemeConstantOverride("separation", 8); v.AddChild(row);
        row.AddChild(Ui.Btn(Loc.T("ret.all"), () => { bool all = boxes.Any(b => !b.cb.ButtonPressed); foreach (var b in boxes) b.cb.SetPressedNoSignal(all); Upd(); }, false, 12));
        row.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill });
        v.AddChild(sum); Upd();
        var act = new HBoxContainer(); act.AddThemeConstantOverride("separation", 8); act.Alignment = BoxContainer.AlignmentMode.End; v.AddChild(act);
        act.AddChild(Ui.Btn(Loc.T("ret.cancel"), () => { dim.QueueFree(); retWin = null; }));
        act.AddChild(Ui.Btn(Loc.T("ret.ok"), () =>
        {
            var regs = boxes.Where(b => b.cb.ButtonPressed).Select(b => b.r).ToHashSet(); if (regs.Count == 0) { Toast(Loc.T("ret.none")); return; }
            var (cells, d) = W.ReturnLand(W.Player, t, regs);
            Toast(Loc.T("ctx.returned", n.Short, cells.ToString("N0"), (int)d)); Log(Loc.T("ctx.returned", n.Name, cells.ToString("N0"), (int)d), false);
            dim.QueueFree(); retWin = null; Refresh();
        }, true));
        retWin = dim; AddChild(dim);
        panel.PivotOffset = panel.Size / 2; dim.Modulate = new Color(1, 1, 1, 0); dim.CreateTween().TweenProperty(dim, "modulate:a", 1f, .15f);
    }
}
