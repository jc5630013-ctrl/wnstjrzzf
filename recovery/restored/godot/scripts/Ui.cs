using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 웹 프로토타입과 같은 "작전실" 화면 스타일: 어두운 유리 패널, 황동색 강조, 명조 제목, 고딕 본문, 고정폭 숫자.
/// 테마, 자주 쓰는 부품(라벨·버튼·게이지·행), 직접 그린 아이콘, 국기 텍스처를 한곳에 모았다.
/// </summary>
public static class Ui
{
    public static readonly Color Bg = new(.051f, .063f, .075f), GlassBg = new(.059f, .075f, .09f, .97f), Panel2 = new(.11f, .137f, .165f),
        Line = new(.173f, .208f, .243f), Ink = new(.9f, .918f, .933f), Muted = new(.64f, .68f, .72f), Brass = new(.851f, .663f, .247f),
        Danger = new(.878f, .341f, .294f), Good = new(.361f, .761f, .541f), Gold = new(1f, .82f, .4f), Violet = new(.84f, .77f, 1f);

    public static SystemFont Display, Body, Mono;
    public static Theme Theme;

    public static StyleBoxFlat Box(Color bg, Color border, int radius = 8, int padH = 12, int padV = 8, int bw = 1)
    {
        var b = new StyleBoxFlat
        {
            BgColor = bg, BorderColor = border,
            BorderWidthLeft = bw, BorderWidthRight = bw, BorderWidthTop = bw, BorderWidthBottom = bw,
            CornerRadiusTopLeft = radius, CornerRadiusTopRight = radius, CornerRadiusBottomLeft = radius, CornerRadiusBottomRight = radius,
            ContentMarginLeft = padH, ContentMarginRight = padH, ContentMarginTop = padV, ContentMarginBottom = padV,
        };
        return b;
    }

    /// <summary>
    /// 언어별 글꼴: 같은 한자도 나라마다 모양이 달라 일본어·중국어는 그 언어 글꼴을 먼저 쓴다.
    /// 다른 글자는 대체 글꼴(fallback)로 채운다. 출시 때는 Noto 글꼴을 함께 넣는다.
    /// </summary>
    public static void SetLangFonts(string lang)
    {
        if (Body == null) return;
        string[] ko = { "Noto Sans KR", "Malgun Gothic", "Gulim" }, ja = { "Noto Sans JP", "Yu Gothic UI", "Yu Gothic", "Meiryo", "MS Gothic" }, zh = { "Noto Sans SC", "Microsoft YaHei UI", "Microsoft YaHei", "SimHei" };
        string[] serifKo = { "Noto Serif KR", "HCR Batang", "Batang" }, serifJa = { "Noto Serif JP", "Yu Mincho", "MS Mincho" }, serifZh = { "Noto Serif SC", "SimSun", "Microsoft YaHei" };
        var (body, serif) = lang switch { "ja" => (ja, serifJa), "zh" => (zh, serifZh), _ => (ko, serifKo) };
        Body.FontNames = body; Display.FontNames = serif; Mono.FontNames = new[] { "Consolas" }.Concat(body).ToArray();
        // 빠진 글자는 나머지 언어 글꼴에서 (예: 한국어 화면의 일본 나라 이름)
        // 게임에 함께 넣은 Noto Sans JP·SC(OFL): 어느 컴퓨터에서든 일본어·중국어 글자가 빠지지 않게 맨 앞 대체 글꼴로
        var fb = new Godot.Collections.Array<Font>();
        foreach (var path in lang == "zh" ? new[] { "res://fonts/NotoSansSC.ttf", "res://fonts/NotoSansJP.ttf" } : new[] { "res://fonts/NotoSansJP.ttf", "res://fonts/NotoSansSC.ttf" })
            if (ResourceLoader.Exists(path) && GD.Load<FontFile>(path) is FontFile ff) fb.Add(ff);
        fb.Add(new SystemFont { FontNames = ko }); fb.Add(new SystemFont { FontNames = ja }); fb.Add(new SystemFont { FontNames = zh });
        Body.Fallbacks = fb; Display.Fallbacks = fb; Mono.Fallbacks = fb;
    }

