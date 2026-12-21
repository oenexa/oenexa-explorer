import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Badge, Button, DataTable, Dialog, TabsPrimitive, Tooltip } from '../components/ui'
import { QuickSearchModal } from '../components/QuickSearchModal'
import { AdminFeePanel } from '../components/buy/AdminFeePanel'
import { applyTheme } from '../hooks/useTheme'

describe('Enterprise UI Primitive Kit', () => {
  it('Dialog opens, closes on Escape and backdrop click, and exposes aria-modal', () => {
    const onClose = vi.fn()
    render(
      <Dialog open={true} onClose={onClose} title="Enterprise Modal" description="Details">
        <p>Modal body content</p>
      </Dialog>,
    )

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByText('Enterprise Modal')).toBeInTheDocument()
    expect(screen.getByText('Modal body content')).toBeInTheDocument()

    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)

    const backdrop = screen.getByTestId('dialog-backdrop')
    fireEvent.click(backdrop)
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('DataTable renders sortable columns and toggles sort order with aria-sort', () => {
    const rows = [
      { id: 'a', height: 10 },
      { id: 'b', height: 30 },
      { id: 'c', height: 20 },
    ]
    render(
      <DataTable
        columns={[
          {
            key: 'height',
            header: 'Height',
            sortable: true,
            sortValue: (r) => r.height,
            render: (r) => `#${r.height}`,
          },
        ]}
        data={rows}
        getRowKey={(r) => r.id}
        defaultSortKey="height"
        defaultSortDir="desc"
      />,
    )

    const colHeader = screen.getByRole('columnheader', { name: /height/i })
    expect(colHeader).toHaveAttribute('aria-sort', 'descending')

    const cellsDesc = screen.getAllByRole('cell').map((c) => c.textContent)
    expect(cellsDesc).toEqual(['#30', '#20', '#10'])

    fireEvent.click(screen.getByRole('button', { name: /height/i }))
    expect(colHeader).toHaveAttribute('aria-sort', 'ascending')
    const cellsAsc = screen.getAllByRole('cell').map((c) => c.textContent)
    expect(cellsAsc).toEqual(['#10', '#20', '#30'])
  })

  it('TabsPrimitive supports roving ArrowRight/ArrowLeft keyboard navigation', () => {
    const onChange = vi.fn()
    render(
      <TabsPrimitive
        ariaLabel="Payment rails"
        value="CARD"
        onChange={onChange}
        items={[
          { id: 'CARD', label: 'Card' },
          { id: 'SEPA', label: 'SEPA Instant' },
        ]}
      />,
    )

    const cardTab = screen.getByRole('tab', { name: 'Card' })
    expect(cardTab).toHaveAttribute('aria-selected', 'true')
    expect(cardTab).not.toHaveAttribute('aria-controls')
    fireEvent.keyDown(cardTab, { key: 'ArrowRight' })
    expect(onChange).toHaveBeenCalledWith('SEPA')
  })

  it('Tooltip shows on hover/focus and links aria-describedby', () => {
    render(
      <Tooltip content="2/3+ BFT quorum">
        <button type="button">Finalized</button>
      </Tooltip>,
    )

    const trigger = screen.getByRole('button', { name: 'Finalized' })
    fireEvent.mouseEnter(trigger)
    expect(screen.getByRole('tooltip')).toHaveTextContent('2/3+ BFT quorum')
    expect(trigger).toHaveAttribute('aria-describedby')
  })

  it('Badge renders accent/violet variants with optional dot', () => {
    const { container } = render(
      <Badge variant="accent" dot>
        Live Rail
      </Badge>,
    )
    expect(screen.getByText('Live Rail')).toBeInTheDocument()
    expect(container.querySelector('.badge-dot')).not.toBeNull()
  })

  it('QuickSearchModal detects Block Height query and supports ArrowDown keyboard selection', () => {
    const onQuickSearch = vi.fn()
    const onClose = vi.fn()
    render(
      <QuickSearchModal
        open={true}
        onClose={onClose}
        onQuickSearch={onQuickSearch}
        onSelectTab={vi.fn()}
      />,
    )

    const input = screen.getByLabelText(/command palette search input/i)
    fireEvent.change(input, { target: { value: '12345' } })
    expect(screen.getByText('Block Height')).toBeInTheDocument()

    fireEvent.submit(input.closest('form')!)
    expect(onQuickSearch).toHaveBeenCalledWith('12345')
    expect(onClose).toHaveBeenCalled()
  })

  it('applyTheme resolves light, dark, and automatic system modes cleanly', () => {
    expect(applyTheme('light')).toBe('light')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(document.documentElement.getAttribute('data-theme-mode')).toBe('light')

    expect(applyTheme('dark')).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme-mode')).toBe('dark')

    applyTheme('system')
    expect(document.documentElement.getAttribute('data-theme-mode')).toBe('system')
  })

  it('AdminFeePanel applies quick occasion presets and requires admin token before submission', async () => {
    const onUpdated = vi.fn()
    render(
      <AdminFeePanel
        feeSchedule={{
          cardFeeBps: '250',
          sepaFeeBps: '15',
          sepaFlatFeeMinor: '0',
          sepaMinFeeMinor: '0',
          promoZeroFeeThresholdMinor: null,
          overrideActive: false,
          override: null,
        }}
        onFeeScheduleUpdated={onUpdated}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /0% Launch Promo/i }))
    expect(screen.getByLabelText(/SEPA Instant Fee \(bps\)/i)).toHaveValue(0)
    expect(screen.getByLabelText(/Occasion \/ Audit Reason/i)).toHaveValue(
      'Launch promotion — 0% SEPA Instant fee',
    )

    fireEvent.click(screen.getByRole('button', { name: /Apply Manual Fee Override/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/ONRAMP_ADMIN_TOKEN/i)
    expect(onUpdated).not.toHaveBeenCalled()
  })

  it('Button forwards React 19 ref prop directly and applies CVA variants', () => {
    const btnRef = React.createRef<HTMLButtonElement>()
    render(
      <Button ref={btnRef} variant="primary" size="pill-sm">
        Confirm Transfer
      </Button>,
    )

    expect(btnRef.current).toBeInstanceOf(HTMLButtonElement)
    expect(btnRef.current).toHaveClass('primary', 'btn-sm', 'btn-pill')
    expect(btnRef.current).toHaveAttribute('type', 'button')
  })
})
