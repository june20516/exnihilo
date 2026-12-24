/**
 * 무입력 살아 있는 스튜디오 기계 검증(living spec 7.1, plan A Task 10, Plan B1 spec 2.4·4).
 *
 * - `npm run sim`: 플레이어 입력 없이 자동 PD(일어난 일을 따라 카메라를 돌림)만 카메라를 바꾸는 방송으로 시드 1~50 ×
 *   라인업 2개(기본, 준 라인업)를 끝까지 돌려 라인업별 시드 표와 기준 비교를 출력한다. 이어서 고정 와이드(카메라를 바꾸지 않음) 방송을 참고로 출력한다
 *   (종료 코드에 영향 없음). 로그 공백이 기준을 넘으면 종료 코드 1.
 *   종료 코드를 정하는 것은 오류와 로그 공백뿐이고 나머지 기준은 "기록"이다. 아무것도 누르지 않는 방송은 실제
 *   플레이가 아니므로 균형의 기준으로 쓰지 않는다(emotion-control spec 6절).
 * - `npm run sim -- --styles`: 플레이 방식 6가지(src/sim/playStyles.ts)를 시드 12개로 돌려 견준다.
 * - `npm run sim -- --combos`: 기본을 뺀 코너 순서 19가지를 시드 10개씩 자동 PD로 돌리고, 기본 코너에
 *   조건부 지시 5장을 하나씩 건다. 오류, 로그 공백, 한 번도 발동하지 않는 카드만 판정한다.
 * - `npm run sim -- --castings`: 모든 사람(그림을 기다리는 새 출연자 포함)을 돌아가며 네 자리에 앉혀 시드 5개씩 자동 PD로
 *   돌린다. 오류와 로그 공백만 판정한다.
 * - `npm run sim -- --fixed`: 고정 와이드 방송만 돌리고 같은 기준으로 본다.
 * - `npm run sim -- --log <seed> [june]`(june은 인자 어디에 있어도 된다): 그 자동 PD 방송의 전체 로그를 극 중 시각, 줄 종류, ×N과 함께 출력한다.
 *   `--fixed`와 함께 쓰면 고정 와이드 방송의 로그다.
 * - `npm run sim -- --tune <파일.json>`: 조정 패널의 "바뀐 값 복사" JSON으로 돌린다(--log, --fixed와 함께 쓸 수 있다).
 *   쓰지 못한 조정값이 있으면 목록을 출력하고 종료 코드 2로 끝난다.
 *
 * 검증은 자식 프로세스 4개(내부 인자 `--job <라인업 번호>:<방식>` 또는 `--job styles:<조각 번호>`,
 * `--job combos:<조각 번호>`, `--job castings:<조각 번호>`)로 나눠 동시에
 * 돌리고, 출력과 판정은 부모가 정해진 순서로 한다.
 *
 * 조정값은 앱 모듈을 불러올 때 한 번 풀리므로, 앱 모듈은 조정값을 globalThis에 둔 뒤 동적 import한다.
 */
import { fork } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Lineup } from '@/content/lineup'
import type { ShowDef, StandingOrderDef } from '@/content/types'
import type { LogLine } from '@/sim/engine'
import type { BroadcastMetrics } from '@/sim/livingMetrics'
import type { PlayStyle } from '@/sim/playStyles'

const TUNE_EXIT_CODE = 2

function parseTuneArg(args: readonly string[]): string | null {
  const index = args.indexOf('--tune')
  if (index < 0) return null
  const path = args[index + 1]
  if (path === undefined || path.startsWith('--')) {
    console.error('--tune 다음에 JSON 파일 경로가 필요합니다')
    process.exit(TUNE_EXIT_CODE)
  }
  return path
}

function readTuneFile(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as unknown
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    console.error(`조정값 파일을 읽지 못했습니다: ${path}: ${reason}`)
    process.exit(TUNE_EXIT_CODE)
  }
}

const cliArgs = process.argv.slice(2)
const tunePath = parseTuneArg(cliArgs)
if (tunePath !== null) globalThis.__EXNIHILO_TUNING__ = readTuneFile(tunePath)

