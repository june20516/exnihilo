# 방송망쳐야돼 조작이 감정을 움직인다 Implementation Plan

> **agentic worker에게:** REQUIRED SUB-SKILL: 이 plan을 task 단위로 구현하려면 suberpower:subagent-driven-development(권장) 또는 suberpower:executing-plans를 사용하세요. Step은 추적을 위해 checkbox(`- [ ]`) 문법을 사용합니다.

**Goal:** 지시와 카메라가 감정을 쌓고 터뜨리고 식히며, 큰 점수가 터짐에서 나오게 한다.

**Architecture:** 감정의 유지는 `Mind`, 지시의 종류와 엇나감 판정은 `Director`, 터짐 크기 결정은 `StudioLife`, 실행과 로그는 `LifeActions`가 맡는다. 사건에 "터짐에서 이어졌는가"를 기록해 점수가 읽는다.

**Tech Stack:** 기존 그대로(React 19, TypeScript, Vitest, Playwright, tsx). 새 패키지는 추가하지 않는다.

**Spec:** `docs/suberpowers/specs/2026-12-23-pilot-showmustgowrong-emotion-control-design.md`

작업 디렉터리는 `pilot-showmustgowrong/`, 브랜치는 `feat/showmustgowrong-cuesheet`다. 큐시트 plan의 Task 2 다음, Task 3 앞에 실행한다.

## Global Constraints

- `any` 금지. 가독성 우선. 주석은 한국어.
- 패키지 추가·버전 변경 금지. `npx`는 `--no-install`로만 쓴다.
- 새 조정 키와 기본값: `EMOTION_HOLD_SHOW_SECONDS` 150, `GOAD_AMOUNT` 15, `SOOTHE_AMOUNT` 40, `MINOR_EVENT_FACTOR` 0.3, `mind.common.closeUp.perShowMinute` 12.
- 서로 독립인 느린 검증은 동시에 돌린다.
- 수치 조정으로 밸런스를 맞추려 하지 않는다. spec 6절의 "통과해야 하는 것"만 막는다.
- 커밋은 task마다 하고 세션의 attribution 줄을 붙인다. 푸시는 사용자가 허락한 뒤에만 한다.

## Review Focus

1. 광고 재정비 뒤 유지 중이던 감정이 남지 않는다 → Task 1.
2. 부추길 상대가 무대에 없거나 이탈했으면 행동만 하고 오류가 없다 → Task 2.
3. 내성 0인 출연자에게 달래기를 보내도 이탈하지 않고, 같은 묶음의 뒤 입력 검증도 맞다 → Task 2.
4. 이미 넘어져 있거나 걷는 중인 출연자에게 터뜨리기를 보내도 물리가 깨지지 않는다 → Task 3.
5. 클로즈업 카메라를 스태프가 놀라 휘두른 동안에는 감정이 쌓이지 않는다 → Task 4.

---

### Task 1: 감정 유지와 풀림

**Files:** Modify `src/sim/emotion.ts`, `src/content/balance.ts`, `src/content/tuning.ts`; Test `src/sim/emotion.test.ts`

**Interfaces:**
- Produces: `EMOTION_HOLD_SHOW_SECONDS`. `Mind`의 공개 signature는 그대로다. 내부 `Decay`는 `holdUntilStep`을 가지며, 그 전에는 줄지 않는다.

- [ ] **Step 1:** 실패하는 테스트: 강도 1 분노를 받고 실제 14초 뒤 값이 그대로, 15+18초 뒤 기본값 / 10초 뒤 다시 자극하면 첫 자극 뒤 24초까지 줄지 않음 / 풀리는 중 다시 자극하면 그때 남은 양에서 유지 / 강도 0은 유지를 다시 시작하지 않음 / 다른 감정의 유지는 바뀌지 않음 / 후련함과 음수 지시에는 유지가 없음 / `reset` 뒤 값이 기본값.
- [ ] **Step 2:** 실행. Expected: 유지 관련 테스트 FAIL.
- [ ] **Step 3:** 구현. 같은 감정의 양수 사건·지시 이유를 모두 지금 양에서 다시 유지한다.
- [ ] **Step 4:** 전체 단위 테스트. Expected: PASS. 풀림 시점을 고정한 기존 테스트만 새 규칙에 맞게 고치고, 고친 테스트를 ledger에 적는다.
- [ ] **Step 5:** Commit `feat(pilot-showmustgowrong): 자극받은 감정이 잠시 유지되다 풀린다`

### Task 2: 지시 세 종류와 부추기기·달래기

**Files:** Modify `src/content/types.ts`, `src/content/lineup.ts`, `src/content/validate.ts`, `src/sim/director.ts`, `src/sim/inputValidation.ts`, `src/sim/life.ts`, `src/sim/emotion.ts`, `src/sim/engine.ts`; Test 각 파일의 테스트

