using System;
using Godot;

namespace Frontline;

/// <summary>
/// 지도를 512×512 타일(Sprite2D)로 나눠 그린다. World.DList에 쌓인 바뀐 픽셀만 다시 칠하고,
/// 바뀐 타일만 텍스처를 갱신한다. 1 월드 단위 = 1 지도 픽셀.
/// </summary>
public partial class MapRenderer : Node2D
{
    const int T = 512;
    World w;
    int tw, th;
    byte[][] bufs;
    Image[] imgs;
    ImageTexture[] texs;
    bool[] dirtyTile;
    uint[] baseCol;                 // 빈 땅/바다 색 (RGBA8 packed: R | G<<8 | B<<16 | A<<24)
    uint[][] pal;                   // 나라별: [지형*4 + 음영]
    uint[] cb, cr;                  // 나라별 국경색, 강 색
    // 공격받는 전선(빨강), 우리가 미는 전선(파랑)
    public bool[] Attackers, Targets;

    static uint Pack(int r, int g, int b) => (uint)(Math.Clamp(r, 0, 255) | Math.Clamp(g, 0, 255) << 8 | Math.Clamp(b, 0, 255) << 16 | 255 << 24);
    static uint Pack(Color c) => Pack((int)(c.R * 255), (int)(c.G * 255), (int)(c.B * 255));
    static Color Unpack(uint c) => Color.Color8((byte)(c & 255), (byte)(c >> 8 & 255), (byte)(c >> 16 & 255));
    static uint Mul(uint c, float k) { var x = Unpack(c); return Pack((int)(x.R8 * k), (int)(x.G8 * k), (int)(x.B8 * k)); }
    static uint Mix(uint a, uint b, float t) { var A = Unpack(a); var B = Unpack(b); return Pack((int)(A.R8 + (B.R8 - A.R8) * t), (int)(A.G8 + (B.G8 - A.G8) * t), (int)(A.B8 + (B.B8 - A.B8) * t)); }

    static readonly uint C_SEA = Pack(15, 36, 51), C_LAKE = Pack(29, 61, 82), C_RIV = Pack(52, 120, 155);
    static readonly uint C_PBORDER = Pack(255, 209, 102), C_FRONT = Pack(255, 58, 44), C_OWNF = Pack(80, 150, 255);
    static readonly uint[] BASE = { C_SEA, Pack(74, 82, 64), Pack(112, 96, 76), Pack(140, 124, 86), C_LAKE };
    static readonly float[][] SHADE = { new[] { 1f, 1, 1, 1 }, new[] { .94f, .98f, 1.02f, 1.06f }, new[] { .8f, .93f, 1.06f, 1.18f }, new[] { .95f, .99f, 1.02f, 1.05f }, new[] { 1f, 1, 1, 1 } };

    public void Init(World world)
    {
        w = world;
        tw = (w.W + T - 1) / T; th = (w.H + T - 1) / T;
        bufs = new byte[tw * th][]; imgs = new Image[tw * th]; texs = new ImageTexture[tw * th]; dirtyTile = new bool[tw * th];
        for (int ty = 0; ty < th; ty++)
            for (int tx = 0; tx < tw; tx++)
            {
                int i = ty * tw + tx, ww = Math.Min(T, w.W - tx * T), hh = Math.Min(T, w.H - ty * T);
                bufs[i] = new byte[ww * hh * 4];
                imgs[i] = Image.CreateFromData(ww, hh, false, Image.Format.Rgba8, bufs[i]);
                texs[i] = ImageTexture.CreateFromImage(imgs[i]);
                // 지도 좌우 이어짐: 같은 텍스처를 왼쪽·가운데·오른쪽에 하나씩 (카메라는 한 바퀴 범위 안에서 접힌다)
                for (int k = -1; k <= 1; k++)
                    AddChild(new Sprite2D { Texture = texs[i], Centered = false, Position = new Vector2(tx * T + k * w.W, ty * T), TextureFilter = TextureFilterEnum.Nearest });
            }
        baseCol = new uint[w.NP];
        for (int p = 0; p < w.NP; p++)
        {
            byte t = w.Terr[p];
            baseCol[p] = w.River[p] == 1 && w.IsLand(p) ? Mix(BASE[t], C_RIV, .75f) : Mul(BASE[t], SHADE[t][w.Noise[p]]);
        }
        int n = w.N.Length; pal = new uint[n][]; cb = new uint[n]; cr = new uint[n];
        for (int i = 0; i < n; i++)
        {
            uint c = Pack(w.N[i].Info.Col);
            cb[i] = Mul(c, .5f); cr[i] = Mix(c, C_RIV, .45f);
            uint[] tc = { 0, c, Mul(c, .8f), Mix(c, Pack(214, 196, 140), .25f), 0 };
            pal[i] = new uint[20];
            for (int t = 1; t <= 3; t++) for (int s = 0; s < 4; s++) pal[i][t * 4 + s] = Mul(tc[t], SHADE[t][s]);
        }
        Attackers = new bool[n]; Targets = new bool[n];
    }

