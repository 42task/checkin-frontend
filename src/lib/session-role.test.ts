import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h, type ComponentOptions } from 'vue'
import { renderToString } from '@vue/server-renderer'
import LoginView from '../components/LoginView.vue'
import ScanLogin from '../components/ScanLogin.vue'
import HelpDialog from '../components/HelpDialog.vue'

const response = (body: unknown) => new Response(JSON.stringify(body))

describe('device management permission presentation', () => {
  const fetchMock = vi.fn<typeof fetch>()
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('MODE', 'production')
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

  async function renderWorkspace(role?: string) {
    const { default: App } = await import('../App.vue')
    const setup = (App as ComponentOptions).setup!
    let state: Record<string, unknown>
    const component = {
      ...App,
      setup: (props: Parameters<typeof setup>[0], context: Parameters<typeof setup>[1]) => {
        state ??= setup(props, context) as Record<string, unknown>
        return state
      },
    }
    const render = () => renderToString(createSSRApp(component))
    await render()
    fetchMock.mockResolvedValueOnce(response({ apiBase: '/api/admin-api', automatic: true, auth: 'jwt' }))
    fetchMock.mockResolvedValueOnce(response({ user: { username: '用户', ...(role ? { role } : {}) }, authMode: 'jwt' }))
    fetchMock.mockResolvedValueOnce(response([]))
    fetchMock.mockResolvedValueOnce(response([]))
    await (state!.initializeWorkspace as () => Promise<void>)()
    return render()
  }

  it.each(['device_manager', 'manager'])('shows assigned devices for %s', async role => {
    const html = await renderWorkspace(role)
    expect(html).not.toContain('用户身份管理')
    expect(html).toContain('<small>关联设备管理</small>')
    expect(html).toContain('你关联的设备')
    expect(html).toContain('还没有关联设备')
    expect(html).toContain('请先在「不加班」小程序中关联设备')
    expect(html).not.toContain('当前工作空间全部设备')
    expect(html).not.toContain('<small>管理员</small>')
  })

  it.each([undefined, 'admin', 'root'])('preserves administrator presentation for the %s Session', async role => {
    const html = await renderWorkspace(role)
    expect(html.includes('用户身份管理')).toBe(role === 'admin' || role === 'root')
    expect(html).toContain('<small>管理员</small>')
    expect(html).toContain('当前工作空间全部设备')
    expect(html).not.toContain('还没有关联设备')
  })

  it('offers a mini program code and numeric confirmation only in the real application', async () => {
    const html = await renderToString(createSSRApp({ render: () => h(LoginView, { busy: false, error: '', demo: false, scanLoginEnabled: true }) }))
    expect(html).toContain('仅 root 和 manager 可扫码登录设备管理后台')
    expect(html).toContain('核对六位数字')
    expect(html).not.toContain('password')
    const qr = await renderToString(createSSRApp({ render: () => h(ScanLogin) }))
    expect(qr).toContain('刷新小程序码')
    expect(qr).not.toContain('我的 → 扫码登录设备后台')
  })

  it('keeps the offline demo password form isolated from the scanning flow', async () => {
    const html = await renderToString(createSSRApp({ render: () => h(LoginView, { busy: false, error: '', demo: true, scanLoginEnabled: true }) }))
    expect(html).toContain('id="password"')
    expect(html).not.toContain('刷新小程序码')
  })

  it('shows the same associated-device scope in the help dialog', async () => {
    const html = await renderToString(createSSRApp({ render: () => h(HelpDialog, { demo: false, deviceManager: true }) }))
    expect(html).toContain('统计仅包含你关联的设备')
    expect(html).toContain('仅可管理当前账号关联的设备')
    expect(html).not.toContain('仅管理员可以管理设备配置')
  })
})
