import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import path from 'node:path'

const A11Y_ROUTES = [
  { path: '/', label: 'dashboard', waitForText: /The sovereign ledger/i },
  { path: '/blocks/105', label: 'block-105', waitForText: /Block #105 Details/i },
  { path: '/validators', label: 'validators', waitForText: /HEALTHY_BFT_POS/i },
  { path: '/wallet', label: 'wallet', waitForText: /Encrypted ONXC Wallet Vault/i },
  { path: '/developers', label: 'developers', waitForText: /Build on ONX Chain/i },
  { path: '/security', label: 'security', waitForText: /Phases 1–7\.10 Verified/i },
] as const

const VIEWPORTS = [
  { width: 390, height: 844, name: '390px' },
  { width: 768, height: 1024, name: '768px' },
  { width: 1280, height: 800, name: '1280px' },
  { width: 1920, height: 1080, name: '1920px' },
] as const

test.describe('WCAG 2.2 AA Accessibility & Multi-Viewport Verification', () => {
  test('passes automated axe-core scan with zero serious or critical violations across key routes', async ({
    page,
  }) => {
    const screenshotDir = process.env.SCREENSHOT_DIR?.trim()

    for (const route of A11Y_ROUTES) {
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto(route.path, { waitUntil: 'networkidle' })
      await expect(page.getByText(route.waitForText)).toBeVisible()

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()

      const seriousOrCritical = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      )
      expect(
        seriousOrCritical,
        `axe serious/critical violations on ${route.path}: ${JSON.stringify(
          seriousOrCritical.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
        )}`,
      ).toEqual([])

      if (screenshotDir) {
        await page.screenshot({
          path: path.join(screenshotDir, `route-${route.label}-1280px.png`),
          fullPage: true,
        })
      }
    }
  })

  test('renders cleanly without horizontal overflow at 390, 768, 1280, and 1920px viewports', async ({
    page,
  }) => {
    const screenshotDir = process.env.SCREENSHOT_DIR?.trim()

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.goto('/', { waitUntil: 'networkidle' })
      await expect(page.getByText(/The sovereign ledger/i)).toBeVisible()

      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }))
      expect(
        metrics.scrollWidth,
        `horizontal overflow at ${vp.name}: scroll=${metrics.scrollWidth} client=${metrics.clientWidth}`,
      ).toBeLessThanOrEqual(metrics.clientWidth + 2)

      if (screenshotDir) {
        await page.screenshot({
          path: path.join(screenshotDir, `home-${vp.name}.png`),
          fullPage: false,
        })
      }
    }
  })
})
