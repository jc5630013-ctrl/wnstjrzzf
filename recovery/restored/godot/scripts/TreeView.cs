using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>트리의 칸 하나 (연구 또는 중점)</summary>
public sealed class TreeNodeView
{
    public string Id, Icon, Title; public int Col, Row; public Color Tint; public string[] Pre = Array.Empty<string>();
    public int State;          // 0 잠김, 1 고를 수 있음, 2 진행 중, 3 완료
    public float Prog;         // 진행 중일 때 0~1
    public bool Key;           // 시대를 넘기는 핵심 (★)
}

/// <summary>
/// 그림 트리: 열(시대·단계) × 줄(갈래)에 아이콘 칸을 놓고, 앞선 칸과 곡선으로 잇는다.
/// 완료 = 초록, 진행 중 = 금색으로 숨 쉬듯 빛나며 둘레에 진행 고리, 고를 수 있음 = 또렷, 잠김 = 흐리게.
/// 마우스를 올리면 Hovered, 누르면 Clicked 이벤트. 위쪽 띠(Bands)는 시대 구분, 왼쪽 글자(RowLabels)는 갈래 이름.
/// </summary>
public partial class TreeView : Control
{
    public const float ColW = 112, RowH = 96, Left = 116, Top = 44, Box = 54;
    public List<TreeNodeView> Nodes = new();
    public List<(int from, int to, string name)> Bands = new();      // 열 범위와 이름 (시대)
    public List<(int row, string name, Color c, string icon)> RowLabels = new();
    public event Action<TreeNodeView> Hovered, Clicked;
    public TreeNodeView Hover, Sel;
    double t0;

    public static Vector2 Center(int col, int row) => new(Left + col * ColW + ColW / 2, Top + row * RowH + Box / 2 + 6);
    public Vector2 NodeCenter(TreeNodeView n) => Center(n.Col, n.Row);

    public void Fit()
    {
        int cols = Nodes.Count == 0 ? 1 : Nodes.Max(n => n.Col) + 1, rows = Math.Max(RowLabels.Count, Nodes.Count == 0 ? 1 : Nodes.Max(n => n.Row) + 1);
        CustomMinimumSize = new Vector2(Left + cols * ColW + 16, Top + rows * RowH + 8);
        QueueRedraw();
    }

    public override void _Ready() { MouseFilter = MouseFilterEnum.Stop; t0 = Time.GetTicksMsec() / 1000.0; }
    public override void _Process(double delta) { if (IsVisibleInTree() && Nodes.Any(n => n.State == 2 || n == Hover)) QueueRedraw(); }

    TreeNodeView At(Vector2 p) => Nodes.FirstOrDefault(n => { var c = NodeCenter(n); return Math.Abs(p.X - c.X) <= Box / 2 + 4 && Math.Abs(p.Y - c.Y) <= Box / 2 + 16; });
    public override void _GuiInput(InputEvent e)
    {
        if (e is InputEventMouseMotion mm) { var h = At(mm.Position); if (h != Hover) { Hover = h; Hovered?.Invoke(h); QueueRedraw(); } MouseDefaultCursorShape = h != null ? CursorShape.PointingHand : CursorShape.Arrow; }
        else if (e is InputEventMouseButton mb && mb.Pressed && mb.ButtonIndex == MouseButton.Left) { var h = At(mb.Position); Sel = h; Clicked?.Invoke(h); QueueRedraw(); AcceptEvent(); }
    }
    public override void _Notification(int what) { if (what == NotificationMouseExit && Hover != null) { Hover = null; Hovered?.Invoke(null); QueueRedraw(); } }

