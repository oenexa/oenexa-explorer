import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import path from 'node:path'

const A11Y_ROUTES = [
  { path: '/', label: 'overview', waitForText: /The sovereign ledger/i },
  { path: '/blocks', label: 'blocks', waitForText: /Live Recent Blocks/i },
  { path: '/block/105', label: 'block-105', waitForText: /Block #105 Details/i },
  { path: '/validators', label: 'validators', waitForText: /HEALTHY_BFT_POS/i },
  { path: '/wallet', label: 'wallet', waitForText: /Encrypted ONXC Wallet Vault/i },
  { path: '/buy', label: 'buy', waitForText: /Buy ONXC & Payment Checkout/i },
  { path: '/build', label: 'build', waitForText: /Build on ONX Chain/i },
  { path: '/security', label: 'security', waitForText: /Phases 1–7\.10 Verified/i },
] as const

const VIEWPORTS = [
  { width: 390, height: 844, name: '390px' },
  { width: 768, height: 1024, name: '768px' },
  { width: 1280, height: 800, name: '1280px' },
  { width: 1440, height: 900, name: '1440px' },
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

      if (screenshotDir && test.info().project.name === 'chromium') {
        await page.screenshot({
          path: path.join(screenshotDir, `route-${route.label}-1280px.png`),
          fullPage: true,
        })
      }
    }
  })

  test('button contrast colors change atomically on dark and light themes', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/', { waitUntil: 'networkidle' })
    const root = page.locator('html')
    const primary = page.locator('.btn.primary').filter({ hasText: /Explore ONX Chain/i })
    await expect(primary).toBeVisible()

    for (const scheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme: scheme })
      await expect(root).toHaveAttribute('data-theme', scheme)
      const transitions = await primary.evaluate((button) =>
        getComputedStyle(button).transitionProperty.split(',').map((property) => property.trim()),
      )
      expect(transitions).toEqual(['transform', 'box-shadow', 'border-color'])
    }

    await page.goto('/block/105', { waitUntil: 'networkidle' })
    const refresh = page.locator('.btn-sm.secondary').filter({ hasText: /Refresh Feed/i })
    await expect(refresh).toBeVisible()
    await expect(refresh).toHaveCSS('transition-property', 'transform, box-shadow, border-color')
  })

  test('renders cleanly without horizontal overflow across 390, 768, 1280, 1440, and 1920px viewports', async ({
    page,
  }, testInfo) => {
    test.setTimeout(60_000)
    const screenshotDir = process.env.SCREENSHOT_DIR?.trim()

    for (const vr of A11Y_ROUTES) {
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height })
        await page.goto(vr.path, { waitUntil: 'networkidle' })
        await expect(page.getByText(vr.waitForText)).toBeVisible()

        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }))
        expect(
          metrics.scrollWidth,
          `horizontal overflow on ${vr.path} at ${vp.name}: scroll=${metrics.scrollWidth} client=${metrics.clientWidth}`,
        ).toBeLessThanOrEqual(metrics.clientWidth + 2)

        if (screenshotDir && testInfo.project.name === 'chromium') {
          await page.screenshot({
            path: path.join(screenshotDir, `${vr.label}-${vp.name}.png`),
            fullPage: false,
          })
        }
      }
    }
  })

  test.describe('Automatic OS Light Mode', () => {
    test.use({ colorScheme: 'light', viewport: { width: 1440, height: 900 } })

    test('automatically adapts to OS prefers-color-scheme: light with zero serious or critical violations', async ({
      page,
    }, testInfo) => {
      const screenshotDir = process.env.SCREENSHOT_DIR?.trim()

      for (const route of [A11Y_ROUTES[0], A11Y_ROUTES[5]]) {
        await page.goto(route.path, { waitUntil: 'networkidle' })
        await expect(page.getByText(route.waitForText)).toBeVisible()
        const mediaState = await page.evaluate(() => ({
          light: window.matchMedia('(prefers-color-scheme: light)').matches,
          dark: window.matchMedia('(prefers-color-scheme: dark)').matches,
          theme: document.documentElement.getAttribute('data-theme'),
          mode: document.documentElement.getAttribute('data-theme-mode'),
        }))
        expect(mediaState, `mediaState on ${route.path}`).toMatchObject({
          light: true,
          theme: 'light',
          mode: 'system',
        })

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze()

        const seriousOrCritical = results.violations.filter(
          (v) => v.impact === 'serious' || v.impact === 'critical',
        )
        expect(
          seriousOrCritical,
          `light-mode axe serious/critical violations on ${route.path}: ${JSON.stringify(
            seriousOrCritical.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
          )}`,
        ).toEqual([])

        if (screenshotDir && testInfo.project.name === 'chromium') {
          await page.screenshot({
            path: path.join(screenshotDir, `${route.label}-light-1440px.png`),
            fullPage: false,
          })
        }
      }
    })
  })
})
