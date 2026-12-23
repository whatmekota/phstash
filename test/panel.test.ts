import type { PanelView } from '../src/panel.ts'
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fraction, railStatus } from '../src/panel.ts'

function view(over: Partial<PanelView> = {}): PanelView {
  return {
    phase: 'online',
    server: 'http://stash.lan:9999',
    version: '0.32',
    count: 10,
    total: 10,
    which: 'All scenes',
    lastOk: 1,
    nextAt: null,
    progress: null,
    error: null,
    problems: [],
    thumbs: null,
    test: null,
    ...over,
  }
}

describe('the progress bar', () => {
  it('follows the scene pages while it looks', () => {
    assert.equal(fraction(view({ phase: 'syncing', progress: { got: 50, total: 200 } })), 0.25)
    assert.equal(fraction(view({ phase: 'syncing', progress: null })), null)
    assert.equal(fraction(view({ phase: 'syncing', progress: { got: 0, total: 0 } })), null)
  })
  it('then follows the pictures, and goes when they are all there', () => {
    assert.equal(fraction(view({ thumbs: { done: 5, of: 10 } })), 0.5)
    assert.equal(fraction(view({ thumbs: { done: 10, of: 10 } })), null)
    assert.equal(fraction(view()), null)
  })
})

describe('the rail status', () => {
  it('says nothing before a first look', () => {
    assert.equal(railStatus(view({ phase: 'idle' })), null)
  })
  it('names offline and errors, with what went wrong', () => {
    assert.deepEqual(railStatus(view({ phase: 'offline', error: 'No answer' })), { text: 'Stash is offline', tone: 'warn', detail: 'No answer' })
    assert.deepEqual(railStatus(view({ phase: 'error', error: 'Wrong key' })), { text: 'Not connected', tone: 'error', detail: 'Wrong key' })
    assert.deepEqual(railStatus(view({ phase: 'syncing' })), { text: 'Looking at Stash', tone: 'busy' })
    assert.deepEqual(railStatus(view()), { text: 'Connected', tone: 'ok' })
  })
})
