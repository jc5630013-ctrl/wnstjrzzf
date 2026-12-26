/* 회의 그림: 연장통의 테마 창이 어떻게 바뀌는지. 사진 폴더를 page.js의 셋째 값으로 준다 */
var SHEET = { title: '테마 창', sub: '연장통에서 연장을 고르는 아래쪽 칸이다', cards: [
  { pair: [{ img: 'now-box.png', label: '지금' }, { img: 'bd-box1.png', label: '바뀐 뒤', on: true }], high: 306, name: '연장통', size: 27, dark: '#0c161d', y: '50%', text: '지금은 연장이 작은 칸에 잔뜩 깔린다<br>바꾸면 한 테마에 넷만 크게 서 있다' },
  { pair: [{ img: 'bd-box0.png', label: '조선' }, { img: 'bd-box2.png', label: '해적', on: true }], high: 306, name: '옆으로 밀면 다음 테마', size: 24, dark: '#0c161d', y: '50%', text: '위에 있는 그림표를 눌러도 넘어간다' },
] };
