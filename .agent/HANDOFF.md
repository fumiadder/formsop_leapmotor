# 当前交接

## 最新用户优先级

用户要求以本项目验证真实多 Agent 协作，随后回复“3”；当前按“验证 Codex 调度 TRAE 完成一个真实业务任务”执行。原业务与在线演示发布目标保留，不把这个试点扩展成庞大的 Agent 平台。

## 代码与真实状态

- 授权仓库：现有 `origin`，`fumiadder/formsop_leapmotor`。没有改变远程或改写历史。
- 当前工作分支：`work`，沿用此前的 `origin/main` 同步目标。协作准备检查点提交标题为 `chore: preserve truthful agent pilot and cross-device handoff`；恢复时用 `git log` 确认该提交，勿覆盖本机修改。当前没有运行中的外部 Agent。
- 原业务 / 已验证修复基线：`80d0612`。本轮只增加协作说明、工具和独立验收，不由 Codex实现 PILOT-001 的业务修复。
- 已有成果作者：Codex。此前 10 项 API、19 项浏览器测试通过，详见 `docs/VALIDATION.md`；不要当作本次 TRAE 验收证据。
- 当前执行设备：Codex Cloud Linux。PATH 和常见安装目录未发现 Orca、TRAE、DeepSeek Harness；连接工具检索未找到对应调度入口。没有访问过用户本地桌面。
- PILOT-001：真实问题已定位，任务和独立验收已准备；尚未派发给 TRAE，也没有候选提交。
- 本轮基线：四项新增验收均因英文通知文案失败，符合预期；原 10 项 API 回归通过。证据见 `evidence/PILOT-001-baseline.json`。当前没有计算任何 TRAE 返工次数。
- 完整 PRD 正文仍未传入，不能声称已按完整文档逐项验收。

## 下一步

1. 获得准确的 Orca 产品链接 / 版本、TRAE 版本，以及本地 Codex 或已授权远程接口入口。
2. 在实际执行设备运行 doctor，检查官方帮助 / 文档，核实 Orca 是否真的能接入 TRAE。
3. 将 `.agent/tasks/PILOT-001.md` 派发给真实 TRAE，保存真实会话与执行证据。
4. Codex 独立检查候选代码与版本，运行 `npm run agent:accept` 及原有回归；失败按任务标准反馈，最多三次自动返工。
5. 通过后继续在线演示发布和剩余业务需求，再在家庭 / 公司两台真实电脑验证恢复。

## 未完成在线演示检查点

此前已按用户授权创建私有 Sites 站点，但尚未成功发布；期望域名不代表网页可访问。

- 项目标识：`appgprj_6b12d1360cbc81919582d5cc551d930e`。
- 云端工作目录：`/workspace/sites/formsop-leapmotor-demo`。
- 状态：为保留既有业务接口增加 Worker 存储适配，构建在生成前端与基线后中断 / 失败；`dist/server/index.js` 尚不存在。
- 原 Git 仓库仍为本地版本的同步基础，不改变其 origin。已编写的适配层源码以 `.agent/checkpoints/online-demo-hosting.patch` 保存，恢复说明见同目录 README。
- 站点源码写入凭据不存入仓库，恢复时从同一站点获取新凭据。不得重新创建站点或扩大访问范围。
- 继续发布前必须修复构建、验证持久化 / 并发 / 全部业务接口、完成源版本提交及实际发布；不能把“站点注册成功”写为“已上线”。

## 数据边界

仅使用本项目自建演示代码与虚构数据。用户未授权发送公司真实源码 / 数据到任何外部仓库或模型。软件路径、凭据、完整原始日志保留在忽略的 `.agent/local/` 或本地环境配置。
