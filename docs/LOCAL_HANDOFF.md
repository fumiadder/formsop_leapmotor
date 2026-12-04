# 云端到本地接续

## 1. 取得代码并运行

使用 Git 仓库和锁文件安装，Node.js 需 24+。入口见 README。`npm run dev` 为 Vite 中间件开发模式；`npm run build && npm start` 为编译后的本地演示运行方式。两者都监听 `.env` 中的 HOST / PORT。

没有真实公司数据、账号密码或 API 密钥。`.env`、数据库和 node_modules 均不提交 Git。

## 2. 数据迁移与备份

SQL 迁移位于 `server/migrations`；已执行名称记录在 migrations 表中，按文件名排序，单个迁移事务执行。不要改动已执行的 SQL 文件，应增加新的迁移文件。

数据库备份（使用 SQLite Backup API，包含 WAL 中已提交数据）：

```bash
node --env-file-if-exists=.env scripts/backup.js ./backups/demo.sqlite
```

将生成的备份复制到本地并配置 `DATABASE_PATH` 指向该文件，可保留云端演示流程。不要在服务运行时仅复制主 `.sqlite` 文件而忽略 WAL。备份目录也不应上传 Git。

备份包含会话与演示记录。如果之后迁移真实数据，应使用明确的数据导入脚本并清理 sessions 表，不能把 mock 账号当作真实组织记录。

## 3. 配置

| 环境变量      | 默认值                    | 说明                              |
| ------------- | ------------------------- | --------------------------------- |
| HOST          | 0.0.0.0                   | 监听地址                          |
| PORT          | 3000                      | Web 与 API 共用端口               |
| DATABASE_PATH | ./data/development.sqlite | SQLite 路径，可使用 :memory: 测试 |
| DEMO_MODE     | true                      | 当前版本只允许模拟模式            |
| COOKIE_SECURE | false                     | HTTPS 反向代理环境应设为 true     |

Vite、React 和接口由同一服务提供，不需要配置跨域访问。数据库仅供单机开发和演示，不能把多个实例的本地文件作为分布式数据存储。

## 4. 真实适配开发入口

- `server/integrations.js`：智能预填接口和连接器目录，定义真实 AI 返回的字段白名单与超时处理。
- `server/app.js`：登录、会话和需求操作，将演示登录替换为 SSO，审批人来源替换为真实组织关系。
- `server/modules.js`：SOP 审核 / 发布与表单角色流转；将固定 leader / operator 替换为有权限检查的业务配置。
- notifications / message_outbox：目前只在数据库中记录模拟送达；接入真实企微后改为 pending → sending → sent / failed，增加幂等键、重试、回执和审计。
- sop_versions.sync_status：现为 not_synced / simulated；真实知识库需要外部文档 ID、内容 hash 和失败状态，禁止在网络请求未成功时标记成功。

## 5. 部署配置

提供 `Dockerfile` 与 `compose.yaml`，用于单机演示部署，持久化数据存于独立 volume。容器配置已编写；本次验证以原生 Node 运行完成，未实际构建容器镜像。

```bash
docker compose up --build -d
```

服务发布在本机 3000 端口。当前演示模式不应直接面向公司真实用户。正式上线应先完成认证与集成，配置 TLS、访问控制、备份和监控。

## 6. Cloud 预览

当前应用启动在 3000 端口。Codex Cloud 中若没有 HTTP Preview，可在环境编辑器添加 3000 并应用到当前 chat，或通过 Codex 桌面应用建立私有 SSH 预览。不要把 Cloud localhost 当成可分享链接。

### 持续运行预览

```bash
npm run build
npm run preview:start
```

启动命令会先检查现有 V1.1 服务，存在时复用；否则以独立进程启动并在健康检查通过后返回。PID 位于 `data/preview.pid`，日志位于 `data/preview.log`。进程仍依赖当前 Cloud 环境在线，不等同于永久托管。当前环境仅配置 SSH 门户，已通过 Codex 私有端口转发提供仅当前电脑可用的访问链接。跨设备 HTTPS 链接需要在环境的 HTTP Previews 中配置 3000 端口。
