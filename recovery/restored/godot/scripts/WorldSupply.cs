using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Frontline;

/// <summary>
/// 자원·군수·장비 (테스터 제안):
/// - 자원 두 가지: 철과 연료. 지역마다 매장량이 다르고(고정 시드, 산이 많은 지역일수록 철이 많다),
///   광산이 그 지역의 매장량만큼 캔다. 그래서 나라마다 나는 자원과 양이 다르다. 수도는 조금씩 저절로 난다.
/// - 군수공장: 하루에 철 1·연료 1을 써서 장비 10을 만든다. 자원이 모자라면 5분의 1만.
/// - 장비율: 병력 10명당 장비 1이 있어야 온전히 싸운다. 모자라면 공격도 방어도 약하다.
///   전쟁 중인 전선이 있으면 장비가 날마다 닳고, 기갑·전함을 만들 때도 장비가 든다.
/// - 자원 거래: 다른 나라에서 철·연료를 산다. 값은 물가·관계·악명에 따라 오르고, 악명이 너무 높으면 팔지 않는다.
/// </summary>
public sealed partial class World
{
    public float[] RegIron, RegFuel;           // 지역 매장량 (광산 하나가 하루에 캐는 양, 0이면 없음)
    public const int EquipPerTroop = 10;       // 병력 10명당 장비 1
    public const int TradeAmt = 20;            // 한 번에 사는 자원 양
    public const int ArmorEquip = 30, WsEquip = 40;   // 기갑 사단·전함을 만들 때 드는 장비

    void InitResources()
    {
        if (Reg == null) return; int nr = Regions.Length; RegIron = new float[nr]; RegFuel = new float[nr];
        var rnd = new Random(1830);   // 고정 시드: 매 판 같은 매장 (멀티에서도 같다)
        for (int r = 0; r < nr; r++)
        {
            var px = RegPix[r]; if (px.Length == 0) continue;
            int mount = 0; foreach (int p in px) if (Terr[p] == T_MOUNT) mount++; float ms = mount / (float)px.Length;
            float roll = (float)rnd.NextDouble(), roll2 = (float)rnd.NextDouble();
            RegIron[r] = ms > .15f || roll < .18f ? MathF.Round((.3f + ms * 1.4f + roll2 * .6f) * 10) / 10 : 0;
            RegFuel[r] = (float)rnd.NextDouble() < .22f ? MathF.Round((.3f + (float)rnd.NextDouble() * 1.2f) * 10) / 10 : 0;
        }
    }
    public static string Stars3(float v) => v <= 0 ? "-" : v < .6f ? "★" : v < 1.2f ? "★★" : "★★★";

    /// <summary>장비율 0~1: 장비 / (병력 ÷ 10)</summary>
    public float EquipRatio(Nation n) => n.Troops <= 1 ? 1 : Math.Clamp(n.Equip / (n.Troops / EquipPerTroop), 0, 1);

    /// <summary>하루마다: 광산이 캐고, 군수공장이 장비를 만들고, 전쟁 중이면 장비가 닳는다</summary>
    void SupplyDaily()
    {
        foreach (var n in N) { if (!n.Alive) continue; n.Iron += .2f; n.Fuel += .2f; }   // 수도 근처에서 조금씩
        foreach (var b in Buildings)
        {
            if (b.Prog < 1) continue; int o = Owner[b.P]; if (o < 0) continue; var n = N[o];
            float cm = Colony != null && Colony[b.P] == 1 ? 1.5f : 1;   // 식민지 광산은 1.5배
            if (b.T == BType.Mine) { int r = RegionAt(b.P); if (r >= 0) { n.Iron += RegIron[r] * cm; n.Fuel += RegFuel[r] * cm; } }
            // 식민지 무역: 본토 항구가 있는 나라의 식민지 항구는 하루 0.8 × 물가
            if (b.T == BType.Port && cm > 1 && n.Ports > 1) { float g = .8f * PriceIdx; n.Money += g; n.Earned += g; EarnTrade += g; }
        }
        foreach (var n in N)
        {
            if (!n.Alive) continue;
            for (int i = 0; i < n.Munitions; i++)
            {
                bool full = n.Iron >= 1 && n.Fuel >= 1; if (full) { n.Iron -= 1; n.Fuel -= 1; }
                n.Equip += (full ? 10 : 2) * n.Mod.Equip;
            }
            int fronts = 0; foreach (var a in Attacks) if ((a.From == n.Id && a.To >= 0) || a.To == n.Id) fronts++;
            // 싸우는 동안 닳는다: 가진 장비의 2.5% + 병력이 쓰는 몫(병력 1,000당 하루 2) × 전선 수(최대 3). 평시에도 낡아 하루 0.3%
            if (fronts > 0) n.Equip = Math.Max(0, n.Equip - (n.Equip * .025f + n.Troops * .002f) * Math.Min(3, fronts));
            else n.Equip *= .997f;
            float cap = n.Troops / EquipPerTroop * 1.5f + 50; if (n.Equip > cap) n.Equip -= (n.Equip - cap) * .02f;   // 창고에도 한계
            n.Iron = Math.Min(n.Iron, 400); n.Fuel = Math.Min(n.Fuel, 400);
        }
    }