// 조정값을 둔 뒤에 불러온다(정적 import는 위 코드보다 먼저 평가된다)
const { changedValues } = await import('@/kit/tuning/tuning')
const { TUNABLES, TUNING } = await import('@/content/tuning')

if (TUNING.rejected.length > 0) {
  console.error(`쓰지 못한 조정값 ${TUNING.rejected.length}개:`)
  for (const item of TUNING.rejected) {
    const detail = item.detail === undefined ? '' : `: ${item.detail}`
    console.error(`  ${item.key} = ${JSON.stringify(item.value)} (${item.reason}${detail})`)
  }
  process.exit(TUNE_EXIT_CODE)
}
const changed = Object.entries(changedValues(TUNABLES, TUNING.values))
console.log(
  changed.length === 0 ? '조정값: 기본' : `조정값: ${changed.map(([key, value]) => `${key}=${value}`).join(', ')}`,
)

const { formatShowClock } = await import('@/app/labels')
const { JUNE_LINEUP, LINEUP } = await import('@/content/lineup')
const { NEWCOMERS } = await import('@/content/newcomers')
const { PEOPLE } = await import('@/content/people')
const { castLineup } = await import('@/content/seats')
const { DEFAULT_CUE_SHEET, stageShow } = await import('@/content/cueSheet')
const { STANDING_ORDERS } = await import('@/content/standingOrders')
const { TALK_SHOW, TALK_SHOW_TEMPLATE } = await import('@/content/talkShow')
const { Broadcast } = await import('@/sim/engine')
const { AUTO_DIRECTOR_INTERVAL_STEPS, AutoDirector } = await import('@/sim/autoDirector')
const { evaluateGates, measureFinishedBroadcast } = await import('@/sim/livingMetrics')
const { PLAY_STYLES } = await import('@/sim/playStyles')

/** 고장으로 보는 기준(livingMetrics의 이름). 나머지 기준은 기록만 한다 */
const REQUIRED_GATE_NAME = '로그 공백'

const SEEDS = Array.from({ length: 50 }, (_, index) => index + 1)

interface NamedLineup {
  name: string
  lineup: Lineup
}

const LINEUPS: readonly NamedLineup[] = [
  { name: '기본 라인업(렉스, 프리야, 오카포, 모)', lineup: LINEUP },
  { name: '준 라인업(렉스, 프리야, 오카포, 준)', lineup: JUNE_LINEUP },
]

/** auto: 자동 PD가 카메라를 돌린다. fixed: 카메라를 바꾸지 않는다(방송 시작 송출인 와이드 고정) */
type CameraMode = 'auto' | 'fixed'

const MODE_LABELS: Record<CameraMode, string> = {
  auto: '자동 PD',
  fixed: '고정 와이드',
}

interface RunResult {
  metrics: BroadcastMetrics
  lines: LogLine[]
  orderFired: boolean
}

interface CueOptions {
  show?: ShowDef
  standingOrder?: StandingOrderDef
}

async function runNoInput(
  lineup: Lineup,
  seed: number,
  mode: CameraMode,
  { show = TALK_SHOW, standingOrder }: CueOptions = {},
): Promise<RunResult> {
  const broadcast = await Broadcast.create({ show, ...lineup, seed, standingOrder })
  try {
    const performerOrder = lineup.performers.map((performer) => performer.id)
    const director = mode === 'auto' ? new AutoDirector(show, performerOrder) : null
    while (broadcast.phase === 'live') {
      const directorTurn = director !== null && broadcast.currentStep % AUTO_DIRECTOR_INTERVAL_STEPS === 0
      broadcast.step(directorTurn ? director.decide(broadcast.view()) : [])
    }
    return {
      metrics: measureFinishedBroadcast(broadcast, lineup.performers),
      lines: broadcast.logLines(),
      orderFired: broadcast.view().standingOrder?.fired ?? false,
    }
  } finally {
    broadcast.dispose()
  }
}

function formatRow(cells: (string | number)[]): string {
  return cells.map((cell) => String(cell).padStart(8)).join(' |')
}