    public static void Init()
    {
        Display = new SystemFont { FontNames = new[] { "Noto Serif KR", "HCR Batang", "Batang" }, FontWeight = 800 };
        Body = new SystemFont { FontNames = new[] { "Noto Sans KR", "Malgun Gothic", "Gulim" } };
        Mono = new SystemFont { FontNames = new[] { "Consolas", "Noto Sans KR", "Malgun Gothic" } };
        SetLangFonts(Loc.Lang);
        var t = new Theme { DefaultFont = Body, DefaultFontSize = 14 };

        t.SetColor("font_color", "Label", Ink);

        // 버튼: 기본 어두운 칸, 마우스를 올리면 테두리가 밝아지고, 눌리면(선택) 황동색
        t.SetStylebox("normal", "Button", Box(Panel2, Line, 6, 10, 5));
        t.SetStylebox("hover", "Button", Box(Panel2, Muted, 6, 10, 5));
        t.SetStylebox("pressed", "Button", Box(Brass, Brass, 6, 10, 5));
        t.SetStylebox("hover_pressed", "Button", Box(Brass.Lightened(.08f), Brass, 6, 10, 5));
        t.SetStylebox("disabled", "Button", Box(new Color(Panel2, .5f), new Color(Line, .5f), 6, 10, 5));
        t.SetStylebox("focus", "Button", new StyleBoxEmpty());
        t.SetColor("font_color", "Button", Ink);
        t.SetColor("font_hover_color", "Button", Ink);
        t.SetColor("font_pressed_color", "Button", new Color(.106f, .078f, .02f));
        t.SetColor("font_hover_pressed_color", "Button", new Color(.106f, .078f, .02f));
        t.SetColor("font_disabled_color", "Button", new Color(Ink, .4f));
        t.SetColor("icon_pressed_color", "Button", new Color(.106f, .078f, .02f));

        t.SetStylebox("panel", "PanelContainer", Box(GlassBg, Line, 10, 12, 10));
        t.SetStylebox("normal", "LineEdit", Box(Panel2, Line, 6, 10, 7));
        t.SetStylebox("focus", "LineEdit", Box(Panel2, Brass, 6, 10, 7));
        t.SetColor("font_color", "LineEdit", Ink);
        t.SetColor("font_placeholder_color", "LineEdit", Muted);

        t.SetStylebox("panel", "ItemList", Box(new Color(0, 0, 0, 0), new Color(0, 0, 0, 0), 6, 0, 0, 0));
        t.SetStylebox("focus", "ItemList", new StyleBoxEmpty());
        t.SetStylebox("selected", "ItemList", Box(new Color(.165f, .141f, .071f), Brass, 6, 6, 4));
        t.SetStylebox("selected_focus", "ItemList", Box(new Color(.165f, .141f, .071f), Brass, 6, 6, 4));
        t.SetStylebox("hovered", "ItemList", Box(Panel2, Muted, 6, 6, 4));
        t.SetColor("font_color", "ItemList", Ink);
        t.SetColor("font_selected_color", "ItemList", Brass);
        t.SetConstant("v_separation", "ItemList", 6);
        t.SetConstant("h_separation", "ItemList", 8);

        t.SetStylebox("background", "ProgressBar", Box(Panel2, Panel2, 4, 0, 0, 0));
        t.SetStylebox("fill", "ProgressBar", Box(Good, Good, 4, 0, 0, 0));

        t.SetStylebox("slider", "HSlider", Box(Panel2, Line, 4, 0, 3));
        t.SetStylebox("grabber_area", "HSlider", Box(Brass, Brass, 4, 0, 3, 0));
        t.SetStylebox("grabber_area_highlight", "HSlider", Box(Brass, Brass, 4, 0, 3, 0));

        t.SetStylebox("panel", "TooltipPanel", Box(new Color(.043f, .055f, .067f), Brass, 6, 10, 8));
        t.SetColor("font_color", "TooltipLabel", Ink);
        Theme = t;
    }

