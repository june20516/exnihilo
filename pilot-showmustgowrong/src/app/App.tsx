import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { EQUIPMENT, STAFF } from '@/content/lineup'
import { PEOPLE } from '@/content/people'
import { castLineup } from '@/content/seats'
import { stageShow, type CueSheet } from '@/content/cueSheet'
import { STANDING_ORDERS } from '@/content/standingOrders'
import { TALK_SHOW_TEMPLATE } from '@/content/talkShow'
import { TUNABLES, TUNING, TUNING_CONSTRAINTS, TUNING_STORAGE_KEY } from '@/content/tuning'
import { browserStorage } from '@/content/tuningSource'
import {
  hasPendingValues,
  storedBroadcastValues,
  TuningPanel,
  useTuningHotkey,
  type TuningStorage,
} from '@/kit/tuning'
import type { PersonDef } from '@/content/types'
import type { BroadcastSetup } from '@/sim/engine'
import { BroadcastScreen } from './BroadcastScreen'
import { benchOf, drawCasting, seatedAll, type Casting } from './casting'
import { CastingScreen } from './CastingScreen'
import { loadCasting, saveCasting } from './castingStorage'
import type { CueSheetDraft } from './cueSheetDraft'
import { CueSheetScreen } from './CueSheetScreen'
import {
  loadCueSheet,
  markTuningReloaded,
  saveCueSheet,
  takeTuningReloaded,
} from './cueSheetStorage'
import { tabStorage } from './tabStorage'

const RELOADED_NOTICE = '바뀐 조정값을 불러왔습니다'

const PERSON_IDS = PEOPLE.map(({ id }) => id)

function personOf(id: string): PersonDef {
  const person = PEOPLE.find((candidate) => candidate.id === id)
  if (person === undefined) throw new Error(`섭외할 수 없는 사람입니다: ${id}`)
  return person
}

/** 앉힌 사람들로 만든 출연진. 네 자리가 차지 않았으면 null */
function castFrom(casting: Casting): Pick<BroadcastSetup, 'performers' | 'bench'> | null {
  const seats = seatedAll(casting)
  if (seats === null) return null
  return castLineup(
    {
      host: personOf(seats.host),
      panel: personOf(seats.panel),
      guest: personOf(seats.guest),
      challenger: personOf(seats.challenger),
    },
    benchOf(casting).map(personOf),
  )
}

/** URL의 ?seed=정수로 시드를 고정한다(테스트와 재현용). 없으면 null. */
function seedFromUrl(): number | null {
  const raw = new URLSearchParams(window.location.search).get('seed')
  if (raw === null) return null
  const seed = Number(raw)
  return Number.isInteger(seed) ? seed : null
}

function nextSeed(): number {
  return seedFromUrl() ?? Date.now()
}

/** 불러올 때 버린 저장값이나 읽기 오류가 있으면 조용히 넘기지 않고 패널을 연 채로 시작한다 */
const TUNING_HAS_PROBLEM = TUNING.rejected.length > 0 || TUNING.storageError !== null

/**
 * 조정값은 모듈을 불러올 때 한 번 풀리므로(TUNING) 같은 페이지에서 다시 시작하면 지금 방송 값을 그대로 쓴다.
 * 저장된 다음 방송 값이 지금 방송 값과 다르면 페이지를 다시 불러와야 패널의 "다음 방송부터"가 사실이 된다.
 */
function tuningNeedsReload(storage: TuningStorage | null): boolean {
  const next = storedBroadcastValues(TUNABLES, storage, TUNING_STORAGE_KEY, TUNING_CONSTRAINTS)
  return hasPendingValues(TUNABLES, next, TUNING.values)
}

/** 방송 시작에서 조정값 때문에 다시 불러온 페이지인가. 표시를 지우므로 모듈을 불러올 때 한 번만 읽는다 */
const TUNING_WAS_RELOADED = takeTuningReloaded(tabStorage())

export default function App() {
  const storage = useMemo(() => tabStorage(), [])
  const [casting, setCasting] = useState(() => loadCasting(storage, PERSON_IDS) ?? drawCasting(PERSON_IDS, nextSeed()))
  const cast = useMemo(() => castFrom(casting), [casting])
  const [sheet, setSheet] = useState<CueSheetDraft>(() => loadCueSheet(storage, TALK_SHOW_TEMPLATE, STANDING_ORDERS))
  const [notice, setNotice] = useState<string | null>(TUNING_WAS_RELOADED ? RELOADED_NOTICE : null)
  /** 섭외를 마치고 큐시트를 짜는 중인가. 방송 시작에서 다시 불러온 페이지는 큐시트부터 잇는다 */
  const [castingDone, setCastingDone] = useState(TUNING_WAS_RELOADED)
  /** 방송 중이면 그 방송의 준비물, 준비 중이면 null */
  const [setup, setSetup] = useState<BroadcastSetup | null>(null)
  const [tuningOpen, setTuningOpen] = useTuningHotkey(TUNING_HAS_PROBLEM)
  const tuningStorage = useMemo(() => browserStorage(), [])
  const closeTuning = useCallback(() => setTuningOpen(false), [setTuningOpen])

  const changeCasting = (next: Casting): void => {
    saveCasting(storage, next)
    setCasting(next)
  }
  const backToCasting = (draft: CueSheetDraft): void => {
    setSheet(draft)
    setNotice(null)
    setCastingDone(false)
  }
  const start = (next: CueSheet): void => {
    if (cast === null) return
    saveCueSheet(storage, next)
    setSheet(next)
    setNotice(null)
    if (tuningNeedsReload(tuningStorage)) {
      markTuningReloaded(storage)
      window.location.reload()
      return
    }
    setSetup({
      show: stageShow(TALK_SHOW_TEMPLATE, next.corners),
      ...cast,
      staff: STAFF,
      equipment: EQUIPMENT,
      seed: nextSeed(),
      standingOrder: STANDING_ORDERS.find(({ id }) => id === next.standingOrderId),
    })
  }
  const restart = (): void => {
    // 다시 불러와도 섭외와 큐시트는 탭 저장소에 있고 주소(?seed= 등)도 그대로다
    if (tuningNeedsReload(tuningStorage)) {
      window.location.reload()
      return
    }
    setSetup(null)
    setCastingDone(false)
  }

  const screen = (): ReactNode => {
    if (setup !== null) return <BroadcastScreen setup={setup} onRestart={restart} />
    if (cast !== null && castingDone) {
      return (
        <CueSheetScreen
          template={TALK_SHOW_TEMPLATE}
          orders={STANDING_ORDERS}
          performers={cast.performers}
          initial={sheet}
          notice={notice}
          onStart={start}
          onBack={backToCasting}
        />
      )
    }
    return (
      <CastingScreen
        people={PEOPLE}
        casting={casting}
        onChange={changeCasting}
        onRedraw={() => changeCasting(drawCasting(PERSON_IDS, Date.now()))}
        onDone={() => setCastingDone(true)}
      />
    )
  }

  return (
    <>
      {screen()}
      {tuningOpen && (
        <TuningPanel
          defs={TUNABLES}
          applied={TUNING.values}
          rejected={TUNING.rejected}
          storage={tuningStorage}
          storageKey={TUNING_STORAGE_KEY}
          loadError={TUNING.storageError}
          constraints={TUNING_CONSTRAINTS}
          onClose={closeTuning}
        />
      )}
    </>
  )
}
