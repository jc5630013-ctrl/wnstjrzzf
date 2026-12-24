/* mini-rts를 www로 옮긴다. 앱을 만들기 전에 늘 먼저 돈다 */
const fs = require('fs'), path = require('path'), from = path.join(__dirname, '..', 'mini-rts'), to = path.join(__dirname, 'www');
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true, filter: f => !f.endsWith('.test.js') });
/* 휴대폰 앱은 화면 끝까지 쓰고, 노치는 여백으로 피한다 */
const file = path.join(to, 'index.html'), page = fs.readFileSync(file, 'utf8'), view = 'maximum-scale=1"';
if (!page.includes(view)) throw new Error('index.html의 viewport가 달라져서 고칠 곳을 못 찾았다');
fs.writeFileSync(file, page.replace(view, 'maximum-scale=1,viewport-fit=cover"'));