function printSeedTable(results: readonly BroadcastMetrics[]): void {
  console.log(
    formatRow(['seed', 'gap(s)', 'silence', 'big', 'big/1', 'small', 'warn(s)', 'halt', 'depth', 'lines', 'rex']),
  )
  results.forEach((metrics, index) => {
    const delays = metrics.warningDelaysBodySeconds.map((delay) => delay.toFixed(1)).join(',')
    console.log(
      formatRow([
        SEEDS[index],
        metrics.maxGapRealSeconds.toFixed(2),
        `${(metrics.silenceLineRatio * 100).toFixed(0)}%`,
        metrics.bigBursts,
        metrics.maxBigBurstsPerActor,
        metrics.smallBursts,
        delays || '-',
        metrics.halted ? 'yes' : '-',
        metrics.maxChainDepth,
        metrics.lineCount,
        metrics.rexAttentionReached === null ? 'n/a' : metrics.rexAttentionReached ? 'yes' : '-',
      ]),
    )
  })
}

function average(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

interface LineupResult {
  name: string
  runs: BroadcastMetrics[]
}

const STYLE_SEEDS = SEEDS.slice(0, 12)
/** 방식·조합 비교를 나누는 자식 프로세스 수 */
const SHARD_COUNT = 4

/** 할 일을 조각 수만큼 번갈아 나눠 한 조각의 몫만 고른다 */
function shardOf<Item>(items: readonly Item[], shard: number): Item[] {
  return items.filter((_, index) => index % SHARD_COUNT === shard)
}

/** 조각을 모두 동시에 돌려 결과를 합친다 */
async function forkShards<Run>(name: 'styles' | 'combos' | 'castings'): Promise<Run[]> {
  const shards = Array.from({ length: SHARD_COUNT }, (_, shard) => forkJob<Run>(`${name}:${shard}`))
  return (await Promise.all(shards)).flat()
}

interface StyleRun {
  styleId: string
  averageViewers: number
  peakViewers: number
  metrics: BroadcastMetrics
}

async function runStyle(style: PlayStyle, seed: number): Promise<StyleRun> {
  const broadcast = await Broadcast.create({ show: TALK_SHOW, ...LINEUP, seed })
  try {
    const decide = style.start(LINEUP, seed)
    while (broadcast.phase === 'live') broadcast.step(decide(broadcast.view()))
    const { averageViewers, peakViewers } = broadcast.summary()
    const metrics = measureFinishedBroadcast(broadcast, LINEUP.performers)
    return { styleId: style.id, averageViewers, peakViewers, metrics }
  } finally {
    broadcast.dispose()
  }
}

async function runStyleShard(shard: number): Promise<StyleRun[]> {
  const plays = PLAY_STYLES.flatMap((style) => STYLE_SEEDS.map((seed) => ({ style, seed })))
  const runs: StyleRun[] = []
  for (const { style, seed } of shardOf(plays, shard)) runs.push(await runStyle(style, seed))
  return runs
}

const COMBO_SEEDS = SEEDS.slice(0, 10)

interface ComboRun {
  name: string
  metrics: BroadcastMetrics
  orderFired: boolean
}

/** 기본 큐시트를 뺀 코너 순서 전부 */
function otherCornerPairs(): [string, string][] {
  const ids = TALK_SHOW_TEMPLATE.cornerPool.map(({ id }) => id)
  return ids
    .flatMap((second) => ids.filter((third) => third !== second).map((third): [string, string] => [second, third]))
    .filter((pair) => pair.join() !== DEFAULT_CUE_SHEET.corners.join())
}

interface Combo extends CueOptions {
  name: string
}

function combos(): Combo[] {
  const byCorners = otherCornerPairs().map((pair) => ({
    name: pair.join(' → '),
    show: stageShow(TALK_SHOW_TEMPLATE, pair),
  }))
  const byOrder = STANDING_ORDERS.map((standingOrder) => ({ name: standingOrder.label, standingOrder }))
  return [...byCorners, ...byOrder]
}

async function runComboShard(shard: number): Promise<ComboRun[]> {
  const plays = combos().flatMap((combo) => COMBO_SEEDS.map((seed) => ({ combo, seed })))
  const runs: ComboRun[] = []
  for (const { combo, seed } of shardOf(plays, shard)) {
    const { metrics, orderFired } = await runNoInput(LINEUP, seed, 'auto', combo)
    runs.push({ name: combo.name, metrics, orderFired })
  }
  return runs
}

const CASTING_SEEDS = SEEDS.slice(0, 5)

interface CastingRun {
  name: string
  metrics: BroadcastMetrics
}

/** 명단에서 간격마다 한 칸씩 밀며 여섯 명을 뽑는다. 간격이 달라 늘 같은 사람끼리 만나지 않는다 */
const CASTING_STRIDES = [1, 2, 4]

function castings(): NamedLineup[] {
  const everyone = [...PEOPLE, ...NEWCOMERS]
  return CASTING_STRIDES.flatMap((stride) =>
    everyone.map((_, start) => {
      const picked = Array.from({ length: 6 }, (_, order) => everyone[(start + order * stride) % everyone.length])
      const [host, panel, guest, challenger, ...bench] = picked
      return {
        name: picked.map(({ shortName }) => shortName).join(', '),
        lineup: { ...LINEUP, ...castLineup({ host, panel, guest, challenger }, bench) },
      }
    }),
  )
}

async function runCastingShard(shard: number): Promise<CastingRun[]> {
  const plays = castings().flatMap((casting) => CASTING_SEEDS.map((seed) => ({ casting, seed })))
  const runs: CastingRun[] = []
  for (const { casting, seed } of shardOf(plays, shard)) {
    runs.push({ name: casting.name, metrics: (await runNoInput(casting.lineup, seed, 'auto')).metrics })
  }
  return runs
}

/** 자식 프로세스: 조각 하나를 돌려 결과를 부모에게 보낸다 */
async function runJob(job: string): Promise<void> {
  const [lineupIndex, mode] = job.split(':')
  if (lineupIndex === 'styles') {
    process.send?.(await runStyleShard(Number(mode)))
    return
  }
  if (lineupIndex === 'combos') {
    process.send?.(await runComboShard(Number(mode)))
    return
  }
  if (lineupIndex === 'castings') {
    process.send?.(await runCastingShard(Number(mode)))
    return
  }
  const { lineup } = LINEUPS[Number(lineupIndex)]
  const runs: BroadcastMetrics[] = []
  for (const seed of SEEDS) runs.push((await runNoInput(lineup, seed, mode as CameraMode)).metrics)
  process.send?.(runs)
}

/** 자식 프로세스 하나로 조각을 돌린다. 결과 없이 끝나거나 실패하면 reject한다 */
function forkJob<Run>(job: string): Promise<Run[]> {
  return new Promise((resolve, reject) => {
    // tsx 로더(execArgv)와 tsconfig(환경 변수)는 fork가 물려준다. 조정값 파일(--tune)도 그대로 넘긴다.
    const child = fork(fileURLToPath(import.meta.url), [...cliArgs, '--job', job], {
      stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
    })
    let runs: Run[] | null = null
    child.on('message', (message) => {
      runs = message as Run[]
    })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0 && runs !== null) resolve(runs)
      else reject(new Error(`sim 조각 ${job}이 결과 없이 끝났습니다(종료 코드 ${code})`))
    })
  })
}

