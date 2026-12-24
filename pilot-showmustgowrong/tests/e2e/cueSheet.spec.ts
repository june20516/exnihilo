import { expect, test, type Page } from '@playwright/test'
import { TUNING_STORAGE_KEY } from '../../src/content/tuning'
import {
  actorAnchor,
  expectInViewport,
  markPage,
  openBroadcast,
  openCueSheet,
  pageWasKept,
  startBroadcast,
  storeTuning,
} from './support'

/** 방송을 실제 10초로 줄인다 */
const SHORT_BROADCAST = JSON.stringify({ BROADCAST_REAL_SECONDS: 10 })
const RELOADED_NOTICE = '바뀐 조정값을 불러왔습니다'

/** 준비 화면을 열고 즉석 개그 → 폭로 토크, "누가 크게 화내면" 카드로 바꾼다 */
async function openCustomCueSheet(page: Page): Promise<void> {
  await openCueSheet(page)
  for (const id of ['cue-slot-1', 'cue-slot-2', 'corner-card-improv', 'corner-card-expose', 'order-card-angerWide']) {
    await page.getByTestId(id).click()
  }
}

async function expectCustomCueSheet(page: Page): Promise<void> {
  await expect(page.getByTestId('cue-slot-1')).toContainText('즉석 개그')
  await expect(page.getByTestId('cue-slot-2')).toContainText('폭로 토크')
  await expect(page.getByTestId('order-card-angerWide')).toHaveAttribute('aria-pressed', 'true')
}

test('고른 코너가 방송의 코너 순서로 나온다', async ({ page }) => {
  await storeTuning(page, SHORT_BROADCAST)
  await openCustomCueSheet(page)
  await expectCustomCueSheet(page)
  await startBroadcast(page)
  await expect(page.getByTestId('standing-order')).toContainText('누가 크게 화내면')
  const corner = page.getByTestId('corner')
  for (const label of ['코너 1/3오프닝', '코너 2/3즉석 개그', '코너 3/3폭로 토크']) {
    await expect(corner).toHaveText(label, { timeout: 10_000 })
    await expect(page.getByTestId('corner-title')).toContainText(label.slice('코너 1/3'.length))
  }
})

test('준비 화면이 1280×720에서 스크롤 없이 모두 보인다', async ({ page }) => {
  await openCueSheet(page)
  await expect(page.getByTestId('cue-sheet')).toBeVisible()
  const corners = ['guestTalk', 'armWrestling', 'expose', 'improv', 'audienceStory']
  const orders = await page.getByTestId(/^order-card-/).evaluateAll((cards) =>
    cards.map((card) => card.getAttribute('data-testid') ?? ''),
  )
  expect(orders).toHaveLength(5)
  const ids = ['cue-slot-opening', 'cue-slot-1', 'cue-slot-2', ...corners.map((id) => `corner-card-${id}`)]
  for (const id of [...ids, ...orders, 'back-to-casting', 'start-broadcast']) {
    await expectInViewport(page, id)
    const overflows = await page
      .getByTestId(id)
      .evaluate((card) => card.scrollHeight > card.clientHeight || card.scrollWidth > card.clientWidth)
    expect(overflows, `${id} 내용이 칸을 넘칩니다`).toBe(false)
  }
})

test('세 배치에서 자막이 송출 화면 안에 두 줄 이하로, 조건부 지시가 잘리지 않고 보인다', async ({ page }) => {
  await openBroadcast(page)
  for (const layout of ['default', 'studio', 'onair']) {
    await expect(page.getByRole('main')).toHaveAttribute('data-layout', layout)
    await expect(page.getByTestId('caption')).toBeVisible()
    // 대본이 허용하는 가장 긴 줄(40자)로 바꿔 재고 되돌린다. 한 번에 재므로 그사이 자막이 넘어가지 않는다
    const measured = await page.getByTestId('caption').evaluate((caption) => {
      const text = caption.lastElementChild
      const monitor = caption.closest('[data-testid="program-monitor"]')
      if (text === null || monitor === null) throw new Error('자막이 송출 화면 밖에 있습니다')
      const original = text.textContent
      text.textContent = `${'가나다라 '.repeat(8).trim()}!`
      const box = caption.getBoundingClientRect()
      const outer = monitor.getBoundingClientRect()
      const result = {
        inside:
          box.left >= outer.left && box.right <= outer.right && box.top >= outer.top && box.bottom <= outer.bottom,
        // 두 줄을 넘으면 잘려서 scrollHeight가 더 커진다
        cut: caption.scrollHeight > caption.clientHeight + 1,
        fontSize: Number.parseFloat(getComputedStyle(caption).fontSize),
      }
      text.textContent = original
      return result
    })
    expect(measured.inside, `${layout} 자막이 송출 화면 안`).toBe(true)
    expect(measured.cut, `${layout} 자막이 두 줄을 넘어 잘립니다`).toBe(false)
    expect(measured.fontSize, `${layout} 글자 크기`).toBeGreaterThanOrEqual(11)
    const orderCut = await page
      .getByTestId('standing-order')
      .evaluate((order) => order.scrollWidth > order.clientWidth)
    expect(orderCut, `${layout} 조건부 지시 문장이 잘립니다`).toBe(false)
    await expectInViewport(page, 'standing-order')
    if (layout !== 'onair') await page.keyboard.press('l')
  }
})

test('개입 중에도 자막이 있고 클로즈업 끌기가 된다', async ({ page }) => {
  await openBroadcast(page)
  await page.keyboard.press('2')
  const caption = page.getByTestId('caption')
  await expect(caption).toBeVisible()
  await page.keyboard.press('Space')
  await expect(page.getByTestId('intervention-panel')).toBeVisible()
  await expect(caption).toBeVisible()

  // 자막 위에서 시작해도 끌기가 막히지 않는다
  const from = await caption.boundingBox()
  const studio = await page.getByTestId('studio-host').boundingBox()
  if (from === null || studio === null) throw new Error('자막이나 스튜디오가 보이지 않습니다')
  const to = await actorAnchor(page, 'okafor')
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(studio.x + to.x, studio.y + to.y, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByTestId('on-air-label')).toContainText('대상 오카포')
})

test('다시 하기를 누르면 섭외 화면으로 가고 고른 큐시트가 남아 있다', async ({ page }) => {
  await storeTuning(page, SHORT_BROADCAST)
  await openCustomCueSheet(page)
  await startBroadcast(page)
  await page.getByTestId('restart-button').click({ timeout: 20_000 })
  await page.getByTestId('plan-cue-sheet').click()
  await expect(page.getByTestId('cue-sheet')).toBeVisible()
  await expectCustomCueSheet(page)
})

test('준비 화면에서 조정값을 바꾸고 시작하면 큐시트가 남고 안내가 보이며, 다시 시작하면 바뀐 값이 적용된다', async ({
  page,
}) => {
  await openCustomCueSheet(page)
  await expect(page.getByText(RELOADED_NOTICE)).toBeHidden()
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [TUNING_STORAGE_KEY, SHORT_BROADCAST] as const,
  )
  await markPage(page)
  await page.getByTestId('start-broadcast').click()
  await expect(page.getByText(RELOADED_NOTICE)).toBeVisible()
  expect(await pageWasKept(page)).toBe(false)
  await expectCustomCueSheet(page)

  // 10초로 줄인 값이 적용되어야 결과 화면이 곧 뜬다
  await startBroadcast(page)
  await expect(page.getByTestId('result-screen')).toBeVisible({ timeout: 20_000 })
})
