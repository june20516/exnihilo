# 방송망쳐야돼 큐시트와 코너 대본 Implementation Plan

> **agentic worker에게:** REQUIRED SUB-SKILL: 이 plan을 task 단위로 구현하려면 suberpower:subagent-driven-development(권장) 또는 suberpower:executing-plans를 사용하세요. Step은 추적을 위해 checkbox(`- [ ]`) 문법을 사용합니다.

**Goal:** 방송 전에 코너 2개와 조건부 지시 1장을 고르고, 방송에서 코너 대본이 자막으로 흐르다가 사고로 끊기고 수습되게 한다.

**Architecture:** 쇼 콘텐츠는 후보를 가진 `ShowTemplate`이고, `stageShow`가 큐시트로 코너 3개를 확정한 `ShowDef`를 만든다. 엔진은 확정된 `ShowDef`만 안다. 대본은 엔진 밖의 `ScriptRunner`가 스텝마다 보고(`StepReport`)를 읽어 자막을 정하므로 방송 결과에 영향을 줄 수 없다.

**Tech Stack:** React 19, Vite, TypeScript, Tailwind v4, Pixi.js 8, Rapier(60Hz), Vitest(+jsdom, Testing Library), Playwright, tsx. **새 패키지는 추가하지 않는다.**

**Spec:** `docs/suberpowers/specs/2026-12-23-pilot-showmustgowrong-cuesheet-design.md`

작업 디렉터리는 모두 `pilot-showmustgowrong/` 기준이다. 브랜치는 `feat/showmustgowrong-cuesheet`다.

**순서:** Task 1, 2는 완료했다. Task 3은 `2026-12-23-pilot-showmustgowrong-emotion-control.md`를 끝내고 사용자가 해 본 뒤에 시작한다.

## Global Constraints

- `any` 금지. 가독성을 성능보다 우선한다. 주석은 기존 파일처럼 한국어로 쓴다.
- 의존성은 `npm ci --ignore-scripts`로만 설치한다. 패키지 추가·버전 변경 금지. `npx`는 `--no-install`로만 쓴다.
- 시간 표기: 몸 1초 = 60스텝 = 실제 1초(슬로모션 밖).
- 코너 id: `opening`, `guestTalk`, `armWrestling`, `expose`, `improv`, `audienceStory`. 기본 큐시트: `guestTalk` → `armWrestling`, 카드 `fallClose`.
- 카드 id: `fallClose`, `noiseAudience`, `angerWide`, `laughClose`, `silenceAudience`.
- 감정 배율: 빠름 1.5, 천천히 0.6. 조정 키 `CORNER_GAIN_FAST`, `CORNER_GAIN_SLOW`.
- 대본 시간(몸 초): 줄 5, 끊김 0.6, 수습 4, 복귀 3, 버벅임 6, 재끊김 금지 8. 조정 키 `SCRIPT_LINE_SECONDS`, `SCRIPT_CUT_SECONDS`, `SCRIPT_RECOVER_SECONDS`, `SCRIPT_RESUME_SECONDS`, `SCRIPT_STALL_SECONDS`, `SCRIPT_CUT_COOLDOWN_SECONDS`(새 그룹 `'대본'`).
- 대본 한 줄은 토큰을 채운 뒤 공백 포함 40자 이하.
- 대사는 방송 결과(사건, 로그, 점수, 난수)를 바꾸지 않는다.
- 기준 해상도 1280×720, 스크롤 없음.
- 느린 검증은 서로 독립인 것끼리 동시에 돌린다: 단위(`--maxWorkers=4`), 린트, 빌드, sim, e2e(`--fully-parallel --workers=4`).
- 커밋 메시지는 한국어 관례(`feat(pilot-showmustgowrong): …`)를 따르고 세션의 attribution 줄을 붙인다. 푸시는 사용자가 허락한 뒤에만 한다.

## Review Focus

