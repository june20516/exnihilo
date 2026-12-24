import { afterEach, describe, expect, it } from 'vitest'
import { STEP_SECONDS, STUDIO_DEPTH, STUDIO_HEIGHT, STUDIO_WIDTH } from './balance'
import { inFrame } from '@/sim/broadcast'
import { STANDING_Y } from '@/sim/cast'
import { Broadcast } from '@/sim/engine'
import { initPhysics, PhysicsWorld } from '@/sim/physics'
import { type FloorPoint, floorDistance, yawBetween } from '@/sim/vec'
import type { Reason } from '@/sim/emotion'
import { burstLine, habitLine, stageLine } from '@/sim/narration'
import type { PhenomenonEvent } from '@/sim/phenomena'
import { COMMON_EMOTIONS, SEATS } from './types'
import { COMMON_HABITS } from './commonMind'
import { stageShow } from './cueSheet'
import { LINEUP } from './lineup'
import { PEOPLE } from './people'
import { castLineup } from './seats'
import { actionOnly } from '@/test-support/fixtureEffect'
import { TALK_SHOW, TALK_SHOW_TEMPLATE } from './talkShow'
import type { ActionDef, PerformerDef, PersonLines, PhenomenonKind, Trigger } from './types'
import { sharedTexts } from '@/script/scriptText'
import { validateShow } from './validate'

const BASIC_PHENOMENA: readonly PhenomenonKind[] = [
  'gaze',
  'noise',
  'impact',
  'laughter',
  'anger',
  'darkness',
  'exposure',
  'silence',
]

const allTexts = ({ corners, recover, recoverSelf, resume, stall }: PersonLines): string[] => [
  ...Object.values(corners).flatMap(({ open, say, about = {} }) => [open, ...say, ...Object.values(about).flat()]),
  ...Object.values(recover).flat(),
  ...recoverSelf,
  ...resume,
  ...stall,
]

const allPerformers = [...LINEUP.performers, ...LINEUP.bench]

const performerById = (id: string): PerformerDef => {
  const found = allPerformers.find((performer) => performer.id === id)
  if (found === undefined) throw new Error(`출연자가 없습니다: ${id}`)
  return found
}

const opened: Broadcast[] = []
afterEach(() => {
  for (const broadcast of opened.splice(0)) broadcast.dispose()
})

/** 반응·지시·장비 파손에 쓰인 현상 종류 전부 */
function usedPhenomena(): string[] {
  const kinds: string[] = []
  const fromAction = (action: ActionDef) => {
    for (const emit of action.emits) kinds.push(emit.kind)
  }
  const fromTrigger = (trigger: Trigger) => {
    kinds.push(trigger.kind)
  }
  for (const performer of allPerformers) {
    for (const reaction of performer.reactions) {
      fromTrigger(reaction.trigger)
      fromAction(reaction.action)
    }
    for (const directive of performer.directives) {
      if (directive.effect.kind !== 'release') fromAction(directive.effect.action)
    }
  }
  for (const member of LINEUP.staff) {
    for (const reaction of member.reactions) {
      fromTrigger(reaction.trigger)
      fromAction(reaction.action)
    }
  }
  for (const piece of LINEUP.equipment) {
    for (const emit of piece.onBreak) kinds.push(emit.kind)
  }
  return kinds
}

/** 섭외할 수 있는 사람과 그림을 기다리는 새 출연자 */
const EVERYONE = PEOPLE

