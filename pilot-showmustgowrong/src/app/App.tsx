import { useCallback, useMemo, useState } from 'react'
import { LINEUP } from '@/content/lineup'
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
import type { BroadcastSetup } from '@/sim/engine'
import { BroadcastScreen } from './BroadcastScreen'
import { CueSheetScreen } from './CueSheetScreen'
import {
  cueSheetStorage,
  loadCueSheet,
  markTuningReloaded,
  saveCueSheet,
  takeTuningReloaded,
} from './cueSheetStorage'

const RELOADED_NOTICE = '바뀐 조정값을 불러왔습니다'

/** 짜 둔 큐시트로 방송할 준비를 한다. 고른 id는 준비 화면과 저장소가 이미 확인했다 */
function broadcastSetup(sheet: CueSheet): BroadcastSetup {
  return {
    show: stageShow(TALK_SHOW_TEMPLATE, sheet.corners),
    ...LINEUP,
    seed: nextSeed(),
    standingOrder: STANDING_ORDERS.find(({ id }) => id === sheet.standingOrderId),
  }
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
const TUNING_WAS_RELOADED = takeTuningReloaded(cueSheetStorage())

export default function App() {
  const sheetStorage = useMemo(() => cueSheetStorage(), [])
  const [sheet, setSheet] = useState(() => loadCueSheet(sheetStorage, TALK_SHOW_TEMPLATE, STANDING_ORDERS))
  const [notice, setNotice] = useState<string | null>(TUNING_WAS_RELOADED ? RELOADED_NOTICE : null)
  /** 방송 중이면 그 방송의 준비물, 큐시트를 짜는 중이면 null */
  const [setup, setSetup] = useState<BroadcastSetup | null>(null)
  const [tuningOpen, setTuningOpen] = useTuningHotkey(TUNING_HAS_PROBLEM)
  const tuningStorage = useMemo(() => browserStorage(), [])
  const closeTuning = useCallback(() => setTuningOpen(false), [setTuningOpen])
  const start = (next: CueSheet): void => {
    saveCueSheet(sheetStorage, next)
    setSheet(next)
    setNotice(null)
    if (tuningNeedsReload(tuningStorage)) {
      markTuningReloaded(sheetStorage)
      window.location.reload()
      return
    }
    setSetup(broadcastSetup(next))
  }
  const restart = (): void => {
    // 다시 불러와도 큐시트는 탭 저장소에 있고 주소(?seed= 등)도 그대로다
    if (tuningNeedsReload(tuningStorage)) window.location.reload()
    else setSetup(null)
  }
  return (
    <>
      {setup === null ? (
        <CueSheetScreen
          template={TALK_SHOW_TEMPLATE}
          orders={STANDING_ORDERS}
          performers={LINEUP.performers}
          initial={sheet}
          notice={notice}
          onStart={start}
        />
      ) : (
        <BroadcastScreen setup={setup} onRestart={restart} />
      )}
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
