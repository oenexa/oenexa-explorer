import type { TabKey } from '../components/Tabs'

const ALLOWED_TABS: readonly TabKey[] = [
  'dashboard',
  'explorer',
  'validators',
  'wallet',
  'shielded',
  'rpc-console',
  'reserves',
  'developers',
  'network',
  'security',
  'not-found',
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

const KNOWN_BASE_PATHS = new Set(['/', '/explorer', '/explorer/', '/index.html'])

export function parseAppRoute(search: string, pathname = '/'): ExplorerRouteState {
  const normalizedPath = pathname.trim() || '/'
  if (!KNOWN_BASE_PATHS.has(normalizedPath)) {
    return { tab: 'not-found', query: '' }
  }
  const params = new URLSearchParams(search)
  const rawTab = params.get('tab')
  if (rawTab !== null && rawTab.trim() !== '' && !isTabKey(rawTab)) {
    return { tab: 'not-found', query: '' }
  }
  return parseExplorerUrl(search)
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