    // ---------- small builders ----------
    public static Label L(string text, int size = 14, Color? col = null, Font font = null, bool wrap = false)
    {
        var l = new Label { Text = text };
        if (font != null) l.AddThemeFontOverride("font", font);
        l.AddThemeFontSizeOverride("font_size", size);
        if (col.HasValue) l.AddThemeColorOverride("font_color", col.Value);
        if (wrap) l.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        return l;
    }
    public static Label H(string text) => L(text, 11, Muted);   // 작은 회색 머리말 (웹의 h2)

    public static Button Btn(string text, Action onPress = null, bool toggle = false, int size = 14)
    {
        var b = new Button { Text = text, ToggleMode = toggle, FocusMode = Control.FocusModeEnum.None };
        b.AddThemeFontSizeOverride("font_size", size);
        if (onPress != null) b.Pressed += onPress;
        b.Pressed += () => Sfx.Play("click", .05f, .45f);   // 모든 버튼에 짧고 작은 딸깍 소리
        HoverAnim(b);
        return b;
    }

    // ---------- 공통 애니메이션 ----------
    /// <summary>버튼: 마우스를 올리면 살짝 밝아지고 커지며, 누르면 살짝 눌린다 (가운데를 기준으로)</summary>
    public static void HoverAnim(Button b)
    {
        b.Resized += () => b.PivotOffset = b.Size / 2;
        Tween tw = null;
        void To(float s, float bright, float dur) { tw?.Kill(); tw = b.CreateTween().SetParallel(); tw.TweenProperty(b, "scale", new Vector2(s, s), dur).SetTrans(Tween.TransitionType.Quad).SetEase(Tween.EaseType.Out); tw.TweenProperty(b, "self_modulate", new Color(bright, bright, bright), dur); }
        b.MouseEntered += () => { if (!b.Disabled) To(1.02f, 1.07f, .1f); };
        b.MouseExited += () => To(1f, 1f, .15f);
        b.ButtonDown += () => { if (!b.Disabled) To(.97f, 1.03f, .05f); };
        b.ButtonUp += () => To(b.IsHovered() ? 1.02f : 1f, b.IsHovered() ? 1.07f : 1f, .08f);
    }
    /// <summary>창이 열릴 때: 살짝 작게 시작해 튕기듯 제 크기로, 투명에서 또렷하게</summary>
    public static void Pop(Control c)
    {
        c.Modulate = new Color(1, 1, 1, 0); c.Scale = new Vector2(.97f, .97f);
        Callable.From(() =>
        {
            if (!GodotObject.IsInstanceValid(c)) return; c.PivotOffset = c.Size / 2;
            var tw = c.CreateTween().SetParallel();
            tw.TweenProperty(c, "scale", Vector2.One, .16f).SetTrans(Tween.TransitionType.Cubic).SetEase(Tween.EaseType.Out);
            tw.TweenProperty(c, "modulate:a", 1f, .12f);
        }).CallDeferred();
    }
    /// <summary>숫자 글자: 늘면 초록·줄면 빨강으로 바뀌었다가 원래 색으로, 살짝 커졌다 돌아온다</summary>
    public static void Flash(Label l, bool up, Color baseCol)
    {
        if (l.HasMeta("flashing")) return; l.SetMeta("flashing", true);
        var c = up ? Good : Danger; l.AddThemeColorOverride("font_color", c); l.PivotOffset = l.Size / 2;
        var tw = l.CreateTween();
        tw.TweenProperty(l, "scale", new Vector2(1.06f, 1.06f), .07f).SetTrans(Tween.TransitionType.Quad).SetEase(Tween.EaseType.Out);
        tw.TweenProperty(l, "scale", Vector2.One, .15f).SetTrans(Tween.TransitionType.Cubic).SetEase(Tween.EaseType.Out);
        tw.TweenMethod(Callable.From<float>(t => l.AddThemeColorOverride("font_color", c.Lerp(baseCol, t))), 0f, 1f, .5f);
        tw.TweenCallback(Callable.From(() => l.RemoveMeta("flashing")));
    }
    /// <summary>어두운 배경 창(dim) 안의 첫 패널을 찾아 Pop (배경은 그대로 두고 창만 튕기게)</summary>
    public static void PopPanel(Control root)
    {
        PanelContainer Find(Node n) { foreach (var c in n.GetChildren()) { if (c is PanelContainer p) return p; var r = Find(c); if (r != null) return r; } return null; }
        var pnl = Find(root); if (pnl != null) Pop(pnl);
        root.Modulate = new Color(1, 1, 1, 0); root.CreateTween().TweenProperty(root, "modulate:a", 1f, .15f);
    }
    /// <summary>막대: 새 값으로 부드럽게 따라간다 (줄어드는 쪽으로 크게 바뀌면 새로 시작한 것이니 바로)</summary>
    public static void Ease(ProgressBar b, double v) { b.Value = v < b.Value - 30 ? v : b.Value + (v - b.Value) * .35; }

