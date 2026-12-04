// Independent acceptance authored by Codex. These assertions intentionally fail
// on the pre-TRAE baseline; do not weaken them to claim pilot completion.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDatabase } from "../../server/db.js";
import { createApp } from "../../server/app.js";

let db, server, base;
const cookies = {};
before(async () => {
  db = openDatabase(":memory:");
  server = createApp(db).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
  for (const user of ["employee", "leader", "operator"]) {
    const response = await fetch(base + "/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "CollaborationCenter",
      },
      body: JSON.stringify({ user_id: user }),
    });
    assert.equal(response.status, 200);
    cookies[user] = response.headers.get("set-cookie").split(";")[0];
  }
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});
async function api(user, path, method = "GET", body) {
  const response = await fetch(base + path, {
    method,
    headers: {
      Cookie: cookies[user],
      "Content-Type": "application/json",
      "X-Requested-With": "CollaborationCenter",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  assert.ok(response.ok, `${method} ${path}: ${JSON.stringify(data)}`);
  return data;
}
test("PILOT-001 request notifications use Chinese while event action stays submit", async () => {
  const row = await api("employee", "/requests", "POST", {
    title: "通知文案验收需求",
    description: "希望通知中心使用明确的中文说明当前审批进度。",
  });
  await api("employee", `/requests/${row.id}/actions`, "POST", {
    version: row.version,
    action: "submit",
  });
  const detail = await api("employee", `/requests/${row.id}`);
  assert.equal(detail.status, "pending");
  assert.ok(detail.events.some((e) => e.action === "submit"));
  const notification = (await api("leader", "/notifications")).find(
    (n) => n.entity_id === row.id,
  );
  assert.ok(notification);
  assert.match(notification.content, /提交审批|待审批/);
  assert.doesNotMatch(notification.content, /：submit\b/);
});
test("PILOT-001 approved demand notification is Chinese and manual comments are retained", async () => {
  let row = await api("employee", "/requests", "POST", {
    title: "审批通知中文验收",
    description: "验证审批通过通知的中文文案，并保留审批人手写内容。",
  });
  row = await api("employee", `/requests/${row.id}/actions`, "POST", {
    version: row.version,
    action: "submit",
  });
  await api("leader", `/requests/${row.id}/actions`, "POST", {
    version: row.version,
    action: "approve",
    comment: "同意，保留原始意见 A-102。",
  });
  const detail = await api("employee", `/requests/${row.id}`);
  assert.equal(detail.status, "approved");
  assert.equal(
    detail.events.find((e) => e.action === "approve").comment,
    "同意，保留原始意见 A-102。",
  );
  const notification = (await api("employee", "/notifications")).find(
    (n) => n.entity_id === row.id,
  );
  assert.match(notification.content, /审批通过|已通过/);
});
test("PILOT-001 SOP submission notification uses review terminology", async () => {
  const row = await api("employee", "/sops", "POST", {
    title: "SOP 中文审核通知验收",
    markdown:
      "# 作业说明\n\n检查安全条件，确认设备状态正常后进行操作，并保存点检记录。",
  });
  await api("employee", `/sops/${row.id}/actions`, "POST", {
    version: row.version,
    action: "submit",
  });
  const notification = (await api("leader", "/notifications")).find(
    (n) => n.entity_id === row.id,
  );
  assert.ok(notification);
  assert.match(notification.content, /提交审核|待审核/);
  assert.doesNotMatch(notification.content, /：submit\b/);
});
test("PILOT-001 form notification describes the next role, not an internal state code", async () => {
  let row = await api("employee", "/forms", "POST", {
    template_id: "interview",
  });
  row = await api("employee", `/forms/${row.id}`, "PATCH", {
    version: row.version,
    data: {
      employee_name: "林晓",
      interview_date: "2026-12-04",
      topic: "沟通反馈",
      feedback: "希望通知内容能够直接说明下一处理角色。",
    },
  });
  await api("employee", `/forms/${row.id}/actions`, "POST", {
    version: row.version,
    action: "submit",
  });
  const notification = (await api("leader", "/notifications")).find(
    (n) => n.entity_id === row.id,
  );
  assert.ok(notification);
  assert.match(notification.content, /待主管填写|主管评价/);
  assert.doesNotMatch(notification.content, /pending_leader/);
});