1. 광고로 끊긴 방송이 재개될 때 같은 사고가 대본을 두 번 끊지 않는다 → Task 5.
2. 렉스가 방송 중에 이탈하면 수습·버벅임·렉스 줄이 모두 "(진행자가 자리를 비웠습니다)"로 바뀌고 오류가 없다 → Task 5.
3. 준비 화면에서 조정값을 바꾸고 시작하면 바뀐 값이 실제로 적용되고, 짜 둔 큐시트도 남는다 → Task 8.
4. 브라우저 저장소를 쓸 수 없거나 저장된 큐시트가 깨졌으면 기본 큐시트로 열린다 → Task 8.
5. 조건부 지시가 발동한 바로 다음에 PD가 다른 카메라를 누르면 PD의 선택이 유지된다 → Task 4.

---

## 컨트롤러 준비 (Task 8 전에)

- 큐시트 준비 화면(spec 5.1)과 자막 띠(spec 5.2)의 시안을 만들어 사용자 확인을 받는다. 확인 전에는 Task 8을 시작하지 않는다. Task 1~7은 시안과 관계없이 진행한다.
- 시작 커밋에서 `npm run sim` 출력을 작업 폴더 밖에 저장해 Task 1, 2의 비교 기준으로 쓴다.

---

### Task 1: sim을 나눠 동시에 돌리기

**Files:**
- Modify: `scripts/sim-broadcast.ts`

**Interfaces:**
- Produces: 내부 인자 `--job <라인업 번호>:<mode>`. 자식은 그 조각의 `BroadcastMetrics[]`를 `process.send`로 넘기고 아무것도 출력하지 않는다. 부모는 `child_process.fork`(부모의 `execArgv`와 환경을 물려줌)로 최대 4개를 동시에 돌리고, 결과를 지금과 같은 순서로 출력하고 게이트를 판정한다. `--tune`, `--fixed`는 자식에 그대로 넘긴다. `--log`는 지금처럼 한 프로세스로 돈다.

- [ ] **Step 1:** 위 규칙으로 `runLineups`를 조각 실행으로 바꾼다. 자식이 0이 아닌 코드로 끝나거나 결과 없이 끝나면 부모는 오류를 출력하고 종료 코드 1로 끝낸다.
- [ ] **Step 2:** `npm run sim`을 돌려 기준 출력과 `diff`한다. Expected: 차이 없음, 종료 코드 0, 걸린 시간이 기준(약 80초)의 절반 이하.
- [ ] **Step 3:** 조각 하나가 throw하게 잠깐 바꿔 종료 코드가 1인지 확인하고 되돌린다.
- [ ] **Step 4:** Commit `perf(pilot-showmustgowrong): sim을 라인업·카메라별로 나눠 동시에 돌린다`

---

### Task 2: 시작 행동을 코너로 옮기고 쇼 후보와 확정 쇼를 나눈다

**Files:**
- Create: `src/content/cueSheet.ts`, `src/content/cueSheet.test.ts`
- Modify: `src/content/types.ts`, `src/content/talkShow.ts`, `src/content/lineup.ts`(corner 반응 3개 삭제), `src/content/validate.ts`, `src/sim/engine.ts`(`startCornerIfDue`, `startTracking` 호출), `src/sim/reactions.ts`
- Test: `src/content/validate.test.ts`, `src/content/content.test.ts`, `src/sim/engine.test.ts`, `src/sim/engine.life.test.ts`, `src/sim/reactions.test.ts`

**Interfaces:**
- Produces:

```ts
// types.ts — Trigger에서 { kind: 'corner' }를 지운다
export type CornerStart =
  | { by: 'performer'; tag: string; action: ActionDef }
  | { by: 'audience'; emits: EmitDef[] }

export interface CornerDef {
  id: string
  label: string
  /** 카드의 "시작할 때" 한 줄 */
  startSummary: string
  /** 카드의 "코너 내내" 한 줄. 효과가 없으면 null */
  effectSummary: string | null
  start: CornerStart
}

export interface ShowTemplate extends Omit<ShowDef, 'corners'> {
  opening: CornerDef
  cornerPool: CornerDef[]
}

// cueSheet.ts
export interface CueSheet { corners: [string, string]; standingOrderId: string }
export const DEFAULT_CUE_SHEET: CueSheet
export function stageShow(template: ShowTemplate, corners: CueSheet['corners']): ShowDef

// talkShow.ts
export const TALK_SHOW_TEMPLATE: ShowTemplate
/** 기본 큐시트로 확정한 토크쇼(테스트와 sim의 기준 방송) */
export const TALK_SHOW: ShowDef
```

