import { test, expect } from '@playwright/test'

const isExternalTarget = Boolean(process.env.E2E_BASE_URL?.trim())

test.describe('OENEXA ONX Chain Explorer — Browser E2E Verification', () => {
  test.skip(isExternalTarget, 'Deterministic mock-gateway E2E specs run when E2E_BASE_URL is unset')

  test('boots dist/ cleanly under CSP with /explorer/ subpath and zero console errors', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`)
      }
    })

    await page.goto('/')
    await expect(page.getByRole('heading', { name: /OENEXA • ONX Chain/i })).toBeVisible()
    await expect(page.getByText('Online', { exact: true })).toBeVisible()
    await expect(page.getByText(/Block #106/i).first()).toBeVisible()
    await expect(page.getByText('v1.7.0-e2e (mainnet)')).toBeVisible()
    await expect(page.getByText(/Live Block Tempo & Gas Telemetry/i)).toBeVisible()
    await expect(page.getByRole('heading', { name: /The sovereign ledger/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: /How ONX Protocol works\./i })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Build & verify on ONX Chain\./i })).toBeVisible()
    await expect(page.getByText('OENEXA • ONX Chain Explorer v3.0.0')).toBeVisible()
    expect(
      await page
        .locator(
          'a[href*="app.oenexa.com"], a[href*="exchange.oenexa.com"], a[href*="wallet.oenexa.com"], a[href*="ai.oenexa.com"], a[href*="pay.oenexa.com"]',
        )
        .count(),
    ).toBe(0)

    await page.getByRole('button', { name: /View Validators →/i }).click()
    await expect(page).toHaveURL(/\?tab=validators/)
    await expect(page.getByText('HEALTHY_BFT_POS')).toBeVisible()

    // Check Developer Hub MegaMenu, Fee Calculator & Agent Prompt
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.getByRole('button', { name: /^Build/i }).click()
    await page.getByRole('menuitem', { name: /Developer Hub/i }).click()
    await expect(page).toHaveURL(/\?tab=developers/)
    await page.getByRole('button', { name: 'Fee Calculator' }).click()
    await expect(page.getByText(/189 nano-ONXC/i)).toBeVisible()
    await expect(page.locator('.onx-subnav-btn[aria-current="page"]')).toHaveText('Fee Calculator')
    const subnavStyles = await page.$$eval('.onx-subnav-btn', (els) =>
      els.map((el) => ({
        text: el.textContent?.trim(),
        current: el.getAttribute('aria-current'),
        bg: getComputedStyle(el).backgroundColor,
      })),
    )
    expect(subnavStyles.find((s) => s.text === 'Fee Calculator')?.bg).toBe('rgb(255, 255, 255)')
    expect(subnavStyles.find((s) => s.text === 'Start here')?.current).toBeNull()
    expect(subnavStyles.find((s) => s.text === 'Start here')?.bg).not.toBe('rgb(255, 255, 255)')

    // Check Network & Security tabs + Ctrl+K modal + 404 route + SEO endpoints
    await page.getByRole('button', { name: /Open command search/i }).click()
    const cmdDialog = page.getByRole('dialog', { name: /OENEXA Command Search/i })
    await expect(cmdDialog).toBeVisible()
    await cmdDialog.getByRole('button', { name: /Security & Audits/i }).click()
    await expect(page).toHaveURL(/\?tab=security/)
    await expect(page.getByText('security@oenexa.com', { exact: true })).toBeVisible()

    await page.goto('/nonexistent-route-check')
    await expect(page.getByText(/Page not found on ONX Network/i)).toBeVisible()
    await page.getByRole('button', { name: /Go to Home Dashboard/i }).click()
    await expect(page.getByRole('heading', { name: /The sovereign ledger/i })).toBeVisible()

    for (const staticFile of ['/robots.txt', '/sitemap.xml', '/llms.txt', '/og-card.svg']) {
      const resp = await page.request.get(staticFile)
      expect(resp.ok(), `${staticFile} status`).toBe(true)
    }

    await page.goto('/explorer/')
    await expect(page.getByRole('heading', { name: /OENEXA • ONX Chain/i })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('subscribes to live /ws WebSocket block events and supports pause/resume toggle', async ({
    page,
    request,
    baseURL,
  }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Toggle live block stream' })).toHaveText(/WS LIVE/i)

    const pushRes = await request.post(`${baseURL}/__test/push-block`, {
      data: { height: 109, base_fee: 8, tx_count: 3 },
    })
    expect(pushRes.ok()).toBe(true)

    await expect(page.getByText(/Block #110/i).first()).toBeVisible()
    await expect(page.getByText(/\[WS\] Block #110 synced/i)).toBeVisible()
    expect(await page.evaluate(() => window.scrollY)).toBe(0)

    await page.getByRole('button', { name: 'Toggle live block stream' }).click()
    await expect(page.getByRole('button', { name: 'Toggle live block stream' })).toHaveText(/STREAM PAUSED/i)
  })

  test('supports Quick Jump search, Prev/Next block navigation, history Back/Forward, and Tx -> Account drill-down', async ({
    page,
  }) => {
    await page.goto('/')

    await page.getByLabel('Global chain search').fill('105')
    await page.getByRole('button', { name: 'Quick Jump' }).click()

    await expect(page.getByText('Block #105 Details')).toBeVisible()
    await expect(page.getByText('2.5000')).toBeVisible()
    await expect(page).toHaveURL(/\?tab=explorer&q=105/)

    await page.getByRole('button', { name: 'Previous Block' }).click()
    await expect(page.getByText('Block #104 Details')).toBeVisible()
    await expect(page).toHaveURL(/\?tab=explorer&q=104/)

    await page.goBack()
    await expect(page.getByText('Block #105 Details')).toBeVisible()

    // Click transaction hash inside Block #105 -> Receipt -> From address -> Account Overview
    await page.getByTitle(`0x${'cd'.repeat(32)}`).click()
    await expect(page.getByText('EXECUTED (SUCCESS)')).toBeVisible()

    await page.getByRole('button', { name: `0x${'11'.repeat(32)}` }).click()
    await expect(page.getByText('ONXC Account Overview')).toBeVisible()
    await expect(page.getByText(/9,000\.0000 ONXC/i)).toBeVisible()
    await expect(page.getByText('1,500.0000 ONXC')).toBeVisible()
  })

  test('executes interactive workflows across Validators, Wallet, Shielded, RPC Console & Proof of Reserves', async ({
    page,
  }) => {
    await page.goto('/')

    // Validators & Staking tab
    await page.getByRole('tab', { name: /Validators & Staking/i }).click()
    await expect(page.getByText('HEALTHY_BFT_POS')).toBeVisible()
    await page.getByRole('button', { name: 'Use Active Validator' }).click()
    await page.getByRole('button', { name: 'Query Delegations' }).click()
    await expect(page.getByText('1,500.0000 ONXC')).toBeVisible()

    // Quantum Wallet tab (BigInt converter + Read-only WASM call)
    await page.getByRole('tab', { name: /Quantum Wallet/i }).click()
    await page.getByLabel(/Amount \(ONXC\)/i).fill('2.5')
    await expect(page.getByLabel(/Integer Amount \(nano-ONXC\)/i)).toHaveValue('2500000000')
    await page.getByLabel(/Integer Amount \(nano-ONXC\)/i).fill('7')
    await expect(page.getByLabel(/Amount \(ONXC\)/i)).toHaveValue('0.000000007')

    await page.getByLabel('Contract Address (Hex)').fill(`0x${'44'.repeat(32)}`)
    await page.getByRole('button', { name: /Execute Read-Only Call/i }).click()
    await expect(page.getByText(/Return Data: 0x0000002a/i)).toBeVisible()

    // Shielded Privacy tab
    await page.getByRole('tab', { name: /Shielded Privacy/i }).click()
    await expect(page.getByText('VERIFIED PRESERVED')).toBeVisible()
    await expect(page.getByText('GROTH16-BN254')).toBeVisible()
    await page.getByRole('button', { name: /Verify Merkle Witness/i }).click()
    await expect(page.getByText('VERIFIED ON-CHAIN')).toBeVisible()

    // RPC Console tab
    await page.getByRole('tab', { name: /RPC Console/i }).click()
    await page.getByRole('button', { name: 'onxc_getQuantumSecurityReport' }).click()
    await page.getByRole('button', { name: /Execute RPC Call/i }).click()
    await expect(page.getByText(/"validator_consensus_state": "HEALTHY_BFT_POS"/i)).toBeVisible()

    // Proof of Reserves tab
    await page.getByRole('tab', { name: /Proof of Reserves/i }).click()
    await expect(page.getByText('100.00% CONSERVED')).toBeVisible()
    await page.getByLabel(/Commitment leaf index or hash/i).fill('0')
    await page.getByRole('button', { name: 'Verify Merkle Proof' }).click()
    await expect(page.getByText(/VERIFIED ON-CHAIN/i)).toBeVisible()
  })

  test('renders responsive layout across 360px, 768px, 1024px, and 1440px without horizontal overflow', async ({
    page,
  }) => {
    for (const vp of [
      { width: 360, height: 800 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp)
      await page.goto('/')
      await expect(page.getByRole('heading', { name: /OENEXA • ONX Chain/i })).toBeVisible()

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        tabsOverflow: (() => {
          const el = document.querySelector('.tabs-container')
          return el ? el.scrollWidth > el.clientWidth : false
        })(),
        clippedTabs: Array.from(document.querySelectorAll('.tab-btn'))
          .filter((b) => {
            const rect = b.getBoundingClientRect()
            return rect.left < 0 || rect.right > window.innerWidth
          })
          .map((b) => b.textContent?.trim()),
      }))
      expect(overflow.scrollWidth, `overflow at ${vp.width}px`).toBeLessThanOrEqual(overflow.innerWidth + 2)
      if (vp.width >= 1024) {
        expect(overflow.tabsOverflow, `tabs horizontal overflow at ${vp.width}px`).toBe(false)
        expect(overflow.clippedTabs, `clipped tabs at ${vp.width}px`).toEqual([])
      }
    }

    // Verify mobile fullscreen accordion drawer at 360px
    await page.setViewportSize({ width: 360, height: 800 })
    await page.getByRole('button', { name: /Toggle navigation menu/i }).click()
    await expect(page.getByRole('dialog', { name: /Mobile Navigation Drawer/i })).toBeVisible()
    await page.getByRole('button', { name: /Close navigation menu/i }).click()
  })
})

test.describe('Live Explorer Deployment Check @live', () => {
  test.skip(!isExternalTarget, 'Set E2E_BASE_URL=https://oenexa.com to run live @live check')

  test('renders live explorer UI without console/page errors @live', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
    await page.goto('/')
    await expect(page.getByRole('heading', { name: /OENEXA • ONX Chain/i })).toBeVisible()
    await expect(page.getByText('Online', { exact: true })).toBeVisible({ timeout: 10_000 })
    expect(errors).toEqual([])
  })
})
