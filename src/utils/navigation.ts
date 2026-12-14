import type { TabKey } from '../components/Tabs'

const ALLOWED_TABS: readonly TabKey[] = [
  'dashboard',
  'explorer',
  'validators',
  'wallet',
  'shielded',
  'rpc-console',
  'reserves',
]

export interface ExplorerRouteState {
  tab: TabKey
  query: string
}

export function isTabKey(val: string | null | undefined): val is TabKey {
  return typeof val === 'string' && (ALLOWED_TABS as readonly string[]).includes(val)
}

export function parseExplorerUrl(search: string): ExplorerRouteState {
  const params = new URLSearchParams(search)
  const rawTab = params.get('tab')
  const rawQuery = (params.get('q') ?? '').trim()

  if (isTabKey(rawTab)) {
    return { tab: rawTab, query: rawQuery }
  }
  if (rawQuery !== '') {
    return { tab: 'explorer', query: rawQuery }
  }
  return { tab: 'dashboard', query: '' }
}

export function buildExplorerSearch(tab: TabKey, query?: string): string {
  const cleanQuery = (query ?? '').trim()
  if (tab === 'dashboard' && cleanQuery === '') {
    return ''
  }
  const params = new URLSearchParams()
  params.set('tab', tab)
  if (tab === 'explorer' && cleanQuery !== '') {
    params.set('q', cleanQuery)
  }
  return `?${params.toString()}`
}
