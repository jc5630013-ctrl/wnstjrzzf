using System;
using System.Collections.Generic;
using System.Text.Json;
using Godot;

namespace Frontline;

/// <summary>
/// 화면 문구 번역. 코드에는 키만 쓰고 문장은 lang/{언어}.json에 둔다.
/// Loc.T("menu.new") → "새 게임" / "New Game" / "ニューゲーム" … 인자는 {0}, {1} 자리에 들어간다.
/// 키가 없으면 영어(한국어판은 한국어), 그것도 없으면 키 자체를 보여준다(빠진 번역이 화면에서 바로 보이게).
/// 나라 이름은 lang/names.json (영어 이름 → 언어별 이름).
/// </summary>
public static class Loc
{
    public static readonly (string code, string label)[] Langs =
        { ("ko", "한국어"), ("en", "English"), ("ja", "日本語"), ("zh", "简体中文"), ("de", "Deutsch"), ("fr", "Français"), ("es", "Español") };
    public static string Lang { get; private set; } = "ko";
    static readonly Dictionary<string, Dictionary<string, string>> tables = new();
    static readonly Dictionary<string, Dictionary<string, string>> names = new();
    public static event Action Changed;

    static Dictionary<string, string> ReadTable(string path)
    {
        var d = new Dictionary<string, string>();
        if (Godot.FileAccess.FileExists(path))
            using (var doc = JsonDocument.Parse(Godot.FileAccess.GetFileAsString(path)))
                foreach (var p in doc.RootElement.EnumerateObject()) d[p.Name] = p.Value.GetString();
        return d;
    }

    public static void Init()
    {
        foreach (var (l, _) in Langs) tables[l] = ReadTable($"res://lang/{l}.json");
        const string np = "res://lang/names.json";
        if (Godot.FileAccess.FileExists(np))
            using (var doc = JsonDocument.Parse(Godot.FileAccess.GetFileAsString(np)))
                foreach (var l in doc.RootElement.EnumerateObject())
                {
                    var d = new Dictionary<string, string>(); foreach (var p in l.Value.EnumerateObject()) d[p.Name] = p.Value.GetString(); names[l.Name] = d;
                }
        // 처음 실행하면 시스템 언어(지원하지 않으면 영어), 이후로는 마지막으로 고른 언어
        var cfg = new ConfigFile();
        string saved = cfg.Load("user://settings.cfg") == Error.Ok ? cfg.GetValue("general", "lang", "").AsString() : "";
        string sys = OS.GetLocaleLanguage();
        Lang = tables.ContainsKey(saved) ? saved : tables.ContainsKey(sys) ? sys : "en";
        Ui.SetLangFonts(Lang);
    }

    public static void Set(string lang)
    {
        if (lang == Lang || !tables.ContainsKey(lang)) return;
        Lang = lang; Ui.SetLangFonts(lang);
        var cfg = new ConfigFile(); cfg.Load("user://settings.cfg"); cfg.SetValue("general", "lang", lang); cfg.Save("user://settings.cfg");
        Changed?.Invoke();
    }

    public static string T(string key, params object[] args)
    {
        if (!tables[Lang].TryGetValue(key, out var s) && !tables[Lang == "ko" ? "ko" : "en"].TryGetValue(key, out s) && !tables["ko"].TryGetValue(key, out s)) s = key;
        if (args.Length == 0) return s;
        try { return string.Format(s, args); } catch (FormatException) { return s; }
    }

    /// <summary>지금 언어와 상관없이 그 언어의 문구 (결성 국가 이름을 언어마다 넣을 때)</summary>
    public static string TIn(string lang, string key) => tables.TryGetValue(lang, out var t) && t.TryGetValue(key, out var s) ? s : tables["en"].TryGetValue(key, out var e) ? e : key;
    /// <summary>나라 이름표에 하나 넣는다 (영어 이름 → 그 언어 이름)</summary>
    public static void SetName(string lang, string en, string v) { if (!names.TryGetValue(lang, out var d)) names[lang] = d = new(); d[en] = v; }
    /// <summary>나라 짧은 이름 (한국 / Korea / 韓国 …)</summary>
    public static string Short(NationInfo n)
    {
        if (Lang == "ko" || string.IsNullOrEmpty(n.En)) return n.Short;
        if (Lang != "en" && names.TryGetValue(Lang, out var d) && d.TryGetValue(n.En, out var s)) return s;
        return n.En;
    }
    /// <summary>나라 이름 + 정치체제 (한국 왕국 / Kingdom of Korea)</summary>
    public static string Name(NationInfo n, int gov) => T("nation.name", Short(n), T($"gov.{gov}"));

    static readonly Dictionary<string, string[]> Months = new()
    {
        ["en"] = new[] { "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec" },
        ["de"] = new[] { "Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez." },
        ["fr"] = new[] { "janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc." },
        ["es"] = new[] { "ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sept.", "oct.", "nov.", "dic." },
    };
    public static string Date(double day)
    {
        var d = new DateTime(1830, 1, 1).AddDays(Math.Floor(day));
        return Lang switch
        {
            "ko" => $"{d.Year}년 {d.Month}월 {d.Day}일",
            "ja" or "zh" => $"{d.Year}年{d.Month}月{d.Day}日",
            "en" => $"{Months["en"][d.Month - 1]} {d.Day}, {d.Year}",
            "de" => $"{d.Day}. {Months["de"][d.Month - 1]} {d.Year}",
            _ => $"{d.Day} {Months[Lang][d.Month - 1]} {d.Year}",
        };
    }
}
