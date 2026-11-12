# 独立提取来源

- 原仓库：`https://github.com/gdgeek/game`
- 原提交：`74cae4cdb0a5807dd32b97dd90d56ceff3f5c52b`
- 业务子树：`frontend/`，提升为新工程根目录。
- 代理资产：原 `dockerfile/` 中的三个前端脚本/模板及其测试，迁为 `docker/`；根目录使用独立多阶段 `Dockerfile`。使用 `docker/` 避免大小写不敏感文件系统上 `Dockerfile` 与 `dockerfile/` 的名称冲突。
- 管理接口文档：原 `docs/ADMIN_API.md`。

逐文件原路径、目标路径、源 Git blob、SHA-256，以及 17 条前端提交来源保存在 `EXTRACTION.json`。业务 src、dev 和 lock 内容保持一致；只调整打包及测试 fixture 的目录位置，并重写独立工程说明/示例配置/验证工作流。

源 `game` 仓库未修改、未提交或推送。新仓库为 `https://github.com/42task/checkin-frontend`；已在临时克隆中完成 subtree split，将原前端的 17 条实际提交历史导入新仓库，再添加独立打包及测试资产。导入的子树提交为 `3ac6c12688864f8429b025d3d0389d227235bebe`。

历史导入的复现方法是在**临时克隆**内执行 subtree split，再导入新仓库，不改写或推送原仓库：

```sh
git clone --no-hardlinks /path/to/game /private/tmp/checkin-frontend-history
git -C /private/tmp/checkin-frontend-history subtree split --prefix=frontend --branch=frontend-history 74cae4cdb0a5807dd32b97dd90d56ceff3f5c52b
# 由仓库负责人将 frontend-history 导入新仓库，再添加独立打包/测试资产。
```

原后端、已有生产 Compose/Traefik Stack、密钥、实际 .env、node_modules、dist 和本机验收缓存均不属于导入内容。没有复制原发布工作流，独立 CI 不更新已有生产镜像。
