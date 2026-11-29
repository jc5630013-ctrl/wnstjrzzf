using Godot;

namespace Frontline;

/// <summary>자동 일시정지 설정: 종류마다 켜고 끈다 (user://settings.cfg [autopause]). 처음엔 선거만 꺼져 있다</summary>
public static class AutoPauseCfg
{
    public static readonly string[] Kinds = { "war", "cut", "revolt", "crisis", "election" };
    public static bool On(string kind)
    {
        var cfg = new ConfigFile(); cfg.Load("user://settings.cfg");
        return (bool)cfg.GetValue("autopause", kind, kind != "election");
    }
    public static void Set(string kind, bool on)
    {
        var cfg = new ConfigFile(); cfg.Load("user://settings.cfg"); cfg.SetValue("autopause", kind, on); cfg.Save("user://settings.cfg");
    }
}