- 이 task의 `cornerPool`은 `guestTalk`, `armWrestling` 둘이다. 시작 행동은 지금 `lineup.ts`의 값을 그대로 옮긴다(렉스 소음 1, 오카포 분노 1 → host, 모 소음 2).

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// cueSheet.test.ts
it('오프닝 뒤에 고른 코너를 순서대로 놓는다', () => {
  const show = stageShow(TALK_SHOW_TEMPLATE, ['armWrestling', 'guestTalk'])
  expect(show.corners.map((corner) => corner.id)).toEqual(['opening', 'armWrestling', 'guestTalk'])
})
it('후보에 없는 코너와 같은 코너 두 번은 throw한다', () => {
  expect(() => stageShow(TALK_SHOW_TEMPLATE, ['none', 'guestTalk'])).toThrow('none')
  expect(() => stageShow(TALK_SHOW_TEMPLATE, ['guestTalk', 'guestTalk'])).toThrow('guestTalk')
})
// engine.test.ts
it('관객이 여는 코너는 관객석에서 사건을 낸다', …) // sourceId 'audience', kind 'noise', intensity 1
it('여는 태그의 출연자가 없으면 시작 행동 없이 코너가 진행된다', …)
// validate.test.ts
it('코너 id가 겹치면 오류', …) // errors에 '코너 id 중복 오류' 포함
it('코너 시작 행동의 모르는 대상 태그는 오류', …)
```

- [ ] **Step 2:** `npx --no-install vitest run src/content src/sim`. Expected: 새 테스트 FAIL.
- [ ] **Step 3:** 구현한다. 출연자가 여는 코너는 태그가 맞는 활동 출연자 전원이 `executeAction(member, action, null)`을 한다(지금과 같음). 관객이 여는 코너는 `emitAll`을 관객 위치로 부른다. 기존 테스트의 `corner` 반응은 같은 행동의 `corners[].start`로 옮긴다.
- [ ] **Step 4:** 단위 테스트와 `npx --no-install tsc -b --noEmit`이 통과하고, `npm run sim` 출력이 기준과 `diff` 없이 같다.
- [ ] **Step 5:** Commit `refactor(pilot-showmustgowrong): 코너의 시작 행동을 출연자에서 코너로 옮긴다`

---

### Task 3: 감정 배율과 코너 후보 5개

**Files:**
- Modify: `src/content/types.ts`, `src/content/talkShow.ts`, `src/content/tuning.ts`, `src/content/balance.ts`, `src/content/validate.ts`, `src/sim/emotion.ts`, `src/sim/life.ts`, `src/sim/engine.ts`, `scripts/sim-broadcast.ts`
- Test: `src/sim/emotion.test.ts`, `src/sim/engine.life.test.ts`, `src/content/validate.test.ts`, `src/content/content.test.ts`

**Interfaces:**
- Produces: `interface EmotionGain { emotion: EmotionId; factor: number }`, `CornerDef.emotionGain: EmotionGain | null`, `Mind.perceive(event, targetsSelf, step, gain?: EmotionGain | null)`, `Mind.advance(situations, step, gain?: EmotionGain | null)`, `StudioLife.perceive(events, perceivers, step, gain?: EmotionGain | null)`, `LifeContext.gain?: EmotionGain | null`. sim 인자 `--combos`.

코너 값:

| id | start | emotionGain |
|---|---|---|
| `opening` | host, 소음 1 | null |
| `guestTalk` | guest, host에게 분노 1 | null |
| `armWrestling` | athlete, 소음 2 | excitement × FAST |
| `expose` | host, guest에게 분노 2(포즈 angry) | irritation × FAST |
| `improv` | panel, 웃음 2(포즈 laugh, 대상 없음) | boredom × SLOW |
| `audienceStory` | 관객, 소음 1 | anxiety × FAST |

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// emotion.test.ts
it('배율은 그 감정의 새 사건 이유에만 곱한다', …)      // amount 20, factor 1.5 → 30. 다른 감정은 20 그대로
it('배율은 상황 이유의 늘어나는 양에만 곱하고 빠지는 양은 그대로다', …)
it('음수 민감도, PD 지시, 이미 쌓인 값에는 곱하지 않는다', …)
// engine.life.test.ts
it('코너가 끝나면 배율도 끝난다', …)
// validate.test.ts
it('없는 감정이나 0 이하 배율은 오류', …)              // '코너 배율 오류'
```

