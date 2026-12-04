import express from "express";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { transaction, seedDemo } from "./db.js";
import { connectors, prefill } from "./integrations.js";
import { registerModules, seedModules } from "./modules.js";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const fail = (status, message) => {
  throw new HttpError(status, message);
};
export const now = () => new Date().toISOString();
export const string = (value, max = 5000) => {
  if (typeof value !== "string" || value.length > max)
    fail(400, `字段必须是文本且不超过 ${max} 字`);
  return value.trim();
};
export const checkVersion = (row, body) => {
  if (!Number.isInteger(body.version) || body.version !== row.version)
    fail(409, "数据已更新，请刷新后重试");
};
const hash = (t) => createHash("sha256").update(t).digest("hex");
export const editable = ["draft", "rejected", "withdrawn"];
const categories = [
  "系统优化",
  "现场改善",
  "数据报表",
  "流程优化",
  "知识问答",
  "其他",
];
const priorities = ["普通", "较高", "紧急"];

function requestFields(body, base = {}) {
  const result = {
    title: "",
    description: "",
    category: "系统优化",
    priority: "普通",
    expected_date: "",
    benefit: "",
    ...base,
  };
  for (const key of [
    "title",
    "description",
    "category",
    "priority",
    "expected_date",
    "benefit",
  ]) {
    if (body[key] !== undefined)
      result[key] = string(body[key], key === "title" ? 100 : 5000);
  }
  if (
    !categories.includes(result.category) ||
    !priorities.includes(result.priority)
  )
    fail(400, "无效的需求类型或优先级");
  const date = result.expected_date;
  if (
    date &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date)
  )
    fail(400, "期望日期格式不正确");
  return result;
}

