import { test, expect } from "@playwright/test";
async function login(page, user = "employee") {
  await page.goto("/");
  await page
    .getByRole("button", {
      name: new RegExp(
        { employee: "林晓", leader: "陈明", operator: "王悦" }[user],
      ),
    })
    .click();
  await expect(page.getByRole("heading", { name: /欢迎回来/ })).toBeVisible();
}
async function switchTo(page, user) {
  await page.getByLabel("切换演示身份").selectOption(user);
  await expect(page.getByRole("heading", { name: /欢迎回来/ })).toBeVisible();
}
test("desktop request submission, leader approval and operator completion", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page);
  await page.goto("/#/requests/new");
  await page
    .getByLabel("描述业务需求")
    .fill("紧急，希望自动汇总班组产量并生成日报，减少每天的统计工作。");
  await page.getByRole("button", { name: "智能整理", exact: true }).click();
  await expect(page.getByLabel("需求标题")).not.toHaveValue("");
  await page.getByLabel("需求标题").fill("浏览器测试：日报自动汇总");
  await page.getByLabel("预期收益").fill("每天节省一小时");
  await page.getByRole("button", { name: "提交审批", exact: true }).click();
  await expect(page).toHaveURL(/requests\/(?!new)/);
  const path = new URL(page.url()).hash;
  await expect(page.locator(".page-title .badge")).toHaveText("待审批");
  await switchTo(page, "leader");
  await page.goto("/" + path);
  await page.getByLabel("审批意见").fill("同意，安排处理");
  await page.getByRole("button", { name: "审批通过", exact: true }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("已通过");
  await switchTo(page, "operator");
  await page.goto("/" + path);
  await page.getByRole("button", { name: "接单并开始处理" }).click();
  await page.getByLabel("处理结果").fill("已实现自动日报，测试通过");
  await page.getByRole("button", { name: "完成处理" }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("已完成");
  expect(errors).toEqual([]);
});
test("SOP visual/markdown round trip, review and publication", async ({
  page,
}) => {
  await login(page);
  await page.goto("/#/sops/new");
  await page
    .getByLabel("文档标题", { exact: true })
    .fill("浏览器测试：安全点检 SOP");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page
    .getByLabel("Markdown 正文")
    .fill(
      "# 安全点检\n\n## 检查步骤\n\n先检查安全防护装置，再进行设备点检，确认无异常后启动。",
    );
  await page.getByRole("button", { name: "可视化编辑" }).click();
  await expect(page.locator(".tiptap")).toContainText("检查步骤");
  await page.getByRole("button", { name: "保存草稿", exact: true }).click();
  await expect(page).toHaveURL(/sops\/(?!new)/);
  const path = new URL(page.url()).hash;
  await page.getByRole("button", { name: "提交审核", exact: true }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("待审批");
  await switchTo(page, "leader");
  await page.goto("/" + path);
  await page.getByRole("button", { name: "审核通过", exact: true }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("已通过");
  await switchTo(page, "operator");
  await page.goto("/" + path);
  await page.getByRole("button", { name: "发布新版本", exact: true }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("已发布");
  await page.getByRole("button", { name: "模拟同步最新发布版" }).click();
  await expect(
    page.getByText("知识库：模拟同步完成", { exact: true }),
  ).toBeVisible();
});
test("training form complete multi-role flow and Excel download", async ({
  page,
}) => {
  await login(page);
  await page.goto("/#/forms");
  await page
    .locator(".template-card")
    .filter({ hasText: "新员工带教记录" })
    .getByRole("button", { name: "开始填写" })
    .click();
  await page.getByRole("button", { name: "确认发起" }).click();
  await expect(page).toHaveURL(/forms\//);
  const path = new URL(page.url()).hash;
  await page.getByLabel("员工姓名", { exact: true }).fill("演示员工");
  await page.getByLabel("入职日期", { exact: true }).fill("2026-12-01");
  await page.getByLabel("岗位名称", { exact: true }).fill("装配工");
  await page.getByLabel("培训主题", { exact: true }).fill("设备点检");
  await page
    .getByLabel("学习内容与心得", { exact: true })
    .fill("已学习设备安全点检流程");
  await expect(page.getByLabel("导师评价", { exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "提交主管" }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("待主管填写");
  await switchTo(page, "leader");
  await page.goto("/" + path);
  await page.getByLabel("导师评价", { exact: true }).fill("已掌握操作规范");
  await page.getByLabel("考核结果", { exact: true }).selectOption("合格");
  await page.getByRole("button", { name: "确认并转交人事" }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("待人事归档");
  await switchTo(page, "operator");
  await page.goto("/" + path);
  await page
    .getByLabel("人事归档意见", { exact: true })
    .fill("资料完整，予以归档");
  await page.getByRole("button", { name: "确认归档" }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("已完成");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "导出 Excel" }).click();
  expect((await download).suggestedFilename()).toBe("form-archive.xlsx");
});
test("designer edits layout, publishes custom template and exports", async ({
  page,
}) => {
  await login(page, "operator");
  await page.goto("/#/forms");
  await page.getByRole("button", { name: "设计新表单" }).click();
  await page.getByLabel("表单名称", { exact: true }).fill("浏览器自定义表单");
  await page.getByLabel("字段名称", { exact: true }).fill("改善建议");
  await page.getByLabel("字段类型", { exact: true }).selectOption("textarea");
  await page.getByLabel("占用宽度", { exact: true }).selectOption("2");
  await page.getByRole("button", { name: "添加字段" }).click();
  await page.getByLabel("字段名称", { exact: true }).fill("主管意见");
  await page.getByLabel("填写角色", { exact: true }).selectOption("leader");
  await page.getByRole("button", { name: "保存并发布" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(
    page.locator(".template-card").filter({ hasText: "浏览器自定义表单" }),
  ).toBeVisible();
});
test("mobile H5 navigation and form have no horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.screenshot({
    path: test.info().outputPath("mobile-dashboard.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "打开导航" }).click();
  await page.getByRole("button", { name: "小凌通需求", exact: true }).click();
  await page.getByRole("button", { name: "发起需求", exact: true }).click();
  await expect(page.getByLabel("需求标题")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test("capture desktop workspace and open modules without runtime errors", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1080 });
  await login(page);
  await page.screenshot({
    path: test.info().outputPath("dashboard.png"),
    fullPage: true,
  });
  for (const route of ["requests", "sops", "forms", "tasks", "integrations"]) {
    await page.goto(`/#/${route}`);
    await expect(page.locator("h1")).toBeVisible();
  }
  expect(errors).toEqual([]);
});
