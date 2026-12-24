/**
 * 코너 대본 진행기(큐시트 spec 4절). 방송의 스텝 보고를 읽기만 하고 지금 보일 자막을 정한다.
 * 난수도 방송과 따로 쓰므로 방송 결과에 영향을 줄 수 없다.
 */
import {
  SCRIPT_CUT_COOLDOWN_SECONDS,
  SCRIPT_CUT_SECONDS,
  SCRIPT_LINE_SECONDS,
  SCRIPT_RECOVER_SECONDS,
  SCRIPT_RESUME_SECONDS,
  SCRIPT_RNG_SALT,
  SCRIPT_STALL_SECONDS,
  STEP_SECONDS,
} from '@/content/balance'
import type { OwnLine, PerformerDef, PersonLines, ScriptLine, Seat, ShowDef } from '@/content/types'
import { createRng, forkSeed, nextInt, type RngState } from '@/kit/rng'
import type { StepReport } from '@/sim/engineTypes'
import type { PhenomenonEvent } from '@/sim/phenomena'
import { fillScriptText, textInStyle } from './scriptText'

export type CaptionKind = 'script' | 'cut' | 'recover' | 'resume' | 'stall' | 'system'

export interface Caption {
  kind: CaptionKind
  speakerId: string | null
  text: string
}

/** 진행 상태. done은 대본이 끝나 자막이 없는 상태다 */
type Mode = 'script' | 'cut' | 'recover' | 'resume' | 'stall' | 'done'

type IncidentKind = keyof PersonLines['recover']
type Incident = PhenomenonEvent & { kind: IncidentKind }

const HOST: Seat = 'host'
/** 이 강도부터 수습 뒤에 복귀 줄을 붙인다 */
const RESUME_MIN_INTENSITY = 2
/** 재끊김 금지 중에도 대본을 끊는 강도 */
const ALWAYS_CUT_INTENSITY = 3
/** 진행자가 버벅이기 시작하는 정적 단계 */
const STALL_SILENCE_LEVEL = 2

const MODE_SECONDS: Record<Exclude<Mode, 'done'>, number> = {
  script: SCRIPT_LINE_SECONDS,
  cut: SCRIPT_CUT_SECONDS,
  recover: SCRIPT_RECOVER_SECONDS,
  resume: SCRIPT_RESUME_SECONDS,
  stall: SCRIPT_STALL_SECONDS,
}

const toSteps = (seconds: number) => Math.round(seconds / STEP_SECONDS)

/** 줄의 앞 절반(올림)만 남기고 끊는다 */
function cutShort(text: string): string {
  const letters = [...text]
  return `${letters.slice(0, Math.ceil(letters.length / 2)).join('').trimEnd()}—`
}

export class ScriptRunner {
  private readonly show: ShowDef
  private readonly performers: readonly PerformerDef[]
  private rng: RngState
  /** 코너마다 시드로 고른 대본 */
  private readonly scripts: ScriptLine[][]
  private cornerIndex = -1
  /** 다음에 읽을 줄 */
  private nextLine = 0
  private mode: Mode = 'done'
  private current: Caption | null = null
  /** 지금 상태로 지낸 스텝 수 */
  private elapsedSteps = 0
  /** 방송이 진행된 보고 수(광고 중에는 멈춘다) */
  private clock = 0
  private cutLockedUntil = 0
  private lastEventId = -1
  /** 지금 수습하는 사고 */
  private incident: Incident | null = null
  private seatIds: StepReport['seatIds'] = {}
  /** 사람마다 이번 방송에서 이미 한 자기 대사 */
  private readonly saidLines = new Set<string>()
  /** 진행자가 버벅일 만큼 정적이 이어지는 중인가 */
  private quiet = false

  constructor({ show, performers, seed }: { show: ShowDef; performers: readonly PerformerDef[]; seed: number }) {
    this.show = show
    this.performers = performers
    this.rng = createRng(forkSeed(seed, SCRIPT_RNG_SALT))
    this.scripts = show.corners.map(({ scripts }) => (scripts.length === 0 ? [] : this.pick(scripts)))
  }

  caption(): Caption | null {
    return this.current === null ? null : { ...this.current }
  }

  /** 방송이 한 스텝 돌 때마다 부른다. 광고 중이거나 끝난 방송의 보고는 무시한다. */
  advance(report: StepReport): void {
    if (report.phase !== 'live') return
    this.seatIds = report.seatIds
    this.clock += 1
    this.elapsedSteps += 1
    this.quiet = report.silenceLevel >= STALL_SILENCE_LEVEL
    const incident = this.takeNewIncident(report)

    if (report.cornerIndex !== this.cornerIndex) {
      this.cornerIndex = report.cornerIndex
      this.nextLine = 0
      this.continueScript()
    }
    if (incident !== null && this.canCut(incident)) {
      this.interrupt(incident)
      return
    }
    this.followSilence()
    if (this.mode !== 'done' && this.elapsedSteps >= toSteps(MODE_SECONDS[this.mode])) this.finishMode()
  }

  // ── 상태 전환 ─────────────────────────────────────────

  private canCut(incident: Incident): boolean {
    return incident.intensity >= ALWAYS_CUT_INTENSITY || this.clock >= this.cutLockedUntil
  }

