import { test, expect } from "@playwright/test";
import ExcelJS from "exceljs";

const names = {
  employee: "林晓",
  colleague: "周远",
  leader: "陈明",
  operator: "王悦",
};
async function login(page, user = "employee") {
  await page.goto("/");
  await page.getByRole("button", { name: new RegExp(names[user]) }).click();
  await expect(page.getByRole("heading", { name: /欢迎回来/ })).toBeVisible();
}
async function switchTo(page, user) {
  await page.getByLabel("切换演示身份").selectOption(user);
  await expect(
    page.getByRole("heading", { name: `${names[user]}，欢迎回来` }),
  ).toBeVisible();
}
async function create(page, path, body) {
  const response = await page.request.post(`/api${path}`, {
    headers: { "X-Requested-With": "CollaborationCenter" },
    data: body,
  });
  expect(response.ok()).toBeTruthy();
  return response.json();
}
test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (
      response.status() >= 500 &&
      new URL(response.url()).origin === "http://127.0.0.1:3100"
    )
      errors.push(`${response.status()} ${response.url()}`);
  });
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      !message.text().includes("Failed to load resource:")
    )
      errors.push(message.text());
  });
  page.__runtimeErrors = errors;
});
test.afterEach(async ({ page }) => {
  expect(page.__runtimeErrors).toEqual([]);
});

for (const user of Object.keys(names)) {
  for (const width of [1440, 390]) {
    test(`${user}: all six pages and notifications work at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await login(page, user);
      const routes = {
        dashboard: `${names[user]}，欢迎回来`,
        requests: "小凌通需求",
        sops: "SOP 知识中心",
        forms: "通用表单",
        tasks: "任务中心",
        integrations: "连接器管理",
      };
      for (const [route, title] of Object.entries(routes)) {
        await page.goto(`/#/${route}`);
        await expect(
          page.getByRole("heading", { name: title, exact: true }).first(),
        ).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true);
      }
      await page.getByRole("button", { name: "通知中心", exact: true }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();
      await page.goto("/#/requests");
      await page.getByLabel("搜索需求").fill("无匹配条目-zzzz");
      await expect(
        page.getByText("没有匹配的需求", { exact: true }),
      ).toBeVisible();
      await page.getByLabel("搜索需求").fill("");
      await page.goto("/#/sops");
      await page.getByLabel("搜索 SOP").fill("无匹配条目-zzzz");
      await expect(
        page.getByText("暂无 SOP 文档", { exact: true }),
      ).toBeVisible();
      await page.goto("/#/unknown");
      await expect(page.getByText("页面不存在", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "回到工作台" }).click();
      await expect(
        page.getByRole("heading", { name: /欢迎回来/ }),
      ).toBeVisible();
    });
  }
}

