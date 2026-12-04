import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import express from "express";
import { transaction } from "./db.js";
import { fail, now, string, checkVersion } from "./app.js";

const roles = ["employee", "leader", "operator"];
const fieldTypes = ["text", "textarea", "date", "number", "select"];
export function validateFields(fields) {
  if (!Array.isArray(fields) || fields.length < 1 || fields.length > 60)
    fail(400, "表单须包含 1–60 个字段");
  const ids = new Set();
  return fields.map((f) => {
    const id = string(f.id, 60),
      label = string(f.label, 100);
    if (
      !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(id) ||
      ids.has(id) ||
      ["__proto__", "constructor", "prototype"].includes(id)
    )
      fail(400, "字段标识必须唯一且为字母开头的英文、数字或下划线");
    ids.add(id);
    if (
      !label ||
      !fieldTypes.includes(f.type) ||
      !roles.includes(f.role) ||
      ![1, 2].includes(f.span)
    )
      fail(400, "字段名称、类型、填写角色或列宽无效");
    const options =
      f.type === "select"
        ? Array.isArray(f.options)
          ? f.options.map((o) => string(o, 100)).filter(Boolean)
          : []
        : [];
    if (f.type === "select" && (options.length < 1 || options.length > 30))
      fail(400, "下拉字段需要 1–30 个选项");
    return {
      id,
      label,
      type: f.type,
      role: f.role,
      span: f.span,
      required: !!f.required,
      options,
    };
  });
}
const field = (
  id,
  label,
  type,
  role,
  span = 1,
  required = true,
  options = [],
) => ({ id, label, type, role, span, required, options });
export function seedModules(db) {
  if (db.prepare("SELECT id FROM form_templates LIMIT 1").get()) return;
  transaction(db, () => {
    const time = now();
    const templates = [
      [
        "training",
        "新员工带教记录",
        "覆盖学习计划、带教评价和人事归档，分角色依次填写。",
        [
          field("employee_name", "员工姓名", "text", "employee"),
          field("start_date", "入职日期", "date", "employee"),
          field("position", "岗位名称", "text", "employee"),
          field("training_topic", "培训主题", "text", "employee"),
          field("learning", "学习内容与心得", "textarea", "employee", 2),
          field("mentor_review", "导师评价", "textarea", "leader", 2),
          field("result", "考核结果", "select", "leader", 1, true, [
            "合格",
            "需继续带教",
          ]),
          field("hr_note", "人事归档意见", "textarea", "operator", 2),
        ],
      ],
      [
        "interview",
        "员工访谈记录",
        "记录员工反馈、主管跟进和人事处理意见。",
        [
          field("employee_name", "员工姓名", "text", "employee"),
          field("interview_date", "访谈日期", "date", "employee"),
          field("topic", "访谈主题", "text", "employee", 2),
          field("feedback", "员工反馈与建议", "textarea", "employee", 2),
          field("follow_up", "主管跟进计划", "textarea", "leader", 2),
          field("hr_note", "人事处理意见", "textarea", "operator", 2),
        ],
      ],
    ];
    for (const [id, title, description, fields] of templates)
      db.prepare(
        "INSERT INTO form_templates(id,title,description,fields,published,created_at,updated_at) VALUES(?,?,?,?,1,?,?)",
      ).run(id, title, description, JSON.stringify(fields), time, time);
    const markdown =
      "# 设备日常点检作业指导书\n\n## 1. 目的与适用范围\n\n规范班前设备点检，确保设备安全、稳定运行。本示例仅用于系统演示。\n\n## 2. 作业准备\n\n- 佩戴规定的劳动防护用品\n- 确认设备处于安全状态\n- 准备点检记录表\n\n## 3. 点检步骤\n\n1. 检查外观与防护装置\n2. 检查润滑和气路状态\n3. 核对设备运行参数\n4. 记录异常并报告班组长\n\n## 4. 异常处理\n\n发现异常立即停止作业，联系负责人确认后再恢复。\n";
    db.prepare(
      "INSERT INTO sop_documents(id,title,department,owner_id,status,markdown,published_version,created_at,updated_at) VALUES('sop-demo','设备日常点检作业指导书','制造工程部','employee','published',?,1,?,?)",
    ).run(markdown, time, time);
    db.prepare(
      "INSERT INTO sop_versions(document_id,revision,title,markdown,published_by,created_at,sync_status) VALUES('sop-demo',1,'设备日常点检作业指导书',?,'operator',?,'simulated')",
    ).run(markdown, time);
    db.prepare(
      "INSERT INTO activity(entity_type,entity_id,actor_id,action,comment,created_at) VALUES('sop','sop-demo','operator','publish','发布演示版本',?)",
    ).run(time);
  });
}

