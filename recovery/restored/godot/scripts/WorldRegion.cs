using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 지역 (실제 1차 행정구역, 약 2,900개). 픽셀 전투는 그대로 두고 그 위에 얹는다.
/// - 지역 점령: 한 나라가 지역 육지의 75% 이상을 가지면, 남은 땅 중 전쟁 중인 상대의 땅은 바로 넘어온다 (경계가 실제 선을 따라 정리된다).
/// - 지역째 항복: 한 나라가 지역 안에 가진 땅의 60% 이상이 보급이 끊기면(포위), 그 땅은 지역째 포위한 나라에게 넘어간다.
/// - 공격 목표: 플레이어가 누른 곳의 지역이 목표가 되고, 그 지역을 다 먹으면 진격을 멈춘다 (어디까지 먹을지).
/// 계산은 틱마다 지역의 10분의 1씩 나눠서 한다 (하루에 모든 지역을 한 번).
/// </summary>
public sealed partial class World
{
    public short[] Reg;                       // 픽셀마다 지역 번호 (−1 = 바다·없음)
    public RegionDef[] Regions = Array.Empty<RegionDef>();
    public int[][] RegPix;                    // 지역마다 육지 픽셀
    public byte[] RegEdge;                    // 1 = 오른쪽이나 아래 픽셀과 지역이 다르다 (경계선 그리기)
    public short[] RegCtrl;                   // 지역을 절반 넘게 가진 나라 (−1 = 없음)
    int[] rcScratch; readonly List<int> rcTouched = new();
    public const float RegSnap = .75f, RegCut = .6f;
    static readonly string[] LangOrder = { "ko", "en", "ja", "zh", "de", "fr", "es" };

    public event Action<int, Color> OnRegionFlash;   // 지역 점령·항복 때 그 지역을 번쩍 (Overlay)
    void InitRegions()
    {
        if (Map.Region == null) return;
        Reg = Map.Region; Regions = Map.Regions.ToArray(); int nr = Regions.Length;
        var lists = new List<int>[nr]; for (int i = 0; i < nr; i++) lists[i] = new List<int>();
        RegEdge = new byte[NP];
        for (int p = 0; p < NP; p++)
        {
            int r = Reg[p]; if (r < 0) continue; lists[r].Add(p);
            int rr = Reg[R(p)], d = D(p);
            if ((rr >= 0 && rr != r) || (d >= 0 && Reg[d] >= 0 && Reg[d] != r)) RegEdge[p] = 1;
        }
        RegPix = lists.Select(l => l.ToArray()).ToArray();
        RegCtrl = new short[nr]; Array.Fill(RegCtrl, (short)-1);
        rcScratch = new int[N.Length + 1];
    }
    public int RegionAt(int p) => Reg == null || p < 0 ? -1 : Reg[p];
    public string RegionName(int r)
    {
        if (r < 0 || r >= Regions.Length) return ""; int li = Array.IndexOf(LangOrder, Loc.Lang); var n = Regions[r].Names;
        return n[li >= 0 && li < n.Length ? li : 1];
    }
    /// <summary>나라 o가 지역 r의 육지를 얼마나 가졌나 (0~1)</summary>
    public float RegShare(int r, int o) { if (r < 0) return 0; int c = 0; foreach (int p in RegPix[r]) if (Owner[p] == o) c++; return RegPix[r].Length == 0 ? 0 : c / (float)RegPix[r].Length; }