    public static PanelContainer Glass(Control child = null, int padH = 12, int padV = 10)
    {
        var p = new PanelContainer();
        if (padH != 12 || padV != 10) p.AddThemeStyleboxOverride("panel", Box(GlassBg, Line, 10, padH, padV));
        if (child != null) p.AddChild(child);
        return p;
    }

    /// <summary>"이름 ............ 값" 한 줄 (값은 고정폭 숫자)</summary>
    public static (HBoxContainer row, Label value) Row(string name, Color? valueCol = null)
    {
        var h = new HBoxContainer();
        var n = L(name, 14, Muted); n.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill; h.AddChild(n);
        var v = L("", 14, valueCol ?? Ink, Mono); v.HorizontalAlignment = HorizontalAlignment.Right; h.AddChild(v);
        return (h, v);
    }

    public static ProgressBar Meter(Color fill, float height = 8)
    {
        var p = new ProgressBar { MinValue = 0, MaxValue = 100, ShowPercentage = false, CustomMinimumSize = new Vector2(0, height) };
        p.AddThemeStyleboxOverride("fill", Box(fill, fill, 4, 0, 0, 0));
        return p;
    }

    /// <summary>
    /// 긴 설명을 읽기 좋게 줄바꿈한다: 한글·한자·가나가 섞인 줄은 약 24자, 라틴 문자는 약 44자에서
    /// 띄어쓰기 자리로 끊는다(띄어쓰기가 없는 일본어·중국어는 글자 단위로). 이미 있는 줄바꿈은 그대로 둔다.
    /// </summary>
    public static string Wrap(string s)
    {
        if (string.IsNullOrEmpty(s)) return s;
        var sb = new System.Text.StringBuilder();
        foreach (var line in s.Split('\n'))
        {
            if (sb.Length > 0) sb.Append('\n');
            bool wide = line.Any(c => c >= 0x1100); int max = wide ? 24 : 44, start = 0;
            while (line.Length - start > max)
            {
                int cut = line.LastIndexOf(' ', start + max, max);
                if (cut <= start) cut = start + max;   // 띄어쓰기가 없으면 글자 수로
                sb.Append(line, start, cut - start).Append('\n');
                start = cut; while (start < line.Length && line[start] == ' ') start++;
            }
            sb.Append(line, start, line.Length - start);
        }
        return sb.ToString();
    }
    /// <summary>화면에 뜨는 모든 툴팁을 Wrap으로 줄바꿈한다 (툴팁 글상자가 트리에 붙는 순간 글자를 고친다)</summary>
    public static void HookTooltips(SceneTree tree)
    {
        tree.NodeAdded += n =>
        {
            if (n is Label l && n.GetParent() is PopupPanel && l.Text.Length > 24) { var w = Wrap(l.Text); if (w != l.Text) l.Text = w; }
        };
    }
    public static string Stars(float power)
    {
        int k = Math.Clamp((int)MathF.Round((power - .7f) / .9f * 4) + 1, 1, 5);
        return new string('★', k) + new string('☆', 5 - k);
    }