describe('토크쇼 콘텐츠', () => {
  it('validateShow를 통과한다', () => {
    expect(validateShow(TALK_SHOW, allPerformers, LINEUP.staff, LINEUP.equipment)).toEqual([])
  })

  it('기본 라인업과 벤치 출연자 색은 spec 값', () => {
    const colorsById = Object.fromEntries(allPerformers.map((performer) => [performer.id, performer.color]))
    expect(colorsById).toEqual({
      rex: '#EF4444',
      priya: '#A855F7',
      okafor: '#14B8A6',
      mo: '#F97316',
      june: '#22C55E',
    })
  })

  it('모든 버릇에 이모트가 있고 검사를 통과한다', () => {
    expect(validateShow(TALK_SHOW, allPerformers, LINEUP.staff, LINEUP.equipment).filter((e) => e.includes('이모트'))).toEqual([])
  })

  it('지시 expect에 ▲ 또는 ▼가 있으면 오류(감정 변화는 칩으로만 보인다)', () => {
    const directives: { id: string; expect: string }[] = [
      ...allPerformers.flatMap((performer) => performer.directives),
      ...LINEUP.staff.flatMap((member) => member.directives),
    ]
    expect(directives.length).toBeGreaterThan(0)
    for (const directive of directives) expect(directive.expect, directive.id).not.toMatch(/[▲▼]/)
  })

  it('오카포 진정하세요의 expect는 "자리에서 숨을 고른다"', () => {
    const okafor = allPerformers.find((performer) => performer.id === 'okafor')
    expect(okafor?.directives.find((directive) => directive.id === 'calmDown')?.expect).toBe('자리에서 숨을 고른다')
  })

  it('지시의 종류와 감정은 spec 2.2 표와 같다', () => {
    const effects = allPerformers.flatMap((performer) =>
      performer.directives.map(({ id, effect }) => [
        performer.id,
        id,
        effect.kind,
        effect.kind === 'goad' ? effect.target.tag : 'self',
        effect.emotion,
      ]),
    )
    expect(effects.sort()).toEqual(
      [
        ['rex', 'pressGuest', 'goad', 'guest', 'irritation'],
        ['rex', 'stepUp', 'soothe', 'self', 'attention'],
        ['priya', 'cutHost', 'goad', 'host', 'irritation'],
        ['priya', 'laughBig', 'release', 'self', 'excitement'],
        ['okafor', 'confrontPanel', 'goad', 'panel', 'irritation'],
        ['okafor', 'rebut', 'release', 'self', 'irritation'],
        ['okafor', 'calmDown', 'soothe', 'self', 'irritation'],
        ['mo', 'approachHost', 'goad', 'host', 'anxiety'],
        ['mo', 'flex', 'release', 'self', 'excitement'],
        ['june', 'stepUp', 'goad', 'panel', 'excitement'],
        ['june', 'story', 'release', 'self', 'chatter'],
      ].sort(),
    )
  })

  it('부추기는 행동은 강도 1 이하다', () => {
    for (const { id, effect } of allPerformers.flatMap((performer) => performer.directives)) {
      if (effect.kind !== 'goad') continue
      for (const emit of effect.action.emits) expect(emit.intensity, id).toBe(1)
    }
  })

  it('모든 출연자와 스태프가 지시를 2개 이상 가진다', () => {
    for (const performer of allPerformers) {
      expect(performer.directives.length, performer.id).toBeGreaterThanOrEqual(2)
    }
    for (const member of LINEUP.staff) {
      expect(member.directives.length, member.id).toBeGreaterThanOrEqual(2)
    }
  })

  it('모든 반응과 행동은 spec의 기본 현상 8개만 쓴다', () => {
    const used = usedPhenomena()
    expect(used.length).toBeGreaterThan(0)
    for (const kind of used) expect(BASIC_PHENOMENA).toContain(kind)
  })

  it('무대 출연자는 home spot 수와 같고, 코너 시작 태그마다 그 태그의 무대 출연자가 있다', () => {
    expect(LINEUP.performers).toHaveLength(TALK_SHOW.homeSpots.length)
    const stageTags = new Set(LINEUP.performers.flatMap((performer) => performer.tags))
    for (const { id, start } of TALK_SHOW.corners) {
      if (start.by === 'performer') expect(stageTags, id).toContain(start.tag)
    }
  })

  it('어떤 코너 둘을 골라도 콘텐츠 검증을 통과하고, 여는 출연자가 무대에 있다', () => {
    const pool = TALK_SHOW_TEMPLATE.cornerPool
    expect(pool.map(({ id }) => id)).toEqual(['guestTalk', 'armWrestling', 'expose', 'improv', 'audienceStory'])
    const stageTags = new Set(LINEUP.performers.flatMap((performer) => performer.tags))
    for (const { id, start } of pool) {
      if (start.by === 'performer') expect(stageTags, id).toContain(start.tag)
    }
    for (const second of pool) {
      for (const third of pool.filter((corner) => corner !== second)) {
        const show = stageShow(TALK_SHOW_TEMPLATE, [second.id, third.id])
        expect(validateShow(show, allPerformers, LINEUP.staff, LINEUP.equipment)).toEqual([])
      }
    }
  })

  describe('코너 대본', () => {
    const corners = [TALK_SHOW_TEMPLATE.opening, ...TALK_SHOW_TEMPLATE.cornerPool]
    const scriptLines = corners.flatMap(({ scripts }) => scripts.flat())

    it('코너마다 대본 2벌, 벌마다 10~12줄이고 첫 줄은 MC가 자기 말로 연다', () => {
      for (const { id, scripts } of corners) {
        expect(scripts, id).toHaveLength(2)
        for (const script of scripts) {
          expect(script.length, id).toBeGreaterThanOrEqual(10)
          expect(script.length, id).toBeLessThanOrEqual(12)
          expect(script[0], id).toEqual({ by: 'host', own: 'open' })
          expect(new Set(script.map(({ by }) => by).filter((by) => by !== 'host')).size, id).toBeGreaterThanOrEqual(2)
        }
      }
    })

    it('한 대본에서 한 자리에 자기 말 칸이 대사 수보다 많지 않다', () => {
      for (const { id, scripts } of corners) {
        for (const script of scripts) {
          for (const seat of SEATS) {
            const says = script.filter((line) => line.by === seat && 'own' in line && line.own === 'say')
            expect(says.length, `${id} ${seat}`).toBeLessThanOrEqual(3)
          }
        }
      }
    })

    it('대본마다 상황이 다른 코너는 자기 말 칸에 그 상황을 적는다', () => {
      const topicsOf = (id: string) =>
        corners
          .find((corner) => corner.id === id)
          ?.scripts.map((script) => [
            ...new Set(script.flatMap((line) => ('own' in line && line.own === 'say' ? [line.about] : []))),
          ])
      expect(topicsOf('improv')).toEqual([['hospital'], ['elevator']])
      expect(topicsOf('audienceStory')).toEqual([['plant'], ['badJokes']])
    })

    it('상황이 적힌 대본에서 누가 어느 자리에 앉아도 모든 칸을 채울 말이 있다', () => {
      for (const { id, scripts } of corners) {
        for (const script of scripts) {
          for (const seat of SEATS) {
            const says = script.flatMap((line) => (line.by === seat && 'own' in line && line.own === 'say' ? [line] : []))
            for (const { name, lines } of EVERYONE) {
              const corner = lines?.corners[id]
              const about = says[0]?.about
              const usable = [...(corner?.say ?? []), ...(about === undefined ? [] : (corner?.about?.[about] ?? []))]
              expect(usable.length, `${name} ${id} ${about} ${seat}`).toBeGreaterThanOrEqual(says.length)
            }
          }
        }
      }
    })

    it('공통 줄은 말투마다 있고, 누가 읽어도 같은 사연만 하나로 쓴다', () => {
      const plain = scriptLines.flatMap((line) => ('text' in line && line.styles === undefined ? [line.text] : []))
      for (const text of plain) expect(text).toMatch(/^".*"$/)
    })

    it('공통 줄은 특정인에게만 맞는 말을 쓰지 않는다', () => {
      for (const line of scriptLines) {
        if (!('text' in line)) continue
        for (const text of sharedTexts(line)) expect(text).not.toMatch(/박사님|선수|할머니/)
      }
    })

    it('같은 줄이 두 번 나오지 않는다', () => {
      const shared = scriptLines.flatMap((line) => ('text' in line ? sharedTexts(line) : []))
      const own = EVERYONE.flatMap(({ lines }) => (lines === undefined ? [] : allTexts(lines)))
      const texts = [...shared, ...own]
      expect(texts.filter((text, index) => texts.indexOf(text) !== index)).toEqual([])
    })
  })

  describe.each(EVERYONE.map((person) => [person.name, person] as const))('%s의 대사', (_name, { lines }) => {
    it('코너마다 여는 말 하나와 할 말 셋(상황이 나뉘면 상황마다 셋 이상), 수습과 버벅임을 정한 수만큼 갖는다', () => {
      if (lines === undefined) throw new Error('대사가 없습니다')
      const cornerIds = [TALK_SHOW_TEMPLATE.opening, ...TALK_SHOW_TEMPLATE.cornerPool].map(({ id }) => id)
      expect(Object.keys(lines.corners).sort()).toEqual([...cornerIds].sort())
      for (const [id, { say, about = {} }] of Object.entries(lines.corners)) {
        const situations = Object.values(about)
        if (situations.length === 0) expect(say, id).toHaveLength(3)
        for (const texts of situations) expect(say.length + texts.length, id).toBeGreaterThanOrEqual(3)
      }
      for (const [kind, texts] of Object.entries(lines.recover)) expect(texts.length, kind).toBeGreaterThanOrEqual(2)
      expect(lines.recoverSelf.length).toBeGreaterThanOrEqual(2)
      expect(lines.resume.length).toBeGreaterThanOrEqual(2)
      expect(lines.stall.length).toBeGreaterThanOrEqual(3)
    })
  })

  it('누구를 어느 자리에 앉혀도 콘텐츠 검증을 통과한다', () => {
    // 한 칸씩 돌려 앉히면 모두가 모든 자리에 한 번씩 앉는다
    for (let turn = 0; turn < EVERYONE.length; turn++) {
      const [host, panel, guest, challenger, ...bench] = EVERYONE.map((_, index) => EVERYONE[(index + turn) % EVERYONE.length])
      const { performers, bench: waiting } = castLineup({ host, panel, guest, challenger }, bench)
      expect(validateShow(TALK_SHOW, [...performers, ...waiting], LINEUP.staff, LINEUP.equipment)).toEqual([])
    }
  })

  it('스태프의 기준 방향 지시 설명은 성향 문구처럼 기준 방향(추적 중이면 대상)으로 쓴다', () => {
    for (const member of LINEUP.staff) {
      for (const directive of member.directives.filter((entry) => entry.aim === 'default')) {
        expect(directive.expect).toContain('기준 방향(추적 중이면 대상)')
      }
      expect(member.tendency).toContain('기준 방향')
    }
  })

  it('출연자 이름은 한글 전체 표기와 짧은 이름을 가진다', () => {
    const hangul = /[가-힣]/
    for (const performer of allPerformers) {
      expect(performer.name).toMatch(hangul)
      expect(performer.shortName).toMatch(hangul)
      expect(performer.name.length).toBeGreaterThan(performer.shortName.length)
    }
  })

  describe('카메라 배치(Ruling 15)', () => {
    const camera = (id: string) => {
      const found = TALK_SHOW.cameras.find((candidate) => candidate.id === id)
      if (found === undefined) throw new Error(`카메라가 없습니다: ${id}`)
      return found
    }
    const standing = (spot: FloorPoint) => ({ x: spot.x, y: STANDING_Y, z: spot.z })
    const frames = (id: string, spot: FloorPoint) =>
      inFrame(camera(id), camera(id).defaultAngle, standing(spot))
    const zone = TALK_SHOW.audienceZone
    const audienceCenter: FloorPoint = {
      x: (zone.minX + zone.maxX) / 2,
      z: (zone.minZ + zone.maxZ) / 2,
    }
    const homeSpots = TALK_SHOW.homeSpots

    it('카메라는 스튜디오(16×9×10) 안에 있다', () => {
      for (const { position } of TALK_SHOW.cameras) {
        expect(position.x).toBeGreaterThanOrEqual(0)
        expect(position.x).toBeLessThanOrEqual(STUDIO_WIDTH)
        expect(position.y).toBeGreaterThanOrEqual(0)
        expect(position.y).toBeLessThanOrEqual(STUDIO_HEIGHT)
        expect(position.z).toBeGreaterThanOrEqual(0)
        expect(position.z).toBeLessThanOrEqual(STUDIO_DEPTH)
      }
    })

    it('카메라는 모두 스튜디오 앞쪽(z ≥ 8)이나 옆에 있어 쿼터뷰에서 무대를 가리지 않는다', () => {
      // 옆: 옆벽에서 1m 안. 가장 가까운 home spot(x 4.5, 12.5)에서 왼쪽은 3.5m, 오른쪽은 2.5m 이상
      // 떨어져 쿼터뷰 화면 좌우 끝에 그려지므로 무대 위에 겹치지 않는다(앞쪽 기준 z ≥ 8도 무대 줄
      // z 4에서 4m 앞이다).
      const SIDE_MARGIN = 1
      for (const { id, position } of TALK_SHOW.cameras) {
        const front = position.z >= 8
        const side = position.x <= SIDE_MARGIN || position.x >= STUDIO_WIDTH - SIDE_MARGIN
        expect(front || side, id).toBe(true)
      }
    })

    it('와이드는 home spot 전부를 잡고 관객석 중앙은 잡지 않는다', () => {
      for (const spot of homeSpots) expect(frames('wide', spot), `x ${spot.x}`).toBe(true)
      expect(frames('wide', audienceCenter)).toBe(false)
    })

    it('와이드·클로즈업은 무대 배경, 관객석 카메라는 관객석 배경을 쓴다', () => {
      expect(camera('wide').backdrop).toBe('stage')
      expect(camera('close').backdrop).toBe('stage')
      expect(camera('audienceCam').backdrop).toBe('audience')
    })

    it('클로즈업은 추적 카메라이고 화각 24°, 기본 방향으로 첫 home spot을 잡는다', () => {
      expect(camera('close')).toMatchObject({ tracking: true, fovDegrees: 24, shotIntensity: 2 })
      expect(frames('close', homeSpots[0])).toBe(true)
    })

    it('클로즈업은 home spot 4곳과 대기석 모두에 닿는다(그 자리를 대상으로 추적했을 때 inFrame)', () => {
      const close = camera('close')
      for (const spot of [...homeSpots, TALK_SHOW.benchSpot]) {
        const target = standing(spot)
        const trackedYaw = yawBetween(close.position, target)
        expect(inFrame(close, trackedYaw, target), `x ${spot.x}, z ${spot.z}`).toBe(true)
      }
    })

    it('관객석 카메라는 관객석 중앙을 잡고 home spot은 하나도 잡지 않는다', () => {
      expect(frames('audienceCam', audienceCenter)).toBe(true)
      for (const spot of homeSpots) expect(frames('audienceCam', spot), `x ${spot.x}`).toBe(false)
    })

    it('세트 벽과 조명은 와이드와 home spot 사이를 가리지 않는다', async () => {
      await initPhysics()
      const world = new PhysicsWorld()
      try {
        for (const piece of LINEUP.equipment) world.addEquipment(piece)
        world.step()
        for (const spot of homeSpots) {
          expect(world.lineOfSight(camera('wide').position, standing(spot)), `x ${spot.x}`).toBe(
            true,
          )
        }
      } finally {
        world.dispose()
      }
    })

    it('조명의 어둠 원은 home spot 2곳 이상을 덮는다', () => {
      const light = LINEUP.equipment.find((piece) => piece.kind === 'hangingLight')
      const darkness = light?.darknessZone
      if (darkness === undefined) throw new Error('어둠 구역이 있는 조명이 없습니다.')
      const covered = homeSpots.filter((spot) => floorDistance(spot, darkness) <= darkness.radius)
      expect(covered.length).toBeGreaterThanOrEqual(2)
    })
  })
})