    /// <summary>틱마다: 지역의 10분의 1을 살핀다</summary>
    void RegionTick()
    {
        if (Reg == null) return;
        if (TickN % 10 == 0) CountRegions();
        for (int r = (int)(TickN % 10); r < Regions.Length; r += 10) CheckRegion(r);
        // 목표 지역을 다 먹은 플레이어 공격은 멈춘다
        if (TickN % 10 == 5)
            for (int i = Attacks.Count - 1; i >= 0; i--)
            {
                var at = Attacks[i]; if (at.From != Player || at.GoalReg < 0) continue;
                if (RegCtrl[at.GoalReg] == Player && !RegPix[at.GoalReg].Any(p => Owner[p] == at.To))
                {
                    string nm = RegionName(at.GoalReg); EndAttack(i);
                    Toast(Loc.T("reg.goal_done", nm)); Log(Loc.T("reg.goal_done_log", nm)); Snd("done");
                }
            }
    }
    void CheckRegion(int r)
    {
        var px = RegPix[r]; if (px.Length == 0) return;
        // 주인별 픽셀 수와 보급이 끊긴 픽셀 수 (scratch 배열: 0..N-1 나라, N = 빈 땅)
        rcTouched.Clear(); int nN = N.Length;
        foreach (int p in px) { int o = Owner[p]; int k = o < 0 ? nN : o; if (rcScratch[k] == 0) rcTouched.Add(k); rcScratch[k]++; }
        int top = -1, topC = 0; foreach (int k in rcTouched) if (k < nN && rcScratch[k] > topC) { topC = rcScratch[k]; top = k; }
        RegCtrl[r] = (short)(topC * 2 > px.Length ? top : -1);
        bool multi = rcTouched.Count > 1;
        // 지역 점령: 75% 이상이면 전쟁 중인 상대의 남은 땅이 넘어온다
        if (multi && top >= 0 && topC >= px.Length * RegSnap && rcTouched.Any(k => k < nN && k != top && AtWar(top, k)))
        {
            int lost = -1, n = 0;
            foreach (int p in px) { int o = Owner[p]; if (o >= 0 && o != top && AtWar(top, o)) { lost = o; SetOwner(p, top); n++; } }
            if (n > 0 && (top == Player || lost == Player))
            {
                string nm = RegionName(r);
                if (top == Player) { Log(Loc.T("reg.taken", nm, N[lost].Name)); AddFloater(Regions[r].C, nm, new Color(.62f, .88f, .73f)); OnRegionFlash?.Invoke(r, new Color("#9fe0bb")); }
                else { Log(Loc.T("reg.lost", nm, N[top].Name), true); Toast(Loc.T("reg.lost", nm, N[top].Short)); OnRegionFlash?.Invoke(r, new Color("#ff7a6b")); }
            }
        }
        // 지역째 항복: 지역 안 내 땅의 60% 이상이 포위되면 둘러싼 나라에게 넘어간다
        else if (multi)
            foreach (int b in rcTouched)
            {
                if (b >= nN) continue; int bc = rcScratch[b], cut = 0; foreach (int p in px) if (Owner[p] == b && Cut[p] == 1) cut++;
                // 붕괴 직전 경고: 우리 지역이 항복선의 60%까지 포위되면 한 번 알린다 (지역 이름·번쩍임·자동 일시정지)
                if (b == Player && cut >= 8 && cut >= bc * RegCut * .6f && collapseWarned.Add(r))
                { string wn = RegionName(r); Toast(Loc.T("reg.collapse_warn", wn)); Log(Loc.T("reg.collapse_warn_log", wn), true); OnRegionFlash?.Invoke(r, new Color("#ff9d93")); Snd("alarm"); AutoPause("cut", Loc.T("reg.collapse_warn", wn)); }
                if (b == Player && cut == 0) collapseWarned.Remove(r);
                if (cut < 8 || cut < bc * RegCut) continue;
                if (held.Contains((long)b << 20 | (uint)r)) continue;   // 포위됐어도 건물이 있는 지역은 통째로 항복하지 않고 천천히 무너진다
                // 지역 안팎에서 b와 싸우며 이 지역에 가장 많이 걸친 나라
                int e = -1, ec = 0; foreach (int k in rcTouched) if (k < nN && k != b && AtWar(k, b) && rcScratch[k] > ec) { ec = rcScratch[k]; e = k; }
                if (e < 0) continue;
                foreach (int p in px) if (Owner[p] == b && Cut[p] == 1) SetOwner(p, e);
                if (e == Player || b == Player)
                {
                    string nm = RegionName(r);
                    if (e == Player) { Toast(Loc.T("reg.surrender", nm)); Log(Loc.T("reg.surrender_log", nm, N[b].Name)); AddFloater(Regions[r].C, nm, new Color(1, .82f, .4f)); Snd("encircle"); OnRegionFlash?.Invoke(r, new Color("#ffd166")); }
                    else { Log(Loc.T("reg.surrender_lost", nm, N[e].Name), true); Toast(Loc.T("reg.surrender_lost", nm, N[e].Short)); OnRegionFlash?.Invoke(r, new Color("#ff7a6b")); }
                }
                break;
            }
        foreach (int k in rcTouched) rcScratch[k] = 0;
        UnrestStep(r);
    }
}
