using System;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;
using Godot;

namespace Frontline;

/// <summary>
/// 개발용 플레이 하네스: godot -- --play=명령파일.txt
/// 사람이 하듯 실제 입력(마우스·키보드 이벤트)을 화면에 넣고, 실제 시간으로 기다리며, 스크린샷을 찍는다.
/// 명령 (한 줄에 하나, # 은 주석):
///   click x y | rclick x y | move x y | drag x1 y1 x2 y2 | wheel x y up|down n | key 이름(Space, R, 1, Escape …)
///   wait 초 | fast 배수(시간 흐름 배수, 기본 1) | shot 경로.png | save 슬롯 | load 슬롯 | state | quit
/// state 는 날짜·자금·병력·영토·안정도·식량·정치력·전쟁·튜토리얼 단계·열린 창을 한 줄로 찍는다.
/// </summary>
public partial class Main
{
    float playMul = 1;

    async void RunPlay(string path)
    {
        string[] lines;
        try { lines = System.IO.File.ReadAllLines(path); } catch (Exception e) { GD.Print("[play] cannot read " + e.Message); GetTree().Quit(); return; }
        await Frames(20);
        foreach (var raw in lines)
        {
            var line = raw.Trim(); if (line.Length == 0 || line.StartsWith("#")) continue;
            var a = line.Split(' ', StringSplitOptions.RemoveEmptyEntries); float F(int i) => float.Parse(a[i], CultureInfo.InvariantCulture);
            try
            {
                switch (a[0])
                {
                    case "click": await MouseClick(new Vector2(F(1), F(2)), MouseButton.Left); break;
                    case "rclick": await MouseClick(new Vector2(F(1), F(2)), MouseButton.Right); break;
                    case "move": MouseMove(new Vector2(F(1), F(2))); await Frames(6); break;
                    case "drag":
                        {
                            Vector2 p0 = new(F(1), F(2)), p1 = new(F(3), F(4)); MouseMove(p0);
                            Input.ParseInputEvent(new InputEventMouseButton { ButtonIndex = MouseButton.Left, Pressed = true, Position = p0, GlobalPosition = p0, ButtonMask = MouseButtonMask.Left }); await Frames(2);
                            for (int s = 1; s <= 10; s++) { var p = p0.Lerp(p1, s / 10f); Input.ParseInputEvent(new InputEventMouseMotion { Position = p, GlobalPosition = p, Relative = (p1 - p0) / 10, ButtonMask = MouseButtonMask.Left }); await Frames(1); }
                            Input.ParseInputEvent(new InputEventMouseButton { ButtonIndex = MouseButton.Left, Pressed = false, Position = p1, GlobalPosition = p1 }); await Frames(3); break;
                        }
                    case "wheel":
                        {
                            var p = new Vector2(F(1), F(2)); var b = a[3] == "up" ? MouseButton.WheelUp : MouseButton.WheelDown; int n = a.Length > 4 ? int.Parse(a[4]) : 1;
                            for (int i = 0; i < n; i++) { Input.ParseInputEvent(new InputEventMouseButton { ButtonIndex = b, Pressed = true, Position = p, GlobalPosition = p, Factor = 1 }); Input.ParseInputEvent(new InputEventMouseButton { ButtonIndex = b, Pressed = false, Position = p, GlobalPosition = p }); await Frames(2); }
                            await Frames(20); break;
                        }
                    case "key":
                        {
                            var k = OS.FindKeycodeFromString(a[1]);
                            Input.ParseInputEvent(new InputEventKey { Keycode = k, PhysicalKeycode = k, Pressed = true }); await Frames(2);
                            Input.ParseInputEvent(new InputEventKey { Keycode = k, PhysicalKeycode = k, Pressed = false }); await Frames(4); break;
                        }
                    case "wait": await ToSignal(GetTree().CreateTimer(F(1)), SceneTreeTimer.SignalName.Timeout); break;
                    case "fast": playMul = F(1); break;
                    case "shot": await Frames(3); GetViewport().GetTexture().GetImage().SavePng(a[1]); break;
                    case "save": GD.Print("[play] " + world.Save(int.Parse(a[1]))); break;
                    case "load": LoadGame(int.Parse(a[1])); await Frames(10); break;
                    case "state": GD.Print("[play] " + PlayState()); break;
                    case "quit": GetTree().Quit(); return;
                    default: GD.Print("[play] unknown: " + line); break;
                }
            }
            catch (Exception e) { GD.Print($"[play] error on '{line}': {e.Message}"); }
        }
        GetTree().Quit();
    }

    async Task Frames(int n) { for (int i = 0; i < n; i++) await ToSignal(GetTree(), SceneTree.SignalName.ProcessFrame); }
    void MouseMove(Vector2 p) { Input.WarpMouse(p); Input.ParseInputEvent(new InputEventMouseMotion { Position = p, GlobalPosition = p }); }
    async Task MouseClick(Vector2 p, MouseButton b)
    {
        MouseMove(p); await Frames(2);
        var mask = b == MouseButton.Left ? MouseButtonMask.Left : MouseButtonMask.Right;
        Input.ParseInputEvent(new InputEventMouseButton { ButtonIndex = b, Pressed = true, Position = p, GlobalPosition = p, ButtonMask = mask }); await Frames(2);
        Input.ParseInputEvent(new InputEventMouseButton { ButtonIndex = b, Pressed = false, Position = p, GlobalPosition = p }); await Frames(6);
    }
    string PlayState()
    {
        if (!started) return "not started";
        var n = world.N[world.Player];
        var wars = string.Join(",", world.Attacks.Where(x => x.From == world.Player || x.To == world.Player).Select(x => $"{x.From}->{x.To}:{(int)x.Pool}"));
        return $"{world.DateText()} speed={speed} {n.Name} money={(int)n.Money} troops={(int)n.Troops}/{(int)n.CapT} px={n.Px / world.K} stab={(int)n.Stab} food={(int)n.Food}/{n.FoodNet:0.0} pp={(int)n.Pp} inf={(int)n.Infamy} fac={n.Fac} town={n.Town} farm={n.Farms} techs={n.Techs.Count} res={n.Res ?? "-"} attacks=[{wars}] modal={hud.ModalOpen} tut={hud.TutStepDev}";
    }
}
