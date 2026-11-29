using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 상황별 안내: 기본 튜토리얼(확장·공장·마을·철도·연구·외교)이 끝난 뒤, 처음 그 상황을 맞았을 때 한 번만 알려 준다.
/// 섬나라처럼 전쟁을 바로 못 하는 나라도 있어서, 전투는 처음 싸울 때 가르친다. 한 번 본 안내는 settings.cfg [tips]에 남는다.
///   war      처음 공격하거나 공격받으면: 공격·보낼 병력·전선 폭
///   encircle 첫 전쟁 15일 뒤: 포위
///   occupy   처음 남의 땅을 먹으면: 점령지 빗금·통합
///   unrest   우리 지역 불만이 처음 60을 넘으면: 불만과 봉기 다스리기
///   food     식량을 처음 사 오거나 굶으면: 농장
///   equip    장비가 처음 70% 아래로: 군수공장
///   sea      육지로 맞닿은 이웃이 없으면(섬나라, 30일 뒤): 항구·상륙
/// 튜토리얼 중이거나 다른 안내가 떠 있으면 기다린다. 화면은 가리지 않고, 25초 뒤 저절로 닫힌다.
/// </summary>
public partial class Hud
{
    PanelContainer tipBox; Label tipTitle, tipText; double tipHideAt, tipCheck, firstWarDay = -1;
    readonly HashSet<string> tipsSeen = new(); bool tipsLoaded;
    static readonly string[] TipKeys = { "war", "encircle", "occupy", "unrest", "revolt", "shock", "food", "equip", "sea", "trade", "threat" };

    bool TipCond(string k, Nation n)
    {
        switch (k)
        {
            case "war":
                bool war = W.Attacks.Exists(a => (a.From == W.Player && a.To >= 0) || a.To == W.Player);
                if (war && firstWarDay < 0) firstWarDay = W.Day;
                return war;
            case "encircle": return firstWarDay >= 0 && W.Day - firstWarDay >= 15;
            case "occupy": return n.OccPx > 0;
            case "unrest": if (W.RegUnrest == null) return false; for (int r = 0; r < W.RegUnrest.Length; r++) if (W.RegCtrl[r] == W.Player && W.RegUnrest[r] >= 60) return true; return false;
            case "food": return n.FoodImport > 0 || n.Hungry;
            case "equip": return W.EquipRatio(n) < .7f;
            case "revolt": return W.PlayerRevolts > 0;
            case "shock": return n.Shock >= 10;
            case "trade": return n.Ports > 0 && !W.Trades.Exists(t => t.A == W.Player || t.B == W.Player);
            case "threat": return W.Threat(n) >= .04f;
            case "sea": return W.Day >= 30 && !W.NB[W.Player].Keys.Any(o => o != W.Player);
        }
        return false;
    }

    void TipsTick()
    {
        if (W == null || W.Player < 0 || Time.GetTicksMsec() < tipCheck) return; tipCheck = Time.GetTicksMsec() + 1000;
        if (tipBox != null && tipBox.Visible) { if (Time.GetTicksMsec() > tipHideAt) tipBox.Visible = false; return; }
        if (tutStep >= 0) return;   // 기본 튜토리얼 중에는 기다린다
        if (!tipsLoaded) { tipsLoaded = true; var cfg = new ConfigFile(); cfg.Load("user://settings.cfg"); foreach (var k in TipKeys) if ((bool)cfg.GetValue("tips", k, false)) tipsSeen.Add(k); }
        var n = W.N[W.Player];
        foreach (var k in TipKeys)
        {
            if (tipsSeen.Contains(k) || !TipCond(k, n)) continue;
            ShowTip(k); break;
        }
    }

    void ShowTip(string k)
    {
        tipsSeen.Add(k); var cfg = new ConfigFile(); cfg.Load("user://settings.cfg"); cfg.SetValue("tips", k, true); cfg.Save("user://settings.cfg");
        EnsureTipBox();
        tipTitle.Text = Loc.T("tip.title", Loc.T($"tip.{k}.t")); tipText.Text = Loc.T($"tip.{k}");
        tipBox.Visible = true; tipBox.ResetSize(); var vs = GetViewportRect().Size; tipBox.Position = new Vector2((vs.X - tipBox.GetCombinedMinimumSize().X) / 2, 112);
        tipHideAt = Time.GetTicksMsec() + 25000; Sfx.Play("letter");
        Log(Loc.T("tip.title", Loc.T($"tip.{k}.t")) + " · " + Loc.T($"tip.{k}"), false);
    }
    void EnsureTipBox()
    {
        if (tipBox == null)
        {
            tipBox = new PanelContainer(); tipBox.AddThemeStyleboxOverride("panel", Ui.Box(new Color(.07f, .09f, .11f, .96f), Ui.Brass, 10, 16, 12, 2));
            var v = new VBoxContainer(); v.AddThemeConstantOverride("separation", 6); tipBox.AddChild(v);
            var h = new HBoxContainer(); tipTitle = Ui.L("", 14, Ui.Brass, Ui.Display); tipTitle.SizeFlagsHorizontal = SizeFlags.ExpandFill; h.AddChild(tipTitle);
            h.AddChild(Ui.Btn(Loc.T("tip.ok"), () => tipBox.Visible = false, false, 11)); v.AddChild(h);
            tipText = Ui.L("", 13, Ui.Ink); tipText.AutowrapMode = TextServer.AutowrapMode.WordSmart; tipText.CustomMinimumSize = new Vector2(420, 0); v.AddChild(tipText);
            AddChild(tipBox);
        }
    }
    /// <summary>패배 보고서: 진 까닭과 다음엔 이렇게 (상황별 안내와 같은 상자, 직접 닫을 때까지 남는다)</summary>
    public void ShowWarReport(string title, List<(string cause, string tip)> lines)
    {
        ShowTipRaw(title, string.Join("\n", lines.Select(l => "▼ " + l.cause + "\n   → " + l.tip)), 0);
    }
    void ShowTipRaw(string title, string text, int autoCloseMs)
    {
        EnsureTipBox();
        tipTitle.Text = title; tipText.Text = text;
        tipBox.Visible = true; tipBox.ResetSize(); var vs = GetViewportRect().Size; tipBox.Position = new Vector2((vs.X - tipBox.GetCombinedMinimumSize().X) / 2, 112);
        tipHideAt = autoCloseMs > 0 ? Time.GetTicksMsec() + (ulong)autoCloseMs : double.MaxValue; Sfx.Play("letter");
    }
    /// <summary>개발용: 안내 하나를 바로 띄운다</summary>
    public void DevTip(string k) => ShowTip(k);
}
