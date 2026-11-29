using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 결성 국가: 여러 나라의 본토를 한 나라가 충분히(70%) 차지하면 정치력 80으로 새 이름의 나라를 세운다.
/// - 조건: 결성할 나라가 그 묶음의 회원이어야 하고, 회원들 본토 넓이를 합친 것의 70% 이상을 가져야 한다.
/// - 효과: 이름·국기가 바뀐다. 회원국 본토는 모두 "우리 본토"가 되어 남의 본토 불만(+30)이 사라지고,
///   아직 남은 회원국과의 전쟁은 명분이 있어 악명이 절반이다. 안정도 +5 (결성의 자부심).
/// - 한 판에 한 번씩만 결성된다. AI도 조건을 채우면 결성한다.
/// 이름은 lang 파일의 form.{Id} (나라 짧은 이름)로 7개 언어를 맞춘다.
/// </summary>
public sealed class Formable { public string Id, Iso; public string[] Members; }

public sealed partial class World
{
    public const float FormShare = .7f; public const int FormPp = 80;
    public static readonly Formable[] Formables =
    {
        new() { Id = "korea", Iso = "kr", Members = new[] { "KOR", "PRK" } },
        new() { Id = "scandinavia", Members = new[] { "NOR", "SWE", "DNK" } },
        new() { Id = "grancolombia", Members = new[] { "COL", "VEN", "ECU", "PAN" } },
        new() { Id = "centralamerica", Members = new[] { "GTM", "HND", "SLV", "NIC", "CRI" } },
        new() { Id = "yugoslavia", Members = new[] { "SRB", "HRV", "BIH", "SVN", "MNE", "MKD" } },
        new() { Id = "austriahungary", Members = new[] { "AUT", "HUN", "CZE", "SVK" } },
        new() { Id = "benelux", Members = new[] { "BEL", "NLD" } },
        new() { Id = "iberia", Members = new[] { "ESP", "PRT" } },
        new() { Id = "baltic", Members = new[] { "EST", "LVA", "LTU" } },
        new() { Id = "maghreb", Members = new[] { "MAR", "DZA", "TUN", "LBY" } },
        new() { Id = "uar", Members = new[] { "EGY", "SYR" } },
        new() { Id = "laplata", Members = new[] { "ARG", "URY", "PRY", "BOL" } },
        new() { Id = "perubolivia", Members = new[] { "PER", "BOL" } },
        new() { Id = "eastafrica", Members = new[] { "KEN", "TZA", "UGA", "RWA", "BDI" } },
        new() { Id = "arabia", Members = new[] { "SAU", "YEM", "OMN", "ARE", "QAT", "KWT" } },
        new() { Id = "turkestan", Members = new[] { "UZB", "TKM", "TJK", "KGZ" } },
        new() { Id = "greaterromania", Members = new[] { "ROU", "MDA" } },
    };
    public readonly HashSet<string> FormedIds = new();
    int[][] formMem;   // 회원 나라 번호 (지도에 없는 코드는 빠진다)
    long[] formHome;   // 회원 본토 픽셀 합
    List<int>[] formOf;   // 나라 → 그 나라가 회원인 묶음들
    readonly Dictionary<long, (double day, float v)> formCache = new();   // 진행률은 하루에 한 번만 센다 (화면이 자주 묻는다)

    void InitForm()
    {
        FormedIds.Clear();
        formMem = Formables.Select(f => f.Members.Select(c => Array.FindIndex(N, n => n.Info.Code == c)).Where(i => i >= 0).ToArray()).ToArray();
        formHome = new long[Formables.Length]; formOf = new List<int>[N.Length];
        for (int f = 0; f < Formables.Length; f++) foreach (int m in formMem[f]) (formOf[m] ??= new()).Add(f);
        foreach (int p in LandList) { int h = Home[p]; if (h < 0 || h >= N.Length || formOf[h] == null) continue; foreach (int f in formOf[h]) formHome[f]++; }
        formCache.Clear();
        foreach (var n in N) n.Cores.Clear();
    }
    /// <summary>n이 결성할 수 있는 묶음들 (회원이고 아직 결성되지 않은 것)</summary>
    public IEnumerable<int> FormsFor(Nation n)
    {
        if (formMem == null || n.Formed != null) yield break;
        for (int f = 0; f < Formables.Length; f++) if (!FormedIds.Contains(Formables[f].Id) && formMem[f].Length >= 2 && Array.IndexOf(formMem[f], n.Id) >= 0) yield return f;
    }
    /// <summary>묶음 f의 회원 본토 중 n이 가진 비율 0~1</summary>
    public float FormProgress(Nation n, int f)
    {
        if (formHome[f] <= 0) return 0; long key = (long)n.Id * 64 + f;
        if (formCache.TryGetValue(key, out var c) && Day - c.day < 1) return c.v;
        long have = 0; foreach (int p in LandList) { int h = Home[p]; if (h >= 0 && Owner[p] == n.Id && Array.IndexOf(formMem[f], h) >= 0) have++; }
        float v = have / (float)formHome[f]; formCache[key] = (Day, v); return v;
    }
    public void FormDirty() => formCache.Clear();
    public string FormWhy(Nation n, int f)
    {
        if (FormedIds.Contains(Formables[f].Id)) return Loc.T("form.taken");
        float pr = FormProgress(n, f); if (pr < FormShare) return Loc.T("form.need_land", (int)(pr * 100), (int)(FormShare * 100));
        if (n.Pp < FormPp) return Loc.T("form.need_pp", (int)n.Pp, FormPp);
        return null;
    }
    public string FormName(int f) => Loc.T($"form.{Formables[f].Id}");

