/** The Stash panel: where things stand, and the buttons. Plain DOM, built once and brought up to date on every change. */

export type Phase = 'idle' | 'syncing' | 'online' | 'offline' | 'error'

export interface PanelView {
  phase: Phase
  server: string
  version: string | null
  /** Scenes in the library now. */
  count: number
  /** Scenes the selection matches in Stash (more than `count` past playhound's limit). */
  total: number
  which: string
  lastOk: number | null
  nextAt: number | null
  progress: { got: number, total: number } | null
  error: string | null
  problems: string[]
  thumbs: { done: number, of: number } | null
  test: { busy: boolean, ok?: boolean, text?: string } | null
}

export interface PanelActions {
  refresh: () => void
  test: () => void
  settings: () => void
}

const ICON_REFRESH = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.7-4"/><path d="M12.5 1.5v3h-3"/></svg>'
const ICON_TEST = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3 3 7-7"/></svg>'
const ICON_OPEN = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 2.5h4.5V7M13.5 2.5 7 9"/><path d="M12 9.5v3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3"/></svg>'
const ICON_SETTINGS = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2.5 4.5h11M2.5 11.5h11"/><circle cx="6" cy="4.5" r="1.6" fill="var(--bg-850)"/><circle cx="10.5" cy="11.5" r="1.6" fill="var(--bg-850)"/></svg>'

const n = (x: number) => x.toLocaleString('en-US')

/** "just now", "4 min ago", "2 h ago", or the date. */
export function ago(at: number, now: number): string {
  const s = Math.max(0, Math.round((now - at) / 1000))
  if (s < 45)
    return 'just now'
  if (s < 3600)
    return `${Math.max(1, Math.round(s / 60))} min ago`
  if (s < 86_400)
    return `${Math.round(s / 3600)} h ago`
  return new Date(at).toLocaleString()
}

export function until(at: number, now: number): string {
  const m = Math.max(0, Math.round((at - now) / 60_000))
  return m < 1 ? 'in under a minute' : m < 60 ? `in ${m} min` : `in ${Math.round(m / 60)} h`
}

/** The headline and the line under it. */
export function headline(v: PanelView, now: number): { title: string, sub: string } {
  switch (v.phase) {
    case 'syncing':
      return {
        title: 'Looking at Stash…',
        sub: v.progress && v.progress.total ? `${n(v.progress.got)} of ${n(v.progress.total)} scenes` : v.server,
      }
    case 'online':
      return { title: `Connected${v.version ? ` to Stash ${v.version}` : ''}`, sub: v.server }
    case 'offline':
      return {
        title: 'Stash is offline',
        sub: v.count ? `Its ${n(v.count)} scenes stay in the library, marked offline, from ${v.lastOk ? ago(v.lastOk, now) : 'before'}. They play again once it's back.` : v.server,
      }
    case 'error':
      return { title: 'Not connected', sub: v.server }
    default:
      return { title: 'Not connected yet', sub: v.server }
  }
}

/** How far along it is, 0 to 1, or null when there's nothing to show a bar for. */
export function fraction(v: PanelView): number | null {
  if (v.phase === 'syncing')
    return v.progress && v.progress.total ? Math.min(1, v.progress.got / v.progress.total) : null
  if (v.thumbs && v.thumbs.of && v.thumbs.done < v.thumbs.of)
    return Math.min(1, v.thumbs.done / v.thumbs.of)
  return null
}

/** The short line on the plugin's rail button (ui.status); null clears it. */
export function railStatus(v: PanelView): { text: string, tone: 'ok' | 'warn' | 'error' | 'busy', detail?: string } | null {
  switch (v.phase) {
    case 'syncing':
      return { text: 'Looking at Stash', tone: 'busy' }
    case 'online':
      return { text: 'Connected', tone: 'ok' }
    case 'offline':
      return { text: 'Stash is offline', tone: 'warn', ...(v.error ? { detail: v.error } : {}) }
    case 'error':
      return { text: 'Not connected', tone: 'error', ...(v.error ? { detail: v.error } : {}) }
    default:
      return null
  }
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  e.className = cls
  return e
}

/** Writes only when the text is another one, so nothing is touched on a tick that changed nothing. */
function text(e: HTMLElement, t: string) {
  if (e.textContent !== t)
    e.textContent = t
}

function button(label: string, icon: string, onClick: () => void, primary = false) {
  const b = make('button', 'ph-btn')
  b.type = 'button'
  b.innerHTML = icon
  const l = document.createElement('span')
  l.textContent = label
  b.append(l)
  if (primary)
    b.classList.add('is-primary')
  b.addEventListener('click', onClick)
  return { b, l }
}