describe('라인업 감정·버릇·반사 반응 옮기기', () => {
  const mindOf = (id: string) => {
    const { mind } = performerById(id)
    if (mind === undefined) throw new Error(`mind가 없습니다: ${id}`)
    return mind
  }
  const commonHabitIds = new Set(COMMON_HABITS.map((habit) => habit.id))
  const personalHabits = (id: string) =>
    mindOf(id).habits.filter((habit) => !commonHabitIds.has(habit.id))

  it('라인업 출연자 5명이 모두 mind를 갖고 공용 감정 4개를 가진다', () => {
    expect(allPerformers).toHaveLength(5)
    for (const performer of allPerformers) {
      const ids = performer.mind?.emotions.map((emotion) => emotion.id) ?? []
      for (const common of COMMON_EMOTIONS) expect(ids, performer.id).toContain(common)
    }
  })

  it('개인 감정은 렉스 attention, 준 chatter뿐이다', () => {
    const personal = (id: string) =>
      mindOf(id)
        .emotions.map((emotion) => emotion.id)
        .filter((emotionId) => !(COMMON_EMOTIONS as readonly string[]).includes(emotionId))
    expect(personal('rex')).toEqual(['attention'])
    expect(personal('june')).toEqual(['chatter'])
    for (const id of ['priya', 'okafor', 'mo']) expect(personal(id), id).toEqual([])
  })

  it('living spec 3.7 표대로 반사 반응이 남고 옮겨졌다', () => {
    const triggers = (id: string) =>
      performerById(id).reactions.map((reaction) => JSON.stringify(reaction.trigger))
    const t = (trigger: Trigger) => JSON.stringify(trigger)
    expect(triggers('rex')).toEqual([])
    expect(triggers('priya')).toEqual([
      t({ kind: 'laughter', min: 1, scope: 'perceived' }),
      t({ kind: 'noise', min: 3, scope: 'perceived' }),
    ])
    expect(triggers('okafor')).toEqual([])
    expect(triggers('mo')).toEqual([
      t({ kind: 'impact', min: 1, scope: 'targetsSelf' }),
    ])
    expect(triggers('june')).toEqual([t({ kind: 'noise', min: 3, scope: 'perceived' })])
  })

  it('공용 감정의 터짐 문장은 출연자마다 달라 로그만으로 누군지 구별된다', () => {
    for (const emotion of COMMON_EMOTIONS) {
      for (const size of ['small', 'big'] as const) {
        const lines = allPerformers.map((performer) => {
          const burst = performer.mind?.bursts[emotion]?.[size]
          if (burst === undefined) throw new Error(`${performer.id} ${emotion} ${size} 터짐 없음`)
          return burst.line
        })
        expect(new Set(lines).size, `${emotion} ${size}`).toBe(lines.length)
      }
    }
  })

  it('출연자마다 응답이 아닌 대표 버릇이 3~5개, 응답 버릇이 1개 있다', () => {
    for (const performer of allPerformers) {
      const habits = personalHabits(performer.id)
      const plain = habits.filter((habit) => habit.respondsTo === undefined)
      const responses = habits.filter((habit) => habit.respondsTo !== undefined)
      expect(plain.length, performer.id).toBeGreaterThanOrEqual(3)
      expect(plain.length, performer.id).toBeLessThanOrEqual(5)
      expect(responses, performer.id).toHaveLength(1)
      for (const habit of habits) expect(habit.weight, habit.id).toBeGreaterThanOrEqual(2)
    }
    for (const habit of COMMON_HABITS) expect(habit.weight, habit.id).toBe(1)
  })

  it('버릇·단계·터짐 문장을 narration으로 만들면 대상이 있든 없든 빈 토큰이 남지 않는다', () => {
    // 문형을 다시 구현하지 않고 엔진이 쓰는 narration 함수를 그대로 부른다.
    // 자리에 맞지 않는 토큰이 있으면 fillTemplate이 throw한다.
    const nameOf = (id: string) => id
    const stir: PhenomenonEvent = {
      id: 1,
      kind: 'laughter',
      intensity: 0,
      sourceId: '프리야',
      targetId: null,
      x: 0,
      y: 0,
      z: 0,
      step: 0,
      causeId: null,
      depth: 0,
      fromBurst: false,
      label: '킥킥거림',
    }
    const targets = ['렉스', '준', null] as const
    const received = [null, { sourceName: '프리야', noun: '킥킥거림' }] as const
    for (const performer of allPerformers) {
      const { habits, bursts, emotions } = mindOf(performer.id)
      const lines: { owner: string; text: string }[] = []
      const recalls = [null, ...habits]
      for (const habit of habits) {
        for (const target of targets) {
          for (const cause of received) {
            lines.push({ owner: habit.id, text: habitLine(performer.shortName, habit, target, cause) })
          }
        }
      }
      for (const emotion of emotions) {
        const topSets: Reason[][] = [
          [],
          [{ emotion: emotion.id, amount: 10, source: { type: 'event', event: stir } }],
          [{ emotion: emotion.id, amount: 10, source: { type: 'directive', label: '진정하세요' } }],
        ]
        for (const recall of recalls) {
          for (const stage of [1, 2] as const) {
            lines.push({ owner: emotion.id, text: stageLine(performer.shortName, recall, emotion, stage) })
          }
        }
        for (const burst of [bursts[emotion.id].small, bursts[emotion.id].big]) {
          for (const target of targets) {
            for (const intense of [false, true]) {
              for (const top of topSets) {
                const text = burstLine(performer.shortName, null, emotion, burst, target, intense, top, nameOf)
                lines.push({ owner: emotion.id, text })
              }
            }
          }
        }
      }
      for (const { owner, text } of lines) {
        expect(text, `${performer.id}.${owner}`).not.toMatch(/[{}]/)
      }
    }
  })

  it('오카포는 진정하세요 지시로 자기 짜증을 달랜다', () => {
    const calm = performerById('okafor').directives.find((directive) => directive.id === 'calmDown')
    expect(calm).toMatchObject({
      label: '진정하세요',
      expect: '자리에서 숨을 고른다',
      effect: { kind: 'soothe', emotion: 'irritation', action: { emits: [] } },
    })
  })
})