export function createApp(db, { demo = true, secureCookie = false } = {}) {
  if (!demo)
    throw new Error(
      "Real integrations and SSO are not configured. This version requires DEMO_MODE=true.",
    );
  seedDemo(db);
  seedModules(db);
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Referrer-Policy", "same-origin");
    res.set("X-Frame-Options", "DENY");
    if (req.path.startsWith("/api/")) res.set("Cache-Control", "no-store");
    if (
      req.path.startsWith("/api/") &&
      !["GET", "HEAD"].includes(req.method) &&
      req.get("X-Requested-With") !== "CollaborationCenter"
    )
      return res.status(403).json({ error: "请求来源校验失败" });
    next();
  });
  app.use(express.json({ limit: "1mb" }));
  app.get("/api/health", (req, res) =>
    res.json({ status: "ok", version: "1.1.0", mode: "mock" }),
  );
  app.get("/api/demo/users", (req, res) =>
    res.json(db.prepare("SELECT * FROM users").all()),
  );
  app.post("/api/auth/login", (req, res) => {
    const user = db
      .prepare("SELECT * FROM users WHERE id=?")
      .get(string(req.body.user_id, 80));
    if (!user) fail(400, "演示账号不存在");
    const token = randomBytes(32).toString("hex");
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now());
    db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(
      hash(token),
      user.id,
      Date.now() + 86400000,
    );
    res.cookie("session", token, {
      httpOnly: true,
      sameSite: "strict",
      secure: secureCookie,
      maxAge: 86400000,
      path: "/",
    });
    res.json(user);
  });
  app.use("/api", (req, res, next) => {
    const token = req.headers.cookie
      ?.split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith("session="))
      ?.slice(8);
    req.user =
      token &&
      db
        .prepare(
          "SELECT u.* FROM users u JOIN sessions s ON u.id=s.user_id WHERE s.token=? AND s.expires_at>?",
        )
        .get(hash(token), Date.now());
    if (!req.user)
      return res.status(401).json({ error: "请先选择演示身份登录" });
    next();
  });
  app.get("/api/me", (req, res) => res.json(req.user));
  app.post("/api/auth/logout", (req, res) => {
    const token = req.headers.cookie
      ?.split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith("session="))
      ?.slice(8);
    if (token)
      db.prepare("DELETE FROM sessions WHERE token=?").run(hash(token));
    res.clearCookie("session", { path: "/" });
    res.json({ ok: true });
  });
  app.get("/api/users", (req, res) =>
    res.json(db.prepare("SELECT * FROM users").all()),
  );
  app.get("/api/connectors", (req, res) => res.json(connectors));
  app.post("/api/ai/prefill", (req, res) => {
    const value = string(req.body.text);
    if (value.length < 10) fail(400, "请至少输入 10 个字描述业务需求");
    res.json(prefill(value));
  });
  const getRequest = (id, user) => {
    const row = db
      .prepare(
        `SELECT r.*,u.name owner_name,u.department, a.name approver_name, p.name assignee_name
      FROM requests r JOIN users u ON r.owner_id=u.id JOIN users a ON r.approver_id=a.id LEFT JOIN users p ON r.assignee_id=p.id WHERE r.id=?`,
      )
      .get(id);
    if (
      !row ||
      !(
        row.owner_id === user.id ||
        (row.approver_id === user.id && row.status !== "draft") ||
        (user.role === "operator" &&
          ["approved", "processing", "completed"].includes(row.status))
      )
    )
      fail(404, "需求不存在或无权访问");
    return row;
  };
  const event = (row, actor, action, comment, recipient) => {
    const time = now();
    const result = db
      .prepare(
        "INSERT INTO events(request_id,actor_id,action,comment,created_at) VALUES(?,?,?,?,?)",
      )
      .run(row.id, actor, action, comment, time);
    if (recipient)
      db.prepare(
        "INSERT INTO notifications(request_id,recipient_id,event_id,content,created_at) VALUES(?,?,?,?,?)",
      ).run(
        row.id,
        recipient,
        result.lastInsertRowid,
        `${row.number} ${row.title}：${action}`,
        time,
      );
  };
  app.get("/api/requests", (req, res) => {
    const u = req.user;
    res.json(
      db
        .prepare(
          `SELECT r.*,u.name owner_name,u.department,a.name approver_name FROM requests r JOIN users u ON r.owner_id=u.id JOIN users a ON r.approver_id=a.id
      WHERE r.owner_id=? OR (r.approver_id=? AND r.status!='draft') OR (?='operator' AND r.status IN ('approved','processing','completed')) ORDER BY r.updated_at DESC`,
        )
        .all(u.id, u.id, u.role),
    );
  });
  app.post("/api/requests", (req, res) => {
    if (!req.user.manager_id)
      fail(403, "当前账号未配置直属审批人，请使用员工身份提报");
    const f = requestFields(req.body),
      id = randomUUID(),
      time = now(),
      number = `XLT-${time.slice(0, 10).replaceAll("-", "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
    transaction(db, () => {
      db.prepare(
        `INSERT INTO requests(id,number,title,description,category,priority,expected_date,benefit,owner_id,approver_id,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,'draft',?,?)`,
      ).run(
        id,
        number,
        f.title,
        f.description,
        f.category,
        f.priority,
        f.expected_date,
        f.benefit,
        req.user.id,
        req.user.manager_id,
        time,
        time,
      );
      event({ id }, req.user.id, "create", "创建需求草稿");
    });
    res.status(201).json(getRequest(id, req.user));
  });
  app.get("/api/requests/:id", (req, res) => {
    const row = getRequest(req.params.id, req.user);
    res.json({
      ...row,
      events: db
        .prepare(
          "SELECT e.*,u.name actor_name FROM events e JOIN users u ON e.actor_id=u.id WHERE request_id=? ORDER BY e.id",
        )
        .all(row.id),
    });
  });
  app.patch("/api/requests/:id", (req, res) => {
    const row = getRequest(req.params.id, req.user);
    checkVersion(row, req.body);
    if (row.owner_id !== req.user.id || !editable.includes(row.status))
      fail(403, "当前需求不可编辑");
    const f = requestFields(req.body, row);
    transaction(db, () => {
      db.prepare(
        "UPDATE requests SET title=?,description=?,category=?,priority=?,expected_date=?,benefit=?,version=version+1,updated_at=? WHERE id=?",
      ).run(
        f.title,
        f.description,
        f.category,
        f.priority,
        f.expected_date,
        f.benefit,
        now(),
        row.id,
      );
      event(row, req.user.id, "edit", "更新需求内容");
    });
    res.json(getRequest(row.id, req.user));
  });
  app.post("/api/requests/:id/actions", (req, res) => {
    const row = getRequest(req.params.id, req.user);
    checkVersion(row, req.body);
    const action = string(req.body.action, 40),
      comment = string(req.body.comment || "", 2000),
      user = req.user;
    let status,
      recipient,
      assignee = row.assignee_id;
    if (
      action === "submit" &&
      row.owner_id === user.id &&
      editable.includes(row.status)
    ) {
      if (row.title.length < 4 || row.description.length < 10)
        fail(400, "提交前请填写至少 4 字标题和 10 字需求描述");
      status = "pending";
      recipient = row.approver_id;
    } else if (
      action === "withdraw" &&
      row.owner_id === user.id &&
      row.status === "pending"
    ) {
      status = "withdrawn";
      recipient = row.approver_id;
    } else if (
      ["approve", "reject"].includes(action) &&
      row.approver_id === user.id &&
      row.owner_id !== user.id &&
      row.status === "pending"
    ) {
      if (action === "reject" && !comment) fail(400, "请填写退回原因");
      status = action === "approve" ? "approved" : "rejected";
      recipient = row.owner_id;
    } else if (
      action === "start" &&
      user.role === "operator" &&
      row.status === "approved"
    ) {
      status = "processing";
      assignee = user.id;
      recipient = row.owner_id;
    } else if (
      action === "complete" &&
      row.assignee_id === user.id &&
      row.status === "processing"
    ) {
      if (!comment) fail(400, "请填写处理结果");
      status = "completed";
      recipient = row.owner_id;
    } else fail(409, "当前身份或流程状态不允许此操作");
    transaction(db, () => {
      db.prepare(
        "UPDATE requests SET status=?,assignee_id=?,version=version+1,updated_at=? WHERE id=?",
      ).run(status, assignee, now(), row.id);
      event(row, user.id, action, comment, recipient);
      if (action === "approve") {
        const e = db
          .prepare(
            "SELECT id FROM events WHERE request_id=? ORDER BY id DESC LIMIT 1",
          )
          .get(row.id);
        db.prepare(
          "INSERT INTO notifications(request_id,recipient_id,event_id,content,created_at) VALUES(?,?,?,?,?)",
        ).run(row.id, "operator", e.id, `${row.number} 待接单`, now());
      }
    });
    res.json(getRequest(row.id, user));
  });
  app.get("/api/notifications", (req, res) => {
    const a = db
      .prepare(
        "SELECT id,'request' entity_type,request_id entity_id,content,status,created_at FROM notifications WHERE recipient_id=?",
      )
      .all(req.user.id);
    const b = db
      .prepare("SELECT * FROM message_outbox WHERE recipient_id=?")
      .all(req.user.id);
    res.json(
      [...a, ...b].sort((x, y) => y.created_at.localeCompare(x.created_at)),
    );
  });
  registerModules(app, db);
  app.use("/api", (req, res) => res.status(404).json({ error: "接口不存在" }));
  app.use((err, req, res, next) => {
    if (!err.status || err.status >= 500) console.error(err);
    res
      .status(err.status || 500)
      .json({
        error:
          err.status && err.status < 500
            ? err.type === "entity.parse.failed"
              ? "请求 JSON 格式不正确"
              : err.message
            : "服务器处理失败，请稍后重试",
      });
  });
  return app;
}
