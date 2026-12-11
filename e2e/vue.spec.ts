import { test, expect, type Page } from '@playwright/test'

async function open(page: Page) {
  await page.route('https://**/*', (route) => route.abort())
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.home')).toBeVisible()
}
async function pick(page: Page, mode = 'single', second = 'water') {
  await page.locator('.mode-tab.' + mode).click()
  await page.locator('.element-card.fire').click()
  await page.locator('.nextpick').click()
  await expect(page.locator('.element-card[aria-pressed=true]')).toHaveCount(0)
  await page.locator('.element-card.' + second).click()
  await page.locator('.start-btn-cozy').click()
}
async function team(page: Page) {
  await page.locator('.action-btn:not(.ghost)').click()
  await expect(page.locator('.selected')).toHaveCount(12)
  await page.locator('.confirm-btn').click()
}
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1440, 900],
] as const) {
  test('preview and cancel at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page)
    await fits(page)
    await pick(page)
    await fits(page)
    await page.locator('.info').nth(2).click()
    await expect(page.locator('dialog')).toBeVisible()
    await page.locator('dialog button').first().click()
    await page.locator('.poke-card').first().click()
    await page.locator('.tray button').first().click()
    await expect(page.locator('.confirm-btn')).toBeDisabled()
    await team(page)
    const hand = page.locator('.cozy-card')
    await expect(hand).toHaveCount(5)
    await fits(page)
    await hand.first().click()
    await expect(page.locator('dialog')).toBeVisible()
    await fits(page)
    await page.locator('dialog button').first().click()
    await expect(hand).toHaveCount(5)
    await page.locator('.fighter').first().click()
    await expect(page.locator('dialog .play')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await page.reload()
    await page.locator('.resume button').first().click()
    await expect(hand).toHaveCount(5)
  })
}

test('shared device, drag confirmation, evolution, attack and knockout', async ({ page }) => {
  await open(page)
  await pick(page, 'local')
  await team(page)
  await team(page)
  await expect(page.locator('.arena')).toBeVisible()
  await page.evaluate(() => {
    const key = 'pokecg_save_v1'
    const game = JSON.parse(localStorage.getItem(key)!)
    const p = game.player1
    p.score = 2
    p.hand = [
      { ...p.energyZone[0], uniqueId: 'one' },
      { ...p.energyZone[0], uniqueId: 'two' },
      { ...p.active, uniqueId: 'three', stage: 'stage1', evolvesFrom: p.active.name, name: 'Evolution' },
    ]
    game.player2.active.currentHp = 1
    localStorage.setItem(key, JSON.stringify(game))
  })
  await page.reload()
  await page.locator('.resume button').first().click()
  const hand = page.locator('.cozy-card')
  await hand.first().dragTo(page.locator('.own'))
  await expect(hand).toHaveCount(3)
  await page.locator('dialog .play').click()
  await expect(hand).toHaveCount(2)
  await hand.first().click()
  await expect(page.locator('dialog .play')).toBeDisabled()
  await page.keyboard.press('Escape')
  await hand.last().click()
  await page.locator('dialog .play').click()
  await expect(page.locator('.own')).toContainText('Evolution')
  await page.locator('.moves button').first().click()
  await expect(page.locator('canvas[data-element=fire]')).toBeVisible()
  await expect(page.locator('.results')).toContainText('Player 1 Wins')
})

test('bot match ends and can be replayed', async ({ page }) => {
  await open(page)
  await pick(page)
  await team(page)
  await expect(page.locator('.arena')).toBeVisible()
  await page.evaluate(() => {
    const key = 'pokecg_save_v1'
    const game = JSON.parse(localStorage.getItem(key)!)
    game.player2.score = 2
    game.player1.active.currentHp = 1
    game.player2.hand = []
    game.player2.deck = []
    localStorage.setItem(key, JSON.stringify(game))
  })
  await page.reload()
  await page.locator('.resume button').first().click()
  await page.locator('.end').click()
  await expect(page.locator('.results')).toContainText('Good effort', { timeout: 10000 })
  await page.locator('.results button').click()
  await expect(page.locator('.home')).toBeVisible()
})