test("request save, withdraw, return reason, resubmit and notification navigation", async ({
  page,
}) => {
  await login(page);
  await page.goto("/#/requests/new");
  await page.getByLabel("需求标题").fill("验收：需求退回重提");
  await page
    .getByLabel("需求描述")
    .fill("希望新增自动统计功能并能够查询每日历史数据。");
  await page.getByRole("button", { name: "保存草稿", exact: true }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("草稿");
  const route = new URL(page.url()).hash;
  await page.getByRole("button", { name: "提交审批", exact: true }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("待审批");
  await page.getByRole("button", { name: "撤回申请" }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("已撤回");
  await page.getByRole("button", { name: "提交审批", exact: true }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("待审批");
  await switchTo(page, "leader");
  await page.getByRole("button", { name: "通知中心", exact: true }).click();
  await page
    .locator(".notification-list button")
    .filter({ hasText: "验收：需求退回重提" })
    .first()
    .click();
  await expect(page.locator("h1")).toHaveText("验收：需求退回重提");
  await page.getByRole("button", { name: "退回修改", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("请填写退回原因");
  await page.getByLabel("审批意见").fill("请补充收益");
  await page.getByRole("button", { name: "退回修改", exact: true }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("已退回");
  await switchTo(page, "employee");
  await page.goto("/" + route);
  await page.getByLabel("预期收益").fill("每天节省两小时");
  await page.getByRole("button", { name: "提交审批", exact: true }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("待审批");
  await page.reload();
  await expect(page.getByLabel("预期收益")).toHaveValue("每天节省两小时");
});

test("SOP history, markdown download, revision and rejected draft", async ({
  page,
}) => {
  await login(page);
  await page.goto("/#/sops/sop-demo");
  await expect(page.locator(".page-title .badge")).toHaveText("已发布");
  await page.locator(".version-row").first().click();
  await expect(page.getByRole("dialog")).toContainText("历史版本 V1");
  await expect(page.getByRole("dialog").locator(".tiptap")).toContainText(
    "日常点检",
  );
  await page.keyboard.press("Escape");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出 Markdown" }).click();
  expect((await download).suggestedFilename()).toContain(".md");
  await page.getByRole("button", { name: "修订文档" }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page
    .getByLabel("Markdown 正文")
    .fill(
      "# 修订点检流程\n\n请增加电源状态和急停按钮的检查，确认所有安全装置正常。",
    );
  await page.getByRole("button", { name: "提交审核", exact: true }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("待审批");
  await switchTo(page, "leader");
  await page.goto("/#/sops/sop-demo");
  await page.getByLabel("审核意见").fill("需要增加复核步骤");
  await page.getByRole("button", { name: "退回修改", exact: true }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("已退回");
  await switchTo(page, "employee");
  await page.goto("/#/sops/sop-demo");
  await expect(page.getByRole("button", { name: "保存工作稿" })).toBeVisible();
});

test("designer preview accepts data, keyboard stays in modal, and Excel can be imported", async ({
  page,
}) => {
  await login(page, "operator");
  await page.goto("/#/forms");
  const trigger = page.getByRole("button", { name: "设计新表单" });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("button", { name: "关闭", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    dialog.getByRole("button", { name: "保存并发布" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    dialog.getByRole("button", { name: "关闭", exact: true }),
  ).toBeFocused();
  await page
    .getByLabel("表单名称", { exact: true })
    .fill("验收：Excel导入表单");
  const workbook = new ExcelJS.Workbook(),
    sheet = workbook.addWorksheet("字段定义");
  sheet.addRow([
    "字段标识",
    "字段名称",
    "类型",
    "填写角色",
    "必填",
    "列宽",
    "选项",
  ]);
  sheet.addRow(["suggestion", "改善建议", "textarea", "employee", "是", 2, ""]);
  sheet.addRow(["rating", "评价", "select", "leader", "是", 1, "通过|补充"]);
  await dialog
    .locator("input[type=file]")
    .setInputFiles({
      name: "fields.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
    });
  await expect(page.getByRole("alert")).toContainText("Excel 字段已导入");
  await page.getByRole("button", { name: "预览", exact: true }).click();
  await page.getByLabel("改善建议", { exact: true }).fill("这是一段试填内容");
  await expect(page.getByLabel("改善建议", { exact: true })).toHaveValue(
    "这是一段试填内容",
  );
  await page.getByLabel("评价", { exact: true }).selectOption("通过");
  await expect(page.getByLabel("评价", { exact: true })).toHaveValue("通过");
  await page.getByRole("button", { name: "设计", exact: true }).click();
  await page.getByRole("button", { name: "保存草稿", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("模板草稿已保存");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "导出字段模板" }).click();
  expect((await download).suggestedFilename()).toBe("template.xlsx");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("interview assignment, return, resubmission, final archive and printable values", async ({
  page,
}) => {
  await login(page, "operator");
  const form = await create(page, "/forms", {
    template_id: "interview",
    owner_id: "employee",
  });
  await switchTo(page, "employee");
  await page.goto(`/#/forms/${form.id}`);
  await page.getByLabel("员工姓名", { exact: true }).fill("林晓");
  await page.getByLabel("访谈日期", { exact: true }).fill("2026-12-04");
  await page.getByLabel("访谈主题", { exact: true }).fill("培训反馈");
  await page
    .getByLabel("员工反馈与建议", { exact: true })
    .fill("希望增加设备维护的实操培训");
  await page.getByRole("button", { name: "提交主管" }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("待主管填写");
  await switchTo(page, "leader");
  await page.goto(`/#/forms/${form.id}`);
  await page.getByLabel("流转意见（退回时必填）").fill("请补充具体设备");
  await page.getByRole("button", { name: "退回员工修改" }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("草稿");
  await switchTo(page, "employee");
  await page.goto(`/#/forms/${form.id}`);
  await page
    .getByLabel("员工反馈与建议", { exact: true })
    .fill("希望增加装配线拧紧设备维护培训");
  await page.getByRole("button", { name: "提交主管" }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("待主管填写");
  await switchTo(page, "leader");
  await page.goto(`/#/forms/${form.id}`);
  await page
    .getByLabel("主管跟进计划", { exact: true })
    .fill("安排下周设备维护实操");
  await page.getByRole("button", { name: "确认并转交人事" }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("待人事归档");
  await switchTo(page, "operator");
  await page.goto(`/#/forms/${form.id}`);
  await page
    .getByLabel("人事处理意见", { exact: true })
    .fill("已记录培训计划并通知相关负责人");
  await page.getByRole("button", { name: "确认归档" }).click();
  await expect(page.locator(".page-title .badge")).toHaveText("已完成");
  await expect(page.getByLabel("人事处理意见", { exact: true })).toBeDisabled();
  await page.emulateMedia({ media: "print" });
  await expect(
    page
      .locator(".print-value")
      .filter({ hasText: "已记录培训计划并通知相关负责人" }),
  ).toBeVisible();
});

test("missing records and inaccessible records display errors, logout invalidates session", async ({
  page,
}) => {
  await login(page, "colleague");
  for (const [route, message] of [
    ["requests/demo-1", "需求不存在或无权访问"],
    ["requests/missing", "需求不存在或无权访问"],
    ["sops/missing", "SOP 不存在"],
    ["forms/missing", "表单不存在或无权查看"],
  ]) {
    await page.goto("/#/" + route);
    await expect(page.locator(".notice.error")).toContainText(message);
  }
  await page.getByRole("button", { name: "退出登录" }).click();
  await expect(
    page.getByRole("heading", { name: "进入演示工作区" }),
  ).toBeVisible();
  expect((await page.request.get("/api/me")).status()).toBe(401);
});
