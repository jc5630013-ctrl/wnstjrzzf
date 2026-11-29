using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 유닛을 눈에 보이게 (기능 동결 5단계, 그림만 바꾸고 규칙은 그대로):
///   공수부대: 활주로에서 수송기가 날아가고 낙하산 셋이 내려온다
///   미사일: 활주로에서 포물선으로 날아가 터진다
///   전차: 싸우는 사단 앞에 굵은 돌파 화살표, 뒤로 흙먼지
///   전함: 전쟁 중이면 사거리 안 적 해안을 포격한다 (포탄 궤적과 섬광)
///   비행기: 전쟁 중이면 활주로에서 전선까지 오가며 폭격한다
///   군지휘대: 전쟁 중이면 지휘 반경을 금색 점선 원으로
/// </summary>
public partial class Overlay
{
    readonly Dictionary<Warship, (int q, ulong at)> bombTgt = new();

    void DrawUnitFx(World w, float z, Vector2 vs, double now)
    {
        bool On(Vector2 p, float m) => p.X > -m && p.Y > -m && p.X < vs.X + m && p.Y < vs.Y + m;
        ulong ms = Time.GetTicksMsec();
        // ---- 공수·미사일 ----
        w.Fx.RemoveAll(f => ms - f.T0 > 3000);
        foreach (var f in w.Fx)
        {
            float t = (ms - f.T0) / 1000f; var a = Px(f.From); var b = Px(f.To);
            if (!On(a, 400) && !On(b, 400)) continue;
            if (f.Kind == 0)
            {
                // 수송기: 1초 동안 날아가고, 그 뒤 낙하산 셋이 1.5초 동안 내려온다
                if (t < 1) { var p = a.Lerp(b, t); DrawTextureRect(Sprites.Get("plane"), new Rect2(p - new Vector2(8, 6), new Vector2(16, 12)), false); }
                else if (t < 2.6f)
                {
                    float d = Math.Clamp((t - 1) / 1.5f, 0, 1);
                    for (int k = 0; k < 3; k++)
                    {
                        var c = b + new Vector2((k - 1) * 9, -34 * (1 - d) + (k == 1 ? -6 : 0) * (1 - d));
                        float sw = MathF.Sin(t * 5 + k) * 1.5f; c.X += sw;
                        DrawArc(c + new Vector2(0, -7), 6, Mathf.Pi, Mathf.Tau, 12, new Color("#f4f1ea"), 2.5f);
                        DrawLine(c + new Vector2(-6, -7), c, new Color(.9f, .9f, .9f, .7f), 1); DrawLine(c + new Vector2(6, -7), c, new Color(.9f, .9f, .9f, .7f), 1);
                        DrawCircle(c, 1.8f, new Color("#3a4a2e"));
                    }
                }
            }
            else
            {
                // 미사일: 1.2초 포물선, 끝나면 0.6초 폭발
                const float fly = 1.2f;
                Vector2 Arc(float s) { var p = a.Lerp(b, s); p.Y -= MathF.Sin(s * Mathf.Pi) * Math.Max(40, a.DistanceTo(b) * .35f); return p; }
                if (t < fly)
                {
                    float s = t / fly; var pts = new List<Vector2>(); for (float u = Math.Max(0, s - .25f); u <= s; u += .03f) pts.Add(Arc(u)); pts.Add(Arc(s));
                    if (pts.Count > 1) DrawPolyline(pts.ToArray(), new Color(.85f, .85f, .82f, .55f), 2.5f);
                    DrawCircle(Arc(s), 3, new Color("#ffd166"));
                }
                else if (t < fly + .6f)
                {
                    float e = (t - fly) / .6f;
                    DrawCircle(b, 6 + e * 18, new Color(1, .55f, .2f, .7f * (1 - e))); DrawCircle(b, 3 + e * 8, new Color(1, .95f, .7f, .9f * (1 - e)));
                }
            }
        }
        // ---- 전함 해안 포격 ----
        foreach (var ws in w.Warships)
        {
            if (!w.Attacks.Exists(x => x.From == ws.O && x.To >= 0 || x.To == ws.O)) continue;
            var sp = At(w.WsXY(ws)); if (!On(sp, 80)) continue;
            if (!bombTgt.TryGetValue(ws, out var bt) || ms - bt.at > 2000) { bt = (FindShoreTarget(w, ws), ms); bombTgt[ws] = bt; }
            if (bt.q < 0) continue;
            var tp = Px(bt.q); double ph = (now + ws.GetHashCode() % 997) % 1600;
            if (ph < 350) { float s = (float)(ph / 350); var p = sp.Lerp(tp, s); p.Y -= MathF.Sin(s * Mathf.Pi) * 14; DrawCircle(p, 2, new Color("#fff3c4")); DrawCircle(sp, 3 * (1 - s), new Color(1, .9f, .6f, .8f)); }
            else if (ph < 600) { float e = (float)((ph - 350) / 250); DrawCircle(tp, 3 + e * 6, new Color(1, .6f, .25f, .75f * (1 - e))); }
        }
        // ---- 군지휘대 지휘 반경 ----
        foreach (var bd in w.Buildings)
        {
            if (bd.T != BType.HQ || bd.Prog < 1) continue; int o = w.Owner[bd.P]; if (o < 0) continue;
            if (!w.Attacks.Exists(x => x.From == o && x.To >= 0 || x.To == o)) continue;
            var c = Px(bd.P); float r = World.HqR * w.RS * z; if (!On(c, r + 10)) continue;
            float pulse = .3f + .12f * MathF.Sin((float)now / 400);
            DashedCircle(c, r, new Color(1, .82f, .4f, o == w.Player ? pulse : pulse * .5f), 1.8f);
        }
    }

    /// <summary>전함 둘레(사거리 안)에서 전쟁 중인 적의 땅 한 칸 (없으면 −1). 2초마다 다시 찾는다</summary>
    static int FindShoreTarget(World w, Warship ws)
    {
        var xy = w.WsXY(ws); float rng = Math.Max(8, w.WsRange);
        for (float r = rng * .3f; r <= rng; r += rng * .2f)
            for (int k = 0; k < 16; k++)
            {
                float ang = k * Mathf.Tau / 16; int x = (int)(xy.X + MathF.Cos(ang) * r), y = (int)(xy.Y + MathF.Sin(ang) * r);
                if (y < 0 || y >= w.H) continue; x = ((x % w.W) + w.W) % w.W; int p = y * w.W + x; int o = w.Owner[p];
                if (o >= 0 && o != ws.O && w.IsLand(p) && w.AtWar(ws.O, o)) return p;
            }
        return -1;
    }
}
