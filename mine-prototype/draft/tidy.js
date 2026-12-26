/* 깊은 층을 덜 붐비게 하는 시험값. 아직 게임에 안 넣었다. 게임을 띄운 화면의 콘솔에 붙이면 다음 판부터 이 규칙으로 나온다.
   좋은 손으로 여섯 판씩 (연장 다섯, 18층 9단계와 23층과 26층 10단계)
     지금  이김 100/83/67%  한꺼번에 가장 많이 11/13/13마리  굴 10x13, 11x14, 11x14칸
     시험  이김 100/67/33%  한꺼번에 가장 많이  7/7/7마리    굴 9x12칸. 연장이 넷이면 83/50/17%
   조금 어려워졌으니 넣을 때 monHp와 monAtk를 다시 맞춘다 */
(() => {
  const cave = 2, few = f => Math.min(1, Math.max(0, (f - 5) / 10)), { crowd, pack, mon, monHp, monAtk } = CFG, many = GRUB.many;
  for (const m of MAPS.slice(cave + 1)) m.maps = MAPS[cave].maps;            // 굴이 이 크기에서 더 넓어지지 않는다
  CFG.crowd = f => Math.min(crowd(f), 4);                                    // 한꺼번에 나와 있는 수
  CFG.pack = f => Math.min(pack(f), 3);                                      // 한 떼의 수
  CFG.mon = f => Math.round(mon(f) * (1 - 0.48 * few(f)));                   // 잡을 수
  CFG.monHp = f => monHp(f) * (1 + 0.5 * few(f)); CFG.monAtk = f => monAtk(f) * (1 + 0.3 * few(f));   // 적은 대신 세다
  GRUB.many = f => Math.min(many(f), 3); GRUB.bite = 2; GRUB.hp *= 1.6;      // 밤벌레도 적은 대신 크게 문다
  CFG.size.bug = 0.94; CFG.size.tool = 0.86;                                 // 크게 보인다
  for (const id in GROWN) delete GROWN[id].crest;                            // 굴에서는 흰 상모 끈을 뺀다
})();
