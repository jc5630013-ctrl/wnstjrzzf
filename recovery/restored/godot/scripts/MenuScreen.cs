using System;
using System.Collections.Generic;
using Godot;

namespace Frontline;

/// <summary>메인 메뉴: 제목, 계속하기, 새 게임, 저장 슬롯, 난이도, 언어, 게임 방법. 웹 프로토타입과 같은 구성.</summary>
public partial class MenuScreen : Control
{
    public Action OnContinue, OnNewGame;
    public Action<int> OnLoad;   // 슬롯 불러오기
    public int Diff = 1;
    bool canContinue;
    readonly List<Button> diffBtns = new();
    Label diffDesc;

    public override void _Ready()
    {
        Theme = Ui.Theme;
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        MouseFilter = MouseFilterEnum.Stop;
        Loc.Changed += Build;
        Build();
    }
    public override void _ExitTree() => Loc.Changed -= Build;

    static Button Primary(string text, Action a, bool brass)
    {
        var b = Ui.Btn(text, a, false, 17);
        var bg = brass ? Ui.Brass : Ui.Panel2; var bd = brass ? Ui.Brass : Ui.Line;
        b.AddThemeStyleboxOverride("normal", Ui.Box(bg, bd, 6, 10, 10));
        b.AddThemeStyleboxOverride("hover", Ui.Box(brass ? Ui.Brass.Lightened(.08f) : Ui.Panel2, brass ? Ui.Brass : Ui.Muted, 6, 10, 10));
        if (brass) { b.AddThemeColorOverride("font_color", new Color(.106f, .078f, .02f)); b.AddThemeColorOverride("font_hover_color", new Color(.106f, .078f, .02f)); }
        return b;
    }