    // ---------- 식량 ----------
    // 땅이 조금 내고(들판에서 거두는 몫), 농장이 많이 낸다. 병력이 먹는다. 창고가 비고 줄어드는 중이면 굶주림:
    // 병력 회복 절반, 안정도 −10. 그래서 마을로 병력 상한을 늘리면 농장도 같이 지어야 한다.
    public const float FarmFood = 5, TroopsPerFood = 400;
    public float FoodProd(Nation n) => 1 + n.Px / (float)K * IntegShare(n) * .004f + n.Farms * FarmFood * (n.Gov == 2 ? 1.1f : 1);
    public float FoodUse(Nation n) => n.Troops / TroopsPerFood;
    void FoodDaily(Nation n)
    {
        float use = FoodUse(n); n.FoodNet = FoodProd(n) - use; n.FoodCap = use * 30 + 60;
        bool wasHungry = n.Hungry;
        n.Food = Math.Clamp(n.Food + n.FoodNet, 0, n.FoodCap); n.Hungry = n.Food <= 0 && n.FoodNet < 0;
        if (n.Id == Player && n.Hungry && !wasHungry) { Toast(Loc.T("food.hungry_toast")); Log(Loc.T("food.hungry_log"), true); Snd("alarm"); }
    }

    /// <summary>자원 한 묶음(TradeAmt)의 값: 기본 3 × 양 × 물가 × 악명(+2%/1) × 관계가 나쁘면 1.5배</summary>
    public int ResPrice(int buyer, int seller) => (int)Math.Round(3 * TradeAmt * PriceIdx * (1 + N[buyer].Infamy / 50f) * (RelOf(seller, buyer) < 0 ? 1.5f : 1));
    /// <summary>자원을 산다 (kind: "iron"/"fuel"). 성공하면 null, 아니면 거절 이유</summary>
    public string BuyResource(int buyer, int seller, string kind)
    {
        var B = N[buyer]; var S = N[seller];
        if (AtWar(buyer, seller)) return Loc.T("res.refuse_war", S.Short);
        if (B.Infamy >= 60) return Loc.T("res.refuse_infamy", S.Short);
        if (RelOf(seller, buyer) < -30) return Loc.T("res.refuse_rel", S.Short);
        float have = kind == "iron" ? S.Iron : S.Fuel; if (have < TradeAmt + 10) return Loc.T("res.refuse_none", S.Short);
        int price = ResPrice(buyer, seller); if (B.Money < price) return Loc.T("build.money", price);
        B.Money -= price; S.Money += price;
        if (kind == "iron") { S.Iron -= TradeAmt; B.Iron += TradeAmt; } else { S.Fuel -= TradeAmt; B.Fuel += TradeAmt; }
        AddRel(seller, buyer, 1, "relw.trade");
        return null;
    }
    /// <summary>AI: 장비가 모자라면 이웃·동맹에게서 자원을 산다 (가끔)</summary>
    void AiResourceTrade(Nation n)
    {
        if (n.Munitions == 0 || Rand() > .1f) return;
        string kind = n.Iron < 5 ? "iron" : n.Fuel < 5 ? "fuel" : null; if (kind == null) return;
        foreach (var s in N) { if (!s.Alive || s.Id == n.Id || s.Id == Player || (kind == "iron" ? s.Iron : s.Fuel) < 40) continue; if (BuyResource(n.Id, s.Id, kind) == null) break; }
    }
}
