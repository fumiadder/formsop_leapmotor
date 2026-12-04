# 最小协作与交接机制

本目录只记录任务、标准和证据，不是 Agent 管理平台。

| 文件                            | 用途                                        |
| ------------------------------- | ------------------------------------------- |
| `HANDOFF.md`                    | 最近检查点、阻塞与下一步                    |
| `tasks.json`                    | 机器可读任务状态，未执行时执行信息保持 null |
| `tasks/PILOT-001.md`            | 首个计划由 TRAE 实现的真实业务任务          |
| `acceptance/PILOT-001.test.mjs` | Codex 编写的独立验收用例，基线预期失败      |
| `ENVIRONMENTS.md`               | 家庭 / 公司环境启动与切换流程               |
| `config.example.json`           | 本地配置格式，所有真实路径与连接留在 local/ |
| `evidence/`                     | 脱敏后的真实执行 / 验收摘要                 |
| `local/`                        | 忽略的本机配置、原始日志及个人路径          |
| `templates/`                    | 可复用的任务与证据模板                      |

现有业务实现和此前测试均由 Codex 完成。尚无 TRAE 开发或 Orca 调度成功记录。

`npm run agent:doctor` 只探测当前执行机器，不执行任何 Agent；`npm run agent:accept` 执行 PILOT-001 的独立业务验收。它在修复前应失败，不能因此声称现有全部业务测试失败。
