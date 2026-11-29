using System;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 게임 진입점: 데이터 로드, 화면 흐름(메인 메뉴 → 새 게임 → 게임), 카메라(부드러운 줌·관성·WASD), 입력, 틱 루프.
/// 1틱 = 0.1일, 1x에서 300ms. 점령은 매 프레임 조금씩 진행된다.
/// </summary>
public partial class Main : Node2D
{
    const double TickMs = 300;
    World world;
    MapRenderer rend; MapModeLayer modeLayer;
    Camera2D cam;
    Overlay overlay;
    Hud hud;
    MenuScreen menu;
    NewGameScreen newGame;

    float zoom = 1, zoomT = 1;
    Vector2 zoomAnchor;
    bool dragging, dragMoved;
    Vector2 dragStartScreen, dragStartCam, vel;
    double lastMotionMs;

    int speed = 1, speedBeforeMenu = 1;
    double tickAcc, uiAcc;
    bool started;
    string atkSig = "";

    public override void _Ready()
    {
        Ui.Init(); Loc.Init(); Ui.HookTooltips(GetTree());
        var ui = new CanvasLayer(); AddChild(ui);
        MapData map;
        try { map = MapData.Load(); }
        catch (Exception e)
        {
            var err = Ui.L(Loc.T("err.data", e.Message), 16, Ui.Danger); err.Position = new Vector2(20, 20); ui.AddChild(err);
            return;
        }
        world = new World(map);
        rend = new MapRenderer(); AddChild(rend); rend.Init(world);
        modeLayer = new MapModeLayer(); AddChild(modeLayer); modeLayer.Init(world);   // 지도 보기 모드 (지도 바로 위, 표시들 아래)
        cam = new Camera2D(); AddChild(cam); cam.MakeCurrent();

        overlay = new Overlay { World = world, ToScreen = WorldToScreen, Zoom = () => zoom, MouseFilter = Control.MouseFilterEnum.Ignore };
        overlay.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect); ui.AddChild(overlay);

        hud = new Hud { W = world, Visible = false };
        hud.OnSpeed = SetSpeed;
        hud.OnMapMode = m => modeLayer.SetMode(m);
        hud.OnMenu = OpenMenu;
        hud.OnZoom = f => { zoomT = Math.Clamp(zoomT * f, .2f, 40); zoomAnchor = GetViewportRect().Size / 2; };
        hud.OnHome = () => { if (world.Player >= 0) FlyTo(world.N[world.Player].Cap, Math.Max(zoom, 4)); };
        hud.OnTool = m => SetTool(overlay.BuildMode == m ? -1 : m);
        hud.OnAttackAt = (t, p) => Attack(t, p);
        hud.OnWidth = w => world.SetPlayerWidth(w);
        hud.OnPin = id => { FlyTo(world.N[id].Cap, Math.Max(zoom, 3)); overlay.Flash(world.N[id].Cap); };
        ui.AddChild(hud);
        world.OnLog += (s, w) => hud.Log(s, w);
        world.OnToast += s => hud.Toast(s);
        // 목표 달성: 멈추고 승리 창. [계속하기]면 다시 1배속
        world.OnVictory += () => { SetSpeed(0); hud.ShowVictory(); Sfx.Play("fanfare"); };
        // 소리: 효과음과 배경음악 (코드로 합성)
        AddChild(new Sfx());
        world.OnSfx += s => Sfx.Play(s, s == "cannon" ? .4f : .09f, s == "cannon" ? .6f : 1);
        world.OnBanner += (t, c) => hud.Banner(t, c);
        world.OnWarReport += (title, lines) => hud.ShowWarReport(title, lines);
        world.OnRepaintAll += () => rend.PaintAll();
        world.OnWorld += s => hud.WorldLog(s);
        world.OnRegionFlash += (r, c) => overlay.FlashRegion(r, c);
        // 자동 일시정지: 설정에서 켠 종류면 멈추고, 왜 멈췄는지 배너로 (개발용 --ticks 중에는 멈추지 않는다)
        world.OnAutoPause += (kind, msg) => { if (speed > 0 && AutoPauseCfg.On(kind)) { SetSpeed(0); hud.FlashScreen(); hud.Banner(Loc.T("autopause.banner", msg), new Color("#ffd166")); } };
        // AI의 평화 제안: 게임을 멈추고 가운데 큰 창. 답하면 원래 속도로
        world.OnPeaceOffer += p => hud.ShowPeaceOffer(p, null);   // 창이 열려 있는 동안은 저절로 멈춘다 (ModalOpen)
        hud.OnVictoryClose = () => SetSpeed(1);

        newGame = new NewGameScreen { World = world, Visible = false };
        newGame.OnBack = () => { newGame.Visible = false; OpenMenu(); };
        newGame.OnPreview = id => CenterOn(world.N[id].Info.Cap, 2.2f);
        newGame.OnStart = StartGame;
        ui.AddChild(newGame);

        menu = new MenuScreen();
        menu.OnContinue = () => { menu.Visible = false; SetSpeed(speedBeforeMenu); };
        menu.OnNewGame = ShowNewGame;
        menu.OnLoad = LoadGame;
        hud.OnSave = s => { hud.Toast(world.Save(s)); };
        ui.AddChild(menu);

        rend.PaintAll();
        var vs = GetViewportRect().Size;
        zoom = zoomT = Math.Max(vs.X / world.W, vs.Y / world.H) * 1.05f;
        cam.Position = new Vector2(world.W * .55f, world.H * .45f);
        ApplyCamera();
        menu.Open(false);

