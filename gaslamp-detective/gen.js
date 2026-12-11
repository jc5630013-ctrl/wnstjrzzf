/* ===== 랜덤 사건 생성기 =====
 * 어떤 시드에서도 풀 수 있도록 '논리 뼈대'는 고정하고 이름·장소·물증·동기만 바꿔 끼운다.
 * 뼈대: 범인은 ①알리바이 거짓말 ②재정 거짓말을 하고, 물증 하나가 있다.
 *       무고한 사람에게도 거짓말(비밀)이 있고, 그 거짓말을 깨야 범인의 동기 기록이 열린다. */
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const _bt=n=>{const c=n.charCodeAt(n.length-1)-0xAC00;return c>=0&&c%28>0};
const eun=n=>n+(_bt(n)?'은':'는'), iga=n=>n+(_bt(n)?'이':'가'), eul=n=>n+(_bt(n)?'을':'를'), wa=n=>n+(_bt(n)?'과':'와');
const GN=["해리 월콧","제임스 파커","에드가 크로우","오스왈드 블레이크","조지 헉슬리","아치볼드 핀치","루퍼트 그랜트","니콜라스 베인","이저벨라 모어","샬럿 헤일","비어트리스 로웰","아델 퀸","도로시 마시","프루던스 케인","윌리엄 스톤","마틸다 브룩","시어도어 프라이","오거스타 데인"];
const ROLES=[
 {role:"집사",look:{hair:"bald",stache:1},bio:"오랜 세월 한자리를 지켜 온 깐깐한 사람."},
 {role:"비서",look:{hat:"top",glasses:1},bio:"늘 수첩을 들고 다니는 꼼꼼한 사람."},
 {role:"회계사",look:{glasses:1,hair:"short"},bio:"숫자에 밝고 말수가 적다."},
 {role:"하녀",look:{hair:"bun"},bio:"눈치가 빠르고 손이 재다."},
 {role:"화가",look:{hair:"long"},bio:"예민하고 말이 많은 예술가."},
 {role:"사업가",look:{hat:"top",stache:1},bio:"자신만만하지만 어딘가 쫓기는 기색."},
 {role:"의사",look:{glasses:1,hair:"short"},bio:"점잖지만 초조해 보인다."},
 {role:"마부",look:{hat:"cap"},bio:"거칠고 솔직한 사내."},
 {role:"퇴역 군인",look:{hat:"bowler",stache:2},bio:"허세가 있고 목소리가 크다."},
 {role:"가정교사",look:{hair:"bun",glasses:1},bio:"조용하고 관찰력이 좋다."},
 {role:"조각가",look:{hair:"long",stache:1},bio:"작업복에 늘 먼지가 묻어 있다."},
 {role:"신문 기자",look:{hat:"cap",glasses:1},bio:"눈치 빠르고 질문이 많다."}
];
const THEMES=[
 {place:"왕립 박물관",loot:"청동 사자상",scene:"소장고",client:"박물관장",guard:"야간 경비실",staff:"학예사 휴게실",home:"직원 기숙사",rec:"박물관 출납실",exit:"직원 출입구",room:"전시실",title:"사라진 청동 사자상",sk:"interior",
  intro:"웨스트민스터의 왕립 박물관. 어젯밤 {t} 무렵, 잠긴 소장고에서 {lootga} 사라졌습니다. 경보는 울리지 않았고 열쇠는 관장실 금고에 있었습니다."},
 {place:"스트랜드 극장",loot:"여주인공의 루비 목걸이",scene:"분장실 금고",client:"극단 대표",guard:"무대 뒤 경비실",staff:"의상실",home:"배우 대기실",rec:"극장 회계실",exit:"무대 뒷문",room:"무대 뒤",title:"극장의 루비 목걸이",sk:"interior",
  intro:"스트랜드 극장의 막간. 어젯밤 {t} 무렵, 분장실 금고에서 {lootga} 사라졌습니다. 금고는 열쇠로 열렸고 문은 안에서 잠겨 있지 않았습니다."},
 {place:"파크 레인 경매장",loot:"푸른 다이아몬드 반지",scene:"경매장 금고",client:"경매사",guard:"경비 초소",staff:"감정사 사무실",home:"직원 숙소",rec:"경매장 장부실",exit:"뒷마당 출구",room:"감정실",title:"경매장의 푸른 반지",sk:"interior",
  intro:"파크 레인 경매장. 내일 경매에 오를 {lootga} 어젯밤 {t} 무렵 금고에서 사라졌습니다. 자물쇠는 멀쩡했습니다."},
 {place:"리버사이드 창고",loot:"상아 세공 상자",scene:"보세 창고",client:"선적 감독",guard:"부두 초소",staff:"하역 사무소",home:"선원 숙소",rec:"세관 기록실",exit:"부두 출구",room:"하역장",title:"부두의 상아 상자",sk:"street",
  intro:"템스 강변의 보세 창고. 어젯밤 {t} 무렵, 봉인된 칸에서 {lootga} 사라졌습니다. 봉인은 뜯기지 않고 열쇠로 열려 있었습니다."},
 {place:"켄싱턴 저택",loot:"유언장 원본",scene:"서재 금고",client:"집안 변호사",guard:"현관 문지기",staff:"하인 식당",home:"고용인 숙소",rec:"법률 사무소 기록실",exit:"정문",room:"응접실",title:"저택의 유언장",sk:"mansion",
  intro:"켄싱턴의 저택. 어젯밤 {t} 무렵, 서재 금고에서 {lootga} 사라졌습니다. 유언장이 공개되면 누군가의 운명이 바뀔 참이었습니다."}
];
const TRAITS=[
 {sc:"금고 옆 바닥에 은빛 커프스단추 한 짝이 떨어져 있다.",tt:"남겨진 은빛 커프스단추",hm:"소매에 같은 모양의 커프스단추가 한 짝만 남아 있다."},
 {sc:"방 안에 짙은 장미 향수 냄새가 남아 있다.",tt:"방에 밴 장미 향수",hm:"화장대에 같은 장미 향수병이 놓여 있다."},
 {sc:"문틈에 붉은 벨벳 천 조각이 걸려 있다.",tt:"문틈의 붉은 벨벳 조각",hm:"외투 안감이 같은 붉은 벨벳인데 한 군데가 뜯겨 나갔다."},
 {sc:"바닥에 독특한 향의 시가 재가 떨어져 있다.",tt:"바닥의 시가 재",hm:"서랍에 같은 상표의 시가가 반쯤 남아 있다."}
];
const MOTIVES=[
 {tt:"연체된 도박 빚 독촉장",tx:"{C}에게 도박 빚 {n}파운드의 독촉장이 쌓여 있다. 기한은 이번 주다.",lie:"저는 돈 문제로 곤란했던 적이 없습니다.",rev:"…빚이 조금 있다는 건 인정하죠. 하지만 그게 훔쳤다는 증거는 아닙니다."},
 {tt:"손해 본 투자 기록",tx:"{Ci} 몰래 투자했다가 {n}파운드를 잃은 기록이 있다. 메울 방법이 없었다.",lie:"저는 넉넉하게 삽니다. 돈이 급할 일은 없습니다.",rev:"…투자는 했지만 손해는 곧 만회할 생각이었습니다."},
 {tt:"연체된 약속어음",tx:"{C}의 서명이 든 약속어음이 {n}파운드나 연체되어 있다.",lie:"재정 문제요? 저는 그런 걱정은 해 본 적 없소.",rev:"…어음은 맞소. 하지만 갚을 생각이었소, 정말이오."}
];
const SECRETS=[
 {lie:"저는 그 시각 내내 {room}에서 맡은 일을 하고 있었습니다.",al:"'{N}은 {t} 무렵 맡은 자리를 비우고 뒷골목에서 누군가를 몰래 만나고 있었습니다.'",rev:"…개인적인 만남이 있었소. 사건과는 무관하오. 그러고 보니 {rec}의 기록을 보면 이상한 점이 눈에 띌 거요."},
 {lie:"저는 그 시각 내내 {room}에서 자리를 지켰어요.",al:"'{N}은 {t} 무렵 몰래 다른 일자리 면접을 보러 나가 있었어요.'",rev:"…면접을 보고 있었어요. 들키면 곤란해서요. 아, {rec}의 기록을 확인해 보세요."},
 {lie:"저는 그 시각 {room}에서 한 발짝도 움직이지 않았습니다.",al:"'{N}은 {t} 무렵 뒷마당에서 카드 도박판에 끼어 있었습니다.'",rev:"…도박판에 있었습니다. 부끄러운 일이죠. 그런데 {rec}에 가 보면 더 수상한 사람이 보일 겁니다."}
];
const fmt=(h,m)=>`${h}시${m?' '+m+'분':''}`;
const rf=(s,m)=>s.replace(/\{(\w+)\}/g,(_,k)=>m[k]!==undefined?m[k]:'{'+k+'}');

