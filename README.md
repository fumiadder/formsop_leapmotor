# 制造业务协同中心 V1.1

可运行的云端演示版本，覆盖小凌通需求、SOP 和通用表单三个阶段。绿色视觉主题统一使用 `#07B46A`。

> 需求依据是原 ChatGPT 对话中可读取的 V1.1 功能摘要及本次“三个阶段都需要”的确认。原 PRD Word/Markdown 附件未同步到工作区，尚未逐条核对完整 PRD。范围与实现假设见 [交付说明](docs/DELIVERY.md)。

## 本地启动

需要 Node.js 24+、npm 11+，无需单独安装数据库。

```bash
git clone https://github.com/fumiadder/formsop_leapmotor.git
cd formsop_leapmotor
cp .env.example .env
npm ci
npm run db:migrate
npm run dev
```

在**运行服务的电脑**浏览器访问 `http://localhost:3000`。云端工作区的 localhost 不能直接从个人电脑访问，须通过 Codex 私有预览或 SSH 转发。

构建和运行已编译版本：

```bash
npm run build
npm start
```

首次启动自动加载虚构员工和业务记录，后续启动保留数据。默认数据库为 `data/development.sqlite`。不需要 `.env` 也能以默认配置运行。

## 演示身份

| 身份      | 演示姓名 | 主要操作                                         |
| --------- | -------- | ------------------------------------------------ |
| employee  | 林晓     | 提报需求、编写 SOP、填写个人表单                 |
| colleague | 周远     | 验证不同员工间的数据隔离                         |
| leader    | 陈明     | 需求审批、SOP 审核、带教评价与主管填写           |
| operator  | 王悦     | 需求处理、SOP 发布同步、表单设计与分派、人事归档 |

登录页选择身份，或在右上角切换。演示身份选择不是正式身份认证；不能把本版开放给真实业务用户。

## 功能与演示路径

- **小凌通需求**：员工发起需求，使用模拟智能预填、保存草稿、提交；主管通过/退回；运营接单、完成；全程可查审批记录与模拟通知。
- **SOP**：员工或运营起草；可视化 / Markdown 双模式编辑；主管审核；作者或运营发布；历史发布版本只读；运营执行模拟知识库同步；可导出 Markdown。
- **通用表单**：运营设计和发布模板，配置文本、日期、数字、下拉、必填、字段宽度和角色；支持 Excel 字段定义导入导出；员工自行发起或运营分派；员工、主管、人事依次填写；完成后锁定；导出 Excel 及浏览器打印 PDF。
- **任务中心**：汇总当前身份的审批、处理、发布、填写和归档任务。
- **连接器与通知**：AI、企微、组织架构、知识库均为模拟适配；通知可在铃铛入口查看。

预置「新员工带教记录」「员工访谈记录」模板。

## 验证

```bash
npm test
npm run build
# 默认使用 /usr/bin/chromium；其他机器设置 CHROMIUM_PATH 为本机 Chromium/Chrome 可执行路径
npm run test:e2e
```

API 测试使用独立内存数据库，并单独验证磁盘持久化；浏览器测试启动 3100 端口和内存数据库，不污染开发数据库。浏览器失败时保留 Playwright trace。

## 项目结构

```text
src/                    React 页面、统一主题、移动端布局
server/app.js           会话、需求流程与接口授权
server/modules.js       SOP、表单模板、多人填写及 Excel 接口
server/integrations.js  模拟连接器与智能预填适配
server/migrations/      按序执行的 SQLite 数据库迁移
tests/                  API 与浏览器业务流程测试
docs/                   交付边界、API、主题规范、本地接续与验证记录
scripts/                数据库备份与启动辅助
```

[交付说明](docs/DELIVERY.md) · [本地接续](docs/LOCAL_HANDOFF.md) · [接口说明](docs/API.md) · [视觉主题](docs/THEME.md)