        // 개발용: godot -- --lang=en --screen=new|game --shot=경로.png
        foreach (var a in OS.GetCmdlineUserArgs())
        {
            if (a.StartsWith("--lang=")) Loc.Set(a[7..]);
            else if (a == "--screen=new") ShowNewGame();
            else if (a == "--screen=game")
            {
                menu.Visible = false;
                int kor = Array.FindIndex(world.N, n => n.Info.Code == "KOR");
                StartGame(kor < 0 ? 0 : kor);
            }
            else if (a.StartsWith("--shot=")) shotPath = a[7..];
            else if (a.StartsWith("--play=")) RunPlay(a[7..]);   // 개발용: 실제 입력으로 플레이 (MainPlay.cs)
            else if (a.StartsWith("--goal=")) newGame.Goal = int.Parse(a[7..]);
            else if (a.StartsWith("--sounds=")) Sfx.Dump(a[9..]);   // --screen=game 앞에 둔다
            else if (a == "--peace" && started)
            {
                // 개발용: --war 뒤에 두면 그 전쟁을 잠깐 진행하고 평화 협상 창을 연다
                for (int i = 0; i < 60; i++) { world.Tick(); world.RunAttacks(1); }
                rend.PaintAll(); var w = world.Wars.Values.FirstOrDefault(x => x.A == world.Player || x.B == world.Player);
                if (w != null) { world.N[world.Player].Pp = 100; hud.OpenPeace(w.A == world.Player ? w.B : w.A); }
            }
            else if (a == "--armor" && started)
            {
                // 개발용: 군사 기지와 기갑 사단 둘을 주고, 이웃 하나와 전쟁을 붙여 사단이 전선으로 가서 싸우는 모습을 본다 (군사 탭)
                var me = world.N[world.Player]; me.Money = 2000; me.Troops = 3000;
                int sp = -1; for (int r = 0; r < 4000 && sp < 0; r++) { int q = world.Owner.Length > 0 ? me.Cap + (r % 60 - 30) + (r / 60 - 30) * world.W : -1; if (q >= 0 && q < world.NP && world.Owner[q] == world.Player && world.WhyNot(q, BType.Base) == null) sp = q; }
                if (sp >= 0)
                {
                    world.PlaceBuilding(sp, BType.Base, true); world.Tick();
                    int foe = world.NB[world.Player].Keys.FirstOrDefault(k => k >= 0, -1);
                    for (int i = 0; i < 2; i++) world.ArmorQueue.Add(new ArmorBuild { O = world.Player, Factory = sp, Prog = .999f });
                    for (int i = 0; i < 3; i++) world.Tick();
                    if (foe >= 0) { foreach (var ar in world.Armors.Where(x => x.O == world.Player)) world.AssignArmor(ar, foe); world.Launch(world.Player, foe, .5f); }
                    for (int i = 0; i < 150; i++) { world.Tick(); world.RunAttacks(1); world.MoveThings(1); }
                    overlay.SelAR = world.Armors.FirstOrDefault(x => x.O == world.Player);
                    GD.Print($"[armor] mine={world.Armors.Count(x => x.O == world.Player)} states={string.Join(",", world.Armors.Where(x => x.O == world.Player).Select(x => x.State + ":" + (int)x.Hp))} on={(foe >= 0 ? world.ArmorOn(world.Player, foe) : -1)} ai={world.Armors.Count(x => x.O != world.Player)}");
                    rend.PaintAll(); if (overlay.SelAR != null) CenterOn(overlay.SelAR.P, 4); hud.SwitchTab(1); hud.Refresh();
                }
            }
            else if (a == "--victory" && started) { SetSpeed(0); hud.Refresh(); hud.ShowVictory(); }
            else if (a == "--demo" && started) { world.DemoSetup(); for (int i = 0; i < 120; i++) world.Tick(); rend.PaintAll(); CenterOn(world.N[world.Player].Cap, 6); }
            else if (a.StartsWith("--tool=") && started) SetTool(int.Parse(a[7..]));
            else if (a == "--war" && started)
            {
                // 개발용: 빈 땅으로 넓혀 이웃 나라와 맞닿게 한 뒤, 서로 공격하게 해서 양쪽 전선 꼬리표를 본다
                var me = world.N[world.Player];
                for (int i = 0; i < 160; i++) { me.Troops = Math.Max(me.Troops, 300); if (world.NB[world.Player].ContainsKey(-1)) world.Launch(world.Player, -1, .3f); world.Tick(); world.RunAttacks(1); }
                int foe = world.NB[world.Player].Keys.FirstOrDefault(k => k >= 0, -1);
                if (foe >= 0) { me.Troops = 600; world.N[foe].Troops = 400; world.Launch(world.Player, foe, .3f); world.Launch(foe, world.Player, .3f); world.ScanBorders(); world.RunAttacks(.2f); }
                rend.PaintAll(); CenterOn(me.Cap, 3.5f);
            }
            else if (a.StartsWith("--ticks=") && started)
            {
                // 개발용: 시뮬레이션을 빠르게 돌려 오류와 통계를 확인한다
                int nt = int.Parse(a[8..]);
                for (int i = 0; i < nt; i++) { if (i == nt - 600) World.Profile = OS.GetCmdlineUserArgs().Contains("--prof"); world.Tick(); World.P("runAttacks", () => world.RunAttacks(1)); World.P("move", () => world.MoveThings(1)); }
                if (World.Profile) GD.Print("[prof] (평균ms/최대ms, 마지막 600틱) " + World.ProfReport(600));
                rend.PaintAll();
                int bld = world.Buildings.Count, done = world.Buildings.Count(b => b.Prog >= 1), rails = world.Edges.Count(e => e.Rail);
                int reformed = world.N.Count(n => n.Alive && n.Gov != World.Gov1830(n.Info)), reforming = world.N.Count(n => n.Reform != null);
                GD.Print($"[sim] day={world.Day:0} buildings={bld} done={done} ports={world.Buildings.Count(b => b.T == BType.Port)} edges={world.Edges.Count} rails={rails} trains={world.Vehicles.Count} reformed={reformed} reforming={reforming} alive={world.N.Count(n => n.Alive)} colonyPx={world.Colony?.Count(c => c == 1)} colonials={world.Buildings.Count(b => b.T == BType.Colonial)}");
                var al = world.N.Where(n => n.Alive).ToList(); var top = al.OrderByDescending(n => n.Px).Take(5);
                var cc = world.Coals.Where(c => c.Against >= 0).ToList();
                GD.Print($"[ai] counter={cc.Count} " + string.Join(" ", cc.Select(c => $"{world.N[c.Against].Info.Code}x{c.Members.Count}({world.Threat(world.N[c.Against]):0.00})")) + $" pers={string.Join("/", Enumerable.Range(0, World.PersCount).Select(i => al.Count(n => n.Pers == i)))} empPx={al.Where(n => n.Gov == 1).Average(n => n.Px / world.K):0} repPx={al.Where(n => n.Gov == 3).DefaultIfEmpty().Average(n => n == null ? 0 : n.Px / world.K):0} topThreat={al.Max(world.Threat):0.000}");
                GD.Print($"[armor] bases={world.Buildings.Count(b => b.T == BType.Base)} divisions={world.Armors.Count} forming={world.ArmorQueue.Count} atFront={world.Armors.Count(x => x.State == 2)} moving={world.Armors.Count(x => x.State is 1 or 3 or 5)} repairing={world.Armors.Count(x => x.State == 4)} nations={world.Armors.Select(x => x.O).Distinct().Count()}");
                GD.Print($"[tech] player={world.N[world.Player].Techs.Count} res={world.N[world.Player].Res} era=" + string.Join(" ", Enumerable.Range(0, 4).Select(e => $"{e}:{al.Count(n => n.Era == e)}")) + $" avgTechs={al.Average(n => n.Techs.Count):0.0} maxTechs={al.Max(n => n.Techs.Count)} top=" + string.Join(" ", al.OrderByDescending(n => n.Techs.Count).Take(4).Select(n => $"{n.Info.Code}:{n.Techs.Count}/e{n.Era}")));
                if (world.RegUnrest != null) GD.Print($"[unrest] avg={world.RegUnrest.Average():0.0} over60={world.RegUnrest.Count(u => u >= 60)} over95={world.RegUnrest.Count(u => u >= 95)} max={world.RegUnrest.Max():0} tgtMax={Enumerable.Range(0, world.Regions.Length).Where(r => world.RegCtrl[r] >= 0).Select(r => world.UnrestTarget(r, world.RegCtrl[r]).target).DefaultIfEmpty(0).Max():0} tgt75={Enumerable.Range(0, world.Regions.Length).Count(r => world.RegCtrl[r] >= 0 && world.UnrestTarget(r, world.RegCtrl[r]).target >= 75)} alive={world.N.Count(n => n.Alive)} colonyPx={world.Colony?.Count(c => c == 1)} colonials={world.Buildings.Count(b => b.T == BType.Colonial)}");
                GD.Print($"[econ] tax={world.EarnTax:0} train={world.EarnTrain:0} trade={world.EarnTrade:0} bld={world.Buildings.Count} fac={world.Buildings.Count(b => b.T == BType.Factory)} avgMoney={al.Average(n => n.Money):0} early={world.EarlyTax:0.00} pow=" + string.Join(" ", al.OrderByDescending(n => n.Px).Take(5).Select(n => $"{n.Info.Code}:{n.Info.Power:0.0}>{n.Pow:0.00}")));
                GD.Print($"[stab] avg={al.Average(n => n.Stab):0.0} low={al.Count(n => n.Stab < World.RevoltAt)} admins={world.Buildings.Count(b => b.T == BType.Admin)} occAvg={al.Average(n => 1 - world.IntegShare(n)) * 100:0.0}% top5=" + string.Join(" ", top.Select(n => $"{n.Info.Code}:{n.Stab:0}/{world.IntegShare(n) * 100:0}%")));
                { var lo = al.OrderBy(n => n.Stab).First(); GD.Print($"[stabwhy] {lo.Info.Code} stab={lo.Stab:0} T={lo.StabT:0} " + string.Join(" ", lo.StabWhy.Select(x => $"{x.Item1}:{x.Item2:0}")) + $" food={lo.Food:0}/{lo.FoodNet:0.0} troops={lo.Troops:0}"); }
                foreach (var n in world.N) foreach (var fi in typeof(Nation).GetFields()) { var val = fi.GetValue(n); if ((val is float fv && !float.IsFinite(fv)) || (val is double dv && !double.IsFinite(dv))) GD.Print($"[nan] {n.Info.Code} alive={n.Alive} {fi.Name}={val}"); }
                { long land = 0; foreach (var x in world.N) if (x.Alive) land += x.Px; GD.Print($"[top] " + string.Join(" ", al.OrderByDescending(x => x.Px).Take(6).Select(x => $"{x.Info.Code}:{x.Px * 100.0 / Math.Max(1, land):0.0}%")) + $" counters={world.Coals.Count(c => c.Against >= 0)} vs=" + string.Join(",", world.Coals.Where(c => c.Against >= 0).Select(c => world.N[c.Against].Info.Code + "(" + c.Members.Count + ")"))); }
                { var occ = al.Where(x => x.OccDrain > 0).ToList(); var sups = world.Attacks.Where(x => x.To >= 0 && x.C.Count > 0).Select(x => world.SupplyMul(x.From, x.C[0])).ToList();
                  GD.Print($"[logi] occNations={occ.Count} occMax={(occ.Count > 0 ? occ.Max(x => x.OccDrain) : 0):0.0}/d ({(occ.Count > 0 ? occ.OrderByDescending(x => x.OccDrain).First().Info.Code : "-")}) attacks={sups.Count} supplyAvg={(sups.Count > 0 ? sups.Average() : 1):0.00} supplyLow={sups.Count(s => s < .7f)}"); }
                GD.Print($"[crisis] inCrisis={al.Count(n => n.Crisis > 0)} chaos={al.Count(n => n.ChaosUntil > world.Day)} mob={al.Count(n => n.MobUntil > world.Day)} gov={string.Join("/", Enumerable.Range(0, 4).Select(g => al.Count(n => n.Gov == g)))} wearyRep={al.Where(n => n.Gov == 3).Select(n => n.Weary).DefaultIfEmpty(0).Average():0} rsvUsed={world.N.Count(n => n.Info.Reserve && n.Info.Short.Length > 0)}");
                GD.Print($"[food] hungry={al.Count(n => n.Hungry)}/{al.Count} netAvg={al.Average(n => n.FoodNet):0.0} farms={world.Buildings.Count(b => b.T == BType.Farm)} equipAvg={al.Average(n => world.EquipRatio(n)) * 100:0}% buildCostFac={world.CostOf(BType.Factory, al.OrderByDescending(n => n.Fac).First().Id)}");
                GD.Print($"[hq] built={world.Buildings.Count(b => b.T == BType.HQ && b.Prog >= 1)} building={world.Buildings.Count(b => b.T == BType.HQ && b.Prog < 1)} nations={world.Buildings.Where(b => b.T == BType.HQ && world.Owner[b.P] >= 0).Select(b => world.Owner[b.P]).Distinct().Count()} staffTech={al.Count(n => n.Techs.Contains("a_staff"))}");
                GD.Print($"[sea] ships={world.Ships.Count} warships={world.Warships.Count} building={world.WsQueue.Count} trades={world.Trades.Count} focusDone={world.N.Sum(n => n.Done.Count)} spy={world.SpyOps.Count} coals={world.Coals.Count}");
            }
            else if (a == "--rt" && started)
            {
                // 개발용: 저장 → 불러오기 → 같은지 비교
                long Hash() { long h = 17; for (int i = 0; i < world.NP; i += 7) h = h * 31 + world.Owner[i]; return h; }
                long h0 = Hash(); int b0 = world.Buildings.Count, r0 = world.Edges.Count(e => e.Rail && !e.Dead); float m0 = world.N[world.Player].Money; int w0 = world.Warships.Count, t0 = world.Trades.Count;
                GD.Print("[rt] save: " + world.Save(3));
                var err = world.Load(3);
                GD.Print($"[rt] load={(err ?? "ok")} owner={(Hash() == h0)} buildings={b0}->{world.Buildings.Count} rails={r0}->{world.Edges.Count(e => e.Rail && !e.Dead)} money={m0:0}->{world.N[world.Player].Money:0} warships={w0}->{world.Warships.Count} trades={t0}->{world.Trades.Count} meta={World.SlotMeta(3)?.name}");
                rend.PaintAll();
            }
            else if (a == "--reform" && started) hud.CallDeferred("OpenReformDev");
            else if (a == "--props" && started)
            {
                // 개발용: 이웃 두 나라가 제안을 보낸 상태 + 동맹 하나
                var ns = world.N.Where(n => n.Alive && n.Id != world.Player).OrderBy(n => world.WrapDist2(n.Cap, world.N[world.Player].Cap)).Take(3).ToList();
                world.Proposals.Add(new Proposal { From = ns[0].Id, Kind = "ally", Exp = world.Day + 15, Why = Loc.T("why.near") });
                world.Proposals.Add(new Proposal { From = ns[1].Id, Kind = "nap", Exp = world.Day + 15, Why = Loc.T("why.border") });
                world.SetAlly(world.Player, ns[2].Id); world.AllyT[world.Player * world.N.Length + ns[2].Id] = world.AllyT[ns[2].Id * world.N.Length + world.Player] = (float)world.Day + 20;
                hud.Refresh();
            }
            else if (a == "--card" && started)
            {
                // 개발용: 가장 가까운 나라에 정보 수집 성공 + 관계 사건 몇 개, 전체 카드를 띄운다
                var foe = world.N.Where(n => n.Alive && n.Id != world.Player).OrderBy(n => world.WrapDist2(n.Cap, world.N[world.Player].Cap)).First();
                world.N[world.Player].Intel[foe.Id] = world.Day + 90; world.AddRel(world.Player, foe.Id, 12, "relw.mission"); world.AddRel(world.Player, foe.Id, -20, "relw.spy");
                hud.DevFullCard = true; hud.CallDeferred("ShowCardNow", foe.Id, new Vector2(500, 200));
            }
            else if (a == "--seam" && started) { CenterOn((world.H / 2 - 120) * world.W + 4, 1.2f); }
            else if (a == "--focus" && started) hud.CallDeferred("OpenFocus");
            else if (a == "--offer" && started)   // 개발용: --war 뒤에 두면 그 상대의 평화 제안 창
            {
                var wr = world.Wars.Values.FirstOrDefault(x => x.A == world.Player || x.B == world.Player);
                if (wr != null) { int t = wr.A == world.Player ? wr.B : wr.A; for (int i = 0; i < 80; i++) { world.Tick(); world.RunAttacks(1); } rend.PaintAll();
                    var terms = world.PeaceTerms(world.Player, t).Where(x => x.Ok && (x.Key is "repar_s" or "home" or "give_home")).ToList();
                    var pr = new Proposal { From = t, Kind = "peace", Exp = world.Day + 15, Why = Loc.T("why.losing"), Terms = terms }; world.Proposals.Add(pr); hud.ShowPeaceOffer(pr, null); }
            }
            else if (a == "--tech" && started) hud.CallDeferred("OpenTech");   // 개발용: 연구 창
            else if (a.StartsWith("--techcard=") && started) hud.CallDeferred("DevTechCard", a[11..]);   // 개발용: 연구 카드 고정
            else if (a.StartsWith("--buildregions=")) GD.Print("[regions] " + RegionBuilder.Build(a[15..], ProjectSettings.GlobalizePath("res://data")));   // 개발용: 지역 격자 만들기
            else if (a.StartsWith("--lookat=") && started)   // 개발용: 경도,위도,배율로 카메라 이동
            { var v = a[9..].Split(','); float lon = float.Parse(v[0], System.Globalization.CultureInfo.InvariantCulture), lat = float.Parse(v[1], System.Globalization.CultureInfo.InvariantCulture); int lp = (int)((78 - lat) * 12) * world.W + (int)((lon + 180) * 12); CenterOn(lp, float.Parse(v[2], System.Globalization.CultureInfo.InvariantCulture)); overlay.HoverP = lp; }
            else if (a == "--crisistest" && started)   // 개발용: 플레이어 안정도를 바닥으로 두고 40일 → 혁명, 연방 분리, 왕위 계승 위기
            {
                var me = world.N[world.Player]; string g0 = me.Name;
                for (int i = 0; i < 400; i++) { me.Stab = me.StabT = 5; world.Tick(); }
                GD.Print($"[crisistest] {g0} -> {me.Name} gov={me.Gov} chaos={me.ChaosUntil - world.Day:0} crisis={me.Crisis}");
                var fed = world.N.FirstOrDefault(n => n.Alive && n.Gov == 2 && n.Id != world.Player);
                if (fed != null) { for (int i = 0; i < 400; i++) { fed.Stab = fed.StabT = 5; fed.Pp = 0; world.Tick(); } GD.Print($"[crisistest] fed {fed.Name} alive={fed.Alive} rsvUsed={world.N.Count(n => n.Info.Reserve && n.Info.Short.Length > 0)}"); }
                var king = world.N.FirstOrDefault(n => n.Alive && n.Gov == 0 && n.Id != world.Player);
                if (king != null) { king.G = 10; king.NextSucc = world.Day + .5; for (int i = 0; i < 20; i++) world.Tick(); GD.Print($"[crisistest] king {king.Name} G={king.G:0} next={king.NextSucc - world.Day:0} rsvUsed={world.N.Count(n => n.Info.Reserve && n.Info.Short.Length > 0)}"); }
                me.Pp = 100; GD.Print($"[crisistest] mob why={world.MobWhy(me) ?? "ok"}"); world.Mobilize(me); world.Tick(); GD.Print($"[crisistest] capT mobilized={me.CapT:0}");
            }
            else if (a == "--rendercheck" && started)   // 개발용: 전쟁을 돌리며 화면에서 안 바뀐 색이 있는지
            {
                var me = world.N[world.Player]; int foe = world.NB[world.Player].Keys.FirstOrDefault(k => k >= 0, -1);
                if (foe >= 0) { me.Troops = 3000; world.Launch(world.Player, foe, .5f); }
                for (int i = 0; i < 1200; i++) { world.Tick(); world.RunAttacks(1); world.MoveThings(1); if (i % 3 == 0) rend.Flush(); }
                rend.Flush(); var (st, sp) = rend.CountStale();
                GD.Print($"[render] stale={st} sample={sp} owner={(sp >= 0 ? world.Owner[sp] : -9)} cut={(sp >= 0 ? world.Cut[sp] : -9)} border={(sp >= 0 ? world.Border[sp] : -9)} dflag={(sp >= 0 ? world.DFlag[sp] : -9)} queue={world.DList.Count}");
            }
            else if (a == "--formtest" && started)   // 개발용: 플레이어 묶음의 다른 회원 본토를 다 주고 결성해 본다
            {
                var me = world.N[world.Player]; int f = world.FormsFor(me).FirstOrDefault(-1);
                if (f < 0) GD.Print("[form] no formable for player");
                else
                {
                    foreach (var c in World.Formables[f].Members) { var m = world.N.FirstOrDefault(x => x.Info.Code == c); if (m == null) continue; for (int p = 0; p < world.NP; p++) if (world.Home[p] == m.Id && world.IsLand(p)) world.SetOwner(p, me.Id); }
                    me.Pp = 100; world.ScanBorders(); world.FormDirty(); GD.Print($"[form] before={me.Name} why={world.FormWhy(me, f)} pr={world.FormProgress(me, f):0.00}");
                    if (world.FormWhy(me, f) == null) world.FormNation(me, f); rend.PaintAll(); hud.Refresh();
                    GD.Print($"[form] after={me.Name} cores={me.Cores.Count} formed={me.Formed}");
                }
            }
            else if (a == "--regstat" && started) GD.Print($"[regstat] regions={world.Regions.Length} edges={world.RegEdge?.Count(b => b == 1)} landNoReg={Enumerable.Range(0, world.NP).Count(p => world.IsLand(p) && world.Reg[p] < 0)}");
            else if (a == "--wraptest") GD.Print("[wrap]\n" + Ui.Wrap(Loc.T("tool.factory.tip")) + "\n---\n" + Ui.Wrap(Loc.T("tool.bomber.tip")));   // 개발용: 툴팁 줄바꿈 확인
            else if (a.StartsWith("--tab=") && started) hud.CallDeferred("SwitchTab", int.Parse(a[6..]));   // 개발용: 하단바 탭 (0 건설 1 육군 2 해군 3 공군)
            else if (a == "--sea" && started)
            {
                // 개발용: 전함이 가장 많은 바다로 카메라 이동
                var ws = world.Warships.GroupBy(w => w.P / world.W / 60 * 1000 + w.P % world.W / 60).OrderByDescending(g => g.Count()).FirstOrDefault();
                if (ws != null) CenterOn(ws.First().P, 4);
            }
            else if (a.StartsWith("--tip=") && started) hud.CallDeferred("DevTip", a[6..]);   // 개발용: 상황별 안내
            else if (a == "--warreport" && started) hud.ShowWarReport(Loc.T("wr.title", "북한", -42), new() { (Loc.T("wr.fronts", 2), Loc.T("wr.fronts_tip")), (Loc.T("wr.supply"), Loc.T("wr.supply_tip")), (Loc.T("wr.cut", 23), Loc.T("wr.cut_tip")) });   // 개발용: 패배 보고서 모양
            else if (a == "--fxtest" && started) { int c = world.DevFx(); CenterOn(c, 4); }   // 개발용: 공수·미사일 효과
            else if (a == "--revoltctx" && started) { int c = world.DevRevolt(); rend.PaintAll(); CenterOn(c, 4); hud.CallDeferred("ShowCtxDev", c, GetViewportRect().Size / 2); }   // 개발용: 봉기 다스리기 메뉴
            else if (a == "--ctx" && started)
            {
                var foe = world.N.Where(n => n.Alive && n.Id != world.Player).OrderBy(n => world.WrapDist2(n.Cap, world.N[world.Player].Cap)).First();
                if (OS.GetCmdlineUserArgs().Contains("--ally")) { world.SetAlly(world.Player, foe.Id); world.N[world.Player].Money += 400; }
                hud.CallDeferred("ShowCtxDev", foe.Cap, GetViewportRect().Size / 2);
            }
        }
    }
    string shotPath; int shotFrames;

    double nextAuto;
    void AutoSave() { var r = world.Save(World.AutoSlot); hud.Toast(r.StartsWith(Loc.T("save.fail")) ? r : Loc.T("save.auto", world.DateText())); }
    void OpenMenu()
    {
        if (started && world.N[world.Player].Alive) world.Save(World.AutoSlot);   // 메뉴를 열 때도 조용히 자동 저장
        if (started && speed > 0) { speedBeforeMenu = speed; SetSpeed(0); }
        menu.Open(started && world.N[world.Player].Alive);
    }

    void ShowNewGame()
    {
        menu.Visible = false; newGame.Visible = true;
        if (newGame.Selected >= 0) CenterOn(world.N[newGame.Selected].Info.Cap, 2.2f);
    }

    void SetSpeed(int s) { speed = s; hud.SetSpeed(s); }

    /// <summary>건설 도구 선택(-1 = 해제). 0~4 건물, 5 철도.</summary>
    void SetTool(int m)
    {
        overlay.BuildMode = m; hud.SetTool(m); hud.ShowToolHint(m);
        Input.SetDefaultCursorShape(m >= 0 ? Input.CursorShape.Cross : Input.CursorShape.Arrow);
    }

    // ---------- camera ----------
    Vector2 ScreenToWorld(Vector2 s) { var vs = GetViewportRect().Size; return cam.Position + (s - vs / 2) / zoom; }
    /// <summary>지도 좌표 → 화면 좌표. 좌우가 이어져 있으므로 카메라에서 가장 가까운 쪽 사본을 쓴다</summary>
    Vector2 WorldToScreen(Vector2 p)
    {
        var vs = GetViewportRect().Size; var d = p - cam.Position;
        if (d.X > world.W / 2f) d.X -= world.W; else if (d.X < -world.W / 2f) d.X += world.W;
        return d * zoom + vs / 2;
    }
    void ApplyCamera()
    {
        var vs = GetViewportRect().Size;
        float minZ = Math.Max(vs.X / world.W, vs.Y / world.H);
        if (zoom < minZ) zoom = minZ; if (zoomT < minZ) zoomT = minZ;
        float halfW = vs.X / 2 / zoom, halfH = vs.Y / 2 / zoom;
        var p = cam.Position;
        // 좌우는 끝없이 이어진다: 카메라 X를 한 바퀴(0~W) 안으로 접는다 (지도 사본이 양옆에 있어 이음매가 보이지 않는다)
        p.X = ((p.X % world.W) + world.W) % world.W;
        p.Y = Math.Clamp(p.Y, Math.Min(halfH - 20, world.H / 2f), Math.Max(world.H - halfH + 20, world.H / 2f));
        cam.Position = p; cam.Zoom = new Vector2(zoom, zoom);
    }
    void CenterOn(int p, float z) { flying = false; zoom = zoomT = z; cam.Position = new Vector2(p % world.W, p / world.W); ApplyCamera(); }

    // 부드러운 이동: 천천히 출발해 천천히 멈추고(가속·감속), 먼 거리는 살짝 줌아웃했다가 내려앉는다
    bool flying; Vector2 flyFrom, flyTo; float flyZ0, flyZ1, flyT, flyDur, flyHop;
    void FlyTo(int p, float z)
    {
        flyFrom = cam.Position; var to = new Vector2(p % world.W, p / world.W);
        float dx = to.X - flyFrom.X; if (dx > world.W / 2f) dx -= world.W; else if (dx < -world.W / 2f) dx += world.W;   // 좌우 이어짐: 가까운 쪽으로
        flyTo = flyFrom + new Vector2(dx, to.Y - flyFrom.Y);
        float dist = flyFrom.DistanceTo(flyTo) * zoom;   // 화면에서 보이는 거리
        flyZ0 = zoom; flyZ1 = z; flyT = 0; flyDur = Math.Clamp(.45f + dist / 2400f, .45f, 1.2f); flyHop = Math.Clamp(dist / 3000f, 0, .5f);
        flying = true; vel = Vector2.Zero;
    }
    void FlyStep(float dt)
    {
        flyT += dt; float u = Math.Min(1, flyT / flyDur);
        float e = u < .5f ? 4 * u * u * u : 1 - MathF.Pow(-2 * u + 2, 3) / 2;
        cam.Position = flyFrom.Lerp(flyTo, e);
        zoom = zoomT = Mathf.Lerp(flyZ0, flyZ1, e) * (1 - flyHop * MathF.Sin(MathF.PI * u));
        ApplyCamera();
        if (u >= 1) flying = false;
    }

    void SmoothCamera(float dtMs)
    {
        if (Math.Abs(zoomT - zoom) > zoom * .001f)
        {
            var before = ScreenToWorld(zoomAnchor);
            zoom += (zoomT - zoom) * Math.Min(1, dtMs * .014f);
            cam.Position += before - ScreenToWorld(zoomAnchor);
        }
        if (!dragging && vel.LengthSquared() > .0001f)
        {
            cam.Position -= vel * dtMs / zoom;
            vel *= MathF.Pow(.004f, dtMs / 1000f);
        }
        if (!menu.Visible && !newGame.Visible)
        {
            float pan = .8f * dtMs / zoom;
            if (Input.IsKeyPressed(Key.A) || Input.IsKeyPressed(Key.Left)) cam.Position += new Vector2(-pan, 0);
            if (Input.IsKeyPressed(Key.D) || Input.IsKeyPressed(Key.Right)) cam.Position += new Vector2(pan, 0);
            if (Input.IsKeyPressed(Key.W) || Input.IsKeyPressed(Key.Up)) cam.Position += new Vector2(0, -pan);
            if (Input.IsKeyPressed(Key.S) || Input.IsKeyPressed(Key.Down)) cam.Position += new Vector2(0, pan);
        }
        ApplyCamera();
    }

    int PixelAt(Vector2 screen)
    {
        var p = ScreenToWorld(screen); int x = (((int)MathF.Floor(p.X)) % world.W + world.W) % world.W, y = (int)MathF.Floor(p.Y);
        if (y < 0 || y >= world.H) return -1;
        return y * world.W + x;
    }

    public override void _UnhandledInput(InputEvent e)
    {
        if (world == null || menu.Visible || newGame.Visible) return;
        if (e is InputEventMouseButton mb)
        {
            if (mb.Pressed) flying = false;   // 직접 움직이면 날아가던 카메라는 멈춘다
            if (mb.ButtonIndex == MouseButton.WheelUp && mb.Pressed) { zoomT = Math.Min(40, zoomT * 1.2f); zoomAnchor = mb.Position; }
            else if (mb.ButtonIndex == MouseButton.WheelDown && mb.Pressed) { zoomT = Math.Max(.2f, zoomT / 1.2f); zoomAnchor = mb.Position; }
            else if (mb.ButtonIndex == MouseButton.Right && mb.Pressed)
            {
                // 건설 중이면 도구 해제, 아니면 그 땅 주인에 대한 공격·외교 메뉴
                if (overlay.BuildMode >= 0) SetTool(-1);
                else if (started) hud.ShowCtx(PixelAt(mb.Position), mb.Position);
            }
            else if (mb.ButtonIndex == MouseButton.Left)
            {
                if (mb.Pressed) hud.CloseCtx();
                if (mb.Pressed) { dragging = true; dragMoved = false; dragStartScreen = mb.Position; dragStartCam = cam.Position; vel = Vector2.Zero; }
                else
                {
                    if (dragging && !dragMoved && started) Click(mb.Position);
                    else if (Time.GetTicksMsec() - lastMotionMs > 80) vel = Vector2.Zero;
                    dragging = false;
                }
            }
        }
        else if (e is InputEventMouseMotion mm)
        {
            if (dragging)
            {
                if ((mm.Position - dragStartScreen).Length() > 5) dragMoved = true;
                if (dragMoved)
                {
                    cam.Position = dragStartCam - (mm.Position - dragStartScreen) / zoom; ApplyCamera();
                    vel = vel * .7f + mm.Relative / Math.Max(1f, (float)(Time.GetTicksMsec() - lastMotionMs)) * .3f;
                    lastMotionMs = Time.GetTicksMsec();
                }
            }
            if (started) Hover(mm.Position);
        }
        else if (e is InputEventKey k && k.Pressed && !k.Echo && started)
        {
            if (k.Keycode == Key.Space) SetSpeed(speed == 0 ? 1 : 0);
            else if (k.Keycode >= Key.Key1 && k.Keycode <= Key.Key9)
            {
                // 숫자키: 지금 보고 있는 하단바 탭의 도구 순서 그대로
                int m = hud.ToolForKey((int)(k.Keycode - Key.Key1)); if (m >= 0) SetTool(overlay.BuildMode == m ? -1 : m);
            }
            else if (k.Keycode == Key.Tab) hud.SwitchTab((hud.CurTab + 1) % Math.Max(1, hud.TabCount));   // Tab: 건설 → 육군 → 해군 → 공군 → 건설
            else if (k.Keycode == Key.V) hud.SetViewOnly(!hud.ViewOnly);
            else if (k.Keycode == Key.M) hud.SetMapMode(hud.MapMode + 1);   // M: 지도 보기 모드 차례로
            else if (k.Keycode == Key.R) { if (hud.TechOpen) hud.CloseTech(); else hud.OpenTech(); }   // R: 연구 창
            else if (k.Keycode == Key.Escape)
            {
                if (hud.CtxOpen) hud.CloseCtx();
                else if (hud.TechOpen) hud.CloseTech();
                else if (hud.PeaceOpen) hud.ClosePeace();
                else if (hud.FocusOpen) hud.CloseFocus();
                else if (overlay.SelWS != null) overlay.SelWS = null;
                else if (overlay.SelAR != null) overlay.SelAR = null;
                else if (hud.ReformOpen) hud.CloseReform();
                else if (overlay.BuildMode >= 0) SetTool(-1);
                else OpenMenu();
            }
        }
    }

    int warAsk = -1; ulong warAskMs;
    void Click(Vector2 screen)
    {
        // 화면 밖 화살표를 누르면 그 전선으로 이동
        foreach (var (pos, pixel) in overlay.ArrowHits)
            if (pos.DistanceTo(screen) < 24) { CenterOn(pixel, Math.Max(zoom, 3)); return; }
        int p = PixelAt(screen);
        if (p < 0 || !world.N[world.Player].Alive) return;
        int mode = overlay.BuildMode;
        if (mode == Overlay.WarshipMode)
        {
            int before = world.WsQueue.Count; hud.Toast(world.PlayerBuildWarship(p));
            if (world.WsQueue.Count > before && !Input.IsKeyPressed(Key.Shift)) SetTool(-1);
            hud.Refresh(); return;
        }
        if (mode == Overlay.ParaMode || mode == Overlay.MissileMode)
        {
            hud.Toast(mode == Overlay.ParaMode ? world.PlayerPara(p) : world.PlayerMissile(p)); rend.Flush(); SetTool(-1); hud.Refresh(); return;
        }
        if (mode == Overlay.SettleMode)
        {
            hud.Toast(world.PlayerSettle(p)); if (!Input.IsKeyPressed(Key.Shift)) SetTool(-1); hud.Refresh(); return;
        }
        if (mode == Overlay.ArmorMode)
        {
            int before = world.ArmorQueue.Count; hud.Toast(world.PlayerBuildArmor(p));
            if (world.ArmorQueue.Count > before && !Input.IsKeyPressed(Key.Shift)) SetTool(-1);
            hud.Refresh(); return;
        }
        if (mode < 0)
        {
            // 내 기갑 사단을 누르면 고르고, 고른 상태에서 이웃 나라를 누르면 그 방면으로, 내 땅을 누르면 거기서 대기
            // 고르는 거리: 화면에 그려진 전차 크기만큼 (예전엔 지도 5칸이라 크게 확대하면 멀리 눌러도 골라졌다)
            var amp = new Vector2(p % world.W, p / world.W); float scr = Math.Max(10, 7 * Math.Clamp(zoom, .6f, 5)), ar = scr / zoom, ar2 = ar * ar;
            var nearA = world.Armors.Where(a => a.O == world.Player && WrapD2(world.ArmorXY(a), amp) <= ar2).OrderBy(a => WrapD2(world.ArmorXY(a), amp)).FirstOrDefault();
            if (nearA != null) { overlay.SelAR = nearA == overlay.SelAR ? null : nearA; overlay.SelWS = null; hud.Toast(Loc.T(overlay.SelAR != null ? "ar.selected" : "ar.deselected")); return; }
            if (overlay.SelAR != null && world.IsLand(p))
            {
                int o = world.Owner[p], cnt = 0; var sel = overlay.SelAR;
                if (o == world.Player) hud.Toast(Loc.T(world.ParkArmor(sel, p) ? "ar.park" : "ar.no_route"));
                else if (o >= 0 && world.NB[world.Player].ContainsKey(o)) { hud.Toast(world.AssignArmor(sel, o)); cnt = 1; }
                else hud.Toast(o >= 0 ? Loc.T("ar.need_border", world.N[o].Name) : Loc.T("ar.need_nation"));
                if (cnt > 0 || o == world.Player) overlay.SelAR = null;
                return;
            }
            // 내 전함을 누르면 고르고, 고른 상태에서 바다를 누르면 그쪽으로 이동
            var mp = new Vector2(p % world.W, p / world.W); float wscr = Math.Max(10, 9 * Math.Clamp(zoom, .6f, 5)), r2 = (wscr / zoom) * (wscr / zoom);   // 화면에 그려진 배 크기만큼
            var near = world.Warships.Where(ws => ws.O == world.Player && WrapD2(world.WsXY(ws), mp) <= r2).OrderBy(ws => WrapD2(world.WsXY(ws), mp)).FirstOrDefault();
            if (near != null) { overlay.SelWS = near == overlay.SelWS ? null : near; hud.Toast(Loc.T(overlay.SelWS != null ? "ws.selected" : "ws.deselected")); return; }
            if (overlay.SelWS != null && world.Terr[p] == World.T_SEA) { hud.Toast(Loc.T(world.OrderMove(overlay.SelWS, p, true) ? "ws.moving" : "ws.cant_go")); return; }
        }
        // 보기 전용이면 남의 땅·빈 땅을 눌러도 아무 일도 없다
        if (mode < 0 && hud.ViewOnly) return;
        if (mode < 0 && !world.IsLand(p)) { hud.Toast(Loc.T("sea.click_hint")); return; }
        // 아직 전쟁 중이 아닌 나라: 한 번 더 눌러야 선전포고한다 (실수로 침략하지 않게)
        if (mode < 0 && world.Owner[p] >= 0 && world.Owner[p] != world.Player && !world.AtWar(world.Player, world.Owner[p]))
        {
            int o = world.Owner[p];
            if (warAsk != o || Time.GetTicksMsec() - warAskMs > 4000) { warAsk = o; warAskMs = Time.GetTicksMsec(); hud.Toast(Loc.T("atk.confirm", world.N[o].Name)); return; }
            warAsk = -1;
        }
        // 국경이 닿지 않은 남의 해안 + 우리 항구 → 그냥 클릭으로 가장 가까운 해안에 상륙
        if (mode < 0 && world.Owner[p] != world.Player && !world.NB[world.Player].ContainsKey(world.Owner[p]) && world.LandingAimNear(p) >= 0)
        { hud.Toast(world.PlayerLanding(world.LandingAimNear(p), hud.Ratio)); hud.Refresh(); return; }
        if (mode == Overlay.DemolishMode)
        {
            hud.Toast(world.PlayerDemolish(p, out bool done));
            if (done && !Input.IsKeyPressed(Key.Shift)) SetTool(-1);
            hud.Refresh(); return;
        }
        if (mode == Overlay.RailMode)
        {
            hud.Toast(world.PlayerRail(p, out bool ok));
            if (ok) { SetTool(-1); hud.Refresh(); }
            return;
        }
        if (mode >= 0)
        {
            string tb = hud.TutBlock(mode); if (tb != null) { hud.Toast(tb); return; }   // 튜토리얼: 공장 단계 전에는 다른 건물로 돈을 쓰지 못하게
            int at = p; string why = world.WhyNot(world.SnapPortIf((BType)mode, p), (BType)mode);
            hud.Toast(world.PlayerBuild(ref at, (BType)mode));
            // Shift를 누르고 있으면 같은 건물을 이어서 짓는다
            if (why == null && !Input.IsKeyPressed(Key.Shift)) SetTool(-1);
            hud.Refresh(); return;
        }
        Attack(world.Owner[p], p);
    }

    /// <summary>공격: 누른 지점이 목표가 되고, 전선 폭 슬라이더대로 좁게·넓게 진격한다</summary>
    void Attack(int target, int p)
    {
        string msg = world.PlayerAttack(p, hud.Ratio);
        if (world.Attacks.Exists(x => x.From == world.Player && x.To == target))
        {
            world.AimPlayerAttack(target, p, hud.Width);
            float w = hud.Width; msg += " · " + Loc.T(w < .35f ? "aim.narrow" : w < .7f ? "aim.mid" : "aim.wide");
            // 설정 "항상 지역만 공격"이 켜져 있거나 나라 창에서 지역 공격을 골랐으면 그 지역만, 아니면 전면 공격 (누른 쪽으로 쐐기)
            var pat = world.Attacks.Find(x => x.From == world.Player && x.To == target);
            bool regionOnly = GameCfg.RegionAttack || hud.ForceRegionAttack; hud.ForceRegionAttack = false;
            if (pat != null && !regionOnly) pat.GoalReg = -1;
            int gr = world.RegionAt(p); if (gr >= 0 && regionOnly) msg += "\n" + Loc.T("reg.goal_set", world.RegionName(gr));
        }
        hud.Toast(msg); hud.Refresh();
    }

    float WrapD2(Vector2 a, Vector2 b) { float dx = Math.Abs(a.X - b.X); if (dx > world.W / 2f) dx = world.W - dx; return dx * dx + (a.Y - b.Y) * (a.Y - b.Y); }

    void Hover(Vector2 screen)
    {
        int p = PixelAt(screen);
        overlay.HoverP = p;
        if (p < 0) { hud.SetHover(""); hud.HideCard(); return; }
        int o = world.Owner[p];
        int rg = world.RegionAt(p);
        string tr = world.TraitName(rg), wh = rg >= 0 && o >= 0 && world.RegWhole != null ? (world.RegWhole[rg] == 1 ? Loc.T("reg.whole") : world.RegWhole[rg] == 2 ? Loc.T("reg.split") : null) : null;
        // 통합: 지역 안 우리 땅의 평균 통합도와 남은 날 (예: "통합 63% · 약 40일")
        string ig = rg >= 0 && o == world.Player ? world.RegIntegText(rg, o) : null; if (ig != null) ig = " · " + ig;
        string dv = (ig ?? "") + (rg >= 0 && world.RegDev != null ? " · " + Loc.T("dev.hover", world.RegDev[rg], world.DevNext(rg)) : "");
        if (o >= 0) { dv = ""; wh = null; tr = null; }   // 나라 땅이면 자세한 지역 정보는 카드 아래 "이 지역" 칸에 (아래 줄이 너무 길었다)
        string s = (rg >= 0 ? world.RegionName(rg) + (tr != null ? " (" + tr + ")" : "") + (wh != null ? " · " + wh : "") + dv + (world.RegUnrest != null && o >= 0 && world.RegUnrest[rg] >= 20 ? " " + Loc.T("hover.unrest", (int)world.RegUnrest[rg]) : "") + (world.RegIron != null && (world.RegIron[rg] > 0 || world.RegFuel[rg] > 0) ? " " + Loc.T("hover.res", World.Stars3(world.RegIron[rg]), World.Stars3(world.RegFuel[rg])) : "") + " · " : "") + (o < 0 && world.IsLand(p) ? Loc.T("hud.empty_land") + " · " : "") + Loc.T($"terrain.{world.Terr[p]}");
        if (world.River[p] == 1) s += " · " + Loc.T("hover.river");
        if (world.Home[p] >= 0) s += " · " + Loc.T("hover.home", world.N[world.Home[p]].Short);
        if (world.Cut[p] == 1) s += " · " + Loc.T("hover.cut");
        if (o >= 0 && world.Integ[p] < World.IntegFull) s += " · " + Loc.T("hover.occ", world.IntegPct(p)) + (world.AdminAt(p) == o ? " · " + Loc.T("hover.admin") : "");
        hud.SetHover(s);
        // 건설 도구를 들고 있을 때는 나라 카드를 띄우지 않는다 (건물 설명 띠와 겹쳐 지저분했다)
        if (o >= 0 && overlay.BuildMode < 0 && !hud.CtxOpen) hud.ShowCard(o, screen, p); else hud.HideCard();   // 나라 창이 열려 있으면 카드를 띄우지 않는다 (창 뒤로 비쳐 보였다)
    }

    // ---------- 입력이 막히는 문제 ----------
    // 슬라이더 등을 누른 채 창 밖에서 떼거나 Alt+Tab 하면, Godot은 그 컨트롤이 마우스를 계속 쥐고 있다고 여긴다.
    // 그러면 휠·클릭이 지도와 메뉴 버튼에 닿지 않는다 (메뉴에 나갔다 와도 그대로). 실제로 아무 버튼도 눌려 있지 않은데
    // 0.5초 넘게 그러면 떼는 이벤트를 넣어 풀어 준다. 키보드를 잡은 컨트롤(보이지 않는 검색창 등)도 놓게 한다.
    double unstickT;
    void UnstickInput(double delta)
    {
        unstickT += delta; if (unstickT < .5) return; unstickT = 0;
        bool any = Input.IsMouseButtonPressed(MouseButton.Left) || Input.IsMouseButtonPressed(MouseButton.Right) || Input.IsMouseButtonPressed(MouseButton.Middle);
        var vp = GetViewport();
        // 목록(드롭다운)·팝업이 열려 있으면 떼기 이벤트는 팝업이 받는다: 그때 가짜 떼기를 넣으면 마우스 아래 항목이 저절로 골라졌다 (지도 보기 목록)
        if (vp.GetEmbeddedSubwindows().Count > 0) { stuckFrom.Clear(); return; }
        if (!any)
        {
            var mp = vp.GetMousePosition();
            foreach (var b in new[] { MouseButton.Left, MouseButton.Right, MouseButton.Middle })
                if (stuckFrom.TryGetValue(b, out var since) && Time.GetTicksMsec() - since > 500) { Input.ParseInputEvent(new InputEventMouseButton { ButtonIndex = b, Pressed = false, Position = mp, GlobalPosition = mp }); stuckFrom.Remove(b); }
        }
        var fo = vp.GuiGetFocusOwner();
        if (fo != null && (!fo.IsVisibleInTree() || (fo is not LineEdit && fo is not TextEdit))) vp.GuiReleaseFocus();
    }
    readonly System.Collections.Generic.Dictionary<MouseButton, ulong> stuckFrom = new();
    public override void _Input(InputEvent e)
    {
        // 눌림만 있고 떼기가 안 온 버튼을 기억한다 (UnstickInput이 풀어 준다)
        if (e is InputEventMouseButton mb && mb.ButtonIndex is MouseButton.Left or MouseButton.Right or MouseButton.Middle)
        { if (mb.Pressed) stuckFrom[mb.ButtonIndex] = Time.GetTicksMsec(); else stuckFrom.Remove(mb.ButtonIndex); }
    }

    // ---------- loop ----------
    int speedBeforeModal = -1;
    public override void _Process(double delta)
    {
        if (world == null) return;
        // 큰 창(연구·중점·개혁·평화·반환)이 열리면 저절로 멈추고, 닫히면 원래 속도로
        if (started)
        {
            bool modal = hud.ModalOpen;
            if (modal && speedBeforeModal < 0) { speedBeforeModal = speed; if (speed > 0) SetSpeed(0); }
            else if (!modal && speedBeforeModal >= 0) { if (speed == 0 && !menu.Visible) SetSpeed(speedBeforeModal); speedBeforeModal = -1; }
        }
        if (started && world.N[world.Player].Alive && speed > 0)
        {
            double dtk = delta * 1000 / TickMs * speed * playMul;
            tickAcc += dtk; int steps = 0, maxSteps = (int)(4 * playMul);
            while (tickAcc >= 1 && steps < maxSteps) { world.Tick(); tickAcc--; steps++; }
            if (tickAcc > maxSteps) tickAcc = 0;
            world.RunAttacks((float)Math.Min(dtk, 2));
            world.MoveThings((float)Math.Min(dtk, 2));
            UpdateFront();
            rend.Flush();
            // 자동 저장: 게임 속 90일마다 0번 슬롯에 (게임 시작 직후는 건너뛴다)
            if (world.Day >= nextAuto) { if (nextAuto > 0) AutoSave(); nextAuto = world.Day + World.AutoDays; }
        }
        UnstickInput(delta);
        // 바뀐 픽셀은 멈춰 있어도 칠한다: 포위로 땅이 넘어간 순간 자동 일시정지·나라 창 등으로 멈추면
        // 예전엔 다시 움직일 때까지 옛 색이 남아 있었다 ("점령했는데 색이 안 바뀜")
        if (started && world.DList.Count > 0) rend.Flush();
        if (flying) FlyStep((float)delta); else SmoothCamera((float)(delta * 1000));
        // 배경음악: 우리가 공격하거나 공격받는 중이면 전쟁 곡으로 (Sfx가 몇 초에 걸쳐 바꾼다)
        if (Sfx.I != null) Sfx.I.AtWar = started && world.Attacks.Exists(a => a.To == world.Player || (a.From == world.Player && a.To >= 0));
        uiAcc += delta; if (uiAcc > .25 && started) { uiAcc = 0; hud.Refresh(); }
        if (shotPath != null && ++shotFrames == 240)
        {
            if (started && !hud.DevFullCard) Hover(GetViewportRect().Size * new Vector2(.55f, .5f));
        }
        if (shotPath != null && shotFrames == 250)
        {
            GetViewport().GetTexture().GetImage().SavePng(shotPath);
            GetTree().Quit();
        }
    }

    void UpdateFront()
    {
        var att = world.Attacks.Where(a => a.To == world.Player).Select(a => a.From).OrderBy(x => x).ToList();
        var tg = world.Attacks.Where(a => a.From == world.Player && a.To >= 0).Select(a => a.To).OrderBy(x => x).ToList();
        string sig = string.Join(",", att) + "|" + string.Join(",", tg);
        if (sig == atkSig) return;
        bool wasHit = atkSig.Length > 0 && !atkSig.StartsWith("|");
        atkSig = sig;
        Array.Clear(rend.Attackers); Array.Clear(rend.Targets);
        foreach (int i in att) rend.Attackers[i] = true;
        foreach (int i in tg) rend.Targets[i] = true;
        rend.RepaintPlayerBorder();
        if (att.Count > 0 && !wasHit) hud.Toast(Loc.T("toast.under_attack"));
    }

    /// <summary>슬롯을 불러와 게임 화면으로</summary>
    void LoadGame(int slot)
    {
        var err = world.Load(slot);
        if (err != null) { hud.Toast(err); return; }
        SetTool(-1); overlay.SelWS = null; overlay.SelAR = null; Array.Clear(rend.Attackers); Array.Clear(rend.Targets); atkSig = "";
        rend.PaintAll();
        menu.Visible = false; newGame.Visible = false; hud.Visible = true; started = true; nextAuto = 0; SetSpeed(1);
        hud.ClearLog(); hud.Log(Loc.T("load.ok", slot), false); hud.Refresh();
        hud.StartTutorial();   // 튜토리얼을 끝내지 않았으면 이어서 (이미 해낸 단계는 저절로 넘어간다)
        CenterOn(world.N[world.Player].Cap, 4);
    }

    void StartGame(int nation)
    {
        world.Goal = newGame.Goal; world.NewGame(nation, menu.Diff); SetTool(-1);
        Array.Clear(rend.Attackers); Array.Clear(rend.Targets); atkSig = "";
        rend.PaintAll();
        newGame.Visible = false; hud.Visible = true; started = true; nextAuto = 0; SetSpeed(1); hud.StartTutorial();
        hud.ClearLog();
        var n = world.N[world.Player];
        hud.Log(Loc.T("log.start", n.Name), false);
        hud.Toast(Loc.T("toast.start", n.Name, World.Grace[world.Diff]));
        if (world.Goal > 0) hud.Log(Loc.T("goal.start", Loc.T($"goal.{world.Goal}"), Loc.T($"goal.{world.Goal}.desc")), false);
        hud.Refresh();
        CenterOn(n.Cap, 5);
    }
}
