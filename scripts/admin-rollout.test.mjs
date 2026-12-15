import { describe, expect, it, vi } from 'vitest'
import { checkProduction } from './admin-rollout.mjs'

const minimum = 'a6e4da448e09d1581d107f0dd27ca4a8834e8522'
const old = '6c0c6ed3fd0d996dc5c3f76a24d46a322959adae'
const next = 'f'.repeat(40)

function api({ b0 = minimum, b1 = b0, comparison, session = {}, health = {} } = {}) {
  return vi.fn(async url => {
    if (url === `https://api.github.com/repos/42task/wechat/compare/${minimum}...${b0}`) return comparison
    const path = new URL(url)
    expect(path.origin).toBe('https://c.4mr.cn')
    if (path.pathname.endsWith('/admin-api/session')) return { authMode: 'jwt', scanLoginEnabled: true, ...session }
    expect(path.pathname).toMatch(/^\/api\/backends\/b[01]\/health$/)
    return { status: 'healthy', gitCommit: path.pathname.includes('/b0/') ? b0 : b1, ...health }
  })
}

describe('Hong Kong Admin rollout', () => {
  it('requires both real backend slots and their login configuration', async () => {
    const read = api()
    expect(await checkProduction(read)).toBeNull()
    expect(read.mock.calls.map(([url]) => new URL(url).pathname)).toEqual([
      '/api/backends/b0/health', '/api/backends/b0/admin-api/session',
      '/api/backends/b1/health', '/api/backends/b1/admin-api/session',
    ])
  })
  it('keeps latest unchanged for old APIs even with scanLoginEnabled', async () => {
    expect(await checkProduction(api({ b0: old, comparison: { status: 'behind' } }))).toContain('lacks numeric')
  })
  it('waits for a consistent rollout', async () => {
    expect(await checkProduction(api({ b1: old }))).toContain('different revisions')
  })
  it('accepts a newer descendant and rejects unrelated commits', async () => {
    const comparison = { status: 'ahead', merge_base_commit: { sha: minimum } }
    expect(await checkProduction(api({ b0: next, comparison }))).toBeNull()
    expect(await checkProduction(api({ b0: next, comparison: { status: 'diverged' } }))).toContain('lacks numeric')
  })
  it.each([
    { health: { status: 'unhealthy' } },
    { b0: '../invalid' },
    { session: { scanLoginEnabled: false } },
    { session: { authMode: 'session' } },
  ])('stops on invalid backend metadata %o', async bad => {
    await expect(checkProduction(api(bad))).rejects.toThrow()
  })
  it('fails closed when a request fails', async () => {
    await expect(checkProduction(async () => { throw new Error('offline') })).rejects.toThrow('offline')
  })
})
