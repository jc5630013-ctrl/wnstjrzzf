# app : 스팀과 스토어에 올릴 앱

게임은 `mini-rts` 하나뿐이고, 여기서는 그것을 컴퓨터용 창과 휴대폰 앱으로 묶기만 한다. 게임을 고칠 때는 `mini-rts`를 고친다.

Node.js 24 이상이 필요하다. 처음 한 번 `npm install`을 한다.

| 명령 | 하는 일 |
| --- | --- |
| `npm start` | 컴퓨터용 창으로 바로 켠다 |
| `npm run steam` | 스팀에 올릴 윈도우용 폴더 `dist/win-unpacked`를 만든다 |
| `npm run android` | 안드로이드 프로젝트 `android`를 만든다. 이미 있으면 안에 든 게임만 새것으로 바꾼다 |
| `npm run ios` | 아이폰 프로젝트 `ios`를 같은 방식으로 만든다 |

안드로이드는 Android Studio에서 `android`를 열거나, JDK 21과 안드로이드 SDK를 두고 `android` 폴더에서 바로 묶는다. `./gradlew assembleDebug`는 휴대폰에 깔아 보는 시험용 APK를, `./gradlew bundleRelease`는 구글 플레이에 올릴 AAB를 만든다. AAB는 본인 키로 서명해야 올릴 수 있다. 아이폰은 맥의 Xcode에서 `ios`를 연다.

컴퓨터용은 전체 화면으로 뜬다. F11이나 Alt+Enter로 창과 전체 화면을 바꾸고, 끝내기는 멈춤 창에 있다. 휴대폰 앱은 세로로만 쥔다. 안드로이드에서 뒤로 가기를 하면 먼저 멈추고, 멈춘 채로 다시 하면 나간다.

## 올리기 전에 정할 것

- 게임 이름: 지금의 `mini-rts`는 임시다. `package.json`의 `productName`과 `capacitor.config.json`의 `appName`을 고친다.
- 앱 ID: 지금의 `app.minirts.prototype`도 임시다. 두 파일의 `appId`를 고친다. 스토어에 한 번 올리면 바꿀 수 없다.
- 아이콘: `assets`의 그림은 게임 속 광부를 크게 그린 임시 그림이다.

셋 중 하나라도 바꾸면 `android`와 `ios` 폴더를 지우고 다시 만든다. 두 폴더는 언제든 새로 만들 수 있어서 저장소에 넣지 않았다.

## 개발자가 직접 할 것

계정을 만들고 등록비를 내는 것은 본인만 할 수 있다. 2026년 12월에 찾아본 조건이다.

| | 비용 | 알아 둘 것 |
| --- | --- | --- |
| 스팀 | [게임마다 $100](https://partner.steamgames.com/doc/gettingstarted/appfee) | [출시 예정 페이지를 2주 이상](https://partner.steamgames.com/doc/store/releasing) 띄워야 한다. 등록비를 낸 뒤 [기다리는 기간](https://partner.steamgames.com/doc/gettingstarted/onboarding)도 있는데, 문서 판에 따라 21일과 30일로 다르다 |
| 구글 플레이 | [처음 한 번 $25](https://support.google.com/googleplay/android-developer/answer/6112435) | 2023년 11월 13일 뒤에 만든 개인 계정은 [테스터 12명이 14일 내내](https://support.google.com/googleplay/android-developer/answer/14151465) 참여한 다음에야 출시를 신청할 수 있다 |
| 앱 스토어 | [해마다 $99](https://developer.apple.com/programs/enroll/) | 앱을 묶으려면 맥이 있어야 한다 |

스팀으로 한국에 팔 때 등급분류를 따로 받아야 하는지는 게임물관리위원회에 물어봐야 한다. 찾은 자료가 2019~2021년 기사뿐이라 지금 규정을 확인하지 못했다.