    // ---------- drawn icons (이모지 대신 직접 그린 픽셀 아이콘) ----------
    static ImageTexture Icon(int w, int h, Action<Image> draw)
    {
        var img = Image.CreateEmpty(w, h, false, Image.Format.Rgba8);
        img.Fill(new Color(0, 0, 0, 0)); draw(img);
        return ImageTexture.CreateFromImage(img);
    }
    static void Rect(Image img, int x, int y, int w, int h, Color c) { for (int j = y; j < y + h; j++) for (int i = x; i < x + w; i++) img.SetPixel(i, j, c); }
    static ImageTexture pause;
    public static ImageTexture PauseIcon => pause ??= Icon(14, 14, img => { Rect(img, 3, 2, 3, 10, Ink); Rect(img, 8, 2, 3, 10, Ink); });
    static ImageTexture coin;
    public static ImageTexture CoinIcon => coin ??= Icon(14, 14, img =>
    {
        var k = new Color(.08f, .09f, .11f); var y = new Color(.886f, .761f, .353f); var f = Gold;
        for (int j = 0; j < 14; j++) for (int i = 0; i < 14; i++)
        {
            float d = MathF.Sqrt((i - 6.5f) * (i - 6.5f) + (j - 6.5f) * (j - 6.5f));
            if (d <= 6.8f) img.SetPixel(i, j, d > 5.6f ? k : y);
        }
        Rect(img, 5, 4, 4, 1, f); Rect(img, 5, 4, 1, 6, f); Rect(img, 5, 9, 4, 1, f); Rect(img, 5, 6, 3, 1, f);
    });

    // ---------- flags ----------
    static readonly Dictionary<int, Texture2D> flags = new();
    public static void ResetFlag(int id) => flags.Remove(id);   // 새 나라가 태어나면 국기를 다시 만든다
    public static Texture2D Flag(NationInfo n)
    {
        if (flags.TryGetValue(n.Id, out var t)) return t;
        string path = n.Iso != null ? $"res://flags/{n.Iso}.png" : null;
        if (path != null && ResourceLoader.Exists(path)) t = GD.Load<Texture2D>(path);
        else if (n.FormFlag) t = Icon(18, 12, img => { img.Fill(n.Col); Rect(img, 0, 4, 18, 4, new Color(.95f, .93f, .88f)); Rect(img, 0, 8, 18, 4, n.Col.Darkened(.4f)); Rect(img, 7, 3, 4, 6, new Color(1f, .82f, .3f)); Rect(img, 8, 2, 2, 8, new Color(1f, .82f, .3f)); });   // 결성 국가: 가로 삼색 + 금빛 별
        else if (n.Reserve) t = Icon(18, 12, img => { img.Fill(n.Col); Rect(img, 6, 0, 6, 12, new Color(.95f, .93f, .88f)); Rect(img, 12, 0, 6, 12, n.Col.Darkened(.35f)); });   // 새 나라: 세로 삼색기
        else t = Icon(18, 12, img => { img.Fill(n.Col); Rect(img, 0, 0, 18, 1, new Color(0, 0, 0, .5f)); });
        flags[n.Id] = t; return t;
    }
    public static TextureRect FlagRect(NationInfo n, float h)
    {
        return new TextureRect
        {
            Texture = Flag(n), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered,
            CustomMinimumSize = new Vector2(MathF.Round(h * 1.5f), h), SizeFlagsVertical = Control.SizeFlags.ShrinkCenter,
        };
    }
}
