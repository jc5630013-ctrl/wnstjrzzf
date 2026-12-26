/* 회의 그림: 회의판(board.html)을 찍은 네 화면. 찍은 사진이 있는 폴더를 page.js의 셋째 값으로 준다 */
{ const at = n => `bd-${n}.png`;
  var SHEET = { title: '새 메뉴', sub: '회의판에서는 모두 움직인다', cards: [
    { pair: [{ img: at('mode'), label: '모드', on: true }, { img: at('box1'), label: '연장통' }], high: 306, name: '모드와 연장통', size: 27, dark: '#0c161d', y: '50%', text: '끝없는 굴은 지금 움직임 그대로다<br>테마는 옆으로 넘긴다' },
    { pair: [{ img: at('mine'), label: '광산', on: true }, { img: at('shop'), label: '가게' }], high: 306, name: '가운데 광산', size: 27, dark: '#0c161d', y: '50%', text: '칸은 안 판다. 옷과 깃발을 판다' },
  ] }; }