  private interrupt(incident: Incident): void {
    this.incident = incident
    this.cutLockedUntil = this.clock + toSteps(SCRIPT_CUT_COOLDOWN_SECONDS)
    if (this.mode === 'script' && this.current !== null) {
      this.enter('cut', { ...this.current, kind: 'cut', text: cutShort(this.current.text) })
    } else {
      this.recover()
    }
  }

  /** 정적이 길어지면 버벅이고, 풀리면 대본으로 돌아간다. 수습 중에는 수습을 마저 한다. */
  private followSilence(): void {
    if (this.quiet && (this.mode === 'script' || this.mode === 'done')) this.stall()
    else if (!this.quiet && this.mode === 'stall') this.showNextLine()
  }

  private finishMode(): void {
    switch (this.mode) {
      case 'cut':
        this.recover()
        return
      case 'recover':
        if (this.incident !== null && this.incident.intensity >= RESUME_MIN_INTENSITY) {
          this.enter('resume', this.hostSays('resume', ({ resume }) => resume))
          return
        }
        this.continueScript()
        return
      case 'stall':
        this.stall()
        return
      default:
        this.continueScript()
    }
  }

  /** 대본을 이어 간다. 정적이 이어지는 중이면 줄을 쓰지 않고 버벅인다. */
  private continueScript(): void {
    if (this.quiet) this.stall()
    else this.showNextLine()
  }

  private recover(): void {
    if (this.incident === null) throw new Error('수습할 사고가 없습니다.')
    const { kind, sourceId } = this.incident
    const isOwnFault = sourceId === this.speakerOf(HOST)?.id
    this.enter('recover', this.hostSays('recover', ({ recover, recoverSelf }) => (isOwnFault ? recoverSelf : recover[kind])))
  }

  private stall(): void {
    this.enter('stall', this.hostSays('stall', ({ stall }) => stall))
  }

  /** 말할 수 있는 다음 줄을 보인다. 남은 줄이 없으면 자막을 비운다. */
  private showNextLine(): void {
    const script = this.scripts[this.cornerIndex] ?? []
    while (this.nextLine < script.length) {
      const caption = this.captionOf(script[this.nextLine])
      this.nextLine += 1
      if (caption !== null) {
        this.enter('script', caption)
        return
      }
    }
    this.enter('done', null)
  }

  private enter(mode: Mode, caption: Caption | null): void {
    this.mode = mode
    this.current = caption
    this.elapsedSteps = 0
  }

  // ── 말하는 사람과 문구 ─────────────────────────────────

  /** 말할 사람이나 문장 속 인물이 없으면 null. 진행자의 줄은 자리를 비웠다는 안내로 바뀐다. */
  private captionOf(line: ScriptLine): Caption | null {
    const speaker = this.speakerOf(line.by)
    if (speaker === null) return line.by === HOST ? this.hostGone() : null
    const text =
      'own' in line
        ? this.ownLine(speaker, line)
        : fillScriptText(textInStyle(line, speaker.lines?.speech ?? 'polite'), (seat) => this.speakerOf(seat)?.shortName ?? null)
    return text === null ? null : { kind: 'script', speakerId: speaker.id, text }
  }

  /** 그 사람이 이 코너에서 할 자기 말. 다 했으면 null */
  private ownLine({ id, lines }: PerformerDef, { own, about }: OwnLine): string | null {
    const corner = lines?.corners[this.show.corners[this.cornerIndex].id]
    if (corner === undefined) return null
    if (own === 'open') return corner.open
    const situational = about === undefined ? [] : (corner.about?.[about] ?? [])
    const fresh = [...corner.say, ...situational].filter((text) => !this.saidLines.has(`${id}:${text}`))
    if (fresh.length === 0) return null
    const text = this.pick(fresh)
    this.saidLines.add(`${id}:${text}`)
    return text
  }

  /** 진행자가 자기 멘트 중 하나를 한다. 말이 없는 진행자면 자막도 없다. */
  private hostSays(kind: CaptionKind, choose: (lines: PersonLines) => readonly string[]): Caption | null {
    const host = this.speakerOf(HOST)
    if (host === null) return this.hostGone()
    if (host.lines === undefined) return null
    const lines = choose(host.lines)
    // 바로 앞과 같은 멘트는 되도록 피한다
    const fresh = lines.filter((line) => line !== this.current?.text)
    return { kind, speakerId: host.id, text: this.pick(fresh.length > 0 ? fresh : lines) }
  }

  private hostGone(): Caption {
    return { kind: 'system', speakerId: null, text: this.show.hostGone }
  }

  private speakerOf(seat: Seat): PerformerDef | null {
    const id = this.seatIds[seat]
    return this.performers.find((performer) => performer.id === id) ?? null
  }

  private pick<Item>(items: readonly Item[]): Item {
    const [index, next] = nextInt(this.rng, 0, items.length - 1)
    this.rng = next
    return items[index]
  }

  /** 처음 보는 사고(강도 1 이상) 중 가장 강한 것. 같으면 먼저 난 것이다. */
  private takeNewIncident({ events, cornerEventIds }: StepReport): Incident | null {
    let strongest: Incident | null = null
    for (const event of events) {
      if (event.id <= this.lastEventId) continue
      this.lastEventId = event.id
      if (!isIncident(event) || cornerEventIds.includes(event.id)) continue
      if (strongest === null || event.intensity > strongest.intensity) strongest = event
    }
    return strongest
  }
}

function isIncident(event: PhenomenonEvent): event is Incident {
  return event.intensity >= 1 && event.kind !== 'gaze' && event.kind !== 'silence'
}
