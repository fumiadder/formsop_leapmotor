import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export function openDatabase(
  path = process.env.DATABASE_PATH || "./data/development.sqlite",
) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(
    "PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)",
  );
  const directory = fileURLToPath(new URL("./migrations/", import.meta.url));
  for (const name of readdirSync(directory)
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (db.prepare("SELECT name FROM migrations WHERE name=?").get(name))
      continue;
    transaction(db, () => {
      db.exec(readFileSync(`${directory}/${name}`, "utf8"));
      db.prepare("INSERT INTO migrations VALUES (?, ?)").run(
        name,
        new Date().toISOString(),
      );
    });
  }
  return db;
}

export function transaction(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function seedDemo(db) {
  if (db.prepare("SELECT id FROM users LIMIT 1").get()) return;
  transaction(db, () => {
    const insert = db.prepare("INSERT INTO users VALUES (?, ?, ?, ?, ?)");
    insert.run("leader", "陈明", "制造工程部", "leader", null);
    insert.run("employee", "林晓", "制造工程部", "employee", "leader");
    insert.run("colleague", "周远", "制造工程部", "employee", "leader");
    insert.run("operator", "王悦", "数字化运营组", "operator", null);
    const rows = [
      [
        "demo-1",
        "线边物料异常自动提醒",
        "现场改善",
        "紧急",
        "pending",
        "employee",
        "物料短缺目前依靠人工巡线发现，希望增加线边库存预警，并通过企业微信自动通知班组长。",
        "减少等待物料造成的停线时间",
      ],
      [
        "demo-2",
        "设备点检记录移动端录入",
        "系统优化",
        "普通",
        "processing",
        "employee",
        "将纸质设备点检表迁移到手机端，支持按设备查询历史记录，并提示未完成点检项。",
        "提升点检效率与记录可追溯性",
      ],
      [
        "demo-3",
        "班组日报数据自动汇总",
        "数据报表",
        "普通",
        "completed",
        "employee",
        "每天需要手动汇总各班组产量，希望自动生成日报，统一统计口径。",
        "减少重复统计工作",
      ],
      [
        "demo-4",
        "焊装车间知识问答优化",
        "知识问答",
        "普通",
        "draft",
        "employee",
        "补充焊装常见故障的知识问答。",
        "提高现场问题解决效率",
      ],
      [
        "demo-5",
        "工装借用流程线上化",
        "流程优化",
        "普通",
        "pending",
        "colleague",
        "工装借用采用纸质登记，需支持线上申请、归还确认和使用记录查询。",
        "提高工装流转透明度",
      ],
      [
        "demo-6",
        "质量异常看板增加筛选",
        "系统优化",
        "较高",
        "rejected",
        "employee",
        "质量异常看板需要增加产线和时间筛选，快速定位反复发生的问题。",
        "缩短问题定位时间",
      ],
    ];
    rows.forEach((r, i) => {
      const [
        id,
        title,
        category,
        priority,
        status,
        owner,
        description,
        benefit,
      ] = r;
      const created = new Date(Date.now() - (i + 1) * 86400000).toISOString();
      db.prepare(
        `INSERT INTO requests(id,number,title,category,priority,status,owner_id,approver_id,assignee_id,description,benefit,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(
        id,
        `XLT-DEMO-${String(i + 1).padStart(3, "0")}`,
        title,
        category,
        priority,
        status,
        owner,
        "leader",
        ["processing", "completed"].includes(status) ? "operator" : null,
        description,
        benefit,
        created,
        created,
      );
      const event = (actor, action, comment) =>
        db
          .prepare(
            "INSERT INTO events(request_id,actor_id,action,comment,created_at) VALUES(?,?,?,?,?)",
          )
          .run(id, actor, action, comment, created);
      event(owner, "create", "创建演示需求");
      if (status !== "draft") event(owner, "submit", "提交审批");
      if (["processing", "completed"].includes(status)) {
        event("leader", "approve", "同意，安排推进");
        event("operator", "start", "已接单，开始处理");
      }
      if (status === "completed")
        event("operator", "complete", "已完成日报汇总功能并验证");
      if (status === "rejected")
        event("leader", "reject", "请补充需要筛选的具体产线和使用场景。");
    });
  });
}
