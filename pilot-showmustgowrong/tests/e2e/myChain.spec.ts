import { expect, test, type Page } from '@playwright/test'
import { actorAnchor, expectInViewport, openBroadcast, storeTuning } from './support'

/** 출연자를 눌러 개입을 열고 지시한다 */
async function direct(page: Page, actorId: string, directiveId: string): Promise<void> {
  await page.getByTestId('studio-host').click({ position: await actorAnchor(page, actorId) })
  await page.getByTestId('target-card').getByTestId(`directive-${directiveId}`).click()
}

test('지시하면 연쇄 글자가 바로 뜨고, 합계가 시청자 수로 날아가 꽂힌다', async ({ page }) => {
  // 짧은 단계를 놓치지 않게 천천히 보인다
  await storeTuning(page, JSON.stringify({ CHAIN_RESULT_REAL_SECONDS: 1.8, CHAIN_FLIGHT_REAL_SECONDS: 1.5 }))
  await openBroadcast(page)
  await expect(page.getByTestId('chain-banner')).toHaveCount(0)
  await direct(page, 'rex', 'pressGuest')
  await expect(page.getByTestId('chain-banner')).toBeVisible({ timeout: 1000 })
  await expect(page.locator('[data-log-mine="true"]').first()).toBeVisible()
  await expect(page.getByTestId('chain-banner')).toHaveAttribute('data-phase', 'total', { timeout: 15_000 })
  // 합계가 뜬 사이 상대가 터지면 연쇄가 다시 이어지고, 새 합계가 날아간다
  await expect(page.getByTestId('chain-flying')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('chain-flying')).toHaveCount(0, { timeout: 5000 })
  await expect(page.locator('.chain-landed')).toBeVisible()
  await expect(page.locator('.chain-landed')).toHaveCount(0)
})

test('쌓인 감정이 없는 사람을 터뜨리면 피식하고 끝난다', async ({ page }) => {
  await openBroadcast(page)
  await direct(page, 'okafor', 'rebut')
  await expect(page.getByTestId('chain-banner')).toHaveAttribute('data-phase', 'fizzled', { timeout: 15_000 })
  await expect(page.getByTestId('chain-banner')).toHaveText('피식…')
})

for (const layout of ['default', 'studio', 'onair']) {
  test(`${layout} 배치에서 연쇄 글자가 화면 안에 있고 클릭을 막지 않는다`, async ({ page }) => {
    await openBroadcast(page)
    while ((await page.getByRole('main').getAttribute('data-layout')) !== layout) await page.keyboard.press('l')
    await page.keyboard.press('Space')
    await page.getByTestId('target-rex').click()
    await page.getByTestId('target-card').getByTestId('directive-pressGuest').click()
    await expect(page.getByTestId('chain-banner')).toBeVisible({ timeout: 1000 })
    await expectInViewport(page, 'chain-banner')
    await expect(page.getByTestId('chain-banner')).toHaveCSS('pointer-events', 'none')
  })
}
