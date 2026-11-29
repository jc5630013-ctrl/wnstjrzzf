using System;
using Godot;

namespace Frontline;

/// <summary>
/// 지도 보기 모드: 수치는 있지만 눈에 안 보이던 것을 색으로 덮어 보여 준다.
/// 1 통합(우리 땅: 초록 = 다 됨, 빨강 = 막 점령), 2 불만(우리 땅: 초록 0 → 빨강 100), 3 개발(모든 나라 땅: 진할수록 개발 5),
/// 4 보급(우리 땅: 초록 100% → 빨강 40%). 8픽셀 격자 텍스처를 지도 위에 크게 늘려 그리고, 1초마다 다시 칠한다 (렉 없음).
/// </summary>
public partial class MapModeLayer : Node2D
{
    public int Mode;   // 0 끔
    const int G = 8;
    World w; Image img; ImageTexture tex; int gw, gh; double acc;

    public void Init(World world)
    {
        w = world; gw = (w.W + G - 1) / G; gh = (w.H + G - 1) / G;
        img = Image.CreateEmpty(gw, gh, false, Image.Format.Rgba8); tex = ImageTexture.CreateFromImage(img);
        for (int k = -1; k <= 1; k++) AddChild(new Sprite2D { Texture = tex, Centered = false, Position = new Vector2(k * w.W, 0), Scale = new Vector2(G, G), TextureFilter = TextureFilterEnum.Nearest });
        Visible = false;
    }
    public void SetMode(int m) { Mode = m; Visible = m > 0; acc = 99; }
    public override void _Process(double delta)
    {
        if (Mode == 0 || w == null) return;
        acc += delta; if (acc < 1) return; acc = 0; Repaint();
    }
    static Color Ramp(float good)   // 1 좋음(초록) … 0 나쁨(빨강), 가운데 노랑
    {
        good = Math.Clamp(good, 0, 1);
        return good > .5f ? new Color(1, .85f, .3f).Lerp(new Color(.3f, .85f, .45f), (good - .5f) * 2) : new Color(.95f, .3f, .25f).Lerp(new Color(1, .85f, .3f), good * 2);
    }
    void Repaint()
    {
        int me = w.Player; var clear = new Color(0, 0, 0, 0);
        for (int cy = 0; cy < gh; cy++)
            for (int cx = 0; cx < gw; cx++)
            {
                int x = Math.Min(w.W - 1, cx * G + G / 2), y = Math.Min(w.H - 1, cy * G + G / 2), p = y * w.W + x, o = w.Owner[p];
                Color c = clear;
                if (o >= 0 && w.IsLand(p))
                {
                    int r = w.Reg != null ? w.Reg[p] : -1;
                    switch (Mode)
                    {
                        case 1: if (o == me) c = Ramp(w.Integ[p] / (float)World.IntegFull); break;
                        case 2: if (o == me && r >= 0 && w.RegUnrest != null) c = Ramp(1 - w.RegUnrest[r] / 100f); break;
                        case 3: if (r >= 0 && w.RegDev != null && w.RegCtrl[r] == o) { int d = w.RegDev[r]; c = d == 0 ? new Color(.35f, .38f, .42f, .55f) : new Color(.55f, .45f, 1f).Lerp(new Color(1f, .85f, .35f), (d - 1) / 4f); if (o != me) c.A = .5f; } break;
                        case 4: if (o == me) c = Ramp((w.SupplyMul(o, p) - World.SupMin) / (1 - World.SupMin)); break;
                    }
                    if (c.A > 0 && Mode != 3) c.A = .72f; else if (Mode == 3 && o == me && c.A > 0) c.A = .8f;
                }
                img.SetPixel(cx, cy, c);
            }
        tex.Update(img);
    }
}
