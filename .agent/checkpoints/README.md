# 在线演示发布中断检查点

`online-demo-hosting.patch` 保存此前已编写、尚未验证通过的 Sites 托管适配源码。它以原仓库提交 `80d061262910e57936bfb29cefec4b250c9e74f5` 为基线，不含账号凭据、真实数据或安装目录。

该补丁不是已验收功能，不要直接覆盖当前主工作区。需要恢复时，在独立的空工作目录检出上述基线，再先执行 `git apply --check <补丁绝对路径>`，确认后应用。保留原仓库远程和历史。若当前云端 `/workspace/sites/formsop-leapmotor-demo` 仍在，先检查其现状，避免重复应用或覆盖后续修改。

包含 Worker 路由 / 数据适配、构建脚本、托管 manifest 和依赖锁文件；不包含可重新生成的前端构建、SQLite 模拟基线、node_modules、任何 Site 写入 token。生成文件可以由构建脚本重建。

站点已注册但未发布，ID 已保存在补丁的 `.openai/hosting.json`；后续必须复用该 ID。`online-demo-files.json` 记录各源文件 SHA-256，便于核对恢复结果。当前独立源码库尚未完成提交 / 发布，不能宣称在线演示 URL 已可访问。