describe('토크쇼 장비(Ruling 28)', () => {
  // 모를 도발해 바디슬램(leap toward cause)을 끌어내는 시험용 출연자
  const HECKLER: PerformerDef = {
    ...performerById('okafor'),
    id: 'heckler',
    shortName: '야유꾼',
    mind: undefined,
    // 모의 지시가 host 태그를 가리키므로 검증을 통과하게 host를 단다
    tags: ['host'],
    reactions: [],
    directives: [
      {
        id: 'taunt',
        label: '도발',
        expect: '충격 1',
        // 모의 분노 반응은 감정으로 옮겨져 한 번의 분노로는 바로 터지지 않는다. 남은 충돌 반응으로 바디슬램을 끌어낸다.
        effect: actionOnly({
          pose: 'angry',
          emits: [{ kind: 'impact', intensity: 1, target: { tag: 'athlete' } }],
        }),
      },
      { id: 'calm', label: '진정', expect: '없음', effect: actionOnly({ pose: 'idle', emits: [] }) },
    ],
  }

  it('라인업의 모가 조명 쪽으로 바디슬램하면 조명이 깨지고 어둠이 생긴다', async () => {
    // 조명을 사이에 두고 야유꾼과 모를 조명 양옆 home spot(2번째, 3번째)에 세운다
    const broadcast = await Broadcast.create({
      show: { ...TALK_SHOW, homeSpots: [TALK_SHOW.homeSpots[1], TALK_SHOW.homeSpots[2]] },
      performers: [HECKLER, performerById('mo')],
      bench: [],
      staff: [],
      equipment: LINEUP.equipment,
      seed: 1,
    })
    opened.push(broadcast)
    broadcast.step([{ type: 'direct', actorId: 'heckler', directiveId: 'taunt' }])
    for (let i = 0; i < Math.round(1 / STEP_SECONDS); i++) broadcast.step([])

    const events = broadcast.events()
    const breakImpact = events.find(
      (event) => event.kind === 'impact' && event.targetId === 'overheatedLight',
    )
    expect(breakImpact).toMatchObject({ sourceId: 'mo' })
    expect(breakImpact?.intensity).toBeGreaterThanOrEqual(2)
    const light = broadcast.view().equipment.find((piece) => piece.id === 'overheatedLight')
    expect(light?.released).toBe(true)
    expect(events).toContainEqual(
      expect.objectContaining({
        kind: 'darkness',
        sourceId: 'overheatedLight',
        causeId: breakImpact?.id,
      }),
    )
  })
})

