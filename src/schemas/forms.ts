import { z } from '../lib/zodConfig'
import { isHexAddress, parseOnxcToNano, sanitizeRpcEndpoint } from '../utils/format'

export const hexAddressSchema = z
  .string()
  .trim()
  .refine((val) => isHexAddress(val), {
    message: 'Address must be a valid 32-byte (64-hex) or 20-byte (40-hex) hex address',
  })

export const positiveOnxcAmountSchema = z
  .string()
  .trim()
  .min(1, 'Enter an ONXC amount greater than 0')
  .superRefine((val, ctx) => {
    try {
      const nano = parseOnxcToNano(val)
      if (BigInt(nano) <= 0n) {
        ctx.addIssue({
          code: 'custom',
          message: 'Transaction value must be greater than 0 ONXC',
        })
      }
    } catch (err: unknown) {
      ctx.addIssue({
        code: 'custom',
        message: err instanceof Error ? err.message : 'Invalid ONXC decimal value',
      })
    }
  })

export const rpcEndpointSchema = z.object({
  endpoint: z
    .string()
    .trim()
    .min(1, 'Enter an RPC endpoint URL')
    .superRefine((val, ctx) => {
      try {
        sanitizeRpcEndpoint(val)
      } catch (err: unknown) {
        ctx.addIssue({
          code: 'custom',
          message: err instanceof Error ? err.message : 'Invalid RPC endpoint URL',
        })
      }
    }),
})

export const walletSendSchema = z.object({
  txType: z.enum(['transfer', 'stake', 'unstake']),
  to: hexAddressSchema,
  valueOnxc: positiveOnxcAmountSchema,
  feeTier: z.enum(['low', 'standard', 'fast']),
  nonceOverride: z
    .string()
    .trim()
    .refine(
      (val) => {
        if (!val) return true
        const parsed = Number(val)
        return Number.isInteger(parsed) && parsed >= 0
      },
      { message: 'Nonce override must be a non-negative integer' },
    ),
  password: z.string().min(1, 'Enter your keystore password to authorize local ML-DSA-65 signing'),
})

export const walletCreateSchema = z
  .object({
    label: z.string().trim().max(48, 'Wallet label must be 48 characters or fewer'),
    password: z.string().min(8, 'Keystore password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Confirm your keystore encryption password'),
    passphrase: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  })

export const walletImportSchema = z.object({
  label: z.string().trim().max(48, 'Wallet label must be 48 characters or fewer'),
  keystoreJson: z
    .string()
    .trim()
    .min(2, 'Paste or upload an encrypted keystore JSON payload')
    .refine(
      (raw) => {
        try {
          const parsed = JSON.parse(raw)
          return Boolean(parsed && typeof parsed === 'object')
        } catch {
          return false
        }
      },
      { message: 'Encrypted keystore payload must be valid JSON' },
    ),
})

export const walletRecoverSchema = z.object({
  label: z.string().trim().max(48, 'Wallet label must be 48 characters or fewer'),
  phrase: z
    .string()
    .trim()
    .min(6, 'Enter a valid ONXC recovery phrase')
    .refine((val) => val.startsWith('onx2-') || val.split(/\s+/).length >= 12, {
      message: 'Recovery phrase must start with onx2- or be a mnemonic phrase',
    }),
  passphrase: z.string(),
  password: z.string().min(8, 'New encryption password must be at least 8 characters'),
})

export const walletUnlockSchema = z.object({
  password: z.string().min(1, 'Enter your keystore password to verify decryption'),
})

export const adminFeeOverrideSchema = z.object({
  adminToken: z
    .string()
    .trim()
    .min(1, 'Enter your ONRAMP_ADMIN_TOKEN before applying a manual fee override.'),
  sepaFeeBps: z.coerce.number().int().min(0).max(1000),
  cardFeeBps: z.coerce.number().int().min(0).max(1000),
  sepaFlatFeeMinor: z.coerce.number().int().min(0).max(50000),
  sepaMinFeeMinor: z.coerce.number().int().min(0).max(50000),
  promoThresholdMinor: z.string().trim(),
  reason: z
    .string()
    .trim()
    .min(3, 'Provide an occasion / reason (at least 3 characters) for the audit log.'),
  updatedBy: z.string().trim().min(1, 'Specify an operator identifier'),
  expiryHours: z.enum(['none', '24', '48', '168', '720']),
})

export const adminSepaSettleSchema = z.object({
  adminToken: z
    .string()
    .trim()
    .min(1, 'Enter your ONRAMP_ADMIN_TOKEN in the admin section above first.'),
  reference: z.string().trim().min(3, 'Enter the SEPA payment reference to match'),
  amountEur: z
    .string()
    .trim()
    .refine((val) => Number.isFinite(Number(val)) && Number(val) > 0, {
      message: 'Enter a valid positive EUR transfer amount (e.g. 100.00).',
    }),
  debtorName: z.string().trim(),
  debtorIban: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/i.test(val.replace(/\s+/g, '')),
      {
        message: 'Enter a valid IBAN or leave empty',
      },
    ),
  debtorBic: z.string().trim(),
})

export const onRampCheckoutSchema = z.object({
  rail: z.enum(['CARD', 'SEPA_INSTANT']),
  amount: z
    .string()
    .trim()
    .refine((val) => /^\d+(?:\.\d{1,8})?$/.test(val) && Number(val) > 0, {
      message: 'Enter a positive numeric amount (up to 8 decimals)',
    }),
  currency: z.string().trim().min(3).max(8),
  buyerUserId: z.string().trim().min(2, 'Enter verified KYC User ID'),
  payoutAddress: hexAddressSchema,
})

export type WalletSendFormValues = z.infer<typeof walletSendSchema>
export type WalletCreateFormValues = z.infer<typeof walletCreateSchema>
export type WalletImportFormValues = z.infer<typeof walletImportSchema>
export type WalletRecoverFormValues = z.infer<typeof walletRecoverSchema>
export type WalletUnlockFormValues = z.infer<typeof walletUnlockSchema>
export type AdminFeeOverrideFormValues = z.infer<typeof adminFeeOverrideSchema>
export type AdminSepaSettleFormValues = z.infer<typeof adminSepaSettleSchema>
export type OnRampCheckoutFormValues = z.infer<typeof onRampCheckoutSchema>
