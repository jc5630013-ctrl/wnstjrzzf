/* 휴대폰 앱 프로젝트를 만들거나, 이미 있으면 안에 든 게임만 새것으로 바꾼다. 실행: node phone.js android (또는 ios) */
const { execSync } = require('child_process'), fs = require('fs'), path = require('path'), kind = process.argv[2];
if (!['android', 'ios'].includes(kind)) throw new Error('android나 ios를 적는다');
const run = c => execSync(c, { stdio: 'inherit', cwd: __dirname }), at = f => path.join(__dirname, kind, f);
function edit(f, pairs) {
  let s = fs.readFileSync(at(f), 'utf8');
  for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(f + '에서 고칠 곳을 못 찾았다: ' + a); s = s.replace(a, b); }
  fs.writeFileSync(at(f), s);
}

run('node build.js');
if (!fs.existsSync(at(''))) {
  run('npx cap add ' + kind);
  run(`npx capacitor-assets generate --${kind} --iconBackgroundColor "#c9c795" --splashBackgroundColor "#231c17" --splashBackgroundColorDark "#231c17"`);
  /* 휴대폰은 세로로만 쥔다. 태블릿은 눕히면 컴퓨터 화면으로 바뀐다 */
  if (kind === 'ios') edit('App/App/Info.plist', [['\t\t<string>UIInterfaceOrientationLandscapeLeft</string>\n\t\t<string>UIInterfaceOrientationLandscapeRight</string>\n\t</array>\n\t<key>UISupportedInterfaceOrientations~ipad', '\t</array>\n\t<key>UISupportedInterfaceOrientations~ipad']]);
  else {
    edit('app/src/main/AndroidManifest.xml', [['android:launchMode="singleTask"', 'android:launchMode="singleTask"\n            android:screenOrientation="portrait"']]);
    /* 바탕을 게임과 같은 색으로 두어 켜질 때 흰 화면이 번쩍이지 않게 한다 */
    fs.writeFileSync(at('app/src/main/res/values/ground.xml'), '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ground">#231c17</color>\n</resources>\n');
    edit('app/src/main/res/values/styles.xml', [
      ['<item name="android:background">@null</item>', '<item name="android:background">@null</item>\n        <item name="android:windowBackground">@color/ground</item>'],
      ['<item name="android:background">@drawable/splash</item>', '<item name="android:background">@drawable/splash</item>\n        <item name="windowSplashScreenBackground">@color/ground</item>']
    ]);
  }
}
run('npx cap sync ' + kind);