- [ ] **Step 2:** 해당 파일을 돌려 FAIL을 확인한다.
- [ ] **Step 3:** 구현한다. 엔진은 지금 코너의 `emotionGain`을 `life.perceive`와 `life.tick`에 넘긴다.
- [ ] **Step 4:** `--combos`를 추가한다. 기본을 뺀 코너 순서 19가지 × 시드 10개를 자동 PD, 기본 라인업으로 최대 4 프로세스에서 돌려 조합마다 `중단 수, 최장 공백, 큰 터짐 평균`을 출력한다. 공백 5초 초과나 오류가 있으면 종료 코드 1이다. 중단 수는 기록만 한다.
- [ ] **Step 5:** `npm run sim`과 `npm run sim -- --combos`를 돌린다. Expected: 둘 다 종료 코드 0. 터짐·중단 수치는 기록만 하고 그 수치를 맞추려고 배율을 조정하지 않는다.
- [ ] **Step 6:** Commit `feat(pilot-showmustgowrong): 코너 후보 5개와 코너별 감정 배율을 넣는다`

---

### Task 4: 조건부 지시

**Files:**
- Create: `src/content/standingOrders.ts`, `src/sim/standingOrder.ts`, `src/sim/standingOrder.test.ts`, `src/sim/engine.standingOrder.test.ts`
- Modify: `src/sim/engine.ts`, `src/sim/engineTypes.ts`, `src/content/types.ts`, `src/content/validate.ts`, `scripts/sim-broadcast.ts`

**Interfaces:**
- Produces:

```ts
export type StandingOrderCondition =
  | { kind: 'fall' }
  | { kind: 'event'; event: 'noise' | 'anger' | 'laughter'; min: Intensity; by: 'anyone' | 'performer' }
  | { kind: 'silence'; min: Intensity }

export interface StandingOrderDef {
  id: string
  label: string                 // spec 3.1 표의 카드 문장
  when: StandingOrderCondition
  cameraId: string
  /** true면 조건을 일으킨 출연자를 그 카메라의 대상으로 잡는다 */
  follow: boolean
  /** 발동 로그. follow면 {target} 계열 토큰을 쓴다 */
  line: string
}
export const STANDING_ORDERS: StandingOrderDef[]

// standingOrder.ts — 방송마다 하나. 한 번 발동하면 끝난다
export class StandingOrderWatch {
  constructor(def: StandingOrderDef)
  readonly fired: boolean
  /** 발동하면 대상 출연자 id(따라가지 않는 카드는 null)를 담아 돌려주고, 아니면 null */
  check(input: { events: readonly PhenomenonEvent[]; falls: readonly string[]; activeIds: readonly string[] }): { targetId: string | null } | null
}

// engineTypes.ts
BroadcastSetup.standingOrder?: StandingOrderDef
BroadcastView.standingOrder: { label: string; fired: boolean } | null
```

