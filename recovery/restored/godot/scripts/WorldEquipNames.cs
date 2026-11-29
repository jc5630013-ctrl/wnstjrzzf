using System.Collections.Generic;

namespace Frontline;

/// <summary>
/// 나라별 장비 이름 (고증): 같은 연구라도 강대국은 자기 설계의 이름으로 부른다. 모델명만 쓰고 제조사 상표는 쓰지 않는다.
/// 첫 단계는 강대국 6개(영국·프랑스·독일·러시아·미국·일본). 나머지 나라는 연구 이름 그대로 (나중에 "설계 도입" 외교로 사 온다).
/// 이름은 고유명이라 번역하지 않는다 (원어 로마자 표기).
/// </summary>
public sealed partial class World
{
    static readonly Dictionary<string, Dictionary<string, string>> EquipNames = new()
    {
        ["GBR"] = new() { ["a_rifled"] = "Pattern 1853 Enfield", ["a_breech"] = "Snider-Enfield", ["a_bolt"] = "Lee-Enfield", ["a_mg"] = "Vickers", ["a_tank"] = "Mark I", ["n_iron"] = "HMS Warrior", ["n_dread"] = "HMS Dreadnought", ["air_bomber"] = "Handley Page O/400" },
        ["FRA"] = new() { ["a_rifled"] = "Minié", ["a_breech"] = "Chassepot", ["a_bolt"] = "Lebel 1886", ["a_mg"] = "Hotchkiss M1914", ["a_tank"] = "Renault FT", ["n_iron"] = "Gloire", ["n_dread"] = "Courbet", ["air_bomber"] = "Breguet 14" },
        ["DEU"] = new() { ["a_rifled"] = "Dreyse", ["a_breech"] = "Mauser 1871", ["a_bolt"] = "Gewehr 98", ["a_mg"] = "MG 08", ["a_tank"] = "A7V", ["n_iron"] = "SMS König Wilhelm", ["n_dread"] = "SMS Nassau", ["air_bomber"] = "Gotha G.IV" },
        ["RUS"] = new() { ["a_rifled"] = "Model 1856", ["a_breech"] = "Berdan II", ["a_bolt"] = "Mosin-Nagant", ["a_mg"] = "Maxim M1910", ["a_tank"] = "Vezdekhod", ["n_iron"] = "Petr Veliky", ["n_dread"] = "Gangut", ["air_bomber"] = "Ilya Muromets" },
        ["USA"] = new() { ["a_rifled"] = "Springfield 1855", ["a_breech"] = "Springfield 1873", ["a_bolt"] = "Springfield 1903", ["a_mg"] = "Browning M1917", ["a_tank"] = "M1917", ["n_iron"] = "USS Monitor", ["n_dread"] = "USS South Carolina", ["air_bomber"] = "Martin MB-1" },
        ["JPN"] = new() { ["a_rifled"] = "Enfield (import)", ["a_breech"] = "Murata Type 13", ["a_bolt"] = "Arisaka Type 38", ["a_mg"] = "Type 3 Heavy", ["a_tank"] = "Type 89 I-Go", ["n_iron"] = "Kotetsu", ["n_dread"] = "Kawachi", ["air_bomber"] = "Type 87" },
    };
    /// <summary>이 나라가 이 연구를 부르는 이름 (강대국만, 없으면 null)</summary>
    public static string EquipName(Nation n, string techId) => n.Info.Code != null && EquipNames.TryGetValue(n.Info.Code, out var d) && d.TryGetValue(techId, out var s) ? s : null;
}
