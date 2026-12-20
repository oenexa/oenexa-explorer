import React, { useState } from 'react'
import { Coins, RefreshCw, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { useBuyOnxc } from '../hooks/useBuyOnxc'
import { OnRampReadinessStrip } from './buy/OnRampReadinessStrip'
import { OnRampCheckoutCard } from './buy/OnRampCheckoutCard'
import { GatewayValidatorCard } from './buy/GatewayValidatorCard'
import { AdminFeePanel } from './buy/AdminFeePanel'
import { EmptyStateIllustration } from './ui/EmptyStateIllustration'
import { SkeletonRows } from './ui/Skeleton'
import { TabsPrimitive } from './ui/TabsPrimitive'

type BuyWorkspaceMode = 'onramp' | 'gateway' | 'admin'

export const BuyOnxcTab: React.FC = () => {
  const [mode, setMode] = useState<BuyWorkspaceMode>('onramp')
  const state = useBuyOnxc()

  return (
    <section className="tab-pane" aria-labelledby="buy-onxc-heading">
      <div className="tab-header">
        <div>
          <span className="onx-eyebrow-label">OENEXA Pay • Tri-Rail On-Ramp</span>
          <h1 id="buy-onxc-heading" className="tab-title">
            Buy ONXC &amp; Payment Checkout
          </h1>
          <p className="tab-subtitle">
            Purchase ONXC via Card (Stripe) or SEPA Instant backed by fail-closed KYC, PostgreSQL double-entry
            accounting (<code>db_oenexa_pay</code>), and ML-DSA-65 treasury delivery.
          </p>
        </div>

        <div className="btn-group">
          <TabsPrimitive<BuyWorkspaceMode>
            ariaLabel="Buy ONXC view mode"
            value={mode}
            onChange={setMode}
            items={[
              {
                id: 'onramp',
                label: 'Buy ONXC',
                icon: <Coins size={15} aria-hidden="true" />,
              },
              {
                id: 'gateway',
                label: 'Gateway Validator',
                icon: <ShieldCheck size={15} aria-hidden="true" />,
              },
              {
                id: 'admin',
                label: 'Admin Fee & SEPA Ops',
                badge: state.feeSchedule?.overrideActive ? 'PROMO' : undefined,
                icon: <SlidersHorizontal size={15} aria-hidden="true" />,
              },
            ]}
          />

          <button
            type="button"
            className="btn secondary btn-pill ui-btn-with-icon"
            onClick={() => void state.loadGatewayData()}
            disabled={state.loadingConfig}
          >
            <RefreshCw size={14} className={state.loadingConfig ? 'ui-spin' : undefined} aria-hidden="true" />
            <span>{state.loadingConfig ? 'Syncing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {state.returnStatus && (
        <div className={`alert-box ${state.returnStatus === 'success' ? 'success' : 'warning'} mb-3`} role="status">
          <span>
            {state.returnStatus === 'success'
              ? 'Returned from Stripe Checkout — awaiting verified webhook confirmation & ONXC delivery.'
              : 'Stripe Checkout was cancelled. No funds were captured.'}
          </span>
        </div>
      )}

      <OnRampReadinessStrip reconciliation={state.reconciliation} />

      {state.configError && (
        <div className="alert-box error mb-3" role="alert">
          <span>{state.configError}</span>
          <button type="button" className="btn-sm secondary" onClick={() => void state.loadGatewayData()}>
            Retry
          </button>
        </div>
      )}

      {mode === 'onramp' ? (
        <OnRampCheckoutCard
          rail={state.rail}
          onSelectRail={state.setRail}
          amount={state.amount}
          onChangeAmount={state.setAmount}
          currency={state.currency}
          onChangeCurrency={state.setCurrency}
          availableCurrencies={state.availableCurrencies}
          buyerUserId={state.buyerUserId}
          onChangeBuyerUserId={state.setBuyerUserId}
          payoutAddress={state.payoutAddress}
          onChangePayoutAddress={state.setPayoutAddress}
          vaultAddress={state.vaultAddress}
          feeSchedule={state.feeSchedule}
          quote={state.quote}
          order={state.onRampOrder}
          error={state.onRampError}
          busy={state.onRampBusy}
          onSubmitOrder={() => void state.submitOnRampOrder()}
        />
      ) : mode === 'admin' ? (
        <AdminFeePanel
          feeSchedule={state.feeSchedule}
          onFeeScheduleUpdated={(next) => {
            state.setFeeSchedule(next)
            void state.loadGatewayData()
          }}
        />
      ) : (
        <GatewayValidatorCard
          currencyCount={state.currencies.length}
          availableCurrencies={state.availableCurrencies}
          rail={state.rail}
          onSelectRail={state.setRail}
          amount={state.amount}
          onChangeAmount={state.setAmount}
          currency={state.currency}
          onChangeCurrency={state.setCurrency}
          merchantId={state.merchantId}
          onChangeMerchantId={state.setMerchantId}
          payoutAddress={state.payoutAddress}
          onChangePayoutAddress={state.setPayoutAddress}
          sepaIban={state.sepaIban}
          onChangeSepaIban={state.setSepaIban}
          idempotencyKey={state.idempotencyKey}
          onChangeIdempotencyKey={state.setIdempotencyKey}
          submitting={state.submitting}
          formError={state.formError}
          validationIssues={state.validationIssues}
          activeIntent={state.activeIntent}
          settlement={state.settlement}
          refund={state.refund}
          refundReason={state.refundReason}
          onChangeRefundReason={state.setRefundReason}
          onSubmitIntent={() => void state.submitGatewayIntent()}
          onSettleIntent={() => void state.settleActiveIntent()}
          onRefundIntent={() => void state.refundActiveIntent()}
        />
      )}

      <section className="card mt-4" aria-labelledby="pay-outbox-heading">
        <div className="card-header-flex">
          <h2 id="pay-outbox-heading" className="card-title">
            Live Payment CloudEvents Outbox
          </h2>
          <span className="badge">{state.outbox.length} recent events</span>
        </div>

        {state.loadingConfig && state.outbox.length === 0 ? (
          <SkeletonRows rows={3} />
        ) : state.outbox.length === 0 ? (
          <EmptyStateIllustration description="No payment events emitted yet. Create an order or payment intent above to inspect live CloudEvents." />
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Event Type</th>
                  <th scope="col">Subject</th>
                  <th scope="col">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {state.outbox.map((ev) => (
                  <tr key={ev.id}>
                    <td className="font-mono">{ev.type}</td>
                    <td className="font-mono">{ev.subject ?? '--'}</td>
                    <td className="text-muted font-mono">{ev.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  )
}