- `noise`는 `by: 'anyone'`, `anger`와 `laughter`는 `by: 'performer'`, 셋 다 `min: 2`. `silence`는 `min: 2`.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// standingOrder.test.ts: 카드 5장마다 "맞는 조건이면 발동", "문턱 아래면 발동하지 않음"을 it.each로
it('두 번째로 조건이 맞아도 다시 발동하지 않는다', …)
it('따라갈 출연자가 활동 중이 아니면 발동하지 않고 다음 조건을 기다린다', …)
// engine.standingOrder.test.ts
it('넘어진 출연자를 클로즈업으로 송출하고 staff 줄을 하나 남긴다', …)
it('내성, 누적 피로, 스태프 피로, inputLog가 그대로다', …)
it('발동한 다음 스텝에 PD가 카메라를 바꾸면 그 카메라가 유지된다', …)
it('같은 시드, 큐시트, 입력이면 사건과 로그가 같다', …)
it('코너 시작 소음(강도 2)도 noiseAudience를 발동시킨다', …)
```

- [ ] **Step 2:** FAIL을 확인한다.
- [ ] **Step 3:** 구현한다. 엔진은 스텝의 정적 처리(7번) 뒤에 검사한다. 넘어짐은 활동 출연자의 `placement.tumbling`이 거짓에서 참이 된 순간이다. 발동하면 `follow`일 때 `rig.setTarget`을 부르고 `onAirCameraId`를 바꾼 뒤 `addLine({ kind: 'staff', … })`을 남긴다. `validateShow`는 카드의 카메라가 있는지, `follow` 카드의 카메라가 추적 카메라인지 확인한다.
- [ ] **Step 4:** `--combos`에 기본 코너 × 카드 5장 × 시드 10개를 더하고 카드마다 발동한 시드 수를 출력한다. 발동이 0인 카드가 있으면 종료 코드 1이다.
- [ ] **Step 5:** 단위 테스트, `npm run sim`(조건부 지시 없음), `npm run sim -- --combos`. Expected: 모두 통과, `npm run sim` 출력은 Task 3과 같음.
- [ ] **Step 6:** Commit `feat(pilot-showmustgowrong): 조건부 지시 카드 5장을 넣는다`

---

### Task 5: 대본 진행기

**Files:**
- Create: `src/script/scriptRunner.ts`, `src/script/scriptRunner.test.ts`, `src/script/scriptText.ts`, `src/script/scriptText.test.ts`
- Modify: `src/content/types.ts`, `src/content/tuning.ts`, `src/content/balance.ts`, `src/sim/engine.ts`, `src/sim/engineTypes.ts`

**Interfaces:**
- Produces:

```ts
// types.ts
export interface ScriptLine { by: string; text: string }   // by: 출연자 태그. text의 {guest} 같은 토큰은 그 태그 출연자의 shortName
export interface HostLines {
  recover: Record<Exclude<PhenomenonKind, 'gaze' | 'silence'>, string[]>
  recoverSelf: string[]
  resume: string[]
  stall: string[]
  hostGone: string
}
CornerDef.scripts: ScriptLine[][]
ShowDef.hostLines: HostLines

// engineTypes.ts
export interface StepReport {
  step: number
  phase: Phase
  cornerIndex: 0 | 1 | 2
  /** 이 스텝에 생긴 사건(복사본) */
  events: PhenomenonEvent[]
  /** 코너 시작 행동이 직접 낸 사건 id */
  cornerEventIds: number[]
  silenceLevel: 0 | Intensity
  /** 무대에서 활동 중인 출연자 id(이탈자 제외) */
  activeIds: string[]
}
Broadcast.stepReport(): StepReport

// scriptText.ts — 태그에 맞는 활동 출연자가 없으면 null
export function fillScriptText(text: string, nameOfTag: (tag: string) => string | null): string | null