    uint ColorOf(int p)
    {
        int a = w.Owner[p];
        if (a < 0)
        {
            uint c = baseCol[p]; if (w.RegEdge != null && w.RegEdge[p] == 1 && w.IsLand(p)) c = Mul(c, .62f);
            return w.Player >= 0 && w.Home[p] == w.Player ? Mix(c, pal[w.Player][4], .22f) : c;
        }
        if (w.Border[p] == 1)
        {
            bool guarded = w.GuardCov[p] == a;   // 초소·요새가 지키는 국경은 쇠색
            if (a != w.Player) return guarded ? Steel(p, STEEL_O) : cb[a];
            int l = w.Owner[w.L(p)], r = w.Owner[w.R(p)], u = w.U(p), d = w.D(p);
            int uo = u >= 0 ? w.Owner[u] : -1, dn = d >= 0 ? w.Owner[d] : -1;
            if (IsAtt(l) || IsAtt(r) || IsAtt(uo) || IsAtt(dn)) return C_FRONT;
            if (IsTgt(l) || IsTgt(r) || IsTgt(uo) || IsTgt(dn)) return C_OWNF;
            return guarded ? Steel(p, STEEL_P) : C_PBORDER;
        }
        // 포위된 땅: 줄무늬. 우리와 싸우는 나라가 포위된 땅이면 줄무늬를 우리 색으로 (곧 넘어온다는 표시)
        if (w.Cut[p] == 1) { int x = p % w.W, y = p / w.W; if (((x + y) & 7) < 3) return w.Player >= 0 && a != w.Player && w.AtWar(w.Player, a) ? pal[w.Player][w.Terr[p] * 4 + 1] : cb[a]; }
        if (w.River[p] == 1) return cr[a];
        // 지역 경계: 같은 나라 안에서도 행정구역 선이 옅게 보인다
        if (w.RegEdge != null && w.RegEdge[p] == 1) return Mul(pal[a][w.Terr[p] * 4 + 1], .7f);
        return pal[a][w.Terr[p] * 4 + w.Noise[p]];
    }
    // 쇠 무늬: 밝기가 다른 네 색을 대각선으로 번갈아 칠한다
    static readonly uint[] STEEL_P = { Pack(138, 150, 164), Pack(184, 197, 212), Pack(226, 234, 243), Pack(166, 179, 194) };
    static readonly uint[] STEEL_O = { Pack(92, 102, 114), Pack(124, 136, 149), Pack(158, 170, 183), Pack(108, 119, 131) };
    uint Steel(int p, uint[] pal) { int x = p % w.W, y = p / w.W; return pal[((x + y * 2) >> 1) & 3]; }
    bool IsAtt(int o) => o >= 0 && Attackers[o];
    bool IsTgt(int o) => o >= 0 && Targets[o];

    void Put(int p, uint c)
    {
        int x = p % w.W, y = p / w.W, tx = x / T, ty = y / T, i = ty * tw + tx, ww = Math.Min(T, w.W - tx * T);
        int o = ((y - ty * T) * ww + (x - tx * T)) * 4;
        var b = bufs[i]; b[o] = (byte)(c & 255); b[o + 1] = (byte)(c >> 8 & 255); b[o + 2] = (byte)(c >> 16 & 255); b[o + 3] = 255;
        dirtyTile[i] = true;
    }

    public void PaintAll()
    {
        for (int p = 0; p < w.NP; p++) Put(p, ColorOf(p));
        foreach (int p in w.DList) w.DFlag[p] = 0;
        w.DList.Clear();
        Upload();
    }

    /// <summary>바뀐 픽셀만 다시 칠하고 바뀐 타일만 GPU로 올린다.</summary>
    public void Flush()
    {
        if (w.DList.Count == 0) return;
        foreach (int p in w.DList) { w.DFlag[p] = 0; Put(p, ColorOf(p)); }
        w.DList.Clear();
        Upload();
    }

    void Upload()
    {
        for (int i = 0; i < dirtyTile.Length; i++)
        {
            if (!dirtyTile[i]) continue;
            dirtyTile[i] = false;
            imgs[i].SetData(imgs[i].GetWidth(), imgs[i].GetHeight(), false, Image.Format.Rgba8, bufs[i]);
            texs[i].Update(imgs[i]);
        }
    }

    /// <summary>전선 색이 바뀌어야 할 때(공격 시작/종료) 플레이어 국경 전체를 다시 칠한다.</summary>
    public void RepaintPlayerBorder()
    {
        for (int p = 0; p < w.NP; p++) if (w.Owner[p] == w.Player && w.Border[p] == 1) Put(p, ColorOf(p));
        Upload();
    }
}