**Interfaces:**
- Produces:
  ```ts
  type DirectiveEffect =
    | { kind: 'goad'; target: { tag: string }; emotion: EmotionId }
    | { kind: 'release'; emotion: EmotionId }
    | { kind: 'soothe'; emotion: EmotionId }
  ```
  `DirectiveDef.effect: DirectiveEffect`가 `moodShifts`를 대신한다. `DirectiveOutcome`의 `executed`는 `moodShifts` 대신 `effect`, `amount: number`(부추기기·달래기의 부호 있는 양), `sizeShift: -1 | 0 | 1`을 가진다. `usesTolerance(directive: DirectiveDef): boolean`을 `director.ts`에서 내보낸다.

- [ ] **Step 1:** 실패하는 테스트: 부추기기는 태그가 맞는 활동 출연자의 감정을 15 올리고 반복해도 줄지 않음 / 상대가 없으면 행동만 함 / 달래기는 40 내리고 내성을 쓰지 않으며 피로는 1 오름 / 내성 0에서 달래기는 이탈하지 않고 같은 묶음의 다음 지시도 유효 / 엇나감 표(spec 2.3)의 부추기기·달래기 네 칸 / 콘텐츠의 지시가 spec 2.2 표와 같음 / 모르는 감정·태그는 검증 오류.
- [ ] **Step 2:** 실행. Expected: FAIL.
- [ ] **Step 3:** 구현. 터뜨리기는 이 task에서 기존 행동을 그대로 실행한다. 부추기기 행동의 emit 강도는 1 이하로 낮춘다(렉스 분노 1, 프리야 MC를 향한 웃음 1).
- [ ] **Step 4:** 전체 단위 테스트, 빌드. Expected: PASS.
- [ ] **Step 5:** Commit `feat(pilot-showmustgowrong): 지시가 상대를 부추기거나 자기를 달랜다`

### Task 3: 터뜨리기

**Files:** Modify `src/sim/life.ts`, `src/sim/lifeActions.ts`, `src/sim/engine.ts`, `src/content/lineup.ts`; Test `src/sim/life.test.ts`, `src/sim/lifeActions.test.ts`, `src/sim/engine.takeover.test.ts`, `src/sim/engine.test.ts`

**Interfaces:**
- Consumes: Task 2의 `DirectiveOutcome.sizeShift`
- Produces: `StudioLife.release(actorId: string, emotion: EmotionId, sizeShift: -1 | 0 | 1, step: number): BurstOutput | null`(null = 싱겁게 끝남). `LifeActions.release(output: BurstOutput, options: { cause: PhenomenonEvent | null }): void`는 줄 앞에 "PD의 신호에 "를 붙인다. `releaseSize(stage: Stage, sizeShift): 'fizzle' | 'small' | 'big'`은 화면도 쓴다.

- [ ] **Step 1:** 실패하는 테스트: 단계 0/1/2에서 싱거움/작은/큰 터짐, 값 100이면 더 센 터짐 / `sizeShift`로 한 단계 이동하고 양 끝에서 멈춤 / 싱거우면 소음 1과 "머뭇거리다 만다" 줄, 감정 그대로 / 큰 터짐 뒤 감정이 비워짐 / 원인은 이어받을 사고, 없으면 가장 큰 사건 이유 / 넘어진 출연자에게 보내도 오류가 없음 / 같은 입력 replay가 같음.
- [ ] **Step 2:** 실행. Expected: FAIL.
- [ ] **Step 3:** 구현. 저절로 터질 때의 출력 생성과 감정 비우기를 함께 쓴다. 난수는 쓰지 않는다.
- [ ] **Step 4:** 전체 단위 테스트, 빌드. Expected: PASS.
- [ ] **Step 5:** Commit `feat(pilot-showmustgowrong): 터뜨리기 지시가 쌓인 만큼 터진다`

### Task 4: 카메라가 감정을 쌓는다

**Files:** Modify `src/content/types.ts`, `src/content/minds/priya.ts`, `src/content/minds/mo.ts`, `src/content/minds/okafor.ts`, `src/content/tuning.ts`, `src/sim/emotion.ts`, `src/sim/life.ts`, `src/sim/engine.ts`, `src/sim/narration.ts`; Test `src/sim/emotion.test.ts`, `src/sim/engine.life.test.ts`, `src/content/content.test.ts`

**Interfaces:**
- Produces: `Situation`에 `{ kind: 'closeUp' }`, `ActiveSituations.closeUp: boolean`, `LifeMember.closeUp: boolean`. 송출 카메라가 추적 카메라이고, 조준 상태가 `tracking`이고, 대상이 그 출연자이며 화면에 잡혔을 때 참이다.