    void Build()
    {
        foreach (var c in GetChildren()) { RemoveChild(c); c.QueueFree(); }
        diffBtns.Clear();
        var dim = new ColorRect { Color = new Color(.02f, .027f, .035f, .62f), MouseFilter = MouseFilterEnum.Ignore };
        dim.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect); AddChild(dim);
        var center = new CenterContainer(); center.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect); AddChild(center);
        var panel = Ui.Glass(null, 22, 20); panel.CustomMinimumSize = new Vector2(460, 0); center.AddChild(panel);
        var v = new VBoxContainer(); v.AddThemeConstantOverride("separation", 12); panel.AddChild(v);

        var title = Ui.L(Loc.T("menu.title"), 54, Ui.Brass, Ui.Display); title.HorizontalAlignment = HorizontalAlignment.Center; v.AddChild(title);
        var tag = Ui.L(Loc.T("menu.tagline"), 14, Ui.Muted); tag.HorizontalAlignment = HorizontalAlignment.Center; v.AddChild(tag);

        var cont = Primary(Loc.T("menu.continue"), () => OnContinue?.Invoke(), true); cont.Visible = canContinue; v.AddChild(cont);
        v.AddChild(Primary(Loc.T("menu.new"), () => OnNewGame?.Invoke(), !canContinue));

        v.AddChild(Ui.H(Loc.T("menu.load")));
        for (int s = 0; s <= 3; s++)
        {
            int slot = s; var meta = World.SlotMeta(s);
            if (s == World.AutoSlot && meta == null) continue;   // 자동 저장은 생긴 뒤에만 보인다
            string label = s == World.AutoSlot ? Loc.T("menu.slot_auto", meta.Value.name, meta.Value.date, meta.Value.cells.ToString("N0"))
                : meta == null ? Loc.T("menu.slot_empty", s) : Loc.T("menu.slot", s, meta.Value.name, meta.Value.date, meta.Value.cells.ToString("N0"));
            var b = Ui.Btn(label,
                meta == null ? null : () => OnLoad?.Invoke(slot), false, 13);
            b.Disabled = meta == null; b.Alignment = HorizontalAlignment.Left; v.AddChild(b);
        }

        v.AddChild(Ui.H(Loc.T("menu.difficulty")));
        var dh = new HBoxContainer(); v.AddChild(dh);
        for (int i = 0; i < 3; i++)
        {
            int d = i; var b = Ui.Btn(Loc.T($"diff.{i}"), () => SetDiff(d), true, 15);
            b.SizeFlagsHorizontal = SizeFlags.ExpandFill; b.AddThemeFontOverride("font", Ui.Display);
            diffBtns.Add(b); dh.AddChild(b);
        }
        diffDesc = Ui.L("", 13, Ui.Muted, null, true); v.AddChild(diffDesc);
        SetDiff(Diff);

        v.AddChild(Ui.H(Loc.T("menu.language")));
        // 언어 7개: 두 줄 격자 (각 언어는 그 언어로 적는다)
        var lh = new GridContainer { Columns = 4 }; lh.AddThemeConstantOverride("h_separation", 6); lh.AddThemeConstantOverride("v_separation", 6); v.AddChild(lh);
        foreach (var (code, label) in Loc.Langs)
        {
            var b = Ui.Btn(label, () => Loc.Set(code), true, 14); b.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            b.SetPressedNoSignal(Loc.Lang == code); lh.AddChild(b);
        }

        // 소리: 음악·효과음 음량 (0이면 끔). 바꾸면 바로 들리고 저장된다
        v.AddChild(Ui.H(Loc.T("menu.sound")));
        foreach (var (key, isMusic) in new[] { ("menu.music", true), ("menu.sfx", false) })
        {
            var row = new HBoxContainer(); row.AddThemeConstantOverride("separation", 10); v.AddChild(row);
            var nl = Ui.L(Loc.T(key), 13, Ui.Ink); nl.CustomMinimumSize = new Vector2(90, 0); row.AddChild(nl);
            var sl = new HSlider { MinValue = 0, MaxValue = 100, Step = 5, Value = (isMusic ? Sfx.MusicVol : Sfx.SfxVol) * 100, SizeFlagsHorizontal = SizeFlags.ExpandFill, SizeFlagsVertical = SizeFlags.ShrinkCenter, FocusMode = FocusModeEnum.None };
            var vl = Ui.L($"{sl.Value:0} / 100", 12, Ui.Muted, Ui.Mono); vl.CustomMinimumSize = new Vector2(70, 0); vl.HorizontalAlignment = HorizontalAlignment.Right;
            row.AddChild(sl); row.AddChild(vl);
            bool m = isMusic;
            sl.ValueChanged += x => { vl.Text = $"{x:0} / 100"; if (m) Sfx.SetVolumes((float)x / 100, Sfx.SfxVol); else { Sfx.SetVolumes(Sfx.MusicVol, (float)x / 100); Sfx.Play("click", .15f); } };
        }

        // 자동 일시정지: 종류마다 켜고 끈다 (두 줄 격자)
        v.AddChild(Ui.H(Loc.T("menu.autopause")));
        var ap = new GridContainer { Columns = 2 }; ap.AddThemeConstantOverride("h_separation", 12); v.AddChild(ap);
        foreach (var k in AutoPauseCfg.Kinds)
        {
            string kind = k; var cb = new CheckBox { Text = Loc.T($"autopause.{kind}.opt"), ButtonPressed = AutoPauseCfg.On(kind), FocusMode = FocusModeEnum.None, SizeFlagsHorizontal = SizeFlags.ExpandFill };
            cb.AddThemeFontSizeOverride("font_size", 13); cb.Toggled += on => AutoPauseCfg.Set(kind, on); ap.AddChild(cb);
        }

        var howBtn = Ui.Btn("▸ " + Loc.T("menu.howto"), null, true, 13); howBtn.Alignment = HorizontalAlignment.Left;
        foreach (var s in new[] { "normal", "hover", "pressed", "hover_pressed" }) howBtn.AddThemeStyleboxOverride(s, new StyleBoxEmpty());
        howBtn.AddThemeColorOverride("font_pressed_color", Ui.Ink); howBtn.AddThemeColorOverride("font_hover_pressed_color", Ui.Ink);
        v.AddChild(howBtn);
        var how = Ui.L(Loc.T("menu.howto.body"), 13, Ui.Muted, null, true); how.Visible = false; v.AddChild(how);
        howBtn.Toggled += on => { how.Visible = on; howBtn.Text = (on ? "▾ " : "▸ ") + Loc.T("menu.howto"); };
    }

    void SetDiff(int d)
    {
        Diff = d;
        for (int k = 0; k < diffBtns.Count; k++) diffBtns[k].SetPressedNoSignal(k == d);
        diffDesc.Text = Loc.T($"diff.{d}.desc");
    }

    public void Open(bool canCont) { canContinue = canCont; Build(); Visible = true; }
}
