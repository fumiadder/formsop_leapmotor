import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { openDatabase } from "../server/db.js";
import { createApp } from "../server/app.js";

let db, server, url;
const sessions = {};
before(async () => {
  db = openDatabase(":memory:");
  server = createApp(db).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  url = `http://127.0.0.1:${server.address().port}`;
  for (const id of ["employee", "colleague", "leader", "operator"]) {
    const res = await fetch(`${url}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "CollaborationCenter",
      },
      body: JSON.stringify({ user_id: id }),
    });
    sessions[id] = res.headers.get("set-cookie").split(";")[0];
  }
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});
async function call(user, path, method = "GET", body, status = 200) {
  const res = await fetch(`${url}/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "CollaborationCenter",
      ...(user ? { Cookie: sessions[user] } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json();
  assert.equal(
    res.status,
    status,
    `${method} ${path}: ${JSON.stringify(data)}`,
  );
  return data;
}
const createRequest = () =>
  call(
    "employee",
    "/requests",
    "POST",
    {
      title: "自动生成产线日报",
      description: "希望自动汇总班组生产数据，减少人工统计时间。",
    },
    201,
  );
const requestAction = (user, r, action, comment = "", status = 200) =>
  call(
    user,
    `/requests/${r.id}/actions`,
    "POST",
    { version: r.version, action, comment },
    status,
  );

test("authentication, CSRF header, invalid inputs and demo-only startup guard", async () => {
  await call(null, "/requests", "GET", undefined, 401);
  const csrf = await fetch(`${url}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: "employee" }),
  });
  assert.equal(csrf.status, 403);
  await call(
    "employee",
    "/requests",
    "POST",
    { expected_date: "2026-02-31" },
    400,
  );
  await call("employee", "/requests", "POST", { title: 123 }, 400);
  await call("employee", "/requests", "POST", { priority: "critical" }, 400);
  assert.throws(() => createApp(db, { demo: false }), /SSO/);
});
test("request lifecycle persists audit, enforces roles and prevents repeat actions", async () => {
  let r = await createRequest();
  await call("colleague", `/requests/${r.id}`, "GET", undefined, 404);
  await call("leader", `/requests/${r.id}`, "GET", undefined, 404);
  await requestAction("employee", r, "approve", "", 409);
  r = await requestAction("employee", r, "submit");
  await call(
    "employee",
    `/requests/${r.id}`,
    "PATCH",
    { ...r, title: "违规修改" },
    403,
  );
  await requestAction("leader", r, "reject", "", 400);
  const old = r;
  r = await requestAction("leader", r, "approve", "同意推进");
  await requestAction("leader", old, "approve", "重复提交", 409);
  r = await requestAction("operator", r, "start");
  await requestAction("operator", r, "complete", "", 400);
  r = await requestAction("operator", r, "complete", "已经部署测试并通过验证");
  assert.equal(r.status, "completed");
  const detail = await call("employee", `/requests/${r.id}`);
  assert.deepEqual(
    detail.events.map((e) => e.action),
    ["create", "submit", "approve", "start", "complete"],
  );
  const notifications = await call("employee", "/notifications");
  assert.ok(notifications.some((n) => n.entity_id === r.id));
  assert.ok(
    (await call("operator", "/notifications")).some(
      (n) => n.entity_id === r.id,
    ),
  );
});
test("withdrawal, rejection, revision checks and resubmission", async () => {
  let r = await createRequest();
  r = await requestAction("employee", r, "submit");
  r = await requestAction("employee", r, "withdraw");
  assert.equal(r.status, "withdrawn");
  r = await requestAction("employee", r, "submit");
  r = await requestAction("leader", r, "reject", "请补充收益");
  await call(
    "employee",
    `/requests/${r.id}`,
    "PATCH",
    { version: r.version - 1, title: "旧版本写入" },
    409,
  );
  r = await call("employee", `/requests/${r.id}`, "PATCH", {
    version: r.version,
    benefit: "每天节省 1 小时",
  });
  r = await requestAction("employee", r, "submit");
  assert.equal(r.status, "pending");
});
test("mock prefill returns editable fields and explicit mock designation", async () => {
  const value = await call("employee", "/ai/prefill", "POST", {
    text: "紧急，希望自动汇总生产日报并通知主管，减少统计时间。",
  });
  assert.equal(value.category, "数据报表");
  assert.equal(value.priority, "紧急");
  assert.equal(value.mode, "mock");
  await call("employee", "/ai/prefill", "POST", { text: "短" }, 400);
});
test("SOP review, publication, isolated drafts, immutable revisions and knowledge sync", async () => {
  let s = await call(
    "employee",
    "/sops",
    "POST",
    {
      title: "设备操作规范",
      markdown:
        "# 操作规范\n\n## 设备准备\n\n检查设备状态，确认环境安全后进行操作。",
    },
    201,
  );
  const act = async (user, action, status = 200) => {
    const result = await call(
      user,
      `/sops/${s.id}/actions`,
      "POST",
      { version: s.version, action },
      status,
    );
    if (status === 200) s = result;
  };
  await call("colleague", `/sops/${s.id}`, "GET", undefined, 404);
  await act("employee", "publish", 409);
  await act("employee", "submit");
  await act("employee", "approve", 409);
  await act("leader", "approve");
  await act("operator", "publish");
  const original = await call("colleague", `/sops/${s.id}`);
  assert.equal(original.published_version, 1);
  s = await call("employee", `/sops/${s.id}`, "PATCH", {
    version: s.version,
    title: "修订后操作规范",
    markdown: "# 修订版\n\n新版本需要增加安全检查内容，请逐项核对。",
  });
  const visible = await call("colleague", `/sops/${s.id}`);
  assert.equal(visible.title, "设备操作规范");
  assert.equal(visible.markdown, original.markdown);
  await act("employee", "submit");
  await act("leader", "approve");
  await act("employee", "publish");
  assert.equal(s.published_version, 2);
  const v1 = await call("colleague", `/sops/${s.id}/versions/1`);
  assert.equal(v1.markdown, original.markdown);
  await act("employee", "sync", 409);
  await act("operator", "sync");
  assert.equal(
    (await call("employee", `/sops/${s.id}/versions/2`)).sync_status,
    "simulated",
  );
});
test("form designer permissions and template snapshot survives later edits", async () => {
  const fields = [
    {
      id: "name",
      label: "员工姓名",
      type: "text",
      role: "employee",
      span: 1,
      required: true,
    },
  ];
  await call(
    "employee",
    "/templates",
    "POST",
    { title: "无权限", fields },
    403,
  );
  await call(
    "operator",
    "/templates",
    "POST",
    { title: "重复字段", fields: [...fields, ...fields] },
    400,
  );
  let t = await call(
    "operator",
    "/templates",
    "POST",
    { title: "测试表单", fields },
    201,
  );
  await call("employee", "/forms", "POST", { template_id: t.id }, 409);
  t = await call("operator", `/templates/${t.id}/publish`, "POST", {
    version: t.version,
  });
  const form = await call(
    "employee",
    "/forms",
    "POST",
    { template_id: t.id },
    201,
  );
  t = await call("operator", `/templates/${t.id}`, "PATCH", {
    ...t,
    title: "新版表单",
    fields: [{ ...fields[0], label: "新姓名标签" }],
  });
  const saved = await call("employee", `/forms/${form.id}`);
  assert.equal(saved.title, "测试表单");
  assert.equal(saved.template_snapshot.fields[0].label, "员工姓名");
  assert.equal(t.published, 0);
});
test("multi-role HR form rejects unauthorized fields, requires data and locks archive", async () => {
  let f = await call(
    "operator",
    "/forms",
    "POST",
    { template_id: "training", owner_id: "employee" },
    201,
  );
  await call("colleague", `/forms/${f.id}`, "GET", undefined, 404);
  await call(
    "employee",
    `/forms/${f.id}`,
    "PATCH",
    { version: f.version, data: { mentor_review: "越权评价" } },
    403,
  );
  await call(
    "leader",
    `/forms/${f.id}`,
    "PATCH",
    { version: f.version, data: { mentor_review: "过早评价" } },
    403,
  );
  const act = async (user, action, comment = "", status = 200) => {
    const result = await call(
      user,
      `/forms/${f.id}/actions`,
      "POST",
      { version: f.version, action, comment },
      status,
    );
    if (status === 200) f = result;
  };
  await act("employee", "submit", "", 400);
  f = await call("employee", `/forms/${f.id}`, "PATCH", {
    version: f.version,
    data: {
      employee_name: "演示员工",
      start_date: "2026-12-01",
      position: "操作工",
      training_topic: "设备点检",
      learning: "学习安全操作和点检步骤",
    },
  });
  await act("employee", "submit");
  assert.equal(f.status, "pending_leader");
  f = await call("leader", `/forms/${f.id}`, "PATCH", {
    version: f.version,
    data: { mentor_review: "已掌握操作", result: "合格" },
  });
  await act("leader", "advance");
  f = await call("operator", `/forms/${f.id}`, "PATCH", {
    version: f.version,
    data: { hr_note: "材料完整，同意归档" },
  });
  await act("operator", "advance");
  assert.equal(f.status, "completed");
  await call(
    "operator",
    `/forms/${f.id}`,
    "PATCH",
    { version: f.version, data: { hr_note: "归档后篡改" } },
    403,
  );
  const res = await fetch(`${url}/api/forms/${f.id}/export`, {
    headers: { Cookie: sessions.employee },
  });
  assert.equal(res.status, 200);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(await res.arrayBuffer()));
  assert.equal(
    workbook.getWorksheet("表单归档").getCell("A1").value,
    "新员工带教记录",
  );
  assert.ok(workbook.getWorksheet("流转记录").rowCount >= 7);
});
test("rejected form clears downstream answers upon resubmission", async () => {
  let f = await call(
    "employee",
    "/forms",
    "POST",
    { template_id: "interview" },
    201,
  );
  f = await call("employee", `/forms/${f.id}`, "PATCH", {
    version: f.version,
    data: {
      employee_name: "林晓",
      interview_date: "2026-12-04",
      topic: "工作反馈",
      feedback: "希望增加培训",
    },
  });
  f = await call("employee", `/forms/${f.id}/actions`, "POST", {
    version: f.version,
    action: "submit",
  });
  f = await call("leader", `/forms/${f.id}`, "PATCH", {
    version: f.version,
    data: { follow_up: "旧的评价" },
  });
  await call(
    "leader",
    `/forms/${f.id}/actions`,
    "POST",
    { version: f.version, action: "reject" },
    400,
  );
  f = await call("leader", `/forms/${f.id}/actions`, "POST", {
    version: f.version,
    action: "reject",
    comment: "请补充培训类型",
  });
  f = await call("employee", `/forms/${f.id}/actions`, "POST", {
    version: f.version,
    action: "submit",
  });
  assert.equal(f.data.follow_up, undefined);
});
test("Excel template export/import round trip and malformed workbook rejection", async () => {
  const res = await fetch(`${url}/api/templates/training/export`, {
    headers: { Cookie: sessions.operator },
  });
  assert.equal(res.status, 200);
  const buffer = Buffer.from(await res.arrayBuffer());
  const headers = {
    Cookie: sessions.operator,
    "Content-Type":
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "X-Requested-With": "CollaborationCenter",
  };
  const uploaded = await fetch(`${url}/api/templates/import`, {
    method: "POST",
    headers,
    body: buffer,
  });
  assert.equal(uploaded.status, 200);
  const fields = (await uploaded.json()).fields;
  assert.equal(fields.length, 8);
  assert.equal(fields[0].id, "employee_name");
  const invalid = await fetch(`${url}/api/templates/import`, {
    method: "POST",
    headers,
    body: Buffer.from("not an xlsx"),
  });
  assert.equal(invalid.status, 400);
});
test("file database survives restart and migration application is idempotent", () => {
  const dir = mkdtempSync(join(tmpdir(), "formsop-"));
  let first, second;
  try {
    first = openDatabase(join(dir, "test.sqlite"));
    createApp(first);
    first
      .prepare("UPDATE requests SET title='持久化修改' WHERE id='demo-1'")
      .run();
    first.close();
    first = null;
    second = openDatabase(join(dir, "test.sqlite"));
    createApp(second);
    assert.equal(
      second.prepare("SELECT title FROM requests WHERE id='demo-1'").get()
        .title,
      "持久化修改",
    );
    assert.equal(
      second.prepare("SELECT count(*) n FROM migrations").get().n,
      2,
    );
  } finally {
    first?.close();
    second?.close();
    rmSync(dir, { recursive: true });
  }
});