/** 라인업마다 프로세스 하나로 동시에 돌린다. 결과 순서는 LINEUPS 순서다 */
function runLineups(mode: CameraMode): Promise<LineupResult[]> {
  return Promise.all(
    LINEUPS.map(async ({ name }, index) => ({ name, runs: await forkJob<BroadcastMetrics>(`${index}:${mode}`) })),
  )
}

function printLineupTable(title: string, runs: readonly BroadcastMetrics[]): void {
  console.log(`\n== ${title} ==`)
  printSeedTable(runs)
  console.log(
    `평균: 큰 터짐 ${average(runs.map((run) => run.bigBursts)).toFixed(2)}, ` +
      `작은 터짐 ${average(runs.map((run) => run.smallBursts)).toFixed(2)}, ` +
      `줄 ${average(runs.map((run) => run.lineCount)).toFixed(1)}`,
  )
}

/** 로그 공백을 판정해 출력하고, 넘었는지 돌려준다 */
function printRequiredGate(runs: readonly BroadcastMetrics[]): boolean {
  const gate = evaluateGates(runs).find(({ name }) => name === REQUIRED_GATE_NAME)
  if (gate === undefined) throw new Error(`기준이 없습니다: ${REQUIRED_GATE_NAME}`)
  console.log(`${gate.pass ? 'PASS' : 'FAIL'} ${gate.name}: ${gate.detail}`)
  return !gate.pass
}