// scriptRunner.ts
export type CaptionKind = 'script' | 'cut' | 'recover' | 'resume' | 'stall' | 'system'
export interface Caption { kind: CaptionKind; speakerId: string | null; text: string }
export class ScriptRunner {
  constructor(options: { show: ShowDef; performers: readonly PerformerDef[]; seed: number })
  advance(report: StepReport): void
  caption(): Caption | null
}
```

- `performers`에는 라인업과 벤치를 모두 넘긴다. 진행자 태그는 `host`다. 난수는 `createRng(forkSeed(seed, SCRIPT_RNG_SALT))`로 따로 쓴다.
- 상태 규칙은 spec 4.2 표와 그 아래 목록 그대로다. 한 스텝에 사고가 여럿이면 가장 강한 것, 같으면 id가 작은 것이 원인이다. 끊긴 글자는 줄의 앞 절반(올림)에 "—"를 붙인다. 보일 대본 줄이 없을 때 난 사고는 끊김 없이 바로 수습으로 간다.
- 이미 본 사건은 마지막으로 처리한 사건 id로 거른다. `phase`가 `live`가 아닌 보고에서는 시간을 진행하지 않는다.

- [ ] **Step 1: 실패하는 테스트 작성** (가짜 `StepReport`를 만드는 `report(overrides)` 헬퍼 사용)

```ts
it('한 줄을 5초 보이고 다음 줄로 간다', …)                       // 300스텝째에 둘째 줄
it('강도 1 사고: 끊김 0.6초 → 수습 4초 → 끊긴 줄의 다음 줄', …)      // 복귀 줄 없음
it('강도 2 사고: 수습 뒤 복귀 3초를 거친다', …)
it('기척, 시선, 정적, 코너 시작 사건은 끊지 않는다', …)
it('끊긴 뒤 8초 안에는 강도 3만 다시 끊는다', …)
it('렉스가 낸 사고면 recoverSelf를 쓴다', …)
it('정적 1단계에서는 그대로, 2단계부터 버벅이고 6초마다 바뀐다', …)
it('정적이 풀리면 멈춘 줄의 다음 줄로 돌아간다', …)
it('코너가 바뀌면 수습 중이라도 새 코너 첫 줄로 간다', …)
it('말할 사람이나 문장 속 인물이 없으면 그 줄을 건너뛴다', …)
it('진행자가 이탈하면 진행자 줄, 수습, 버벅임이 모두 hostGone(system)이다', …)
it('광고 보고 뒤 재개 보고에 같은 사건 id가 또 와도 한 번만 끊는다', …)
it('대본이 끝나면 자막이 null이다', …)
it('같은 시드면 같은 자막, 대본은 시드로 고른다', …)
// engine.test.ts
it('stepReport를 매 스텝 읽어도 사건과 로그가 읽지 않은 방송과 같다', …)
it('stepReport는 광고 스텝에서 phase가 adBreak다', …)
```

- [ ] **Step 2:** FAIL을 확인한다.
- [ ] **Step 3:** 구현한다. 콘텐츠가 아직 없으므로 `TALK_SHOW_TEMPLATE`에는 spec 4.4의 말투 예시로 만든 짧은 대본을 임시로 넣고 Task 6에서 채운다.
- [ ] **Step 4:** 단위 테스트와 타입 검사가 통과하고 `npm run sim` 출력이 Task 4와 같다.
- [ ] **Step 5:** Commit `feat(pilot-showmustgowrong): 사고로 끊기고 수습하는 코너 대본 진행기를 넣는다`

---

### Task 6: 대사 콘텐츠와 검증

**Files:**
- Create: `src/content/scripts/{opening,guestTalk,armWrestling,expose,improv,audienceStory}.ts`, `src/content/scripts/hostLines.ts`
- Modify: `src/content/talkShow.ts`, `src/content/validate.ts`
- Test: `src/content/validate.test.ts`, `src/content/content.test.ts`

**Interfaces:**
- Consumes: Task 5의 `ScriptLine`, `HostLines`, `fillScriptText`.
- Produces: 코너마다 `<코너>_SCRIPTS: ScriptLine[][]`(2벌, 벌마다 10~12줄), `TALK_SHOW_HOST_LINES: HostLines`(수습은 종류마다 3줄 이상, `recoverSelf` 4줄 이상, `resume` 4줄 이상, `stall` 5줄 이상, `hostGone`은 "(진행자가 자리를 비웠습니다)").

문구 규칙:
- 무슨 코너인지 첫 두 줄 안에 드러난다. 첫 줄은 진행자다.
- 한 벌에 진행자 말고 두 명 이상이 말한다. 준은 벤치라 대본 줄을 갖지 않는다.
- 말투: 렉스는 번지르르한 앵커 말투와 새는 허영, 프리야는 짧은 딴지, 오카포는 가짜 권위와 정정, 모는 링 위의 선수처럼 짧고 우렁차게. 인물 설정은 상위 spec 7.1과 `src/content/minds/`를 따른다.
- 대사는 사고가 났다고 단정하지 않는다(실제로 났는지 모른다). 특정 카메라에 잡혔다고도 말하지 않는다.
- 비하, 욕설, 실존 인물·상표를 쓰지 않는다.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// validate.test.ts
it('빈 대본, 40자를 넘는 줄, 모르는 태그·토큰, 비어 있는 수습 종류는 오류', …) // '대본 오류' 포함
// content.test.ts
it('코너마다 대본 2벌, 벌마다 10~12줄이고 첫 줄은 host다', …)
it('기본 라인업에서 건너뛰는 줄이 없다', …)
it('같은 줄이 두 번 나오지 않는다', …)
```

