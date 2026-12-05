# 서쪽 바다의 편지 (지중해 판) — 작업 규칙

> **★ 2026-12-06: 지중해 판은 보류.** 지금 만드는 게임은 `docs/새기획_해도가문.md` — 대를 이어 해도를 그리는 상인 가문의 로그라이트(itch.io 브라우저 게임). 새 채팅에서는 이 문서를 가장 먼저 읽는다. 아래 사용자와 일하는 법, GPT와 함께 일하기 규칙은 그대로 따르고, 지중해 판 코드는 엔진의 출발점으로 쓴다.

소시치 판('주인선 바다의 상인', 동아시아 1610~1635)의 엔진과 플레이 방식을 그대로 가져와, 배경만 1422~1434년 초기 르네상스 지중해로 바꾼 게임이다.
GPT판 '서쪽 바다의 편지'에서는 설정·인물·그림·화면 배치(v0.5)만 가져오고, 플레이 방식(정해진 항로 고르기)은 따르지 않는다.
설계 현황은 `docs/설계_현황.md`, 앞으로의 순서는 `docs/로드맵.md`, 한 일은 `docs/작업일지.md`. 새 채팅에서는 이 세 문서를 먼저 읽는다.

## 사용자와 일하는 법
1. **실제 작업은 사용자가 요청할 때만 한다.** 검토를 부탁하면 검토안만 보여 주고 기다린다. "진행해줘", "반영해줘", "수정해줘" 같은 말이 있을 때 고친다. 명백한 오류는 바로 고쳐도 된다.
2. 게임과 답변 모두 **한자를 쓰지 않는다.** 답변은 **늘 한국어로**, 쉬운 말로, 바뀐 점과 시험한 것을 짧게 정리한다.
3. 큰 작업은 몇 차로 나눈다.
4. "기억해줘"라고 하면 기억에만 적고 코드는 고치지 않는다.
5. 저장 코드만 붙여 넣고 "저장용"이라고 하면 받았다는 말만 한다.
6. 사용자는 코드·Git이 처음이다. Git 용어는 풀어서 설명한다.

## 작업 순서
1. `src/`를 고친다. (`index.html`은 직접 고치지 않는다 — 빌드 결과)
2. 빌드: `python3 build/build.py` → 맨 위 `index.html`
3. 문법 확인: index.html의 `<script>`를 node에서 `new Function(...)`으로 감싸 본다.
4. 시험: Playwright(Python) + `/usr/bin/google-chrome`, `file://.../index.html`을 연다. 시작 코드:
   `newGame();$('title').style.display='none';dock0();while(modalOpen())closeModal();modalQueue.length=0;`
   PC 1280×800, 폰 가로 844×390을 모두 확인한다.
5. `src/`, `index.html`, 바뀐 문서를 함께 커밋하고 `main`에 올린다. GitHub Pages가 몇 분 안에 사이트를 갱신한다.
6. 버전을 올리면 `src/shell.html`의 `지중해 판 시제품 m0.x`와 README의 현재 버전을 같이 고친다. 설계가 바뀌면 `docs/설계_현황.md`를 고친다.