function genCase(seed,tier){
 const R=mulberry(seed*7919+tier*131);
 const pick=a=>a[Math.floor(R()*a.length)];
 const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const th=pick(THEMES),n=tier>=3?4:3,roles=shuf(ROLES).slice(0,n),names=shuf(GN).slice(0,n);
 const sus=roles.map((r,i)=>({id:"p"+i,name:names[i],role:r.role,look:r.look,bio:r.bio}));
 const ci=Math.floor(R()*n),Cc=sus[ci],oth=sus.filter(s=>s!==Cc),I1=oth[0],I2=oth[1],I3=oth[2];
 const trick=tier===1?"trait":pick(["trait","clock"]);
 const tr=pick(TRAITS),mo=pick(MOTIVES),se=pick(SECRETS),debt=pick([80,120,150,200,300]);
 const h=9+Math.floor(R()*2),mm=pick([10,20,30,40]),T=fmt(h,mm),T2=fmt(h,Math.min(mm+25,55));
 const Cn=eun(Cc.name),Cs=Cc.name+"("+Cc.role+")";
 const m={t:T,loot:th.loot,room:th.room,rec:th.rec,N:eun(I1.name),C:Cc.name,Ci:iga(Cc.name),n:debt};
 const cl={},L=[],S_=[];
 const add=(id,t,x)=>cl[id]=[t,x];
 // 현장 단서
 add("g_method","잠금장치는 멀쩡하다",`${th.scene}의 잠금장치에는 부서진 흔적이 없다. 열쇠를 아는 내부 사람의 짓이다.`);
 add("g_note","메모 쪽지",`바닥에 구겨진 메모: '${th.loot}의 시세 알아볼 것 — ${I2.name}'`);
 const sc=["g_method","g_note"];
 if(trick==="trait"){add("g_trait",tr.tt,`${th.scene} 근처: ${tr.sc}`);sc.push("g_trait")}
 else{add("g_clock","느려진 벽시계",`${th.place}의 벽시계는 약 25분 느리다. 사건은 모두가 믿던 시각(${T})이 아니라 25분 뒤인 ${T2} 무렵에 벌어졌다.`);sc.push("g_clock")}
 L.push({id:"scene",name:th.scene,cost:0,desc:"사건이 벌어진 현장.",k:th.sk,clues:sc});
 // 경비/증인
 add("g_alibi1","빈자리를 목격한 증언",`${th.guard}의 증언: ${rf(se.al,{N:I1.name,t:T})}`);
 const gc=["g_alibi1"];
 if(trick==="trait"){add("g_saw","복도에서 목격된 사람",`${th.guard}의 증언: '${T} 무렵, ${th.room}과 반대쪽 복도에서 ${Cc.role}의 뒷모습을 봤습니다. 서두르는 걸음이었어요.'`);gc.push("g_saw")}
 L.push({id:"guard",name:th.guard,cost:0,desc:"그날 밤 근무한 사람에게 묻는다.",k:"street",clues:gc});
 add("g_alibi2","동료들의 증언",`${th.staff} 사람들: '${I2.name}은 ${T} 무렵 우리와 함께 있었어요. 자리를 뜬 적 없습니다.'`);
 L.push({id:"staff",name:th.staff,cost:0,desc:"동료들의 이야기를 듣는다.",k:"interior",clues:["g_alibi2"]});
 if(trick==="clock"){
  add("g_exit","늦게 나간 사람의 증언",`${th.exit} 근무자: '${eun(Cc.role+" "+Cc.name)} ${T2} 무렵에야 서둘러 나갔어요. 시계가 느린 걸 몰랐던 모양입니다.'`);
  L.push({id:"exit",name:th.exit,cost:1,desc:"드나든 시각을 확인한다.",k:"street",gate:{clue:"g_clock"},gateText:"시각이 맞는지부터 확인해야 한다.",clues:["g_exit"]});
 }
 // 수색
 if(trick==="trait"){add("g_phys","같은 물건이 나온 방",`${Cs}의 ${th.home} 수색: ${tr.hm.replace("소매에","소매에").replace(/^/,"")}`);
  L.push({id:"home",name:th.home+" 수색",cost:1,desc:"허락을 받아 관계자들의 방을 살펴본다.",k:"interior",gate:{clue:"g_trait"},gateText:"현장에 남은 물건의 주인을 짐작할 단서가 아직 없다.",clues:["g_phys"]})}
 else{add("g_phys","물건을 싸 두었던 천",`${Cs}의 ${th.home} 수색: 가방 바닥에서 ${eul(th.loot)} 쌌던 천 조각이 나왔다.`);
  L.push({id:"home",name:th.home+" 수색",cost:1,desc:"허락을 받아 관계자들의 방을 살펴본다.",k:"interior",gate:{clue:"g_exit"},gateText:"누가 늦게까지 남아 있었는지 알아야 한다.",clues:["g_phys"]})}
 // 동기
 add("g_motive",mo.tt,rf(mo.tx,m));
 L.push({id:"rec",name:th.rec+" 열람",cost:1,desc:"금전 기록을 조회한다.",k:"interior",gate:{stmt:"i1a"},gateText:"어디를 조회해야 할지 단서가 없다.",clues:["g_motive"]});
 // 진술
 const cs1=trick==="trait"?{text:rf("저는 {t} 무렵 {room}에서 쉬고 있었습니다. 그쪽 복도에는 가지도 않았어요.",m),refute:["g_saw"],reveal:`"…잠깐 복도를 지나쳤을 뿐이오. 그게 죄는 아니지 않소?"`}
  :{text:`저는 시계가 ${T}이 되기 전에 이미 건물을 나섰습니다. 그 뒤 일은 모릅니다.`,refute:["g_exit"],reveal:`"…시계를 믿었던 것뿐이오. 그래도 방에 들어간 적은 없소!"`};
 Cc.stmts=[{id:"c1",text:cs1.text,lie:true,refute:cs1.refute,reveal:cs1.reveal},
  {id:"c2",text:mo.lie,lie:true,refute:["g_motive"],reveal:`"${rf(mo.rev,m)}"`}];
 I1.stmts=[{id:"i1a",text:rf(se.lie,m),lie:true,refute:["g_alibi1"],reveal:`"${rf(se.rev,m)}"`}];
 I1.stmts.push({id:"i1b",text:`${eul(th.loot)} 어디에 보관했는지는 책임자와 몇몇 사람만 압니다.`,lie:false});
 I2.stmts=[{id:"i2a",text:`저는 ${T} 무렵 ${th.staff}에서 동료들과 있었습니다.`,lie:false},
  {id:"i2b",text:`저는 ${th.loot}에 대해 아는 게 전혀 없습니다.`,lie:true,refute:["g_note"],reveal:`"…감정 의뢰를 받아 시세를 알아봤을 뿐이오. 훔칠 이유는 없소."`}];
 if(I3)I3.stmts=[{id:"i3a",text:"저는 그날 밤 일찍 잠들어 아무것도 보지 못했습니다.",lie:false},{id:"i3b",text:"열쇠를 복제하는 건 불가능에 가깝습니다.",lie:false}];
 sus.forEach(s=>{s.open=pick([`"제가 아는 건 다 말씀드리죠."`,`"저를 의심하시는 겁니까?"`,`"무엇이든 물어보십시오."`,`"곤란한 일이 됐군요."`])});
 const fee=({1:45,2:80,3:125}[tier])+Math.floor(R()*4)*5,due={1:7,2:8,3:9}[tier];
 const key=trick==="trait"?"g_saw":"g_clock";
 const hints=[{need:{clue:key},t:trick==="trait"?`${th.guard}에서 사건 즈음 누가 어디서 목격됐는지 들어 보세요.`:"모두가 믿는 사건 시각이 정말 맞는지 현장의 시계를 확인하세요."},
  {need:{stmt:"i1a"},t:"누군가의 알리바이는 증인이 깨 줄 수 있습니다. 그 사람의 거짓말이 다른 곳으로 가는 길을 열어 줍니다."},
  {need:{clue:"g_phys"},t:trick==="trait"?"현장에 남은 물건과 같은 물건을 가진 사람을 찾으세요. 관계자들의 방을 수색할 수 있습니다.":"누가 사건 시각까지 남아 있었는지 확인하고, 그 사람의 짐을 살펴보세요."},
  {need:null,t:"알리바이가 깨지고, 물증과 동기가 모두 겹치는 사람을 지목하세요."}];
 return{title:th.title,client:th.client,fee,due,minRep:0,scene:th.sk,tier,gen:true,
  intro:rf(th.intro,{t:T,lootga:iga(th.loot)}),
  facts:[`추정 시각: ${T} 무렵`,`현장: ${th.place}, ${th.scene}`,`용의자: ${sus.map(s=>s.role).join(", ")}`,"잠금장치는 부서지지 않았다"],
  locs:L,clues:cl,suspects:sus,hints,culprit:Cc.id,proof:trick==="trait"?["g_saw","g_phys","g_motive","g_trait"]:["g_exit","g_phys","g_motive","g_clock"],
  ending:`${Cn} 빚에 몰려 ${eul(th.loot)} 빼돌렸습니다. ${trick==="trait"?`현장에 남긴 흔적(${tr.tt})이 결정적이었습니다.`:"느려진 시계 때문에 자신의 알리바이가 무너질 줄은 몰랐습니다."} 범행은 결국 증거 앞에 드러났습니다.`};
}
