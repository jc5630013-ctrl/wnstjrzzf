/* 회의 그림: 매달린 바위를 대신할 셋. rock.js와 함께 쓴다 */
const SHEET = { title: '매달린 바위 대신', sub: '누르면 몬스터를 깔아뭉개는 것은 같다', cards: [
  { name: '턱에 걸린 바위', wide: 252, no: '가 추천', dark: '#0e1c17', text: '쐐기를 누르면 바위가 굴러 내려와<br>길에 있던 몬스터를 깔아뭉갠다', draw: g => { g.translate(0, 7); ROCKS.shelf(g); } },
  { name: '버팀목', no: '나', dark: '#0e1c17', text: '나무를 부러뜨리면<br>위에 쌓인 돌이 쏟아진다', draw: g => ROCKS.prop(g) },
  { name: '돌기둥', no: '다', dark: '#0e1c17', text: '금 간 기둥을 밀면<br>옆으로 넘어진다', draw: g => ROCKS.pillar(g) },
] };
