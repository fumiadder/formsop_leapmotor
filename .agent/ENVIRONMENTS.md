# 家庭 / 公司环境与跨设备恢复

## 每台电脑独立初始化

1. 使用已有授权仓库。已有 checkout 直接复用，不重建目录、不重写历史、不修改 origin。新电脑尚无 checkout 时，clone 用户批准的同一 Git 仓库到本机合适路径。
2. 安装 Node.js 24+、npm 11+、Git。其他软件版本由各电脑独立配置；云端不代表本机环境。
3. `git status --short --branch` 确认未提交修改；有修改先保存检查点，再按团队分支约定同步。不要自动覆盖、reset 或强制拉取。
4. `npm ci`，首次复制 `.env.example` 到 `.env`；已存在时保留本机配置。
5. `npm run db:migrate`，`npm run dev`。应用首次启动使用虚构组织和模拟数据；不复制生产数据库。
6. 创建 `.agent/local/` 目录，将 `.agent/config.example.json` 复制到 `.agent/local/config.json`，填写非敏感设备别名、本机软件路径和产品版本。访问凭据仅放环境变量或本地秘密存储。
7. `npm run agent:doctor` 生成本机报告。命令存在只证明 PATH 可解析，不证明 Orca 能接入 TRAE。
8. `npm test`、`npm run build`；浏览器测试前设置本机 `CHROMIUM_PATH`，再执行 `npm run test:e2e`。参照原 `docs/LOCAL_HANDOFF.md`。

## 先验证 Orca 的身份与能力

- 提供准确产品官网或 Git 地址和版本。
- 阅读该版本的官方文档和真实帮助输出，确认是否支持 TRAE、需要哪种鉴权、是否能获取执行结果。
- 未核实前不猜 `orca dispatch`、`trae -p` 等命令，不把“打开编辑器”当作完成 Agent 任务。
- 若是桌面操作，只能在提供该本地桌面能力的 Codex 会话中执行；当前 Cloud 的桌面是 Linux 云桌面，不是用户家庭 / 公司的电脑。

## 离开当前电脑

1. 停止当前任务的新增写操作，记录真实 Agent 与未完成事项。
2. 查看 diff、测试结果和敏感信息，提交本项目获授权的代码与 `.agent` 脱敏记录。
3. 在 `.agent/HANDOFF.md` 写明分支、提交、下一步、阻塞、是否仍有外部 Agent 运行。
4. 需要同步时推送到已有授权远程与明确分支。不得添加未经批准的公司外部远程或模型。
5. 不提交 `.env`、`.agent/local/`、数据库或未脱敏原始日志。演示数据迁移确有需要时使用现有备份脚本及获授权的传输渠道。

## 到达另一台电脑

读取 AGENTS.md 和 HANDOFF → 确认 checkout / 未提交修改 → 同步已保存提交 → 安装锁定依赖 → 运行迁移 → 填写本机配置 → doctor → 执行当前任务的验收 / 下一步。

两台真实电脑的恢复目前尚未实际验证。云端的本地脚本测试不能代替家庭和公司的真实验收。每台机器需保存自己的脱敏证据摘要。
