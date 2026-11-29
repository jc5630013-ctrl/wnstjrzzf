using Godot;

namespace Frontline;

/// <summary>게임 설정: 왼쪽 클릭 공격을 늘 "그 지역만"으로 (끄면 전면 공격, 지역 공격은 나라 창에서)</summary>
public static class GameCfg
{
    /// <summary>모든 기능 처음부터 보기 (끄면 단계적으로 열린다, HudUnlock)</summary>
    public static bool ShowAll
    {
        get { if (showAll == null) { var cfg = new ConfigFile(); cfg.Load("user://settings.cfg"); showAll = (bool)cfg.GetValue("general", "show_all", false); } return showAll.Value; }
        set { showAll = value; var cfg = new ConfigFile(); cfg.Load("user://settings.cfg"); cfg.SetValue("general", "show_all", value); cfg.Save("user://settings.cfg"); }
    }
    static bool? showAll;
    public static bool RegionAttack
    {
        get { var cfg = new ConfigFile(); cfg.Load("user://settings.cfg"); return (bool)cfg.GetValue("general", "region_attack", false); }
        set { var cfg = new ConfigFile(); cfg.Load("user://settings.cfg"); cfg.SetValue("general", "region_attack", value); cfg.Save("user://settings.cfg"); }
    }
}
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
