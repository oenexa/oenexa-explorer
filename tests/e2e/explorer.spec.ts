import { test, expect, type Page } from '@playwright/test'

const BASE_URL = process.env.E2E_BASE_URL || ''
const TX_HASH = `0x${'cd'.repeat(32)}`
const VAL_ADDR = `0x${'11'.repeat(32)}`
const EVM_ADDR_40 = `0x${'33'.repeat(20)}`

function attachErrorCollectors(page: Page) {
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const serverErrors: string[] = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text())
    }
  })
  page.on('pageerror', (err) => {
    pageErrors.push(err.message)
  })
  page.on('response', (res) => {
    if (res.status() >= 500 && !res.url().includes('/__test/')) {
      serverErrors.push(`${res.status()} ${res.url()}`)
    }
  })

  return { consoleErrors, pageErrors, serverErrors }
}

test.describe('OENEXA ONX Chain Portal — Comprehensive Step-by-Step E2E Suite', () => {
  test.skip(Boolean(BASE_URL), 'Skipped local mock suite when E2E_BASE_URL points to a live deployment')

  test('Step 1: Security headers, SEO endpoints, blocked metrics, subpath /explorer/ & 404 recovery', async ({
    page,
    request,
  }) => {
    const errors = attachErrorCollectors(page)

    const rootRes = await page.goto('/', { waitUntil: 'networkidle' })
    expect(rootRes?.status()).toBe(200)
    const headers = rootRes?.headers() || {}
    expect(headers['x-frame-options']).toBe('SAMEORIGIN')
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
    expect(headers['permissions-policy']).toContain('camera=()')
    expect(headers['cross-origin-opener-policy']).toBe('same-origin')
    expect(headers['content-security-policy']).toContain("script-src 'self' 'wasm-unsafe-eval'")
    expect(headers['content-security-policy']).toContain("object-src 'none'")
    expect(headers['content-security-policy']).not.toContain('http: wss: ws:')
    expect(headers['content-security-policy']).not.toContain("'unsafe-eval'")

    const wasmHead = await request.head(`${BASE_URL}/wasm/onx-wallet.wasm`)
    expect(wasmHead.status()).toBe(200)
    expect(wasmHead.headers()['content-type'] || '').toContain('application/wasm')

    // Blocked internal endpoints and probe routes
    expect((await request.get('/metrics')).status()).toBe(403)
    expect((await request.get('/actuator/health')).status()).toBe(403)
    expect((await request.get('/healthz')).status()).toBe(200)
    expect((await request.get('/api/health/live')).status()).toBe(200)
    expect((await request.get('/api/health/ready')).status()).toBe(200)

    // SEO & AI discovery resources
    const robots = await request.get('/robots.txt')
    expect(robots.status()).toBe(200)
    expect(await robots.text()).toContain('Sitemap: https://oenexa.com/sitemap.xml')

    const sitemap = await request.get('/sitemap.xml')
    expect(sitemap.status()).toBe(200)
    expect(await sitemap.text()).toContain('<urlset')

    const llms = await request.get('/llms.txt')
    expect(llms.status()).toBe(200)
    expect(await llms.text()).toContain('ONXC')

    const og = await request.get('/og-card.svg')
    expect(og.status()).toBe(200)

    // Semantic landmark & heading hierarchy
    await expect(page.locator('a.skip-link')).toHaveAttribute('href', '#main-content')
    await expect(page.locator('main#main-content h1')).toHaveCount(1)
    await expect(page.getByText(/The sovereign ledger/i)).toBeVisible()
    await expect(page).toHaveTitle(/OENEXA • ONX Chain Explorer/i)

    // No legacy unrelated domain bars
    await expect(page.getByText(/OENEXA ECOSYSTEM/i)).toHaveCount(0)
    expect(
      await page
        .locator(
          'a[href*="app.oenexa.com"], a[href*="exchange.oenexa.com"], a[href*="wallet.oenexa.com"], a[href*="ai.oenexa.com"], a[href*="pay.oenexa.com"]',
        )
        .count(),
    ).toBe(0)

    // /explorer/ legacy query deep link redirects cleanly to clean path URL
    const explorerSub = await page.goto('/explorer/?tab=validators', { waitUntil: 'networkidle' })
    expect(explorerSub?.status()).toBe(200)
    await expect(page).toHaveURL(/\/explorer\/validators$/)
    await expect(page.getByText('HEALTHY_BFT_POS')).toBeVisible()

    // Unknown path or route recovers via 404 screen
    await page.goto('/nonexistent-route', { waitUntil: 'networkidle' })
    await expect(page.getByText(/HTTP 404 • ROUTE NOT FOUND/i)).toBeVisible()
    await page.getByRole('button', { name: /Go to Home Dashboard/i }).click()
    await expect(page.getByText(/The sovereign ledger/i)).toBeVisible()

    expect(errors.consoleErrors).toEqual([])
    expect(errors.pageErrors).toEqual([])
    expect(errors.serverErrors).toEqual([])
  })

  test('Step 2: MegaMenu, keyboard tablist navigation, Command Search (Ctrl+K) & RPC endpoint security guard', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page)
    await page.goto('/', { waitUntil: 'networkidle' })

    // Single-header primary nav & Build / Security mega menu dropdowns + Escape dismiss
    const primaryNav = page.getByRole('navigation', { name: 'Primary site navigation' })
    await primaryNav.getByRole('button', { name: /Build/i }).click()
    const buildMenu = page.getByRole('menu', { name: /Build submenu/i })
    await expect(buildMenu).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')
    await expect(buildMenu).toBeHidden()

    await primaryNav.getByRole('button', { name: /Security/i }).click()
    const secMenu = page.getByRole('menu', { name: /Security submenu/i })
    await expect(secMenu).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(secMenu).toBeHidden()

    // Primary nav button routing + dynamic document.title (zero second tab strip)
    await expect(page.getByRole('tablist')).toHaveCount(0)
    await primaryNav.getByRole('button', { name: 'Blocks' }).click()
    await expect(page).toHaveURL(/\/blocks$/)
    await expect(page).toHaveTitle(/Block & Tx Explorer/i)

    await primaryNav.getByRole('button', { name: /Security/i }).click()
    await page.getByRole('menuitem', { name: /Security & Audits/i }).click()
    await expect(page).toHaveURL(/\/security$/)
    await expect(page).toHaveTitle(/Security & Cryptography/i)

    await primaryNav.getByRole('button', { name: 'Overview' }).click()
    await expect(page).toHaveTitle(/OENEXA • ONX Chain Explorer/i)

    // Ctrl+K Command Search RPC Endpoint guard (blocks javascript:, protocol-relative //, empty)
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: /OENEXA Command Search/i })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Change RPC' }).click()
    const rpcInput = dialog.getByLabel('RPC Endpoint')
    await rpcInput.fill('javascript:alert(1)')
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(dialog.getByRole('alert')).toContainText(/http:\/\/, https:\/\/, or relative \/rpc/i)

    await rpcInput.fill('//evil.example/rpc')
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(dialog.getByRole('alert')).toContainText(/Protocol-relative/i)
    await dialog.getByRole('button', { name: 'Cancel' }).click()

    // Command Search route navigation
    const paletteInput = dialog.getByLabel('Command palette search input')
    await paletteInput.fill('Developer Hub')
    await dialog.getByRole('button', { name: /Developer Hub/i }).click()
    await expect(page.getByText(/Build on ONX Chain/i)).toBeVisible()
    await expect(page).toHaveURL(/\/build$/)

    // Open Command Search again to jump directly to Block #105
    await page.getByRole('button', { name: /Open command search/i }).click()
    await page.getByLabel('Command palette search input').fill('105')
    await page.getByRole('button', { name: 'Inspect Query' }).click()
    await expect(page.getByText(/Block #105 Details/i)).toBeVisible()

    expect(errors.consoleErrors).toEqual([])
    expect(errors.pageErrors).toEqual([])
    expect(errors.serverErrors).toEqual([])
  })

  test('Step 3: Live /ws WebSocket block subscription, SSE fallback, and pause/resume toggle', async ({
    page,
    request,
    context,
  }) => {
    const errors = attachErrorCollectors(page)
    await page.goto('/', { waitUntil: 'networkidle' })

    const streamBtn = page.getByRole('button', { name: /Toggle live block stream/i })
    await expect(streamBtn).toContainText('WS Live', { timeout: 10000 })

    // Push simulated new block over gateway -> broadcasts live over /ws
    const pushRes = await request.post('/__test/push-block', {
      data: { tx_count: 4, base_fee: 9 },
    })
    expect(pushRes.ok()).toBe(true)
    const { tipHeight: nextTip } = (await pushRes.json()) as { tipHeight: number }

    await expect(streamBtn).toContainText(`Block #${nextTip}`, { timeout: 10000 })
    await expect(page.locator('.terminal-body')).toContainText(`[WS] Block #${nextTip} synced`, { timeout: 10000 })

    // LiveTerminal auto-scroll stays scoped (must not hijack viewport scroll)
    const scrollY = await page.evaluate(() => window.scrollY)
    expect(scrollY).toBe(0)

    // Pause / Resume stream toggle
    await streamBtn.click()
    await expect(streamBtn).toContainText(`Paused • Block #${nextTip}`)
    await streamBtn.click()
    await expect(streamBtn).toContainText('WS Live', { timeout: 10000 })

    // Verify automatic SSE fallback when WebSocket upgrade fails
    const ssePage = await context.newPage()
    const sseErrors = attachErrorCollectors(ssePage)
    await ssePage.routeWebSocket('**/ws', (ws) => {
      void ws.close({ code: 1006, reason: 'Simulated WS outage' })
    })
    await ssePage.goto('/', { waitUntil: 'networkidle' })
    await expect(ssePage.getByRole('button', { name: /Toggle live block stream/i })).toContainText('SSE Live', {
      timeout: 10000,
    })
    await expect(ssePage.locator('.terminal-body')).toContainText('Server-Sent Events', { timeout: 10000 })
    await ssePage.close()

    expect(errors.consoleErrors).toEqual([])
    expect(errors.pageErrors).toEqual([])
    expect(sseErrors.pageErrors).toEqual([])
  })

  test('Step 4: Block, Tx Receipt, 40-hex & 64-hex Account Explorer, Prev/Next, "/" hotkey, History & Errors', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page)
    await page.goto('/blocks', { waitUntil: 'networkidle' })

    // "/" hotkey focuses block search input outside inputs
    await page.locator('h1.tab-title').click()
    await page.keyboard.press('/')
    const explorerInput = page.getByPlaceholder(/Block height or 32-byte hash/i)
    await expect(explorerInput).toBeFocused()

    // Search block 105 -> inspect Tx -> inspect Account
    const searchBtn = page.getByRole('button', { name: 'Search', exact: true })
    await explorerInput.fill('105')
    await searchBtn.click()
    await expect(page.getByText(/Block #105 Details/i)).toBeVisible()
    await expect(page).toHaveURL(/\/block\/105$/)

    await page.getByTitle(new RegExp(TX_HASH, 'i')).click()
    await expect(page.getByText(/EXECUTED \(SUCCESS\)/i)).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/tx/(0x)?${TX_HASH}$`))

    await page.getByRole('button', { name: VAL_ADDR }).click()
    await expect(page.getByText(/ONXC Account Overview/i)).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/address/(0x)?${'11'.repeat(32)}$`))
    await expect(page.getByText(/9,000\.0000 ONXC/i)).toBeVisible()
    await expect(page.getByText('Confirmed Nonce: 12')).toBeVisible()

    // 40-hex EVM-style address lookup
    await explorerInput.fill(EVM_ADDR_40)
    await searchBtn.click()
    await expect(page.getByText(/ONXC Account Overview/i)).toBeVisible()
    await expect(page).toHaveURL(/\/address\//)

    // Prev / Next block navigation & popstate Back/Forward
    await explorerInput.fill('105')
    await searchBtn.click()
    await expect(page.getByText(/Block #105 Details/i)).toBeVisible()

    await page.getByRole('button', { name: 'Previous Block' }).click()
    await expect(page.getByText(/Block #104 Details/i)).toBeVisible()
    await expect(page).toHaveURL(/\/block\/104$/)

    await page.goBack()
    await expect(page.getByText(/Block #105 Details/i)).toBeVisible()
    await page.goForward()
    await expect(page.getByText(/Block #104 Details/i)).toBeVisible()

    // Non-existent block produces clean error alert
    await explorerInput.fill('999999')
    await searchBtn.click()
    await expect(page.getByRole('alert')).toContainText(/not found/i)

    expect(errors.consoleErrors).toEqual([])
    expect(errors.pageErrors).toEqual([])
    expect(errors.serverErrors).toEqual([])
  })

  test('Step 5: Validators & Staking, Quantum Wallet, BigInt converter, WASM call & raw tx validation', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page)
    await page.goto('/', { waitUntil: 'networkidle' })
    const primaryNav = page.getByRole('navigation', { name: 'Primary site navigation' })

    // Validators & Staking
    await primaryNav.getByRole('button', { name: 'Validators' }).click()
    await expect(page.getByText('HEALTHY_BFT_POS')).toBeVisible()
    await expect(page.getByText('15.00%')).toBeVisible()
    await expect(page.getByText('11.20%')).toBeVisible()

    await page.getByLabel('Delegator address').fill('not-a-hex-addr')
    await page.getByRole('button', { name: /Query Delegations/i }).click()
    await expect(page.getByRole('alert')).toContainText(/32-byte \(64-hex\) or 20-byte/i)

    await page.getByRole('button', { name: /Use Active Validator/i }).click()
    await page.getByRole('button', { name: /Query Delegations/i }).click()
    await expect(page.getByText('1,500.0000 ONXC')).toBeVisible()

    // Quantum Wallet
    await primaryNav.getByRole('button', { name: 'Wallet' }).click()
    await page.getByRole('button', { name: /Generate post-quantum keypair/i }).click()
    await expect(page.getByText(/Read-only address format preview/i)).toBeVisible()

    await page.getByRole('button', { name: /Load Genesis Validator/i }).click()
    await expect(page.getByText(/9,000\.0000 ONXC/)).toBeVisible()

    // Precision BigInt converter + validation on 10 decimals
    const onxcInput = page.getByLabel(/Amount \(ONXC\)/i)
    const nanoInput = page.getByLabel(/Integer Amount \(nano-ONXC\)/i)
    await onxcInput.fill('12.345678901')
    await expect(nanoInput).toHaveValue('12345678901')
    await onxcInput.fill('1.1234567890')
    await expect(page.getByRole('alert')).toContainText(/9 decimal/i)
    await nanoInput.fill('7')
    await expect(onxcInput).toHaveValue('0.000000007')

    // Signed raw tx validation + broadcast
    await page.getByLabel(/Signed Raw Transaction Hex/i).fill('0x123')
    await page.getByRole('button', { name: /Broadcast Signed Raw Transaction/i }).click()
    await expect(page.getByRole('alert')).toContainText(/valid signed gob-encoded/i)

    await page.getByLabel(/Signed Raw Transaction Hex/i).fill(`0x${'ab'.repeat(40)}`)
    await page.getByRole('button', { name: /Broadcast Signed Raw Transaction/i }).click()
    await expect(page.getByText(`0x${'ef'.repeat(32)}`)).toBeVisible()

    // Read-only WASM contract call
    await page.getByLabel(/Contract Address \(Hex\)/i).fill(EVM_ADDR_40)
    await page.getByLabel(/Calldata Payload/i).fill('0xabcdef01')
    await page.getByRole('button', { name: /Execute Read-Only Call/i }).click()
    await expect(page.getByText('0x0000002a')).toBeVisible()

    expect(errors.consoleErrors).toEqual([])
    expect(errors.pageErrors).toEqual([])
    expect(errors.serverErrors).toEqual([])
  })

  test('Step 5B: Real Go WASM encrypted wallet creation, reload persistence, wrong-password rejection & ML-DSA-65 signing', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page)
    await page.goto('/wallet', { waitUntil: 'networkidle' })

    await page.getByRole('button', { name: 'Create Encrypted Wallet' }).click()
    await page.getByLabel(/Wallet Label/i).fill('Treasury WASM E2E')
    await page.getByLabel(/Keystore Password \(Min 8 Chars\)/i).fill('StrongOnxPass!2026')
    await page.getByLabel(/Confirm Password/i).fill('StrongOnxPass!2026')
    await page.getByRole('button', { name: /Generate & Encrypt Wallet/i }).click()

    const phraseEl = page.getByTestId('revealed-backup-phrase')
    await expect(phraseEl).toBeVisible({ timeout: 25000 })
    const backupPhrase = (await phraseEl.innerText()).trim()
    expect(backupPhrase).toMatch(/^onx2-/)

    const createdAddr = await page.locator('#wallet-address-input').inputValue()
    expect(createdAddr).toMatch(/^0x[0-9a-f]{64}$/i)

    // Verify localStorage stores encrypted Argon2id JSON only, never plaintext secrets
    const rawVault = await page.evaluate(() => window.localStorage.getItem('onxc_encrypted_wallets_v1') || '')
    expect(rawVault).not.toContain('StrongOnxPass!2026')
    expect(rawVault).not.toContain('onx2-')
    const parsedVault = JSON.parse(rawVault)
    expect(parsedVault).toHaveLength(1)
    const parsedKeystore = JSON.parse(parsedVault[0].keystoreJson)
    expect(parsedKeystore.kdf).toBe('argon2id')
    expect(parsedKeystore.cipher).toBe('aes256gcm')
    expect(parsedKeystore.cipher_params?.ciphertext).toBeTruthy()

    await page.getByRole('button', { name: /Dismiss Backup Phrase/i }).click()
    await expect(phraseEl).toBeHidden()

    // Verify wrong password rejection
    await page.getByRole('button', { name: 'Verify Unlock' }).click()
    await page.getByLabel(/Verify Password for/i).fill('WrongPassword999!')
    await page.getByRole('button', { name: /Verify Keystore Password/i }).click()
    await expect(page.getByRole('alert')).toContainText(/decryption failed/i)

    // Reload and confirm persistence + balance sync
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.locator('#active-wallet-select')).toBeVisible()
    await expect(page.locator('#wallet-address-input')).toHaveValue(createdAddr)

    // Sign a real ML-DSA-65 + gob transaction locally in Go WASM and broadcast
    await page.getByLabel(/Recipient Address \(Hex\)/i).fill(`0x${'ab'.repeat(32)}`)
    await page.getByLabel(/Value to Send \(ONXC\)/i).fill('1.25')
    await page.getByLabel(/Authorize with Keystore Password/i).fill('StrongOnxPass!2026')
    await page.getByRole('button', { name: /Sign & Broadcast Transaction/i }).click()

    await expect(page.getByText(/Transaction Broadcasted! Hash: 0x[0-9a-f]{64}/i)).toBeVisible({ timeout: 25000 })

    // Verify zero horizontal overflow on WalletTab at 360px mobile
    await page.setViewportSize({ width: 360, height: 800 })
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 2)

    expect(errors.consoleErrors).toEqual([])
    expect(errors.pageErrors).toEqual([])
    expect(errors.serverErrors).toEqual([])
  })

  test('Step 6: Shielded Privacy, Proof of Reserves solvency + fail-closed offline guard & RPC Console', async ({
    page,
    context,
  }) => {
    const errors = attachErrorCollectors(page)
    await page.goto('/', { waitUntil: 'networkidle' })
    const primaryNav = page.getByRole('navigation', { name: 'Primary site navigation' })

    // Shielded Privacy + Witness verification (via Security mega menu)
    await primaryNav.getByRole('button', { name: /Security/i }).click()
    await page.getByRole('menuitem', { name: /Shielded Privacy/i }).click()
    await expect(page.getByText('VERIFIED PRESERVED')).toBeVisible()
    await expect(page.getByText('GROTH16-BN254')).toBeVisible()

    await page.getByLabel(/Leaf Index or 32-Byte Commitment Hex/i).fill('invalid-witness-input')
    await page.getByRole('button', { name: /Verify Merkle Witness/i }).click()
    await expect(page.getByRole('alert')).toContainText(/non-negative leaf index or 32-byte/i)

    await page.getByLabel(/Leaf Index or 32-Byte Commitment Hex/i).fill('0')
    await page.getByRole('button', { name: /Verify Merkle Witness/i }).click()
    await expect(page.getByText('VERIFIED ON-CHAIN')).toBeVisible()

    // Proof of Reserves Solvency & Merkle Self-Audit
    await primaryNav.getByRole('button', { name: /Security/i }).click()
    await page.getByRole('menuitem', { name: /Proof of Reserves/i }).click()
    await expect(page.getByText('100.00% CONSERVED')).toBeVisible()
    await expect(page.getByText('5,000,000 ONXC')).toBeVisible()

    await page.getByLabel(/Commitment leaf index or hash/i).fill('0')
    await page.getByRole('button', { name: /Verify Merkle Proof/i }).click()
    await expect(page.getByText(/VERIFIED ON-CHAIN/i)).toBeVisible()

    // Fail-closed Proof of Reserves check when RPC is offline
    const offlinePage = await context.newPage()
    await offlinePage.route('**/rpc', (route) => route.abort('failed'))
    await offlinePage.goto('/reserves', { waitUntil: 'domcontentloaded' })
    await expect(offlinePage.getByText('UNVERIFIED', { exact: true })).toBeVisible({ timeout: 10000 })
    await offlinePage.close()

    // RPC Console: validation, reset, template execution, and copy button
    await primaryNav.getByRole('button', { name: /Build/i }).click()
    await page.getByRole('menuitem', { name: /JSON-RPC Console/i }).click()
    await page.getByLabel(/Parameters \(JSON array\)/i).fill('{not-array}')
    await page.getByRole('button', { name: /Execute RPC Call/i }).click()
    await expect(page.getByRole('alert')).toBeVisible()

    await page.getByRole('button', { name: 'Reset Template' }).click()
    await page.getByRole('button', { name: 'onxc_getQuantumSecurityReport' }).click()
    await page.getByRole('button', { name: /Execute RPC Call/i }).click()
    await expect(page.getByText(/"quantum_security_level":/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /Copy JSON-RPC response/i })).toBeVisible()

    expect(errors.consoleErrors).toEqual([])
    expect(errors.pageErrors).toEqual([])
    expect(errors.serverErrors).toEqual([])
  })

  test('Step 7: Developer Hub subnav + EIP-1559 fee validation, Network Benchmarks & Security disclosures', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page)
    await page.goto('/build', { waitUntil: 'networkidle' })
    const primaryNav = page.getByRole('navigation', { name: 'Primary site navigation' })

    // Start here view + copy CTA
    await expect(page.getByText(/Build on ONX Chain/i)).toBeVisible()
    await expect(page.getByRole('link', { name: /Read ONX Academy Docs/i })).toHaveAttribute(
      'href',
      'https://academy.oenexa.com/',
    )

    // Fee Calculator subnav + exact gas math + invalid input validation
    const calcBtn = page.getByRole('button', { name: 'Fee Calculator' })
    await calcBtn.click()
    await expect(calcBtn).toHaveAttribute('aria-current', 'page')
    await page.getByLabel('Transaction Type').selectOption('deploy')
    await page.getByLabel('Contract Bytecode Size (Bytes)').fill('bad-size')
    await expect(page.getByRole('alert')).toContainText(/non-negative integer/i)

    await page.getByLabel('Contract Bytecode Size (Bytes)').fill('100')
    await expect(page.getByText('11,800 gas')).toBeVisible()

    // RPC & Rosetta, WASM & CLI, Agent Setup Prompt subnav pills
    await page.getByRole('button', { name: 'RPC & Rosetta' }).click()
    await expect(page.getByText(/Tested JSON-RPC 2\.0 & Stream Endpoints/i)).toBeVisible()
    await page.getByRole('button', { name: 'WASM & CLI' }).click()
    await expect(page.getByText(/Run Local Node & Devnet/i)).toBeVisible()
    await page.getByRole('button', { name: 'Agent Setup Prompt' }).click()
    await expect(page.getByRole('button', { name: /Copy coding agent setup prompt/i })).toBeVisible()

    // Network Status & Benchmarks disclosure
    await primaryNav.getByRole('button', { name: /Build/i }).click()
    await page.getByRole('menuitem', { name: /Network & Benchmarks/i }).click()
    await expect(page.getByText('1,102.39 tx/s')).toBeVisible()
    await expect(page.getByText(/Protocol Component Readiness/i)).toBeVisible()

    // Security & Honest ZK Disclosure
    await primaryNav.getByRole('button', { name: /Security/i }).click()
    await page.getByRole('menuitem', { name: /Security & Audits/i }).click()
    await expect(page.getByText('Phases 1–7.10 Verified in Go CI')).toBeVisible()
    await expect(page.getByText(/No external third-party cryptographic circuit audit/i)).toBeVisible()
    await expect(page.getByText('security@oenexa.com', { exact: true })).toBeVisible()

    expect(errors.consoleErrors).toEqual([])
    expect(errors.pageErrors).toEqual([])
    expect(errors.serverErrors).toEqual([])
  })

  test('Step 8: Responsive layout & mobile drawer across 360px, 768px, 1024px, and 1440px', async ({ page }) => {
    const errors = attachErrorCollectors(page)
    const viewports = [
      { width: 360, height: 800 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
    ]

    for (const vp of viewports) {
      await page.setViewportSize(vp)
      await page.goto('/', { waitUntil: 'networkidle' })
      await expect(page.getByRole('button', { name: /Refresh/i })).toBeVisible()

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }))
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 2)

      if (vp.width <= 768) {
        await page.getByRole('button', { name: /Toggle navigation menu/i }).click()
        const drawer = page.getByRole('dialog', { name: /Mobile Navigation Drawer/i })
        await expect(drawer).toBeVisible()
        await page.getByRole('button', { name: /Close navigation menu/i }).click()
        await expect(drawer).toBeHidden()
      }
    }

    expect(errors.consoleErrors).toEqual([])
    expect(errors.pageErrors).toEqual([])
    expect(errors.serverErrors).toEqual([])
  })
})

