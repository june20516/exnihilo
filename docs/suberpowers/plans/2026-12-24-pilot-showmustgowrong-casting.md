# 섭외와 자리 Implementation Plan

> **agentic worker에게:** suberpower:executing-plans로 이 세션에서 순서대로 실행한다. 마지막에 새 reviewer가 브랜치 전체를 본다.

**Goal:** 누구를 어느 자리에 앉히느냐로 방송이 달라지게 한다.

**Architecture:** 사람(`PersonDef`)과 자리(`SeatDef`)를 나누고 `takeSeat(person, seat)`가 방송용 `PerformerDef`를 만든다. 엔진은 지금처럼 태그로 상대를 찾는다. 대사는 사람이 갖고, 대본 진행기는 스텝 보고의 자리 정보(`seatIds`)로 말할 사람을 찾는다.

**Spec:** `docs/suberpowers/specs/2026-12-24-pilot-showmustgowrong-casting-design.md`

## Global Constraints

- 새 패키지를 넣지 않는다. 외부로는 인물의 겉모습 설명만 보낸다.
- 대사는 방송 결과와 난수에 영향을 주지 않는다. 한 줄 40자 이하.
- 누구와 잘 맞는지, 어느 코너가 유리한지는 화면에 쓰지 않는다.
- 지금 조합의 `npm run sim` 출력은 Task 4 전까지 그대로다. 대기석의 준이 빈 자리를 물려받은 경우만 예외다.

## Review Focus

- 투입된 사람이 이탈한 MC의 자리를 물려받은 뒤의 자막, 지시, 정보 카드
- 상대가 자기 자신인 지시(준이 패널)
- 이번 방송에 없는 사람의 태그(`athlete`)를 보는 감정
- 깨진 저장값: 없는 사람, 같은 사람이 두 자리, 후보 밖의 사람
- 끌다가 엉뚱한 곳에 놓기, 자기 자리에 놓기

## Task 1: 자리와 대사 구조

**Files:** `src/content/{types,seats,lineup,talkShow,validate}.ts`, `src/content/scripts/*`, `src/content/voices/*`, `src/sim/{engine,director,engineTypes}.ts`, `src/script/scriptRunner.ts`, `src/app/*`

**Produces:**
- `SEATS`, `type Seat = 'host' | 'panel' | 'guest' | 'challenger'`
- `PersonDef`(역할 없는 출연자), `PersonLines`, `SeatOpener { summary, action }`
- `takeSeat(person: PersonDef, seat: Seat): PerformerDef`, `waitOnBench(person): PerformerDef`, `seatOf(def): Seat | null`
- `castLineup(seats: Record<Seat, PersonDef>, bench: PersonDef[]): Pick<Lineup, 'performers' | 'bench'>`(빈 자리·중복이면 throw)
- `ActorView.seat`, `StepReport.seatIds: Partial<Record<Seat, string>>`
- `ScriptLine = { by, text } | { by, own: 'open' | 'line' }`

- [ ] 실패하는 테스트: `seats.test.ts`(앉히기, 자기 상대 지시 숨김, 중복 거부), 엔진(빈 자리 물려받기, 자리별 여는 행동), 대본(사람 줄은 안 쓴 것만, 다 쓰면 건너뜀, 자리가 바뀌면 새 사람이 말함)
- [ ] 구현하고 전체 suite 통과
- [ ] `npm run sim`을 이전 출력과 비교
- [ ] Commit

## Task 2: 5명의 대사

- [ ] 콘텐츠 검사 테스트: 코너마다 3줄, 여는 말 1, 수습 종류마다 2, 자기 사고 2, 복귀 2, 버벅임 3 이상, 토큰 없음, 40자 이하, 사람 안에서 중복 없음
- [ ] `src/content/voices/{rex,priya,okafor,mo,june}.ts` 작성, 기존 대본은 공통 줄과 사람 줄 칸으로 바꾼다
- [ ] Commit

## Task 3: 섭외 화면

**Files:** `src/app/{casting,castingStorage}.ts`, `src/app/CastingScreen.tsx`, `src/app/App.tsx`, `src/app/CueSheetScreen.tsx`, `tests/e2e/casting.spec.ts`

**Produces:** `Casting { candidates: string[]; seats: Record<Seat, string | null> }`, `drawCasting(ids, seed)`, `toggleSeated(casting, id)`, `placeAt(casting, id, seat)`(차 있으면 맞바꿈), `benchOf(casting)`

- [ ] 실패하는 단위 테스트, 구현, e2e(앉히기, 빼기, 맞바꾸기, 다시 뽑기, 방송 뒤 유지, 1280×720 넘침 없음)
- [ ] 화면 캡처를 직접 확인
- [ ] Commit, 사용자에게 해 볼 수 있다고 알린다

## Task 4: 새 출연자 4명

- [ ] 그림 6포즈씩, 자르기와 검사
- [ ] 감정, 반응, 지시, 대사, 조정 항목. 한 명마다 실패하는 테스트부터
- [ ] 배치 여러 가지 고장 검사(오류 0, 로그 공백 5초 이하)
- [ ] Commit

## Task 5: 마무리

- [ ] 전체 검사, e2e, 빌드, 새 reviewer, 고칠 것 한 번에 수정, worklog·backlog 갱신, Commit
