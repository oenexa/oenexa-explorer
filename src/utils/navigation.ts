import type { TabKey } from '../components/Tabs'

export type ExplorerQueryKind = 'block' | 'tx' | 'address' | 'search'

export interface ExplorerRouteState {
  tab: TabKey
  query: string
  queryKind?: ExplorerQueryKind
}

const ALLOWED_TABS: readonly TabKey[] = [
  'dashboard',
  'explorer',
  'validators',
  'wallet',
  'buy',
  'shielded',
  'rpc-console',
  'reserves',
  'developers',
  'network',
  'security',
  'not-found',
]

const TAB_PATH_MAP: Record<TabKey, string> = {
  dashboard: '/',
  explorer: '/blocks',
  validators: '/validators',
  wallet: '/wallet',
  buy: '/buy',
  shielded: '/shielded',
  reserves: '/reserves',
  developers: '/build',
  network: '/network',
  security: '/security',
  'rpc-console': '/rpc-console',
  'not-found': '/404',
}

export function isTabKey(val: string | null | undefined): val is TabKey {
  return typeof val === 'string' && (ALLOWED_TABS as readonly string[]).includes(val)
}

export function detectBasePrefix(pathname = '/'): '' | '/explorer' {
  const clean = pathname.trim()
  if (clean === '/explorer' || clean.startsWith('/explorer/')) {
    return '/explorer'
  }
  return ''
}

function stripBaseAndNormalize(pathname = '/'): string {
  const clean = pathname.trim() || '/'
  const withoutBase =
    clean === '/explorer' || clean === '/explorer/'
      ? '/'
      : clean.startsWith('/explorer/')
        ? clean.slice('/explorer'.length)
        : clean
  if (withoutBase === '/index.html' || withoutBase === '') return '/'
  return withoutBase.length > 1 ? withoutBase.replace(/\/+$/, '') : withoutBase
}

export function inferQueryKind(query: string): ExplorerQueryKind {
  const clean = query.trim()
  if (/^\d+$/.test(clean)) return 'block'
  if (/^(0x|0X)?[0-9a-fA-F]{40}$/.test(clean)) return 'address'
  return 'search'
}

export function parseExplorerUrl(search: string): ExplorerRouteState {
  const params = new URLSearchParams(search)
  const rawTab = params.get('tab')
  const rawQuery = (params.get('q') ?? '').trim()

  if (isTabKey(rawTab)) {
    return rawTab === 'explorer' && rawQuery
      ? { tab: rawTab, query: rawQuery, queryKind: inferQueryKind(rawQuery) }
      : { tab: rawTab, query: rawQuery }
  }
  if (rawQuery !== '') {
    return { tab: 'explorer', query: rawQuery, queryKind: inferQueryKind(rawQuery) }
  }
  return { tab: 'dashboard', query: '' }
}

export function parseAppRoute(search: string, pathname = '/'): ExplorerRouteState {
  const relPath = stripBaseAndNormalize(pathname)
  const params = new URLSearchParams(search)
  const rawTab = params.get('tab')
  const rawQuery = (params.get('q') ?? '').trim()

  // Legacy query-param routing support (?tab=...&q=...)
  if (relPath === '/' && (rawTab !== null || rawQuery !== '')) {
    if (rawTab !== null && rawTab.trim() !== '' && !isTabKey(rawTab)) {
      return { tab: 'not-found', query: '' }
    }
    return parseExplorerUrl(search)
  }

  if (relPath === '/') {
    return { tab: 'dashboard', query: '' }
  }
  if (relPath === '/blocks' || relPath === '/explorer') {
    return rawQuery
      ? { tab: 'explorer', query: rawQuery, queryKind: inferQueryKind(rawQuery) }
      : { tab: 'explorer', query: '' }
  }
  if (relPath.startsWith('/block/')) {
    const id = decodeURIComponent(relPath.slice('/block/'.length)).trim()
    return id ? { tab: 'explorer', query: id, queryKind: 'block' } : { tab: 'explorer', query: '' }
  }
  if (relPath.startsWith('/blocks/')) {
    const id = decodeURIComponent(relPath.slice('/blocks/'.length)).trim()
    return id ? { tab: 'explorer', query: id, queryKind: 'block' } : { tab: 'explorer', query: '' }
  }
  if (relPath.startsWith('/tx/')) {
    const hash = decodeURIComponent(relPath.slice('/tx/'.length)).trim()
    return hash ? { tab: 'explorer', query: hash, queryKind: 'tx' } : { tab: 'explorer', query: '' }
  }
  if (relPath.startsWith('/address/')) {
    const addr = decodeURIComponent(relPath.slice('/address/'.length)).trim()
    return addr ? { tab: 'explorer', query: addr, queryKind: 'address' } : { tab: 'explorer', query: '' }
  }
  if (relPath.startsWith('/search/')) {
    const q = decodeURIComponent(relPath.slice('/search/'.length)).trim()
    return q ? { tab: 'explorer', query: q, queryKind: 'search' } : { tab: 'explorer', query: '' }
  }

  for (const [tabKey, tabPath] of Object.entries(TAB_PATH_MAP) as Array<[TabKey, string]>) {
    if (tabKey !== 'dashboard' && tabKey !== 'not-found' && relPath === tabPath) {
      return { tab: tabKey, query: '' }
    }
  }
  if (relPath === '/developers' || relPath === '/build') {
    return { tab: 'developers', query: '' }
  }
  if (relPath === '/console') {
    return { tab: 'rpc-console', query: '' }
  }
  if (relPath === '/pay') {
    return { tab: 'buy', query: '' }
  }

  return { tab: 'not-found', query: '' }
}

export function buildAppUrl(
  tab: TabKey,
  query?: string,
  queryKind?: ExplorerQueryKind,
  currentPathname = '/',
): string {
  const basePrefix = detectBasePrefix(currentPathname)
  const cleanQuery = (query ?? '').trim()

  if (tab !== 'explorer') {
    return `${basePrefix}${TAB_PATH_MAP[tab]}`
  }

  if (!cleanQuery) {
    return `${basePrefix}/blocks`
  }

  const kind = queryKind && queryKind !== 'search' ? queryKind : inferQueryKind(cleanQuery)
  if (kind === 'block' || /^\d+$/.test(cleanQuery)) {
    return `${basePrefix}/block/${encodeURIComponent(cleanQuery)}`
  }
  if (kind === 'tx') {
    return `${basePrefix}/tx/${encodeURIComponent(cleanQuery)}`
  }
  if (kind === 'address' || /^(0x|0X)?[0-9a-fA-F]{40}$/.test(cleanQuery)) {
    return `${basePrefix}/address/${encodeURIComponent(cleanQuery)}`
  }
  return `${basePrefix}/search/${encodeURIComponent(cleanQuery)}`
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