test.describe('Step 9: Live Production Deployment Verification @live', () => {
  test.skip(!BASE_URL, 'Set E2E_BASE_URL=https://oenexa.com to run live portal verification')

  test('verifies live HTTPS security headers, blocked probes, and core portal flows @live', async ({
    page,
    request,
  }) => {
    const errors = attachErrorCollectors(page)

    const rootRes = await page.goto(BASE_URL, { waitUntil: 'networkidle' })
    expect(rootRes?.status()).toBe(200)
    const headers = rootRes?.headers() || {}
    expect(headers['x-frame-options']).toBe('SAMEORIGIN')
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
    expect(headers['permissions-policy']).toContain('camera=()')
    expect(headers['content-security-policy']).toContain("script-src 'self' 'wasm-unsafe-eval'")
    expect(headers['content-security-policy']).toContain("object-src 'none'")
    expect(headers['content-security-policy']).not.toContain('http: wss: ws:')
    expect(headers['content-security-policy']).not.toContain("'unsafe-eval'")

    const wasmHead = await request.head(`${BASE_URL}/wasm/onx-wallet.wasm`)
    expect(wasmHead.status()).toBe(200)
    expect(wasmHead.headers()['content-type'] || '').toContain('application/wasm')

    expect((await request.get(`${BASE_URL}/metrics`)).status()).toBe(403)
    expect((await request.get(`${BASE_URL}/actuator/health`)).status()).toBe(403)
    expect((await request.get(`${BASE_URL}/healthz`)).status()).toBe(200)
    expect((await request.get(`${BASE_URL}/robots.txt`)).status()).toBe(200)
    expect((await request.get(`${BASE_URL}/sitemap.xml`)).status()).toBe(200)

    await expect(page.getByText(/The sovereign ledger/i)).toBeVisible()
    const livePill = page.getByRole('button', { name: /Toggle live block stream/i })
    await expect(livePill).toContainText(/Block #\d/, { timeout: 15000 })
    await expect(page.getByText(/OENEXA ECOSYSTEM/i)).toHaveCount(0)

    const liveNav = page.getByRole('navigation', { name: 'Primary site navigation' })
    await liveNav.getByRole('button', { name: 'Blocks' }).click()
    await expect(page.getByText(/Live Recent Blocks/i)).toBeVisible()

    await liveNav.getByRole('button', { name: /Build/i }).click()
    await page.getByRole('menuitem', { name: /Developer Hub/i }).click()
    await expect(page.getByText(/Build on ONX Chain/i)).toBeVisible()

    await liveNav.getByRole('button', { name: /Security/i }).click()
    await page.getByRole('menuitem', { name: /Security & Audits/i }).click()
    await expect(page.getByText('Phases 1–7.10 Verified in Go CI')).toBeVisible()

    // Exercise real Go WASM wallet initialization & encrypted keystore creation in production Chromium without broadcasting
    await liveNav.getByRole('button', { name: 'Wallet' }).click()
    await page.getByRole('button', { name: 'Create Encrypted Wallet' }).click()
    await page.getByLabel(/Keystore Password \(Min 8 Chars\)/i).fill('LiveSmokePass!2026')
    await page.getByLabel(/Confirm Password/i).fill('LiveSmokePass!2026')
    await page.getByRole('button', { name: /Generate & Encrypt Wallet/i }).click()
    await expect(page.getByTestId('revealed-backup-phrase')).toBeVisible({ timeout: 25000 })
    await expect(page.locator('#wallet-address-input')).toHaveValue(/^0x[0-9a-f]{64}$/i)
    await page.getByRole('button', { name: 'Remove Wallet' }).click()

    expect(errors.consoleErrors).toEqual([])
    expect(errors.pageErrors).toEqual([])
    expect(errors.serverErrors).toEqual([])
  })
})