## GPT와 함께 일하기
- GPT도 이 저장소에 연결돼 있고 `main`에 직접 올린다(코덱스·일반 채팅 모두). GPT 기록 제목은 `GPT:`로 시작한다. 작업 전에는 늘 `git pull`로 GPT가 올린 것을 받는다. GPT의 규칙은 `AGENTS.md`. GPT는 `docs/gpt/`(아이디어·검토 문서)와 `incoming/`(새 그림 원본)에만 쓴다.
- Claude는 `docs/gpt/`의 제안을 읽고 검토해 반영하고, `incoming/`의 그림을 다듬어 `pics/`로 옮긴다.
- 화면 시안이나 게임 화면을 바꾸면 스크린샷(1920×1080 PNG)을 `mockups/shots/`에 덮어써서 올린다. GPT는 코드보다 스크린샷을 보고 검토한다. 최신 것만 두고 쌓아 두지 않는다.
- **작업을 마칠 때마다 `docs/작업일지.md` 맨 위에 항목을 더한다** (무엇을 / 볼 곳 / 검토받고 싶은 점 / 상태). 답변 끝에는 GPT에 붙여 넣을 요청문을 준다. 보통 "작업일지 맨 위 항목 보고 검토해 줘" 한 줄이다.
- 사용자가 "GPT 제안 확인해 줘"라고 하면: 저장소를 받아(`git pull`) `docs/gpt/`의 새 문서를 읽고 **검토 의견만** 낸다(좋은 점, 게임과 부딪치는 점, 할 일 목록). 사용자가 "진행해줘"라고 하면 반영한다.
- GPT가 저장소에 못 올려 사용자가 GPT 답을 채팅에 붙여 넣으면, 그 내용을 `docs/gpt/날짜_주제.md`로 저장해 기록을 남긴다.

## 빌드 구조
- `build/build.py`: data.js → art.js → game.js를 이어 붙여 shell.html의 `%%FONT%% %%LAND%% %%FINE%% %%COAST%% %%JS%%` 자리에 넣는다.
- 그림은 `pics/00.webp ~ 21.webp`를 상대 경로로 불러온다(`PICS`). 못 불러오면 코드 그림으로 바뀐다(`picFail`).
- 지도 자료(`land.json`, `fine.json`, `coast.json`)는 `build/genmap.mjs`로 다시 만들 수 있다: `npm i topojson-client world-atlas` 뒤 `node build/genmap.mjs node_modules <출력 폴더>`.
- 저장 이름 `SAVEKEY`는 `ponente_med_save_v1`, 저장 코드 앞머리는 `PONM1:`.

## 지도
- 범위: 서경 19도~동경 41.3도, 북위 25~47도. 위도 38도 기준으로 경도 칸 폭을 넓혀 칸이 대략 정사각형(약 27.75km). `ll2t`, `t2ll`이 위도·경도와 칸을 바꾼다.
- 막히는 해협은 `PATCH`, 좁은 해협은 `CHANNELS`. 해역 `PILOTZ`는 `bx`(여러 상자)를 쓸 수 있다.

## 코드 지도
- **data.js**: `GOODS`, `KNOW`, `PORTS`, `INLAND`(피렌체), `SHIPS`, `PILOTZ`, `PORT_PILOTS`, `CHARTQ`·`FATHER_ROUTE`, `EVENTS`
- **art.js**: `drawBanner` 코드 풍경, `drawPortrait` 코드 초상, `PORT_NPC`
- **game.js** (상태는 전역 `G`)
  - 항구 화면: `showPort` → `portItems`(시설·명령 나누기), `facScene`, `figScene`, `townScene`, `heroSet`, `portTalk`, `portHead`. 고른 시설 `portSite`. 그림 `PICS`·`CITY_PIC`·`TOWNS`.
  - 항해: `steerFrame`, `sail`, `effSpeed`, `dailyTick`, `cmdDialog`·`astar`, `dock`, `depart`
  - 해도: `applySeen`, `dockKnow`, `chartBookHtml`, `zoneScore`, `chartCheck`, `genSurveys`
  - 교역: `trade`, `G.vc`, `stayDay`, `G.rel`, `genOffers`·`guild`
  - 사람·배: `makePerson`, `SKILLS`, `ROLES`, `fleet`, `cargoUsed`, `shipyard`, `dockyard`
  - 해전: `spawnThreat`, `pirateEvent`, `bRound`, `bBoard`, `battleEnd`
  - 지중해 판: `inlandItems`·`goInland`·`backFromInland`, `FIG`·`meet`, `histSea`, `histNews`, `PRIVS`, `JTOWN`
  - 화면: `cabin`, `topBar`, `bottomSea`, `showModal`, `pop` / 시작: `newGame`, `dock0`
- 화면 색: `src/shell.html`의 `:root` 변수(`--edge`, `--gold`, `--ink`, `--teal`, `--btn`).
