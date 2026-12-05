# 서쪽 바다의 편지 (지중해 판)

1422~1434년 초기 르네상스 지중해를 배경으로 한 도스풍 교역·항해 게임입니다.
리보르노의 작은 배 한 척으로 시작해, 바람을 읽고 해도를 그리며 장사해 나갑니다.

- 플레이: 이 저장소의 GitHub Pages 주소에서 엽니다.
- 현재 버전: 시제품 m0.5 (**2026-12-06 보류** — 새 기획은 `docs/새기획_해도가문.md`)

## 폴더

| 폴더 / 파일 | 내용 |
|---|---|
| `index.html` | 완성된 게임 (빌드 결과). 이 파일을 열면 게임이 실행됩니다 |
| `pics/` | 도시·시설·인물 그림 22장 (webp) |
| `src/` | 게임 원본 코드: `data.js` 자료, `art.js` 코드 그림, `game.js` 게임, `shell.html` 화면 틀 |
| `build/` | 빌드 도구와 지도 자료, 글꼴 |
| `docs/` | 로드맵(`docs/로드맵.md`), 설계 현황, 작업 일지(`docs/작업일지.md`), `docs/gpt/`는 GPT가 쓰는 아이디어·검토 문서 |
| `mockups/` | 화면 시안 (`mockups/shots/`에 스크린샷) |
| `incoming/` | 새로 들어온 그림 원본 (다듬기 전) |
| `CLAUDE.md`, `AGENTS.md` | Claude와 GPT의 작업 규칙 |

## 빌드

```
python3 build/build.py
```

`src/`의 코드와 `build/`의 글꼴·지도 자료를 합쳐 맨 위에 `index.html`을 만듭니다.

## 글꼴

갈무리11 (Galmuri11, © Lee Minseo) — SIL Open Font License 1.1, `build/Galmuri_OFL.md` 참고.