- [ ] **Step 2:** FAIL을 확인한 뒤 문구를 쓰고 검증을 구현한다. 길이는 가장 긴 `shortName`으로 토큰을 채워 잰다.
- [ ] **Step 3:** 단위 테스트가 통과한다.
- [ ] **Step 4:** Commit `feat(pilot-showmustgowrong): 토크쇼 코너 대본과 수습 멘트를 쓴다`

---

### Task 7: 자막 띠와 조건부 지시 표시

**Files:**
- Create: `src/app/CaptionBand.tsx`, `src/app/CaptionBand.test.tsx`
- Modify: `src/app/loopState.ts`, `src/app/useBroadcastLoop.ts`, `src/app/BroadcastScreen.tsx`, `src/app/BroadcastStage.tsx`, `src/app/OnAirColumn.tsx`
- Test: `src/app/loopState.test.ts`, `src/app/OnAirColumn.test.tsx`

**Interfaces:**
- Produces: `new BroadcastLoop(broadcast, onStep?: () => void)`(`broadcast.step` 직후마다 호출), `BroadcastLoopControls.caption: Caption | null`(광고 중에는 null), `<CaptionBand caption={Caption | null} performers={readonly PerformerDef[]} />`, testid `caption`(속성 `data-kind`), `standing-order`(속성 `data-fired`).

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// loopState.test.ts
it('onStep은 실제로 돈 스텝마다 한 번 불리고 광고 중에는 불리지 않는다', …)
// CaptionBand.test.tsx
it('이름은 출연자 색, 글은 종류별 스타일로 보인다', …)   // script 흰색, recover·resume 노랑, stall 흐린 기울임, system 회색
it('caption이 null이면 아무것도 그리지 않는다', …)
// OnAirColumn.test.tsx
it('자막은 송출 화면에만 있고 미리보기 칸에는 없다', …)
it('조건부 지시 문장과 대기 중/발동함이 보인다', …)
```

- [ ] **Step 2:** FAIL을 확인한다.
- [ ] **Step 3:** 구현한다. 자막은 송출 화면 그림을 감싼 칸 안의 아래쪽에 겹친다(`pointer-events-none`: 클로즈업 끌기를 막지 않는다). 최대 두 줄이고 작은 송출 화면에서는 11px다. 조건부 지시는 조작 안내 첫 줄에 넣고, 자리가 넘치면 "출연자·스태프 클릭" 안내 줄을 뺀다.
- [ ] **Step 4:** 단위 테스트와 타입 검사가 통과한다.
- [ ] **Step 5:** Commit `feat(pilot-showmustgowrong): 송출 화면에 대본 자막을 띄운다`

---

### Task 8: 큐시트 준비 화면 (시안 확인 뒤)

**Files:**
- Create: `src/app/CueSheetScreen.tsx`, `src/app/CueSheetScreen.test.tsx`, `src/app/cueSheetDraft.ts`, `src/app/cueSheetDraft.test.ts`, `src/app/cueSheetStorage.ts`, `src/app/cueSheetStorage.test.ts`
- Modify: `src/app/App.tsx`

**Interfaces:**
- Produces:

```ts
// cueSheetDraft.ts
export interface CueSheetDraft { corners: [string | null, string | null]; standingOrderId: string | null }
export function toggleCorner(draft: CueSheetDraft, cornerId: string): CueSheetDraft  // 있으면 빼고, 없으면 앞쪽 빈칸에. 빈칸이 없으면 그대로
export function completeCueSheet(draft: CueSheetDraft): CueSheet | null
// cueSheetStorage.ts — sessionStorage 키 'exnihilo.showmustgowrong.cuesheet'
export function loadCueSheet(storage: Storage | null, template: ShowTemplate, orders: readonly StandingOrderDef[]): CueSheet
export function saveCueSheet(storage: Storage | null, sheet: CueSheet): void
// CueSheetScreen.tsx
interface CueSheetScreenProps {
  template: ShowTemplate
  orders: readonly StandingOrderDef[]
  performers: readonly PerformerDef[]
  initial: CueSheet
  notice: string | null
  onStart(sheet: CueSheet): void
}
```

- testid: `cue-sheet`, `corner-card-<id>`, `cue-slot-1`, `cue-slot-2`, `order-card-<id>`, `start-broadcast`.
- App 흐름: 준비 → 방송 → (다시 하기) 준비. 시작할 때 큐시트를 저장한다. 시작이나 다시 하기에서 `tuningNeedsReload`가 참이면 저장한 뒤 페이지를 다시 불러온다. 시작에서 다시 불러온 경우에만 `sessionStorage`의 `exnihilo.showmustgowrong.tuning-reloaded` 표시를 남겨 안내 "바뀐 조정값을 불러왔습니다"를 한 번 보인다.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// cueSheetDraft.test.ts: 채우기, 빼기, 앞쪽 빈칸 우선, 꽉 찼을 때 그대로, 미완성이면 null
// cueSheetStorage.test.ts
it('저장소가 없거나 throw하거나, 깨진 JSON·없는 id·같은 코너 두 번이면 기본 큐시트다', …)
// CueSheetScreen.test.tsx
it('기본 큐시트가 채워져 있고 바로 시작할 수 있다', …)
it('코너를 하나 빼면 시작 버튼이 막힌다', …)
it('카드에 시작할 때, 코너 내내, 고른 순서 번호가 보인다', …)
it('오프닝 칸은 누를 수 없다', …)
```