test('two browsers exchange turns and rematch with local peer transport', async ({ page, context }) => {
  test.skip(!!process.env.CI, 'The test transport imports Vite development modules')
  const guest = await context.newPage()
  for (const client of [page, guest]) {
    await client.routeWebSocket('ws://127.0.0.1:3001/**', () => {})
    await open(client)
    await client.evaluate(async () => {
      const path = '/src/services/peerService.ts'
      const { peerService: peer } = await import(path)
      const bus = new BroadcastChannel('test-room')
      peer.createRoom = async () => 'PK-12345'
      peer.joinRoom = async () => {}
      peer.onMessage = (handle: (message: unknown) => void) => {
        bus.onmessage = (e) => handle(e.data)
      }
      peer.send = (message: unknown) => bus.postMessage(JSON.parse(JSON.stringify(message)))
    })
    await client.locator('.mode-tab.online').click()
  }
  await page.locator('.btn-create-room').click()
  await expect(page.locator('.code-value')).toHaveText('PK-12345')
  await guest.locator('.btn-manual-join').click()
  await guest.locator('.room-input').fill('PK-12345')
  await guest.locator('.btn-join').click()
  await page.locator('.btn-start-match').click()
  await page.locator('.element-card.fire').click()
  await guest.locator('.element-card.water').click()
  await page.locator('.start-btn-cozy').click()
  await team(page)
  await team(guest)
  await expect(guest.locator('.end')).toBeDisabled()
  await page.locator('.end').click()
  await guest.locator('.end').click()
  await expect(page.locator('.end')).toBeEnabled()
  await page.evaluate(async () => {
    const path = '/src/stores/gameStore.ts'
    const s = (await import(path)).useGameStore()
    s.player1.score = 2
    s.player2.active.currentHp = 1
  })
  await page.locator('.moves button').first().click()
  await expect(guest.locator('canvas[data-element=fire]')).toBeVisible()
  await expect(guest.locator('.results')).toBeVisible()
  await guest.locator('.btn-primary').click()
  await expect(page.locator('.rematch-info')).toBeVisible()
  await page.locator('.btn-primary').click()
  await expect(guest.locator('.picker')).toBeVisible()
  await guest.close()
})

test('mute persists and the layout follows Arabic and German', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await open(page)
  await page.locator('.sound').click()
  await page.reload()
  await expect(page.locator('.sound')).toHaveAttribute('aria-label', 'Unmute')
  for (const locale of ['ar', 'de']) {
    await page.locator('.language').selectOption(locale)
    await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr')
    await fits(page)
  }
  await pick(page)
  await fits(page)
  await team(page)
  await fits(page)
})

test('play a shared game from the opening hand to the last knockout', async ({ page }) => {
  await open(page)
  test.setTimeout(60000)
  await pick(page, 'local', 'fire')
  await team(page)
  await team(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (let turn = 0; turn < 90; turn++) {
    if (await page.locator('.results').count()) break
    if (turn % 2 === 0) {
      const energy = page
        .locator('.cozy-card')
        .filter({ hasText: /^fire energy$/i })
        .first()
      if (await energy.count()) {
        await energy.click()
        await page.locator('dialog .play').click()
      }
      await page.locator('.moves button:enabled').last().click()
    } else {
      const basic = page.locator('.cozy-card.suggested').first()
      if (await basic.count()) {
        await basic.click()
        await page.locator('dialog .play').click()
      }
      await page.locator('.end').click()
    }
  }
  await expect(page.locator('.results')).toBeVisible()
})

test.describe('touch controls', () => {
  test.use({ hasTouch: true })
  test('touch preview closes on a turn change without playing', async ({ context }) => {
    const page = await context.newPage()
    await page.setViewportSize({ width: 320, height: 568 })
    try {
      await open(page)
      await pick(page, 'local')
      await team(page)
      await team(page)
      const hand = page.locator('.cozy-card')
      await hand.first().tap()
      await page.locator('dialog button').first().tap()
      await expect(hand).toHaveCount(5)
      await hand.first().tap()
      await expect(page.locator('dialog')).toBeVisible()
      if (!process.env.CI) {
        await page.evaluate(async () => {
          const path = '/src/stores/gameStore.ts'
          ;(await import(path)).useGameStore().endTurn()
        })
        await expect(page.locator('dialog')).toHaveCount(0)
      }
    } finally {
      await page.close()
    }
  })
})