/** 로그 공백을 판정하고 나머지 기준은 기록으로 출력한다. 로그 공백을 넘었는지 돌려준다 */
function printGates(runs: readonly BroadcastMetrics[]): boolean {
  const failed = printRequiredGate(runs)
  for (const gate of evaluateGates(runs)) {
    if (gate.name === REQUIRED_GATE_NAME) continue
    console.log(`기록 ${gate.name}: ${gate.detail}`)
  }
  return failed
}

/** 기본(자동 PD를 판정, 고정 와이드는 참고) 또는 --fixed(고정 와이드를 판정) */
async function verifyAll(checkedMode: CameraMode): Promise<void> {
  let failed = false
  // 라인업 2개 × 카메라 방식 2개 = 최대 4개 프로세스
  const [checked, reference] = await Promise.all([
    runLineups(checkedMode),
    checkedMode === 'auto' ? runLineups('fixed') : [],
  ])
  for (const { name, runs } of checked) {
    printLineupTable(`${name}, 시드 ${SEEDS.length}개 무입력 ${MODE_LABELS[checkedMode]}`, runs)
    if (printGates(runs)) failed = true
  }
  if (checkedMode === 'auto') {
    console.log('\n#### 참고: 고정 와이드(종료 코드에 영향 없음) ####')
    for (const { name, runs } of reference) {
      printLineupTable(`참고: ${name}, 시드 ${SEEDS.length}개 무입력 고정 와이드`, runs)
      for (const gate of evaluateGates(runs)) {
        console.log(`참고 ${gate.pass ? 'pass' : 'fail'} ${gate.name}: ${gate.detail}`)
      }
    }
  }
  if (failed) reportFailure()
}

function reportFailure(): void {
  console.error(`\n${REQUIRED_GATE_NAME} 기준을 넘은 방송이 있습니다.`)
  process.exitCode = 1
}

/** 플레이 방식끼리 견주는 표. 균형은 기록만 하고 로그 공백만 판정한다 */
async function compareStyles(): Promise<void> {
  const runs = await forkShards<StyleRun>('styles')
  console.log(`\n== 플레이 방식 비교, 기본 라인업, 시드 ${STYLE_SEEDS.length}개 평균(시청자는 천 명) ==`)
  console.log(formatRow(['평균', '최고', '큰 터짐', '작은 터짐', '깊이', '중단', '공백(s)']) + ' | 방식')
  for (const { id, label } of PLAY_STYLES) {
    const played = runs.filter(({ styleId }) => styleId === id)
    const metrics = played.map((run) => run.metrics)
    console.log(
      formatRow([
        average(played.map((run) => run.averageViewers)).toFixed(1),
        average(played.map((run) => run.peakViewers)).toFixed(1),
        average(metrics.map((run) => run.bigBursts)).toFixed(1),
        average(metrics.map((run) => run.smallBursts)).toFixed(1),
        average(metrics.map((run) => run.maxChainDepth)).toFixed(1),
        `${metrics.filter((run) => run.halted).length}/${metrics.length}`,
        Math.max(...metrics.map((run) => run.maxGapRealSeconds)).toFixed(2),
      ]) + ` | ${label}`,
    )
  }
  if (printRequiredGate(runs.map((run) => run.metrics))) reportFailure()
}

