// 시드 데이터. 본문은 시연용 짧은 문장입니다.
const GENRES = ["판타지", "로맨스", "SF", "미스터리", "현대문학", "역사"];
const AI_LABELS = {
  human:    { name: "직접 집필", desc: "AI를 사용하지 않고 작가가 직접 썼습니다.", cls: "human" },
  assisted: { name: "AI 보조",   desc: "구상·교정·일부 문장에 AI를 활용했고, 줄거리와 최종 문장은 작가가 정했습니다.", cls: "assisted" },
  ai:       { name: "AI 집필",   desc: "본문 대부분을 AI가 생성했고, 작가가 기획·편집했습니다.", cls: "ai" }
};
const MAX_PRICE = 15000;
const FEE_RATE = 0.10;

const lorem = (t) => t + "\n\n" +
  "바람이 골목 끝에서 천천히 방향을 바꾸었다. 그는 오래된 시계탑을 올려다보며 숨을 골랐다.\n\n" +
  "“돌아오지 않을 줄 알았는데.” 그녀가 말했다. 목소리는 의외로 담담했다.\n\n" +
  "이야기는 그렇게, 아무도 예상하지 못한 방식으로 시작되고 있었다. (시연용 본문입니다.)";

const SEED_WORKS = [
  { id: "w1", title: "시계탑의 마지막 수리공", author: "하늘결", genre: "판타지", ai: "human", price: 9900, free: 2,
    synopsis: "멈춘 시계탑을 고치면 시간이 되돌아간다는 소문. 마지막 수리공은 무엇을 되돌리려 했을까.",
    chapters: ["1장 멈춘 시계", "2장 녹슨 톱니", "3장 수리공의 장부", "4장 되감기는 밤", "5장 마지막 태엽"].map((t) => ({ title: t, body: lorem(t) })),
    rating: 4.6, sales: 128, hue: 210 },
  { id: "w2", title: "겨울의 문장들", author: "이소리", genre: "현대문학", ai: "assisted", price: 7500, free: 3,
    synopsis: "편지를 대필하던 사람이 자기 이름으로 쓴 첫 편지. 보조 도구와 함께 쓴 연작 장편.",
    chapters: ["1장 대필", "2장 수신인 불명", "3장 눈 오는 우체국", "4장 답장", "5장 문장들"].map((t) => ({ title: t, body: lorem(t) })),
    rating: 4.2, sales: 61, hue: 260 },
  { id: "w3", title: "궤도 위의 정원사", author: "Nova-7", genre: "SF", ai: "ai", price: 4900, free: 3,
    synopsis: "버려진 궤도 정거장에서 식물을 키우는 AI 정원사와 마지막 승무원의 이야기. 본문 전체를 AI가 생성했습니다.",
    chapters: ["1장 온실", "2장 산소 수치", "3장 발아", "4장 교신", "5장 개화"].map((t) => ({ title: t, body: lorem(t) })),
    rating: 3.9, sales: 44, hue: 150 },
  { id: "w4", title: "붉은 인장", author: "한유진", genre: "역사", ai: "human", price: 13000, free: 2,
    synopsis: "조선 후기, 위조된 인장 하나가 세 가문의 운명을 바꾼다.",
    chapters: ["1장 인장", "2장 서리", "3장 밀서", "4장 국문", "5장 환향"].map((t) => ({ title: t, body: lorem(t) })),
    rating: 4.8, sales: 203, hue: 0 },
  { id: "w5", title: "화요일의 용의자", author: "무명씨", genre: "미스터리", ai: "assisted", price: 5900, free: 3,
    synopsis: "매주 화요일마다 한 명씩 사라지는 아파트. 단서는 엘리베이터 CCTV뿐이다.",
    chapters: ["1장 11층", "2장 CCTV", "3장 관리인", "4장 화요일", "5장 진범"].map((t) => ({ title: t, body: lorem(t) })),
    rating: 4.0, sales: 87, hue: 30 },
  { id: "w6", title: "봄이 오면 말할게", author: "서윤", genre: "로맨스", ai: "ai", price: 3900, free: 3,
    synopsis: "AI가 쓴 로맨스. 졸업을 앞둔 두 사람의 마지막 한 학기.",
    chapters: ["1장 개강", "2장 도서관", "3장 벚꽃", "4장 오해", "5장 졸업식"].map((t) => ({ title: t, body: lorem(t) })),
    rating: 3.7, sales: 29, hue: 330 }
];