- [ ] **Step 1:** 실패하는 테스트: 클로즈업으로 오카포를 25초 송출하면 짜증이 1단계 / 와이드로는 오르지 않음 / 송출하지 않는 클로즈업은 오르지 않음 / 놀란 카메라는 오르지 않음 / 다른 대상으로 옮기면 풀림.
- [ ] **Step 2:** 실행. Expected: FAIL.
- [ ] **Step 3:** 구현. 이유 이름표는 noun "카메라", clause "카메라가 계속 따라붙은".
- [ ] **Step 4:** 전체 단위 테스트, 빌드. Expected: PASS.
- [ ] **Step 5:** Commit `feat(pilot-showmustgowrong): 클로즈업이 출연자의 감정을 쌓는다`

### Task 5: 터짐 중심 점수

**Files:** Modify `src/sim/phenomena.ts`, `src/sim/lifeActions.ts`, `src/sim/engine.ts`, `src/sim/broadcast.ts`, `src/content/balance.ts`, `src/content/tuning.ts`; Test `src/sim/phenomena.test.ts`, `src/sim/broadcast.test.ts`, `src/sim/engine.life.test.ts`

**Interfaces:**
- Produces: `PhenomenonEvent.fromBurst: boolean`(터짐이 낸 사건이거나 원인이 `fromBurst`면 참. 광고로 끊긴 원인은 잇지 않는다).

- [ ] **Step 1:** 실패하는 테스트: 터짐 사건과 그 연쇄는 참, 다른 사건은 거짓 / 광고 뒤에는 이어지지 않음 / 이어지지 않은 강도 1은 0.3배, 강도 2 이상과 터짐 계보는 1배 / 수위 증가량은 그대로 / 정적은 강도 1로도 깨짐.
- [ ] **Step 2:** 실행. Expected: FAIL.
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** 전체 단위 테스트, 빌드. Expected: PASS.
- [ ] **Step 5:** Commit `feat(pilot-showmustgowrong): 큰 점수는 터짐과 그 연쇄에서 나온다`

### Task 6: 지시 카드의 실마리

**Files:** Modify `src/app/interventionTargets.ts`, `src/app/TargetCard.tsx`, `src/app/emotionDisplay.ts`; Test `src/app/interventionTargets.test.ts`, `src/app/screens.test.tsx`

**Interfaces:**
- Consumes: Task 3의 `releaseSize`
- Produces: `DirectiveOption.forecast: { text: string; color: string }`가 `shifts`를 대신하고, `DirectiveOption.walksOut: boolean`, `DirectiveOption.cost: string`을 지시마다 둔다.

- [ ] **Step 1:** 실패하는 테스트: 단계별 터뜨리기 예고 문구 3개 / 부추기기 "오카포 짜증 ▲", 상대가 없으면 "받아 줄 사람이 없음" / 달래기 "짜증 ▼" / 대표 감정 줄에 가장 큰 이유 / 내성 0이면 달래기 버튼에는 이탈 경고가 없고 비용은 "누적 피로 +1".
- [ ] **Step 2:** 실행. Expected: FAIL.
- [ ] **Step 3:** 구현. 지금 카드 배치를 유지하고 감정 변화 칩 자리에 예고를 넣는다.
- [ ] **Step 4:** 전체 단위 테스트, 린트, 빌드, e2e. Expected: PASS.
- [ ] **Step 5:** Commit `feat(pilot-showmustgowrong): 지시 카드가 지금 누르면 어떻게 될지 보여 준다`

### Task 7: 고장 검사와 플레이 방식 기록

**Files:** Create `src/sim/controls.test.ts`, `src/sim/playStyles.ts`; Modify `scripts/sim-broadcast.ts`

**Interfaces:**
- Produces: `PLAY_STYLES: readonly { id: string; label: string; decide(view: BroadcastView): BroadcastInput[] }[]`(spec 6절의 6가지. "아무거나 누르기"는 시드 난수를 따로 받는다), sim 인자 `--styles`(시드 12개, 최대 4 프로세스).

- [ ] **Step 1:** spec 6절 "통과해야 하는 것" 1~4를 `controls.test.ts`에 쓴다. 모든 지시 × 단계 3개, 새 방송 × 모든 지시.
- [ ] **Step 2:** 실행. 실패하면 원인을 고친다. 수치만 바꿔 통과시키지 않는다.
- [ ] **Step 3:** `--styles`를 만들고, 기존 게이트는 오류와 로그 공백 5초만 종료 코드에 남기고 나머지는 "기록"으로 출력한다.
- [ ] **Step 4:** 단위, 린트, 빌드, `npm run sim`, e2e를 돌리고 이어서 `npm run sim -- --styles`. Expected: 종료 코드 0, `--styles`는 1분 안팎.
- [ ] **Step 5:** 결과 표와 눈에 띄는 쏠림을 `docs/lab/worklog/pilot-showmustgowrong.md`에 기록하고 Commit `test(pilot-showmustgowrong): 조작의 고장을 막고 플레이 방식을 기록한다`

### 중간 확인

Task 7 뒤에 사용자에게 직접 해 보기를 부탁한다. 답을 들은 뒤 큐시트 plan의 Task 3을 시작한다.