export function registerModules(app, db) {
  // Events and notification records are committed together with the business update.
  const record = (type, id, user, action, comment = "", recipient) => {
    const time = now();
    db.prepare(
      "INSERT INTO activity(entity_type,entity_id,actor_id,action,comment,created_at) VALUES(?,?,?,?,?,?)",
    ).run(type, id, user, action, comment, time);
    if (recipient)
      db.prepare(
        "INSERT INTO message_outbox(entity_type,entity_id,recipient_id,content,created_at) VALUES(?,?,?,?,?)",
      ).run(type, id, recipient, comment || action, time);
  };
  const history = (type, id) =>
    db
      .prepare(
        "SELECT a.*,u.name actor_name FROM activity a JOIN users u ON a.actor_id=u.id WHERE entity_type=? AND entity_id=? ORDER BY a.id",
      )
      .all(type, id);
  const operator = (user) => {
    if (user.role !== "operator") fail(403, "此操作需要运营 / 人事角色");
  };
  const sopRow = (id) => {
    const row = db
      .prepare(
        "SELECT s.*,u.name owner_name FROM sop_documents s JOIN users u ON s.owner_id=u.id WHERE s.id=?",
      )
      .get(id);
    if (!row) fail(404, "SOP 不存在");
    return row;
  };
  const sopManage = (row, user) =>
    row.owner_id === user.id ||
    user.role === "leader" ||
    user.role === "operator";
  const sopVisible = (row, user) => {
    if (sopManage(row, user)) return row;
    if (!row.published_version) fail(404, "SOP 尚未发布");
    const version = db
      .prepare("SELECT * FROM sop_versions WHERE document_id=? AND revision=?")
      .get(row.id, row.published_version);
    return {
      ...row,
      title: version.title,
      markdown: version.markdown,
      status: "published",
      version: row.published_version,
    };
  };
  app.get("/api/sops", (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT s.*,u.name owner_name FROM sop_documents s JOIN users u ON s.owner_id=u.id ORDER BY s.updated_at DESC",
        )
        .all()
        .filter((r) => r.published_version || sopManage(r, req.user))
        .map((r) => sopVisible(r, req.user)),
    ),
  );
  app.post("/api/sops", (req, res) => {
    if (req.user.role === "leader")
      fail(403, "审批人不能审核自己的 SOP，请以员工或运营身份起草");
    const title = string(req.body.title, 120);
    if (!title) fail(400, "请填写 SOP 标题");
    const id = randomUUID(),
      time = now(),
      markdown = string(req.body.markdown || "", 100000);
    transaction(db, () => {
      db.prepare(
        "INSERT INTO sop_documents(id,title,department,owner_id,markdown,created_at,updated_at) VALUES(?,?,?,?,?,?,?)",
      ).run(id, title, req.user.department, req.user.id, markdown, time, time);
      record("sop", id, req.user.id, "create", "创建 SOP 草稿");
    });
    res.status(201).json(sopRow(id));
  });
  app.get("/api/sops/:id", (req, res) => {
    const row = sopVisible(sopRow(req.params.id), req.user);
    res.json({
      ...row,
      events: history("sop", row.id),
      versions: db
        .prepare(
          "SELECT revision,title,created_at,sync_status FROM sop_versions WHERE document_id=? ORDER BY revision DESC",
        )
        .all(row.id),
    });
  });
  app.get("/api/sops/:id/versions/:revision", (req, res) => {
    sopVisible(sopRow(req.params.id), req.user);
    const version = db
      .prepare("SELECT * FROM sop_versions WHERE document_id=? AND revision=?")
      .get(req.params.id, Number(req.params.revision));
    if (!version) fail(404, "版本不存在");
    res.json(version);
  });
  app.patch("/api/sops/:id", (req, res) => {
    const row = sopRow(req.params.id);
    checkVersion(row, req.body);
    if (
      row.owner_id !== req.user.id ||
      !["draft", "rejected", "published"].includes(row.status)
    )
      fail(403, "当前 SOP 不可编辑");
    const title = string(req.body.title, 120),
      markdown = string(req.body.markdown, 100000);
    if (!title) fail(400, "请填写标题");
    transaction(db, () => {
      db.prepare(
        "UPDATE sop_documents SET title=?,markdown=?,status='draft',version=version+1,updated_at=? WHERE id=?",
      ).run(title, markdown, now(), row.id);
      record(
        "sop",
        row.id,
        req.user.id,
        "edit",
        "保存工作稿；已发布版本保持可查",
      );
    });
    res.json(sopRow(row.id));
  });
  app.post("/api/sops/:id/actions", (req, res) => {
    const row = sopRow(req.params.id);
    checkVersion(row, req.body);
    const action = string(req.body.action, 40),
      comment = string(req.body.comment || "", 2000),
      u = req.user;
    let status,
      recipient = row.owner_id;
    if (
      action === "submit" &&
      row.owner_id === u.id &&
      ["draft", "rejected"].includes(row.status)
    ) {
      if (row.markdown.length < 20) fail(400, "SOP 正文至少 20 字");
      status = "pending";
      recipient = "leader";
    } else if (
      action === "withdraw" &&
      row.owner_id === u.id &&
      row.status === "pending"
    ) {
      status = "draft";
      recipient = "leader";
    } else if (
      ["approve", "reject"].includes(action) &&
      u.role === "leader" &&
      row.owner_id !== u.id &&
      row.status === "pending"
    ) {
      if (action === "reject" && !comment) fail(400, "请填写退回原因");
      status = action === "approve" ? "approved" : "rejected";
    } else if (
      action === "publish" &&
      (u.id === row.owner_id || u.role === "operator") &&
      row.status === "approved"
    )
      status = "published";
    else if (
      action === "sync" &&
      u.role === "operator" &&
      row.published_version
    ) {
      transaction(db, () => {
        db.prepare(
          "UPDATE sop_versions SET sync_status='simulated' WHERE document_id=? AND revision=?",
        ).run(row.id, row.published_version);
        record(
          "sop",
          row.id,
          u.id,
          "sync",
          `V${row.published_version} 模拟同步成功，未连接真实知识库`,
          row.owner_id,
        );
      });
      return res.json(sopRow(row.id));
    } else fail(409, "当前身份或 SOP 状态不允许此操作");
    transaction(db, () => {
      let published = row.published_version;
      if (action === "publish") {
        published = (row.published_version || 0) + 1;
        db.prepare(
          "INSERT INTO sop_versions(document_id,revision,title,markdown,published_by,created_at) VALUES(?,?,?,?,?,?)",
        ).run(row.id, published, row.title, row.markdown, u.id, now());
      }
      db.prepare(
        "UPDATE sop_documents SET status=?,published_version=?,version=version+1,updated_at=? WHERE id=?",
      ).run(status, published, now(), row.id);
      record(
        "sop",
        row.id,
        u.id,
        action,
        comment || `${row.title}：${action}`,
        recipient,
      );
      if (action === "approve" && row.owner_id !== "operator")
        db.prepare(
          "INSERT INTO message_outbox(entity_type,entity_id,recipient_id,content,created_at) VALUES('sop',?,'operator',?,?)",
        ).run(row.id, `${row.title} 已审核，待发布`, now());
    });
    res.json(sopRow(row.id));
  });
  const template = (id) => {
    const row = db.prepare("SELECT * FROM form_templates WHERE id=?").get(id);
    if (!row) fail(404, "表单模板不存在");
    return { ...row, fields: JSON.parse(row.fields) };
  };
  app.get("/api/templates", (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT * FROM form_templates WHERE published=1 OR ?='operator' ORDER BY updated_at DESC",
        )
        .all(req.user.role)
        .map((r) => ({ ...r, fields: JSON.parse(r.fields) })),
    ),
  );
  app.post("/api/templates", (req, res) => {
    operator(req.user);
    const title = string(req.body.title, 120),
      description = string(req.body.description || "", 1000),
      fields = validateFields(req.body.fields);
    if (!title) fail(400, "请填写表单名称");
    const id = randomUUID(),
      time = now();
    db.prepare(
      "INSERT INTO form_templates(id,title,description,fields,created_at,updated_at) VALUES(?,?,?,?,?,?)",
    ).run(id, title, description, JSON.stringify(fields), time, time);
    res.status(201).json(template(id));
  });
  app.patch("/api/templates/:id", (req, res) => {
    operator(req.user);
    const row = template(req.params.id);
    checkVersion(row, req.body);
    const fields = validateFields(req.body.fields),
      title = string(req.body.title, 120),
      description = string(req.body.description || "", 1000);
    if (!title) fail(400, "请填写表单名称");
    db.prepare(
      "UPDATE form_templates SET title=?,description=?,fields=?,published=0,version=version+1,updated_at=? WHERE id=?",
    ).run(title, description, JSON.stringify(fields), now(), row.id);
    res.json(template(row.id));
  });
  app.post("/api/templates/:id/publish", (req, res) => {
    operator(req.user);
    const row = template(req.params.id);
    checkVersion(row, req.body);
    validateFields(row.fields);
    db.prepare(
      "UPDATE form_templates SET published=1,version=version+1,updated_at=? WHERE id=?",
    ).run(now(), row.id);
    res.json(template(row.id));
  });
  const sendWorkbook = async (res, workbook, filename) => {
    res.set(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.set("Content-Disposition", `attachment; filename="${filename}.xlsx"`);
    res.send(Buffer.from(await workbook.xlsx.writeBuffer()));
  };
  app.get("/api/templates/:id/export", async (req, res) => {
    const row = template(req.params.id);
    if (!row.published) operator(req.user);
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
    for (const f of row.fields)
      sheet.addRow([
        f.id,
        f.label,
        f.type,
        f.role,
        f.required ? "是" : "否",
        f.span,
        f.options.join("|"),
      ]);
    sheet.getRow(1).font = { bold: true };
    sheet.columns.forEach((c) => {
      c.width = 24;
    });
    await sendWorkbook(res, workbook, "template");
  });
  app.post(
    "/api/templates/import",
    express.raw({
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      limit: "2mb",
    }),
    async (req, res) => {
      operator(req.user);
      if (!Buffer.isBuffer(req.body)) fail(400, "请上传 xlsx 文件");
      const workbook = new ExcelJS.Workbook();
      try {
        await workbook.xlsx.load(req.body);
      } catch {
        fail(400, "无法读取 Excel 文件");
      }
      const sheet = workbook.getWorksheet("字段定义");
      if (!sheet || sheet.rowCount > 61)
        fail(400, "请使用导出的模板格式，最多 60 个字段");
      const fields = [];
      sheet.eachRow((row, index) => {
        if (index === 1) return;
        const values = Array.from(
          { length: 7 },
          (_, i) => row.getCell(i + 1).value,
        );
        if (
          values.some(
            (v) =>
              v !== null && !["string", "number", "boolean"].includes(typeof v),
          )
        )
          fail(400, "不支持公式、超链接或富文本单元格");
        const [id, label, type, role, required, span, options] = values;
        fields.push({
          id: String(id || ""),
          label: String(label || ""),
          type,
          role,
          required: required === "是",
          span: Number(span),
          options: String(options || "")
            .split("|")
            .filter(Boolean),
        });
      });
      res.json({ fields: validateFields(fields) });
    },
  );
  const instance = (id, user) => {
    const row = db
      .prepare(
        "SELECT f.*,u.name owner_name FROM form_instances f JOIN users u ON f.owner_id=u.id WHERE f.id=?",
      )
      .get(id);
    if (
      !row ||
      ![row.owner_id, row.leader_id, row.operator_id].includes(user.id)
    )
      fail(404, "表单不存在或无权查看");
    return {
      ...row,
      data: JSON.parse(row.data),
      template_snapshot: JSON.parse(row.template_snapshot),
    };
  };
  const stageRole = (row) =>
    ({
      draft: "employee",
      pending_leader: "leader",
      pending_operator: "operator",
    })[row.status];
  const stageUser = (row) =>
    ({
      draft: row.owner_id,
      pending_leader: row.leader_id,
      pending_operator: row.operator_id,
    })[row.status];
  const formData = (row, input, required = false) => {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail(400, "表单数据格式错误");
    const role = stageRole(row),
      data = { ...row.data },
      fields = row.template_snapshot.fields;
    for (const [key, value] of Object.entries(input)) {
      const f = fields.find((f) => f.id === key);
      if (!f || f.role !== role) fail(403, "不能修改其他角色的字段");
      const v = string(value, 5000);
      if (v && f.type === "number" && !Number.isFinite(Number(v)))
        fail(400, `${f.label}须为数字`);
      if (
        v &&
        f.type === "date" &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(v) ||
          !Number.isFinite(Date.parse(v)) ||
          new Date(v).toISOString().slice(0, 10) !== v)
      )
        fail(400, `${f.label}须为有效日期`);
      if (v && f.type === "select" && !f.options.includes(v))
        fail(400, `${f.label}选项无效`);
      data[key] = v;
    }
    if (required)
      for (const f of fields.filter((f) => f.role === role && f.required))
        if (!data[f.id]?.trim()) fail(400, `请填写${f.label}`);
    return data;
  };
  app.get("/api/forms", (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT f.*,u.name owner_name FROM form_instances f JOIN users u ON f.owner_id=u.id WHERE owner_id=? OR leader_id=? OR operator_id=? ORDER BY updated_at DESC",
        )
        .all(req.user.id, req.user.id, req.user.id)
        .map((r) => ({
          ...r,
          data: JSON.parse(r.data),
          template_snapshot: JSON.parse(r.template_snapshot),
        })),
    ),
  );
  app.post("/api/forms", (req, res) => {
    const t = template(string(req.body.template_id, 80));
    if (!t.published) fail(409, "模板未发布");
    const owner = req.body.owner_id || req.user.id;
    if (owner !== req.user.id) operator(req.user);
    const u = db
      .prepare("SELECT * FROM users WHERE id=? AND role='employee'")
      .get(owner);
    if (!u || !u.manager_id) fail(400, "请选择已配置主管的员工");
    const id = randomUUID(),
      time = now();
    transaction(db, () => {
      db.prepare(
        "INSERT INTO form_instances(id,template_id,title,template_snapshot,owner_id,leader_id,operator_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)",
      ).run(
        id,
        t.id,
        t.title,
        JSON.stringify(t),
        u.id,
        u.manager_id,
        "operator",
        time,
        time,
      );
      record("form", id, req.user.id, "create", `发起${t.title}`, u.id);
    });
    res.status(201).json(instance(id, req.user));
  });
  app.get("/api/forms/:id", (req, res) => {
    const row = instance(req.params.id, req.user);
    res.json({ ...row, events: history("form", row.id) });
  });
  app.patch("/api/forms/:id", (req, res) => {
    const row = instance(req.params.id, req.user);
    checkVersion(row, req.body);
    if (stageUser(row) !== req.user.id) fail(403, "当前不是您的填写环节");
    const data = formData(row, req.body.data);
    transaction(db, () => {
      db.prepare(
        "UPDATE form_instances SET data=?,version=version+1,updated_at=? WHERE id=?",
      ).run(JSON.stringify(data), now(), row.id);
      record("form", row.id, req.user.id, "edit", "保存当前角色填写内容");
    });
    res.json(instance(row.id, req.user));
  });
  app.post("/api/forms/:id/actions", (req, res) => {
    const row = instance(req.params.id, req.user);
    checkVersion(row, req.body);
    if (stageUser(row) !== req.user.id) fail(403, "当前不是您的处理环节");
    const action = string(req.body.action, 40),
      comment = string(req.body.comment || "", 2000);
    let status,
      data = row.data,
      recipient;
    if (action === "submit" || action === "advance") {
      if (
        (action === "submit" && row.status !== "draft") ||
        (action === "advance" && row.status === "draft")
      )
        fail(409, "流程动作不匹配");
      data = formData(row, {}, true);
      status = {
        draft: "pending_leader",
        pending_leader: "pending_operator",
        pending_operator: "completed",
      }[row.status];
      recipient = {
        draft: row.leader_id,
        pending_leader: row.operator_id,
        pending_operator: row.owner_id,
      }[row.status];
      if (row.status === "draft")
        for (const f of row.template_snapshot.fields.filter(
          (f) => f.role !== "employee",
        ))
          delete data[f.id];
    } else if (action === "reject" && row.status !== "draft") {
      if (!comment) fail(400, "请填写退回原因");
      status = "draft";
      recipient = row.owner_id;
    } else fail(409, "当前状态不允许此操作");
    transaction(db, () => {
      db.prepare(
        "UPDATE form_instances SET status=?,data=?,version=version+1,updated_at=? WHERE id=?",
      ).run(status, JSON.stringify(data), now(), row.id);
      record(
        "form",
        row.id,
        req.user.id,
        action,
        comment || `${row.title}：${status}`,
        recipient,
      );
    });
    res.json(instance(row.id, req.user));
  });
  app.get("/api/forms/:id/export", async (req, res) => {
    const row = instance(req.params.id, req.user),
      workbook = new ExcelJS.Workbook(),
      sheet = workbook.addWorksheet("表单归档");
    sheet.columns = [
      { width: 25 },
      { width: 45 },
      { width: 25 },
      { width: 45 },
    ];
    sheet.mergeCells("A1:D1");
    sheet.getCell("A1").value = row.title;
    sheet.getCell("A1").font = { bold: true, size: 16 };
    sheet.addRow([
      "填写人",
      row.owner_name,
      "状态",
      {
        draft: "员工填写",
        pending_leader: "主管填写",
        pending_operator: "人事归档",
        completed: "已完成",
      }[row.status],
    ]);
    let nextRow = 3,
      column = 1;
    for (const f of row.template_snapshot.fields) {
      if (f.span === 2 && column === 3) {
        nextRow++;
        column = 1;
      }
      sheet.getCell(nextRow, column).value = f.label;
      sheet.getCell(nextRow, column).font = { bold: true };
      sheet.getCell(nextRow, column).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF1F6F3" },
      };
      sheet.getCell(nextRow, column + 1).value = row.data[f.id] || "";
      if (f.span === 2) sheet.mergeCells(nextRow, 2, nextRow, 4);
      sheet.getRow(nextRow).alignment = { wrapText: true, vertical: "middle" };
      sheet.getRow(nextRow).height = Math.min(
        400,
        Math.max(
          sheet.getRow(nextRow).height || 40,
          Math.ceil((row.data[f.id] || "").length / (f.span === 2 ? 80 : 28)) *
            18,
        ),
      );
      for (let c = column; c <= (f.span === 2 ? 4 : column + 1); c++)
        sheet.getCell(nextRow, c).border = {
          top: { style: "thin", color: { argb: "FFDCE6DF" } },
          bottom: { style: "thin", color: { argb: "FFDCE6DF" } },
          left: { style: "thin", color: { argb: "FFDCE6DF" } },
          right: { style: "thin", color: { argb: "FFDCE6DF" } },
        };
      if (f.span === 2 || column === 3) {
        nextRow++;
        column = 1;
      } else column = 3;
    }
    sheet.pageSetup = {
      paperSize: 9,
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    };
    const audit = workbook.addWorksheet("流转记录");
    audit.addRow(["操作人", "动作", "备注", "时间"]);
    for (const e of history("form", row.id))
      audit.addRow([e.actor_name, e.action, e.comment, e.created_at]);
    await sendWorkbook(res, workbook, "form-archive");
  });
}