describe('카메라에 흔들리는 출연자', () => {
  it('프리야·모는 흥분, 오카포는 짜증이 쌓이고 렉스와 준은 흔들리지 않는다', () => {
    const stirred = allPerformers.flatMap(({ id, mind }) =>
      (mind?.sensitivities ?? []).flatMap((entry) =>
        entry.on === 'situation' && entry.situation.kind === 'closeUp'
          ? [{ id, emotion: entry.emotion, rate: entry.perShowMinute, label: entry.label }]
          : [],
      ),
    )
    const label = { noun: '카메라', clause: '카메라가 계속 따라붙은' }
    expect(stirred).toHaveLength(3)
    expect(stirred).toEqual(
      expect.arrayContaining([
        { id: 'priya', emotion: 'excitement', rate: 12, label },
        { id: 'mo', emotion: 'excitement', rate: 12, label },
        { id: 'okafor', emotion: 'irritation', rate: 12, label },
      ]),
    )
  })

  it('실제 오카포를 25초 클로즈업하면 짜증이 1단계에 든다', async () => {
    const broadcast = await Broadcast.create({
      show: TALK_SHOW,
      performers: [performerById('rex'), performerById('okafor')],
      bench: [],
      staff: [],
      equipment: [],
      seed: 1,
    })
    opened.push(broadcast)
    broadcast.step([
      { type: 'track', cameraId: 'close', actorId: 'okafor' },
      { type: 'switch', cameraId: 'close' },
    ])
    for (let i = 0; i < Math.round(25 / STEP_SECONDS); i++) broadcast.step([])
    expect(broadcast.stageRecords()).toContainEqual(
      expect.objectContaining({ actorId: 'okafor', emotion: 'irritation', stage: 1 }),
    )
  })
})
