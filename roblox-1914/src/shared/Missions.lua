-- 임무 데이터. 새 임무는 여기에 표만 추가하면 된다.
-- 목표 타입: Goto(좌표 도달) / Interact(상호작용) / Defend(시간 버티기)
return {
	{
		id = "m1",
		title = "제1장: 진흙탕의 새벽",
		briefing = "1914년 가을, 이프르 전선. 중대장에게 보고하라.",
		objectives = {
			{ type = "Goto", text = "참호 지휘소로 이동", pos = Vector3.new(-120, 0, 60), radius = 12 },
			{ type = "Interact", text = "중대장과 대화", pos = Vector3.new(-120, 0, 60), radius = 8, prompt = "대화" },
			{ type = "Goto", text = "철조망 앞 관측소로 이동", pos = Vector3.new(40, 0, 220), radius = 14 },
			{ type = "Defend", text = "독일군 정찰대를 막아라", seconds = 45 },
		},
	},
}
