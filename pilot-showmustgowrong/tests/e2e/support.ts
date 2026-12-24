/** e2e 테스트가 함께 쓰는 화면 조작 */
import { expect, type Page } from '@playwright/test'
import type { Casting } from '../../src/app/casting'
import { CASTING_STORAGE_KEY } from '../../src/app/castingStorage'
import { TUNING_STORAGE_KEY } from '../../src/content/tuning'

/** 큐시트 준비 화면에서 방송을 시작하고 첫 화면(시청자 수)이 뜰 때까지 기다린다. */
export async function startBroadcast(page: Page): Promise<void> {
  await page.getByTestId('start-broadcast').click({ timeout: 15_000 })
  await expect(page.getByTestId('viewers')).toBeVisible({ timeout: 15_000 })
}

/** 남아 있는 섭외로 큐시트를 거쳐 방송을 시작한다(다시 불러오거나 다시 하기 뒤). */
export async function startFromCasting(page: Page): Promise<void> {
  await page.getByTestId('plan-cue-sheet').click({ timeout: 15_000 })
  await startBroadcast(page)
}

/** 렉스 MC, 프리야 패널, 오카포 게스트, 모 도전자, 준과 데스티니 대기 */
const BASIC_CASTING: Casting = {
  candidates: ['rex', 'priya', 'okafor', 'mo', 'june', 'destiny'],
  seats: { host: 'rex', panel: 'priya', guest: 'okafor', challenger: 'mo' },
}

/** 기본 출연진으로 섭외를 마치고 큐시트 화면을 연다. 시드는 고정이다. */
export async function openCueSheet(page: Page): Promise<void> {
  // 이 탭에서 이미 섭외했으면 덮어쓰지 않는다(다시 불러오는 테스트)
  await page.addInitScript(
    ([key, value]) => {
      if (window.sessionStorage.getItem(key) === null) window.sessionStorage.setItem(key, value)
    },
    [CASTING_STORAGE_KEY, JSON.stringify(BASIC_CASTING)] as const,
  )
  await page.goto('/?seed=1')
  await page.getByTestId('plan-cue-sheet').click({ timeout: 15_000 })
}

/** 시드를 고정해 기본 출연진과 큐시트로 방송을 열고 첫 화면(시청자 수)이 뜰 때까지 기다린다. */
export async function openBroadcast(page: Page): Promise<void> {
  await openCueSheet(page)
  await startBroadcast(page)
}

/** 요소가 1280×720 뷰포트 안에 완전히 들어와 있는가. body가 overflow hidden이라 scrollHeight만으로는 잘림을 못 잡는다. */
export async function expectInViewport(page: Page, testId: string): Promise<void> {
  const box = await page.getByTestId(testId).boundingBox()
  expect(box, `${testId}가 보이지 않습니다`).not.toBeNull()
  if (box === null) return
  expect(box.x, `${testId} 왼쪽이 화면 밖`).toBeGreaterThanOrEqual(0)
  expect(box.y, `${testId} 위쪽이 화면 밖`).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width, `${testId} 오른쪽이 화면 밖`).toBeLessThanOrEqual(1280)
  expect(box.y + box.height, `${testId} 아래쪽이 화면 밖`).toBeLessThanOrEqual(720)
}

/**
 * 출연자 몸 중심의 화면 좌표(스튜디오 host 기준 CSS px). 앱이 매 프레임 host의
 * data-actor-anchors에 싣는 값을 읽는다(투영 좌표를 하드코딩하지 않는다).
 */
export async function actorAnchor(page: Page, actorId: string): Promise<{ x: number; y: number }> {
  const host = page.getByTestId('studio-host')
  await expect(host).toHaveAttribute('data-actor-anchors', new RegExp(`"${actorId}"`))
  const raw = await host.getAttribute('data-actor-anchors')
  const anchors: Record<string, [number, number]> = JSON.parse(raw ?? '{}')
  const [x, y] = anchors[actorId]
  return { x, y }
}

/** 스튜디오에 그린 카메라 표시의 자리(스튜디오 영역 CSS 좌표) */
export async function cameraAnchor(page: Page, cameraId: string): Promise<{ x: number; y: number }> {
  const host = page.getByTestId('studio-host')
  await expect(host).toHaveAttribute('data-camera-anchors', new RegExp(`"${cameraId}"`))
  const raw = await host.getAttribute('data-camera-anchors')
  const anchors: Record<string, [number, number]> = JSON.parse(raw ?? '{}')
  const [x, y] = anchors[cameraId]
  return { x, y }
}

/** 페이지 좌표의 from에서 스튜디오의 출연자 actorId까지 마우스로 끌어 놓는다. */
export async function dragTo(page: Page, from: { x: number; y: number }, actorId: string): Promise<void> {
  const box = await page.getByTestId('studio-host').boundingBox()
  if (box === null) throw new Error('스튜디오가 보이지 않습니다')
  const to = await actorAnchor(page, actorId)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(box.x + to.x, box.y + to.y, { steps: 8 })
  await page.mouse.up()
}

/** 송출 화면에 그려진 출연자 몸 중심의 페이지 좌표 */
export async function monitorActorPoint(page: Page, actorId: string): Promise<{ x: number; y: number }> {
  const monitor = page.getByTestId('program-monitor')
  await expect(monitor).toHaveAttribute('data-actor-points', new RegExp(`"${actorId}"`))
  const points: Record<string, [number, number]> = JSON.parse((await monitor.getAttribute('data-actor-points')) ?? '{}')
  const [x, y] = points[actorId]
  return { x, y }
}

/** 스튜디오의 클로즈업 카메라 표시에서 출연자까지 끈다. */
export async function dragCloseupTo(page: Page, actorId: string): Promise<void> {
  const box = await page.getByTestId('studio-host').boundingBox()
  if (box === null) throw new Error('스튜디오가 보이지 않습니다')
  const camera = await cameraAnchor(page, 'close')
  await dragTo(page, { x: box.x + camera.x, y: box.y + camera.y }, actorId)
}

/** 페이지 스크립트보다 먼저 localStorage에 조정값을 둔다. 새로고침 때마다 다시 쓰므로 새로고침 테스트에는 쓰지 않는다. */
export async function storeTuning(page: Page, json: string): Promise<void> {
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [TUNING_STORAGE_KEY, json] as const,
  )
}

/** 페이지에 표식을 둔다. 다시 불러오면 사라지므로 다시 하기가 페이지를 다시 불러왔는지 가린다 */
export async function markPage(page: Page): Promise<void> {
  await page.evaluate(() => Reflect.set(window, '__beforeRestart', true))
}

export async function pageWasKept(page: Page): Promise<boolean> {
  return page.evaluate(() => Reflect.get(window, '__beforeRestart') === true)
}
