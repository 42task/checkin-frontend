# 不加班设备管理前端

独立的 Vue 3 + TypeScript + Vite 管理端，来源于 `gdgeek/game` 的 `frontend/`。提供微信小程序扫码与六位数字确认登录、JWT 刷新与退出、设备列表及统计、筛选/排序/分页/CSV 导出、游戏目录、设备配置与已有 COS 图片预览。

前端通过同源 `/api/admin-api/` 访问配置的后端；不包含 Yii、Node 后端、数据库或业务密钥。提取来源及文件映射见 [EXTRACTION.md](docs/EXTRACTION.md) 和 [EXTRACTION.json](docs/EXTRACTION.json)。管理接口合同见 [ADMIN_API.md](docs/ADMIN_API.md)。

## 本地安装和验证

需要 Node.js 24 与 npm，以 `package-lock.json` 为准：

```sh
npm ci --ignore-scripts
npm test
npm run build -- --base=/
```

## 本地连接实际后端

```sh
APP_API_1_URL=https://x2.b0.01xr.com npm run dev:api -- --port 15175 --strictPort
```

访问 `http://127.0.0.1:15175/`。上游地址必须是 HTTPS origin，不能包含 `/admin-api` 等路径；开发代理自动将 `/api/admin-api/` 转发为 `/admin-api/`。`APP_API_N_URL` 仅由服务器读取，不使用 `VITE_` 前缀，不进入公开运行时配置。需要多个后端时按编号添加变量；验证单一候选时只保留一个节点，避免自动分流混入其他实现。`.env.local` 中的节点也会参与配置。

这是实际 API 模式。页面默认启用扫码时会创建登录票据；登录、扫码、保存、删除及令牌刷新可能写入目标后端。不要把打开页面等同于只读验收，不要在未经安排的账号或设备上操作。

正式管理后台只支持微信小程序扫码。使用微信扫描登录页上的「不加班」小程序码，核对两端显示的 `https://c.4mr.cn` 和六位确认码，确认一致后在手机上点「确认是我登录」。只有当前角色为 root 或 manager 的微信账号可以登录。小程序码五分钟内有效，刷新后旧码失效。服务尚未配置时可点击「重新连接」重试。

上线前确认「不加班」小程序已发布 `pages/auth/confirm`，Node 后端及所有代理节点均支持新协议，并为可用微信账号配置了明确的管理员身份。配置和接口见 [扫码登录说明](docs/ADMIN_API.md#微信小程序扫码登录)。

## 本地演示

```sh
npm run dev
```

仅此本地 demo 模式保留账号密码表单。样例数据保存在被忽略的 `.local/`，页面标明演示状态；不能当作真实 Node 后端验收。实际 API 模式使用 `dev:api`。

## 独立 Docker 镜像

```sh
docker build -t checkin-frontend:local .
docker run --rm -p 127.0.0.1:15175:80 -e APP_API_1_URL=https://backend.example.com checkin-frontend:local
```

替换示例 HTTPS origin 后使用。Dockerfile 独立安装/构建根目录前端，再将静态产物和 `docker/` 内的 Nginx 资产复制到 Nginx 1.28 镜像，不依赖父目录预构建产物。未设置有效上游时启动会拒绝，不在镜像内嵌生产后端。

`/runtime-config.json` 返回固定 JWT 自动代理合同，禁止缓存；HTML 禁止长期缓存。Nginx 验证上游 TLS、SNI 和 Host，转发 Bearer/owner proof，移除浏览器 Cookie 并隐藏上游 Set-Cookie。业务写操作不重放；读取故障切换、编号和权重能力保留。`/healthz` 只检查前端进程。

可选的 `APP_MP_API_*` 主备小程序代理保持关闭，只有明确启用时才生效；配置和完整代理验证说明见 [docker/tests/README.md](docker/tests/README.md)。部署模板保留原有 Traefik 信任地址 `172.18.0.2`，新部署需核对实际可信代理地址；本次未扩大其信任范围。

## 香港腾讯云自动发布

[GitHub Actions](https://github.com/42task/checkin-frontend/actions/workflows/verify.yml) 在每次推送和 PR 上运行测试、构建 linux/amd64 镜像并验证 Nginx。仅 `42task/checkin-frontend` 的 `main` 分支推送或在该分支上运行 Run workflow 才会发布。PR 和其他分支不登录腾讯云。

1. 主分支最新提交通过验证后，CI 以北京时间的 Git 提交时间生成 12 位版本号 `YYYYMMDDHHmm`，例如 `hkccr.ccs.tencentyun.com/gdgeek/checkin-frontend:202612151803`。重跑同一提交保持版本号不变。同一分钟有多次提交时，时间标签和 `main` 指向最后发布的主分支版本，精确回滚可用各自的 `sha-<完整提交号>` 标签或镜像摘要。使用组织已有的 `TENCENT_DOCKER_USERNAME` 和 `TENCENT_DOCKER_PASSWORD`，也可在仓库成对配置 `TCR_USERNAME` 和 `TCR_PASSWORD`。
2. CI 从 `c.4mr.cn` 分别读取 b0、b1 的健康状态和匿名会话。两台都健康、启用 JWT 扫码且版本一致，版本为 [确认登录后端](https://github.com/42task/wechat/commit/a6e4da448e09d1581d107f0dd27ca4a8834e8522) 或其后续提交时，自动将同一镜像推到 `latest`。旧版与混合版本会在运行摘要中显示 Production on hold，保留现网标签。探测失败时发布任务报错。
3. 前端主机的 `checkin` 服务应订阅上述 `latest`，并允许 Watchtower 自动拉取。CI 回查 [线上版本](https://c.4mr.cn/admin-version.json)、健康状态和运行时配置。超时会报错，请查看 Watchtower 和服务日志。镜像推送成功后若线上核验失败，`latest` 已更新，需检查实际服务状态。
4. 首次切换先确认新版小程序已正式发布并且已有可用的微信 root 账号，再更新两个 Node 后端。这两项微信侧条件无法通过公开健康接口检查。若主分支构建早于后端切换，在后端就绪后对 `main` 运行一次 Run workflow 即可。之后每次主分支推送都会自动检查和部署。

保留主机既有网络、证书、`x2` 上游及小程序代理配置。旧 `gdgeek/game` 项目的 `publish` 分支也会写入同名 `latest`，避免同时用两个仓库发布 Admin。回滚时将之前验证过且与后端兼容的镜像摘要恢复为 `latest`，并核实线上版本。重新执行历史工作流不会把旧提交提升为最新版本。

## 真实 Nginx 代理验证

```sh
docker build -f docker/tests/Dockerfile -t checkin-frontend-proxy-tests:local .
docker run --rm --network none --mount "type=bind,source=$PWD,target=/workspace,readonly" checkin-frontend-proxy-tests:local
```

测试镜像安装 Python/OpenSSL，仅用于验证，不进入生产镜像。运行时关闭外部网络；全部 HTTPS、DNS、故障和回放验证使用容器 loopback 临时 fixture，不调用生产后端或使用部署凭据。也可以按代理测试文档使用本机 Nginx；没有 Nginx 时会明确跳过集成测试，不能把跳过视为通过。
