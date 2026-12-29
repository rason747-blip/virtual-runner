# 가상 러너

목표 페이스로 달리는 가상 러너를 보며 따라가거나 경쟁하는 러닝 앱입니다. 나중에 스마트 안경 화면으로 옮기는 것을 목표로 합니다.

- `index.html`, `app.js`: 아이폰 브라우저에서 쓰는 앱
- `tracker.js`: 거리, 페이스, 러너와의 차이 계산
- `friend/`: 이어폰으로 듣는 '같이 뛰는 친구'. 휴대폰만으로도 되고, 표준 블루투스로 심박수나 러닝 센서 값을 보내는 시계·심박 벨트·발 센서를 제조사와 상관없이 연결할 수 있다. 목소리는 AI 음성(Qwen3-TTS), 발소리와 숨소리는 CC0 녹음(freesound.org의 vmgraw, worthahep88, Walter_Odington, dragdark, Artmasterrich, `tools/sfx`로 만듦), 귀 울림 자료는 SADIE와 HUTUBS(`tools/ears`로 만듦). 쓴 자료와 허가 전문은 `friend/licenses.html`. 깜짝 승부, 막판 승부, 지난번의 나, 친한 친구의 기록과 겨루기를 포함하며 기록은 휴대폰 안에만 저장한다. 달릴 양은 거리 입력, 달리면서 정하기, 시간, 최근 기록에 맞춘 컨디션 중에 고른다. 글자체는 Pretendard, Barlow Condensed(모두 OFL, `friend/fonts/LICENSE.txt`)
- `garmin/`: 러닝을 기록하면서 페이스, 거리, 심박수 등을 `friend/` 화면으로 보내는 가민 시계 앱(피닉스 7)
- `simulator/`: 안경을 썼을 때 보이는 화면 시안 (예시 값)
- `test/`: 계산 시험. `node test/tracker.test.js`, `node test/friend.test.js`(가상 러너로 친구의 판단을 시험)

## 쓰는 법

HTTPS 주소로 열어야 위치와 블루투스를 쓸 수 있습니다. 달리는 동안 화면을 켜 두어야 합니다.
심박수는 시계에서 심박수 방송을 켠 뒤, 웹 블루투스를 지원하는 브라우저(아이폰은 Bluefy 등)에서 연결합니다. 사파리에서는 심박수 없이 달릴 수 있습니다.
달리기 기록은 휴대폰 브라우저 안에만 저장됩니다.

## 아이폰 앱 (ios)

`friend/`의 화면과 판단 코드를 그대로 쓰고, 위치와 소리만 아이폰 기능으로 바꿔 화면이 꺼져도 달릴 수 있게 한 앱입니다. GitHub Actions가 서명하지 않은 설치 파일을 만들어 Releases의 `ios-test`에 올립니다. `ios/Sources/minimp3*.h`는 CC0(lieff/minimp3), `ios/Sources/engine.c`의 압축기 계산은 WebKit(BSD)에서 옮긴 것이며 허가 문구는 그 파일과 `friend/licenses.html`에 있습니다.