    public override void _Draw()
    {
        float now = (float)(Time.GetTicksMsec() / 1000.0 - t0); Font font = (Font)Ui.Body ?? ThemeDB.FallbackFont; var sz = Size;
        // 시대 띠: 번갈아 옅은 배경, 위에 이름
        for (int i = 0; i < Bands.Count; i++)
        {
            var (a, b, name) = Bands[i]; float x0 = Left + a * ColW, x1 = Left + (b + 1) * ColW;
            DrawRect(new Rect2(x0, 0, x1 - x0, sz.Y), i % 2 == 0 ? new Color(1, 1, 1, .025f) : new Color(0, 0, 0, .12f));
            DrawLine(new Vector2(x0, 0), new Vector2(x0, sz.Y), new Color(Ui.Line, .6f), 1);
            DrawString(font, new Vector2(x0 + 10, 22), name, HorizontalAlignment.Left, x1 - x0 - 20, 15, Ui.Brass);
        }
        // 갈래 줄: 왼쪽 이름과 옅은 가로선
        foreach (var (row, name, c, icon) in RowLabels)
        {
            float y = Top + row * RowH + Box / 2 + 6;
            DrawLine(new Vector2(Left, y), new Vector2(sz.X, y), new Color(c, .08f), 1);
            if (icon != null) { var tex = Sprites.Big(icon, 2); DrawTextureRect(tex, new Rect2(10, y - 22, 24, 24 * tex.GetHeight() / (float)tex.GetWidth()), false); }
            DrawString(font, new Vector2(10, y + 18), name, HorizontalAlignment.Left, Left - 14, 13, c);
        }
        // 잇는 선 (뒤에): 앞선 칸의 오른쪽에서 이 칸의 왼쪽으로 부드러운 곡선
        var byId = Nodes.ToDictionary(n => n.Id);
        foreach (var n in Nodes)
            foreach (var pid in n.Pre)
            {
                if (!byId.TryGetValue(pid, out var p)) continue;
                var a = NodeCenter(p) + new Vector2(Box / 2 + 2, 0); var b = NodeCenter(n) - new Vector2(Box / 2 + 2, 0);
                var col = n.State == 3 ? Ui.Good : p.State == 3 ? new Color(Ui.Brass, .8f) : new Color(Ui.Line, .9f);
                float w = n.State == 3 || p.State == 3 ? 3 : 2; float mx = (b.X - a.X) * .5f;
                var pts = new Vector2[17];
                for (int i = 0; i <= 16; i++) { float t = i / 16f, u = 1 - t; pts[i] = u * u * u * a + 3 * u * u * t * (a + new Vector2(mx, 0)) + 3 * u * t * t * (b - new Vector2(mx, 0)) + t * t * t * b; }
                DrawPolyline(pts, col, w, true);
            }
        // 칸
        foreach (var n in Nodes)
        {
            var c = NodeCenter(n); var r = new Rect2(c - new Vector2(Box / 2, Box / 2), new Vector2(Box, Box));
            bool hov = n == Hover || n == Sel; float pulse = n.State == 2 ? .5f + .5f * MathF.Sin(now * 3.2f) : 0;
            var bg = n.State == 3 ? new Color(Ui.Good, .22f) : n.State == 2 ? new Color(Ui.Brass, .18f + .1f * pulse) : n.State == 1 ? Ui.Panel2 : new Color(.08f, .1f, .12f, .9f);
            var bd = n.State == 3 ? Ui.Good : n.State == 2 ? Ui.Brass : n.State == 1 ? n.Tint : Ui.Line;
            if (n.State == 2) DrawStyleBox(Ui.Box(new Color(Ui.Brass, .0f), new Color(Ui.Brass, .25f + .35f * pulse), 14, 0, 0), r.Grow(5 + 2 * pulse));
            if (hov) r = r.Grow(3);
            DrawStyleBox(Ui.Box(bg, bd, 10, 0, 0), r);
            if (n.Key) DrawStyleBox(Ui.Box(new Color(0, 0, 0, 0), new Color(Ui.Brass, .9f), 12, 0, 0), r.Grow(3));
            var tex = Sprites.Big(n.Icon, 3); float s = Math.Min(34f / tex.GetWidth(), 34f / tex.GetHeight());
            var ts = new Vector2(tex.GetWidth(), tex.GetHeight()) * s;
            DrawTextureRect(tex, new Rect2(c - ts / 2, ts), false, n.State == 0 ? new Color(1, 1, 1, .35f) : Colors.White);
            // 진행 고리
            if (n.State == 2) { DrawArc(c, Box / 2 + 9, -Mathf.Pi / 2, -Mathf.Pi / 2 + Mathf.Tau * Math.Clamp(n.Prog, 0, 1), 40, Ui.Brass, 3, true); }
            // 완료 표시와 핵심 표시
            if (n.State == 3) { var k = r.Position + new Vector2(r.Size.X - 6, 6); DrawCircle(k, 7, Ui.Good); DrawPolyline(new[] { k + new Vector2(-3.5f, 0), k + new Vector2(-1, 2.5f), k + new Vector2(3.5f, -2.5f) }, new Color("#0b1310"), 2); }
            if (n.Key) DrawString(font, r.Position + new Vector2(-2, 10), "★", HorizontalAlignment.Left, 20, 15, Ui.Brass);
            // 이름 (칸 아래, 두 줄까지)
            var tc = n.State == 0 ? new Color(Ui.Muted, .7f) : n.State == 3 ? Ui.Good : Ui.Ink;
            DrawMultilineString(font, new Vector2(c.X - ColW / 2 + 4, r.End.Y + 14), n.Title, HorizontalAlignment.Center, ColW - 8, 11, 2, tc);
        }
    }
}
