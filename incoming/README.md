# incoming — 새로 들어온 그림

GPT 등이 만든 그림 원본을 두는 곳이다. Claude가 여기서 그림을 골라 크기·색·도트 굵기를 맞춘 뒤 `pics/`로 옮겨 게임에 넣는다.

- 파일 이름: `종류_대상_번호.png` 예) `city_genoa_01.png`, `room_tavern_italy_02.png`, `face_dockworker_01.png`
- 종류: `city`(도시 풍경), `room`(시설 실내), `face`(인물 초상), `figure`(역사 인물), `icon`(아이콘), `title`(제목 화면)
- 같은 대상의 후보가 여러 장이면 번호만 바꾼다.
- 그림 규칙은 `AGENTS.md`의 '그림 규칙' 참고.
