import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const user = { id: 22, role: 'manager' as const, nickname: '测试用户', phone: '139****0000', deviceIds: [2] }
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const fetchMock = vi.fn<typeof fetch>()

describe('device-scoped user access', () => {
  beforeEach(async () => {
    vi.resetModules()
    vi.stubEnv('MODE', 'production')
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockReset().mockResolvedValueOnce(response({ apiBase: '/api/admin-api', automatic: true, auth: 'jwt' }))
    await (await import('./api')).initializeApi()
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

  it('keeps phone searches out of URLs and sends structured JSON', async () => {
    const { searchUsers } = await import('./api')
    const result = { items: [user], total: 1, page: 1, pageSize: 20 }
    fetchMock.mockResolvedValueOnce(response(result))
    expect(await searchUsers('139', 'manager', 1)).toEqual(result)
    expect(fetchMock).toHaveBeenLastCalledWith('/api/admin-api/users/search', expect.objectContaining({
      method: 'POST', cache: 'no-store', body: JSON.stringify({ search: '139', role: 'manager', page: 1 }),
    }))
  })

  it.each(['', '   '])('does not submit grants or revocations for an unbound phone %j', async phone => {
    const { assignUserDevices } = await import('./api')
    await expect(assignUserDevices({ ...user, phone, role: 'user', deviceIds: [] }, [1])).rejects.toMatchObject({ status: 409 })
    await expect(assignUserDevices({ ...user, phone }, [])).rejects.toMatchObject({ status: 409 })
    expect(fetchMock).toHaveBeenCalledTimes(1) // runtime-config only
  })

  it('sends the previous device scope and allows explicit revocation', async () => {
    const { assignUserDevices } = await import('./api')
    fetchMock.mockResolvedValueOnce(response({ ...user, role: 'user', deviceIds: [] }))
    expect((await assignUserDevices(user, [])).role).toBe('user')
    expect(fetchMock).toHaveBeenLastCalledWith('/api/admin-api/users/22/devices', expect.objectContaining({
      method: 'PUT', body: JSON.stringify({ expectedDeviceIds: [2], deviceIds: [] }),
    }))
  })

  it('never silently retries a conflict or accepts a mismatched scope', async () => {
    const { assignUserDevices } = await import('./api')
    fetchMock.mockResolvedValueOnce(response({ message: '请刷新名单' }, 409))
    await expect(assignUserDevices(user, [4])).rejects.toMatchObject({ status: 409 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    fetchMock.mockResolvedValueOnce(response(user))
    await expect(assignUserDevices(user, [4])).rejects.toThrow()
  })
})
