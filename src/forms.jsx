import React, { useRef, useState } from "react";
import {
  Plus,
  Files,
  ArrowUpRight,
  Pencil,
  Download,
  Upload,
  Save,
  Send,
  Trash2,
  ArrowUp,
  ArrowDown,
  LayoutTemplate,
  Users,
  Check,
  Printer,
} from "lucide-react";
import {
  api,
  go,
  useApp,
  useWork,
  useRecord,
  PageTitle,
  Button,
  Badge,
  Back,
  Field,
  Timeline,
  RecordLoading,
  Empty,
  time,
  Modal,
  roleNames,
} from "./shared";
const newField = (n = 1) => ({
  id: `field_${n}`,
  label: `字段 ${n}`,
  type: "text",
  role: "employee",
  span: 1,
  required: true,
  options: [],
});
const typeNames = {
  text: "单行文本",
  textarea: "多行文本",
  date: "日期",
  number: "数字",
  select: "下拉选择",
};
const stageNames = {
  draft: "员工填写",
  pending_leader: "主管评价",
  pending_operator: "人事归档",
  completed: "完成归档",
};
export function Forms() {
  const { data, user, users } = useApp(),
    [tab, setTab] = useState("模板中心"),
    [designer, setDesigner] = useState(null),
    [launch, setLaunch] = useState(null),
    [owner, setOwner] = useState("employee"),
    [busy, work] = useWork();
  return (
    <>
      <PageTitle
        eyebrow="FORMS / 多角色协作"
        title="通用表单"
        description="一张表，串联员工、主管与人事的工作。"
      >
        <Button
          disabled={user.role !== "operator"}
          onClick={() =>
            setDesigner({ title: "", description: "", fields: [newField()] })
          }
        >
          <Plus size={17} />
          设计新表单
        </Button>
      </PageTitle>
      <div className="panel">
        <div className="tabs">
          {["模板中心", "流转记录"].map((t) => (
            <button
              key={t}
              className={tab === t ? "active" : ""}
              onClick={() => setTab(t)}
            >
              {t}
              {t === "流转记录" && <span>{data.forms.length}</span>}
            </button>
          ))}
        </div>
      </div>
      {tab === "模板中心" ? (
        <>
          <div className="form-template-grid">
            {data.templates.map((t) => (
              <section className="panel template-card" key={t.id}>
                <div className="section-heading">
                  <span className="template-icon">
                    <LayoutTemplate size={26} />
                  </span>
                  <span className={`pill ${!t.published ? "neutral" : ""}`}>
                    {t.published ? "已发布" : "草稿"} · V{t.version}
                  </span>
                </div>
                <h2>{t.title}</h2>
                <p>{t.description || "自定义协作表单"}</p>
                <div className="template-flow">
                  <Users size={15} />
                  员工 → 主管 → 人事<span>{t.fields.length} 个字段</span>
                </div>
                <div className="template-actions">
                  <Button
                    variant="secondary"
                    disabled={!t.published || user.role === "leader"}
                    onClick={() => {
                      setLaunch(t);
                      setOwner(user.role === "employee" ? user.id : "employee");
                    }}
                  >
                    <Plus size={15} />
                    {user.role === "operator" ? "分派填写" : "开始填写"}
                  </Button>
                  {user.role === "operator" && (
                    <button className="text-btn" onClick={() => setDesigner(t)}>
                      <Pencil size={15} />
                      设计模板
                    </button>
                  )}
                </div>
              </section>
            ))}
          </div>
          {!data.templates.length && <Empty title="暂无表单模板" />}
          <div className="notice">
            <LayoutTemplate size={18} />
            支持双栏表格布局、字段顺序调整、角色权限与 Excel
            字段模板导入。模板修订不会改变已发起的表单。
          </div>
        </>
      ) : (
        <section className="panel">
          {data.forms.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>表单名称</th>
                    <th>填写员工</th>
                    <th>当前环节</th>
                    <th>模板版本</th>
                    <th>更新时间</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.forms.map((f) => (
                    <tr key={f.id} onClick={() => go(`/forms/${f.id}`)}>
                      <td>
                        <button className="table-title">{f.title}</button>
                        <small>{f.id.slice(0, 8).toUpperCase()}</small>
                      </td>
                      <td>{f.owner_name}</td>
                      <td>
                        <Badge status={f.status} />
                      </td>
                      <td>V{f.template_snapshot.version}</td>
                      <td>{time(f.updated_at)}</td>
                      <td>
                        <ArrowUpRight size={16} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="还没有流转中的表单"
              text="从模板中心发起，或由人事分派填写任务"
            />
          )}
        </section>
      )}
      {designer && (
        <Designer template={designer} onClose={() => setDesigner(null)} />
      )}
      {launch && (
        <Modal title={`发起 · ${launch.title}`} onClose={() => setLaunch(null)}>
          <p className="muted">按“员工 → 主管 → 人事”的顺序填写并确认。</p>
          <Field label="填写员工">
            <select
              value={owner}
              disabled={user.role !== "operator"}
              onChange={(e) => setOwner(e.target.value)}
            >
              {users
                .filter((u) => u.role === "employee")
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} · {u.department}
                  </option>
                ))}
            </select>
          </Field>
          <div className="form-actions">
            <Button
              busy={busy}
              onClick={() =>
                work(async () => {
                  const f = await api("/forms", {
                    method: "POST",
                    body: { template_id: launch.id, owner_id: owner },
                  });
                  setLaunch(null);
                  go(`/forms/${f.id}`);
                }, "表单已发起，填写任务已生成")
              }
            >
              <Send size={16} />
              确认发起
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
function Designer({ template, onClose }) {
  const { notify } = useApp(),
    [form, setForm] = useState(structuredClone(template)),
    [busy, work] = useWork(),
    [selected, setSelected] = useState(0),
    [tab, setTab] = useState("设计"),
    [previewData, setPreviewData] = useState({}),
    fileRef = useRef();
  const f = form.fields[selected];
  const updateField = (key, value) =>
    setForm({
      ...form,
      fields: form.fields.map((v, i) =>
        i === selected ? { ...v, [key]: value } : v,
      ),
    });
  const move = (delta) => {
    const dest = selected + delta;
    if (dest < 0 || dest >= form.fields.length) return;
    const fields = [...form.fields];
    [fields[selected], fields[dest]] = [fields[dest], fields[selected]];
    setForm({ ...form, fields });
    setSelected(dest);
  };
  async function save(publish) {
    await work(
      async () => {
        let t = await api(form.id ? `/templates/${form.id}` : "/templates", {
          method: form.id ? "PATCH" : "POST",
          body: form,
        });
        if (publish)
          t = await api(`/templates/${t.id}/publish`, {
            method: "POST",
            body: { version: t.version },
          });
        setForm(t);
        if (publish) onClose();
      },
      publish ? "表单模板已发布" : "模板草稿已保存",
    );
  }
  return (
    <Modal wide title="表单设计器" onClose={onClose}>
      <div className="designer-meta">
        <Field label="表单名称" required>
          <input
            value={form.title}
            maxLength={120}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="输入表单名称"
          />
        </Field>
        <Field label="表单说明">
          <input
            value={form.description}
            maxLength={1000}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="说明使用场景"
          />
        </Field>
      </div>
      <div className="designer-tools">
        <div className="segmented">
          {["设计", "预览"].map((t) => (
            <button
              className={tab === t ? "active" : ""}
              key={t}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <input
          hidden
          ref={fileRef}
          type="file"
          accept=".xlsx"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              const res = await fetch("/api/templates/import", {
                method: "POST",
                headers: {
                  "Content-Type":
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                  "X-Requested-With": "CollaborationCenter",
                },
                body: file,
              });
              const result = await res.json();
              if (!res.ok) throw new Error(result.error);
              setForm({ ...form, fields: result.fields });
              setSelected(0);
              notify("Excel 字段已导入，请确认后保存");
            } catch (err) {
              notify(err.message, "error");
            }
            e.target.value = "";
          }}
        />
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>
          <Upload size={15} />
          导入 Excel
        </Button>
        {form.id && (
          <a
            className="btn secondary"
            href={`/api/templates/${form.id}/export`}
            download
          >
            <Download size={15} />
            导出字段模板
          </a>
        )}
        <Button
          variant="secondary"
          onClick={() => {
            let n = form.fields.length + 1;
            while (form.fields.some((f) => f.id === `field_${n}`)) n++;
            setForm({ ...form, fields: [...form.fields, newField(n)] });
            setSelected(form.fields.length);
          }}
          disabled={form.fields.length >= 60}
        >
          <Plus size={15} />
          添加字段
        </Button>
      </div>
      <p className="muted designer-tip">
        Excel 请使用“导出字段模板”的格式；选中单元格可配置类型、宽度和填写角色。
      </p>
      {tab === "设计" ? (
        <div className="designer-layout">
          <div className="table-canvas">
            <h3>{form.title || "未命名表单"}</h3>
            <div className="chinese-form">
              {form.fields.map((item, i) => (
                <button
                  className={`design-cell span-${item.span} ${selected === i ? "selected" : ""}`}
                  key={i}
                  onClick={() => setSelected(i)}
                >
                  <span>
                    {item.label}
                    {item.required && <b>*</b>}
                  </span>
                  <div>
                    <small>{typeNames[item.type]}</small>
                    <em>{roleNames[item.role]}</em>
                  </div>
                </button>
              ))}
            </div>
          </div>
          {f && (
            <div className="field-config">
              <div className="section-heading">
                <h3>字段属性</h3>
                <span>#{selected + 1}</span>
              </div>
              <Field label="字段名称">
                <input
                  value={f.label}
                  onChange={(e) => updateField("label", e.target.value)}
                />
              </Field>
              <Field label="字段标识">
                <input
                  value={f.id}
                  onChange={(e) => updateField("id", e.target.value)}
                />
              </Field>
              <Field label="字段类型">
                <select
                  value={f.type}
                  onChange={(e) => {
                    const type = e.target.value;
                    setForm({
                      ...form,
                      fields: form.fields.map((v, i) =>
                        i === selected
                          ? {
                              ...v,
                              type,
                              options:
                                type === "select" && v.options.length === 0
                                  ? ["选项一", "选项二"]
                                  : v.options,
                            }
                          : v,
                      ),
                    });
                  }}
                >
                  {Object.entries(typeNames).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              {f.type === "select" && (
                <Field label="选项（用 | 分隔）">
                  <input
                    value={f.options.join("|")}
                    onChange={(e) =>
                      updateField("options", e.target.value.split("|"))
                    }
                  />
                </Field>
              )}
              <Field label="填写角色">
                <select
                  value={f.role}
                  onChange={(e) => updateField("role", e.target.value)}
                >
                  {Object.entries(roleNames).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="占用宽度">
                <select
                  value={f.span}
                  onChange={(e) => updateField("span", Number(e.target.value))}
                >
                  <option value={1}>半行</option>
                  <option value={2}>整行</option>
                </select>
              </Field>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={f.required}
                  onChange={(e) => updateField("required", e.target.checked)}
                />
                必填字段
              </label>
              <div className="field-config-actions">
                <button
                  aria-label="上移字段"
                  disabled={selected === 0}
                  onClick={() => move(-1)}
                >
                  <ArrowUp size={17} />
                </button>
                <button
                  aria-label="下移字段"
                  disabled={selected === form.fields.length - 1}
                  onClick={() => move(1)}
                >
                  <ArrowDown size={17} />
                </button>
                <button
                  aria-label="删除字段"
                  disabled={form.fields.length === 1}
                  onClick={() => {
                    setForm({
                      ...form,
                      fields: form.fields.filter((_, i) => i !== selected),
                    });
                    setSelected(Math.max(0, selected - 1));
                  }}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="table-canvas">
          <h3>{form.title || "表单预览"}</h3>
          <FormGrid
            fields={form.fields}
            data={previewData}
            preview
            onChange={(key, value) =>
              setPreviewData((current) => ({ ...current, [key]: value }))
            }
          />
        </div>
      )}
      <div className="form-actions">
        <Button variant="secondary" busy={busy} onClick={() => save(false)}>
          <Save size={16} />
          保存草稿
        </Button>
        <Button busy={busy} onClick={() => save(true)}>
          <Send size={16} />
          保存并发布
        </Button>
      </div>
    </Modal>
  );
}
function FormGrid({
  fields,
  data,
  onChange,
  role,
  disabled = false,
  preview = false,
}) {
  return (
    <div className="chinese-form">
      {fields.map((f) => {
        const locked = disabled || (!preview && f.role !== role);
        const props = {
          value: data[f.id] || "",
          disabled: locked,
          required: f.required,
          maxLength: 5000,
          onChange: (e) => onChange?.(f.id, e.target.value),
          placeholder: preview
            ? "填写内容"
            : locked
              ? "等待对应角色填写"
              : "请填写",
          "aria-label": f.label,
        };
        return (
          <label
            key={f.id}
            className={`form-cell span-${f.span} ${locked ? "locked" : ""}`}
          >
            <span>
              {f.label}
              {f.required && <b>*</b>}
              <small>{roleNames[f.role]}</small>
            </span>
            <div>
              {f.type === "textarea" ? (
                <textarea {...props} rows={3} />
              ) : f.type === "select" ? (
                <select {...props}>
                  <option value="">请选择</option>
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <input
                  {...props}
                  type={
                    f.type === "date"
                      ? "date"
                      : f.type === "number"
                        ? "number"
                        : "text"
                  }
                />
              )}
              <div className="print-value">{data[f.id] || "—"}</div>
            </div>
          </label>
        );
      })}
    </div>
  );
}
export function FormDetail({ id }) {
  const { user } = useApp(),
    [row, setRow, error] = useRecord(`/forms/${id}`),
    [busy, work] = useWork(),
    [comment, setComment] = useState("");
  if (!row) return <RecordLoading error={error} />;
  const role = {
      draft: "employee",
      pending_leader: "leader",
      pending_operator: "operator",
    }[row.status],
    activeUser = {
      draft: row.owner_id,
      pending_leader: row.leader_id,
      pending_operator: row.operator_id,
    }[row.status],
    canEdit = activeUser === user.id;
  const payload = () =>
    Object.fromEntries(
      row.template_snapshot.fields
        .filter((f) => f.role === role)
        .map((f) => [f.id, row.data[f.id] || ""]),
    );
  const save = () =>
    api(`/forms/${id}`, {
      method: "PATCH",
      body: { version: row.version, data: payload() },
    });
  async function advance(action) {
    await work(
      async () => {
        const r = action === "reject" ? row : await save();
        await api(`/forms/${id}/actions`, {
          method: "POST",
          body: { version: r.version, action, comment },
        });
        setComment("");
      },
      action === "reject" ? "已退回员工修改" : "表单已流转到下一环节",
    );
  }
  return (
    <>
      <Back to="/forms" />
      <PageTitle
        eyebrow={`FORM · ${row.id.slice(0, 8).toUpperCase()}`}
        title={row.title}
        description={`${row.owner_name} · 模板快照 V${row.template_snapshot.version} · ${time(row.created_at)} 发起`}
      >
        <Badge status={row.status} />
        <a className="btn secondary" href={`/api/forms/${id}/export`} download>
          <Download size={16} />
          导出 Excel
        </a>
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer size={16} />
          打印 / PDF
        </Button>
      </PageTitle>
      <div className="workflow-strip">
        {Object.entries(stageNames).map(([s, label], i) => (
          <React.Fragment key={s}>
            <div className={s === row.status ? "current" : ""}>
              <span>{i + 1}</span>
              {label}
            </div>
            {i < 3 && <ArrowUpRight size={16} />}
          </React.Fragment>
        ))}
      </div>
      <div className="detail-layout">
        <section className="panel form-panel">
          <div className="section-heading">
            <h2>表单内容</h2>
            <span className="muted">
              {canEdit
                ? `当前可填写：${roleNames[role]}`
                : row.status === "completed"
                  ? "已完成，内容已锁定"
                  : `等待${stageNames[row.status]}`}
            </span>
          </div>
          <div className="table-canvas">
            <h3>{row.title}</h3>
            <FormGrid
              fields={row.template_snapshot.fields}
              data={row.data}
              role={role}
              disabled={!canEdit}
              onChange={(key, value) =>
                setRow({ ...row, data: { ...row.data, [key]: value } })
              }
            />
          </div>
          {canEdit && (
            <>
              {row.status !== "draft" && (
                <Field label="流转意见（退回时必填）">
                  <textarea
                    rows={3}
                    value={comment}
                    maxLength={2000}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="填写补充意见"
                  />
                </Field>
              )}
              <div className="form-actions">
                {row.status !== "draft" && (
                  <Button
                    variant="danger"
                    busy={busy}
                    onClick={() => advance("reject")}
                  >
                    退回员工修改
                  </Button>
                )}
                <Button
                  variant="secondary"
                  busy={busy}
                  onClick={() => work(save, "当前填写内容已保存")}
                >
                  <Save size={16} />
                  保存
                </Button>
                <Button
                  busy={busy}
                  onClick={() =>
                    advance(row.status === "draft" ? "submit" : "advance")
                  }
                >
                  <Check size={16} />
                  {row.status === "draft"
                    ? "提交主管"
                    : row.status === "pending_leader"
                      ? "确认并转交人事"
                      : "确认归档"}
                </Button>
              </div>
            </>
          )}
        </section>
        <aside className="detail-aside">
          <section className="panel">
            <h3>协作规则</h3>
            <p className="muted">
              每位参与人只填写自己负责的字段。完成当前环节后，系统自动生成下一角色的待办。
            </p>
            <div className="info-line">
              <span>员工</span>
              <strong>{row.owner_name}</strong>
            </div>
            <div className="info-line">
              <span>归档状态</span>
              <strong>
                {row.status === "completed" ? "已锁定" : "流转中"}
              </strong>
            </div>
          </section>
          <section className="panel">
            <h3>流转记录</h3>
            <Timeline events={row.events} />
          </section>
        </aside>
      </div>
    </>
  );
}