    /// <summary>결성: 이름·국기를 바꾸고 회원 본토를 우리 본토로 삼는다</summary>
    public void FormNation(Nation n, int f)
    {
        var fm = Formables[f]; n.Pp -= FormPp; FormedIds.Add(fm.Id); n.Formed = fm.Id;
        ApplyForm(n, f);
        foreach (int m in formMem[f]) if (m != n.Id && N[m].Alive) AddRel(m, n.Id, -15, "relw.formed");
        string nm = n.Name;
        if (n.Id == Player) { OnBanner?.Invoke(Loc.T("form.banner", nm), new Color("#ffd166")); Log(Loc.T("form.log", nm), true); Snd("done"); }
        else Log(Loc.T("form.ai", nm));
    }
    /// <summary>이름·국기·본토 묶음을 바꾼다 (불러오기 때도 쓴다). 영어 이름은 en 파일에서, 다른 언어는 Loc 이름표에 넣는다</summary>
    void ApplyForm(Nation n, int f)
    {
        var fm = Formables[f]; n.Formed = fm.Id;
        n.Info.Short = Loc.TIn("ko", $"form.{fm.Id}"); n.Info.En = Loc.TIn("en", $"form.{fm.Id}");
        foreach (var lg in new[] { "ja", "zh", "de", "fr", "es" }) Loc.SetName(lg, n.Info.En, Loc.TIn(lg, $"form.{fm.Id}"));
        if (fm.Iso != null) n.Info.Iso = fm.Iso; else n.Info.Iso = "__form";   // 없는 깃발 → 아래 결성국 국기
        n.Info.FormFlag = true; Ui.ResetFlag(n.Id);
        n.Cores.Clear(); foreach (int m in formMem[f]) n.Cores.Add(m);
    }
    /// <summary>하루 한 번 (AI): 조건을 채운 AI는 결성한다</summary>
    void FormDaily()
    {
        if (formMem == null) return;
        foreach (var n in N)
        {
            if (!n.Alive || n.Id == Player || n.Formed != null || n.Pp < FormPp || Rand() > .1f) continue;
            foreach (int f in FormsFor(n).ToList()) if (FormWhy(n, f) == null) { FormNation(n, f); break; }
        }
    }
    /// <summary>불러오기: 모든 나라 이름을 원래대로 돌린 뒤, 저장된 결성만 다시 입힌다 ([나라 번호, 묶음 id] 목록)</summary>
    public void RestoreForms(IEnumerable<(int id, string form)> saved)
    {
        InitForm();
        foreach (var n in N) if (n.Formed != null || n.Info.FormFlag) { n.Info.Short = n.Info.OrigShort; n.Info.En = n.Info.OrigEn; n.Info.Iso = n.Info.OrigIso; n.Info.FormFlag = false; n.Formed = null; Ui.ResetFlag(n.Id); }
        foreach (var (id, form) in saved)
        {
            int f = Array.FindIndex(Formables, x => x.Id == form); if (f < 0 || id < 0 || id >= N.Length) continue;
            FormedIds.Add(form); ApplyForm(N[id], f);
        }
    }
    /// <summary>본토 판정: 원래 본토이거나, 결성으로 묶인 회원국 본토</summary>
    public bool IsCore(int o, int home) => home == o || (home >= 0 && o >= 0 && N[o].Cores.Contains(home));
}