/**
 * Builds the panel once and returns the function that brings it up to date.
 * The buttons stay the same elements through a sync, so focus and hover hold.
 */
export function createPanel(el: HTMLElement, act: PanelActions): (v: PanelView, now?: number) => void {
  const root = make('div', 'phs')

  const status = make('div', 'phs-status')
  status.setAttribute('role', 'status')
  const title = document.createElement('b')
  const sub = document.createElement('span')
  const bar = make('div', 'phs-bar')
  bar.setAttribute('aria-hidden', 'true')
  const fill = document.createElement('i')
  bar.append(fill)
  const words = make('div', 'phs-status-text')
  words.append(title, sub, bar)
  status.append(make('span', 'phs-dot'), words)

  const err = make('p', 'phs-error')
  err.setAttribute('role', 'alert')
  const errTitle = document.createElement('b')
  const errText = document.createElement('span')
  err.append(errTitle, errText)

  const facts = make('dl', 'phs-facts')
  const fact = (k: string) => {
    const dt = document.createElement('dt')
    dt.textContent = k
    const dd = document.createElement('dd')
    facts.append(dt, dd)
    return { dt, dd }
  }
  const scenes = fact('Scenes')
  const which = fact('Which')
  const last = fact('Last looked')
  const next = fact('Next')
  const pictures = fact('Pictures')

  const problems = make('p', 'phs-problems')

  const actions = make('div', 'phs-actions')
  const refresh = button('Look again', ICON_REFRESH, act.refresh, true)
  const test = button('Test connection', ICON_TEST, act.test)
  const open = make('a', 'ph-btn')
  open.target = '_blank'
  open.rel = 'noopener noreferrer'
  open.innerHTML = ICON_OPEN
  open.append('Open Stash')
  actions.append(refresh.b, test.b, open, button('Settings', ICON_SETTINGS, act.settings).b)

  const note = make('p', 'phs-note')

  root.append(status, err, facts, problems, actions, note)
  el.replaceChildren(root)

  let lastNote = ''
  return (v, now = Date.now()) => {
    if (status.dataset.state !== v.phase)
      status.dataset.state = v.phase
    const h = headline(v, now)
    text(title, h.title)
    text(sub, h.sub)
    const f = fraction(v)
    bar.hidden = f === null
    if (f !== null) {
      const t = `scaleX(${f.toFixed(3)})`
      if (fill.style.transform !== t)
        fill.style.transform = t
    }

    err.hidden = !v.error
    if (v.error) {
      text(errTitle, v.phase === 'offline' ? 'Can\'t reach it' : 'What went wrong')
      text(errText, v.error)
    }

    text(scenes.dd, v.count === v.total || !v.total ? `${n(v.count)} in the library` : `${n(v.count)} in the library, of ${n(v.total)}`)
    text(which.dd, v.which)
    text(last.dd, v.lastOk ? ago(v.lastOk, now) : 'never')
    text(next.dd, v.nextAt ? until(v.nextAt, now) : 'when you ask')
    const loading = !!v.thumbs && v.thumbs.done < v.thumbs.of
    pictures.dt.hidden = pictures.dd.hidden = !loading
    if (loading)
      text(pictures.dd, `${n(v.thumbs!.done)} of ${n(v.thumbs!.of)}`)

    problems.hidden = !v.problems.length
    if (v.problems.length)
      text(problems, `${n(v.problems.length)} left out by playhound: ${v.problems.slice(0, 2).join('; ')}${v.problems.length > 2 ? '…' : ''}`)

    const syncing = v.phase === 'syncing'
    text(refresh.l, syncing ? 'Looking…' : 'Look again')
    refresh.b.disabled = syncing
    const testing = !!v.test?.busy
    text(test.l, testing ? 'Testing…' : 'Test connection')
    test.b.disabled = testing
    const link = /^https?:\/\//.test(v.server) ? v.server : ''
    open.hidden = !link
    if (link && open.getAttribute('href') !== link)
      open.href = link

    const said = v.test && !v.test.busy && v.test.text ? v.test.text : ''
    note.hidden = !said
    if (said) {
      note.dataset.tone = v.test!.ok ? 'ok' : 'bad'
      text(note, said)
      // A new answer fades in; the same one on the next tick doesn't.
      if (said !== lastNote) {
        note.classList.remove('phs-in')
        void note.offsetWidth
        note.classList.add('phs-in')
      }
    }
    lastNote = said
  }
}
