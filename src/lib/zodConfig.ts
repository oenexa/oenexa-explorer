import { z } from 'zod'

/**
 * Configure Zod v4 to skip JIT `new Function` compilation probes.
 * Under strict CSP (`script-src 'self' 'wasm-unsafe-eval'`), Zod's caught eval probe
 * emits `securitypolicyviolation` console errors in Firefox unless `jitless` is set first.
 */
z.config({ jitless: true })

export { z }