/** 코너 조합과 조건부 지시마다 고장이 없는지 본다. 터짐과 중단은 기록만 한다 */
async function verifyCombos(): Promise<void> {
  const runs = await forkShards<ComboRun>('combos')
  console.log(`\n== 코너 조합과 조건부 지시, 기본 라인업, 시드 ${COMBO_SEEDS.length}개 무입력 자동 PD ==`)
  console.log(formatRow(['중단', '공백(s)', '큰 터짐', '발동']) + ' | 조합')
  const silentOrders: string[] = []
  for (const { name, standingOrder } of combos()) {
    const played = runs.filter((run) => run.name === name)
    const metrics = played.map((run) => run.metrics)
    const firedCount = played.filter((run) => run.orderFired).length
    if (standingOrder !== undefined && firedCount === 0) silentOrders.push(name)
    console.log(
      formatRow([
        `${metrics.filter((run) => run.halted).length}/${metrics.length}`,
        Math.max(...metrics.map((run) => run.maxGapRealSeconds)).toFixed(2),
        average(metrics.map((run) => run.bigBursts)).toFixed(1),
        standingOrder === undefined ? '-' : `${firedCount}/${played.length}`,
      ]) + ` | ${name}`,
    )
  }
  if (printRequiredGate(runs.map((run) => run.metrics))) reportFailure()
  for (const name of silentOrders) {
    console.error(`한 번도 발동하지 않은 조건부 지시: ${name}`)
    process.exitCode = 1
  }
}

/** 누구를 어디에 앉혀도 고장이 없는지 본다. 재미와 균형은 판정하지 않는다 */
async function verifyCastings(): Promise<void> {
  const runs = await forkShards<CastingRun>('castings')
  console.log(`\n== 자리 배치, 시드 ${CASTING_SEEDS.length}개 무입력 자동 PD ==`)
  console.log(formatRow(['중단', '공백(s)', '큰 터짐', '깊이', '줄']) + ' | MC, 패널, 게스트, 도전자, 대기, 대기')
  for (const { name } of castings()) {
    const metrics = runs.filter((run) => run.name === name).map((run) => run.metrics)
    console.log(
      formatRow([
        `${metrics.filter((run) => run.halted).length}/${metrics.length}`,
        Math.max(...metrics.map((run) => run.maxGapRealSeconds)).toFixed(2),
        average(metrics.map((run) => run.bigBursts)).toFixed(1),
        average(metrics.map((run) => run.maxChainDepth)).toFixed(1),
        average(metrics.map((run) => run.lineCount)).toFixed(0),
      ]) + ` | ${name}`,
    )
  }
  if (printRequiredGate(runs.map((run) => run.metrics))) reportFailure()
}

function formatLogLine(line: LogLine): string {
  const repeat = line.repeat > 1 ? ` ×${line.repeat}` : ''
  const indent = '  '.repeat(Math.max(0, line.depth - 1))
  return `${formatShowClock(line.step, TALK_SHOW)} [${line.kind.padEnd(8)}] ${indent}${line.text}${repeat}`
}

async function printLog(seed: number, june: boolean, mode: CameraMode): Promise<void> {
  const { name, lineup } = june ? LINEUPS[1] : LINEUPS[0]
  const { metrics, lines } = await runNoInput(lineup, seed, mode)
  console.log(`== ${name}, 시드 ${seed} 무입력 ${MODE_LABELS[mode]} 전체 로그 (${lines.length}줄) ==`)
  for (const line of lines) console.log(formatLogLine(line))
  console.log(JSON.stringify(metrics))
}

function parseLogArgs(args: readonly string[]): { seed: number; june: boolean } | null {
  const index = args.indexOf('--log')
  if (index < 0) return null
  const seed = Number(args[index + 1])
  if (!Number.isInteger(seed)) throw new Error('--log 다음에 정수 시드가 필요합니다')
  // june은 위치와 상관없이 인자 어디에 있어도 준 라인업이다(예: --fixed --log 3 june, --log 3 --fixed june)
  return { seed, june: args.includes('june') }
}

const cameraMode: CameraMode = cliArgs.includes('--fixed') ? 'fixed' : 'auto'
const logArgs = parseLogArgs(cliArgs)
const jobIndex = cliArgs.indexOf('--job')
if (jobIndex >= 0) await runJob(cliArgs[jobIndex + 1])
else if (logArgs) await printLog(logArgs.seed, logArgs.june, cameraMode)
else if (cliArgs.includes('--styles')) await compareStyles()
else if (cliArgs.includes('--combos')) await verifyCombos()
else if (cliArgs.includes('--castings')) await verifyCastings()
else await verifyAll(cameraMode)