- [ ] **Step 2:** FAIL을 확인한다.
- [ ] **Step 3:** 확인받은 시안대로 구현한다.
- [ ] **Step 4:** 단위 테스트, 타입 검사, 빌드가 통과한다.
- [ ] **Step 5:** Commit `feat(pilot-showmustgowrong): 방송 전에 큐시트를 짜는 화면을 넣는다`

---

### Task 9: e2e, 캡처, 기록

**Files:**
- Modify: `tests/e2e/broadcast.spec.ts`, `docs/lab/worklog/pilot-showmustgowrong.md`, `docs/lab/backlog/pilot-showmustgowrong.md`, `docs/suberpowers/specs/2026-11-25-pilot-showmustgowrong-design.md`(5.1에 새 spec 참조)
- Create: `tests/e2e/cueSheet.spec.ts`, `docs/lab/worklog/assets/cuesheet/`

- [ ] **Step 1:** `openBroadcast`가 준비 화면에서 `start-broadcast`를 누르게 고치고, 방송을 다시 여는 다른 흐름(새로고침, 다시 하기)도 같은 단계를 거치게 한다.
- [ ] **Step 2:** `cueSheet.spec.ts`를 쓴다.

```ts
test('고른 코너가 방송의 코너 순서로 나온다', …)
test('준비 화면이 1280×720에서 스크롤 없이 모두 보인다', …)
test('세 배치에서 자막이 송출 화면 안에 두 줄 이하로 보인다', …)
test('개입 중에도 자막이 있고 클로즈업 끌기가 된다', …)
test('다시 하기를 누르면 고른 큐시트가 남은 준비 화면이다', …)
test('준비 화면에서 조정값을 바꾸고 시작하면 큐시트가 남고 안내가 보이며, 다시 시작하면 바뀐 값이 적용된다', …)
```

- [ ] **Step 3:** 전체 검증을 동시에 돌린다: 단위, 린트, 빌드, `npm run sim`, `npm run sim -- --combos`, e2e. Expected: 모두 종료 코드 0. sim과 `--combos`는 각각 4 프로세스를 쓰므로 둘은 이어서 돌린다.
- [ ] **Step 4:** 준비 화면, 진행 자막, 수습 자막, 세 배치를 1280×720으로 캡처해 `assets/cuesheet/`에 넣고 화면만 보고 spec 1절의 1·2번에 답할 수 있는지 점검한다. 바뀐 기준 스크린샷은 `UPDATE_SCREENSHOTS=1`로 다시 찍는다.
- [ ] **Step 5:** worklog에 결정, sim 수치, 플레이 확인 항목(spec 1절 세 질문)을 적는다. 전체 대사를 코너별 목록으로 뽑아 사용자에게 확인을 요청한다.
- [ ] **Step 6:** Commit `test(e2e): 큐시트 준비 화면과 대본 자막을 확인한다`

## 범위 밖

spec 8절의 세 분류(나중에 구현 / 안 하기로 함 / 보고 나서 판단)를 그대로 따른다. 이 plan에서 더하거나 옮긴 항목은 없다.
