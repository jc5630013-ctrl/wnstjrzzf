using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 왼쪽 패널의 결성 줄: 우리가 회원인 결성 국가 중 가장 가까운 것 하나를 "통일 한국 · 45% / 70%"로 보여 준다.
/// 조건을 채우면 [결성] 버튼이 켜지고, 정치력 80을 쓰는 큰 결정이라 한 번 더 눌러야 실행한다.
/// </summary>
public partial class Hud
{
    HBoxContainer formRow; Label formVal; Button formBtn; ProgressBar formBar; int formF = -1; bool formArmed;

    void BuildFormRow(VBoxContainer me)
    {
        formRow = new HBoxContainer(); formRow.AddThemeConstantOverride("separation", 6); Ico(formRow, "crown");
        var l = Ui.L(Loc.T("form.row"), 14, Ui.Muted); l.SizeFlagsHorizontal = SizeFlags.ExpandFill; formRow.AddChild(l);
        formVal = Ui.L("", 14, Ui.Brass); formRow.AddChild(formVal);
        formBtn = Ui.Btn(Loc.T("form.btn"), null, false, 11); formBtn.Pressed += OnFormPressed; formRow.AddChild(formBtn);
        formRow.MouseFilter = MouseFilterEnum.Pass; me.AddChild(formRow);
        formBar = Ui.Meter(Ui.Brass, 5); me.AddChild(formBar);
    }

    void RefreshForm()
    {
        if (formRow == null || W == null || W.Player < 0) return;
        var n = W.N[W.Player]; var fs = W.FormsFor(n).ToList();
        if (fs.Count == 0) { formRow.Visible = formBar.Visible = false; return; }
        int best = fs.OrderByDescending(f => W.FormProgress(n, f)).First(); if (best != formF) { formF = best; formArmed = false; }
        float pr = W.FormProgress(n, best); string why = W.FormWhy(n, best);
        formRow.Visible = formBar.Visible = true;
        formVal.Text = $"{W.FormName(best)} {(int)(pr * 100)}% / {(int)(World.FormShare * 100)}%";
        Ui.Ease(formBar, pr / World.FormShare * 100);
        formBtn.Disabled = why != null; formBtn.Text = Loc.T(formArmed ? "form.btn_confirm" : "form.btn");
        var members = string.Join(", ", World.Formables[best].Members.Select(c => W.N.FirstOrDefault(x => x.Info.Code == c)).Where(x => x != null).Select(x => x.Short));
        formRow.TooltipText = Loc.T("form.tip", W.FormName(best), members, (int)(World.FormShare * 100), World.FormPp) + (why != null ? "\n" + why : "");
    }

    void OnFormPressed()
    {
        if (formF < 0) return; var n = W.N[W.Player];
        if (W.FormWhy(n, formF) is string why) { Toast(why); return; }
        if (!formArmed) { formArmed = true; formBtn.Text = Loc.T("form.btn_confirm"); Toast(Loc.T("form.confirm", W.FormName(formF), World.FormPp)); return; }
        formArmed = false; W.FormNation(n, formF); Refresh();
    }
}
