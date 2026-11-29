using System;
using System.Collections.Generic;
using System.Linq;

namespace Frontline;

/// <summary>
/// AI 성격 5종과 대항 동맹.
/// 성격(나라마다 하나, 체제에 따라 잘 나오는 성격이 다르다): 0 팽창가, 1 상인, 2 수호자, 3 기회주의자, 4 개발가.
/// 대항 동맹: 한 나라가 세계 육지의 약 6%(악명이 높으면 더 일찍)를 넘으면 가까운 나라 셋 이상이 "반○○ 동맹"을 맺고,
/// 병력을 합쳐 그 나라보다 강해지면 국경을 맞댄 회원들이 함께 쳐들어간다. 그 나라가 작아지거나 망하면 해체된다.
/// </summary>
public sealed partial class World
{
    public const int PersCount = 5;
    /// <summary>성격별 공격성 배수: 팽창가 ↑, 상인·수호자 ↓</summary>
    public static readonly float[] PersAggr = { 1.3f, .75f, .8f, 1f, .85f };
    // 체제별 성격 뽑기 비율 (팽창가, 상인, 수호자, 기회주의자, 개발가): 왕국 수호자, 제국 팽창가, 연방 개발가, 공화국 상인
    static readonly float[][] PersByGov =
    {
        new[] { .15f, .15f, .4f, .15f, .15f }, new[] { .5f, .05f, .1f, .3f, .05f },
        new[] { .1f, .15f, .15f, .15f, .45f }, new[] { .05f, .5f, .15f, .1f, .2f },
    };
    public const float CounterAt = .06f, CounterEnd = .04f;

    void AssignPersonas()
    {
        foreach (var n in N)
        {
            var w = PersByGov[n.Gov]; float r = Rand(), acc = 0; n.Pers = PersCount - 1;
            for (int i = 0; i < PersCount; i++) { acc += w[i]; if (r < acc) { n.Pers = i; break; } }
            if (n.Pers == 0) n.Amb = Math.Min(1, n.Amb + .3f);
        }
    }

    /// <summary>위협 점수: 세계 육지에서 차지한 비율 × (1 + 악명/50)</summary>
    public float Threat(Nation n) => n.Px / (float)LandTotal * (1 + n.Infamy / 50f);

    /// <summary>외교 주기마다: 너무 커진 나라에 맞서는 대항 동맹을 만들고, 키우고, 때가 되면 함께 치고, 위협이 사라지면 해체한다</summary>
    void CounterTick()
    {
        // 해체: 표적이 망했거나 충분히 작아졌다
        foreach (var c in Coals.Where(c => c.Against >= 0).ToList())
        {
            var T = N[c.Against];
            if (!T.Alive || Threat(T) < CounterEnd || c.Members.Count < 2)
            {
                bool mine = c.Members.Contains(Player) || c.Against == Player;
                foreach (int m in c.Members.ToList()) N[m].Coal = null; Coals.Remove(c);
                if (mine) Log(Loc.T("log.counter_gone", c.Name));
            }
        }
        // 결성: 가장 위협적인 나라 하나
        var big = N.Where(n => n.Alive && Threat(n) >= CounterAt).OrderByDescending(Threat).FirstOrDefault();
        if (big != null && !Coals.Exists(c => c.Against == big.Id))
        {
            long near = (long)(70 * RS * 70 * RS);
            var cands = N.Where(n => n.Alive && n.Id != big.Id && n.Id != Player && n.Coal == null && !Allied(n.Id, big.Id) && !IsProt(n.Id, big.Id)
                                     && (NB[n.Id].ContainsKey(big.Id) || WrapDist2(n.Cap, big.Cap) < near) && RelOf(n.Id, big.Id) < 20)
                         .OrderByDescending(n => (n.Pers == 2 ? 2 : 1) * (1 - RelOf(n.Id, big.Id) / 100f)).Take(8).ToList();
            if (cands.Count >= 3)
            {
                var c = new Coalition { Name = Loc.T("coal.counter", big.Short), Against = big.Id };
                foreach (var m in cands) { c.Members.Add(m.Id); m.Coal = c; AddRel(m.Id, big.Id, -15, "relw.counter"); }
                for (int i = 0; i < cands.Count; i++) for (int j = i + 1; j < cands.Count; j++) AddRel(cands[i].Id, cands[j].Id, 10);
                Coals.Add(c);
                if (big.Id == Player) { Log(Loc.T("log.counter_us", cands.Count, c.Name), true); Toast(Loc.T("toast.counter_us", cands.Count)); Snd("alarm"); }
                else if (NB[Player].ContainsKey(big.Id) || cands.Exists(m => NB[Player].ContainsKey(m.Id))) Log(Loc.T("log.counter_formed", big.Name, cands.Count, c.Name));
            }
        }
        // 공세: 회원 병력 합이 표적보다 1.1배 넘게 강하면 국경을 맞댄 회원들이 함께 친다 (플레이어 상대로는 유예 기간 뒤)
        foreach (var c in Coals.Where(c => c.Against >= 0))
        {
            var T = N[c.Against]; if (c.Against == Player && Day < Grace[Diff]) continue;
            float sum = c.Members.Where(m => N[m].Alive).Sum(m => N[m].Troops);
            if (sum < T.Troops * 1.1f || Rand() > .12f) continue;
            bool any = false;
            foreach (int m in c.Members)
            {
                var M = N[m]; if (m == Player || !M.Alive || !NB[m].ContainsKey(T.Id) || Friends(m, T.Id) || M.Troops < .4f * M.CapT) continue;
                if (Attacks.Exists(x => x.From == m && x.To == T.Id)) continue;
                M.AtkWhy = Loc.T("why.counter"); LaunchQuiet(m, T.Id, .45f); M.AtkWhy = ""; any = true;
            }
            if (any && (c.Against == Player || c.Members.Contains(Player))) Log(Loc.T("log.counter_attack", c.Name, T.Name), c.Against == Player);
        }
    }
}
