import { expect, test, type Page } from '@playwright/test'
import { expectInViewport, openCueSheet, startBroadcast, storeTuning } from './support'

const SEATS = ['host', 'panel', 'guest', 'challenger'] as const

const seat = (page: Page, name: (typeof SEATS)[number]) => page.getByTestId(`seat-${name}`)
const candidates = (page: Page) => page.getByTestId(/^candidate-/)

async function expectNoOverflow(page: Page, testId: string): Promise<void> {
  await expectInViewport(page, testId)
  const overflows = await page
    .getByTestId(testId)
    .evaluate((box) => box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1)
  expect(overflows, `${testId} 내용이 칸을 넘칩니다`).toBe(false)
}

test('네 명을 눌러 앉히면 큐시트로 가고, 카드에 앉힌 사람이 나온다', async ({ page }) => {
  await page.goto('/?seed=1')
  await expect(page.getByTestId('plan-cue-sheet')).toBeDisabled()
  for (let index = 0; index < SEATS.length; index++) await candidates(page).nth(index).click()
  await expect(candidates(page).nth(SEATS.length)).toContainText('대기 1')
  for (const name of SEATS) await expect(seat(page, name)).toHaveAttribute('data-person', /.+/)
  await page.getByTestId('plan-cue-sheet').click()
  await expect(page.getByTestId('cue-sheet')).toBeVisible()
  await startBroadcast(page)
})

test('앉은 사람을 누르면 빠지고, 끌면 맞바뀌고, 대기하던 사람을 끌면 갈아 앉는다', async ({ page }) => {
  await openCueSheet(page)
  await page.getByTestId('back-to-casting').click()
  await seat(page, 'host').dragTo(seat(page, 'challenger'))
  await expect(seat(page, 'host')).toHaveAttribute('data-person', 'mo')
  await expect(seat(page, 'challenger')).toHaveAttribute('data-person', 'rex')
  await page.getByTestId('candidate-june').dragTo(seat(page, 'panel'))
  await expect(seat(page, 'panel')).toHaveAttribute('data-person', 'june')
  await expect(page.getByTestId('candidate-priya')).toContainText('대기 1')
  // 큐시트 카드는 앉힌 사람의 방식으로 바뀐다
  await page.getByTestId('plan-cue-sheet').click()
  await expect(page.getByTestId('cue-slot-opening')).toContainText('모가 진행 대신 힘 자랑으로 연다')
  await page.getByTestId('back-to-casting').click()
  await seat(page, 'host').click()
  await expect(seat(page, 'host')).toContainText('비어 있음')
  await expect(page.getByTestId('plan-cue-sheet')).toBeDisabled()
})

test('처음 뽑힌 후보는 다시 불러와도 그대로다', async ({ page }) => {
  const cardIds = () => candidates(page).evaluateAll((all) => all.map((card) => card.getAttribute('data-testid')))
  await page.goto('/?seed=1')
  await expect(candidates(page)).toHaveCount(6)
  const drawn = await cardIds()
  await page.goto('/?seed=2')
  await expect(candidates(page)).toHaveCount(6)
  expect(await cardIds()).toEqual(drawn)
})

test('다시 뽑으면 자리가 모두 빈다', async ({ page }) => {
  await openCueSheet(page)
  await page.getByTestId('back-to-casting').click()
  await page.getByTestId('redraw').click()
  for (const name of SEATS) await expect(seat(page, name)).toContainText('비어 있음')
})

test('방송이 끝나면 앉힌 자리가 그대로 남은 섭외 화면이다', async ({ page }) => {
  await storeTuning(page, JSON.stringify({ BROADCAST_REAL_SECONDS: 10 }))
  await openCueSheet(page)
  await page.getByTestId('back-to-casting').click()
  await seat(page, 'host').dragTo(seat(page, 'guest'))
  await page.getByTestId('plan-cue-sheet').click()
  await startBroadcast(page)
  await page.getByTestId('restart-button').click({ timeout: 20_000 })
  await expect(seat(page, 'host')).toHaveAttribute('data-person', 'okafor')
  await expect(seat(page, 'guest')).toHaveAttribute('data-person', 'rex')
})

test('섭외 화면이 1280×720에서 스크롤 없이 모두 보인다', async ({ page }) => {
  await openCueSheet(page)
  await page.getByTestId('back-to-casting').click()
  const cards = await candidates(page).evaluateAll((all) => all.map((card) => card.getAttribute('data-testid') ?? ''))
  for (const id of [...SEATS.map((name) => `seat-${name}`), ...cards, 'redraw', 'plan-cue-sheet']) {
    await expectNoOverflow(page, id)
  }
})
