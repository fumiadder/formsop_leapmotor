import React, { useState } from "react";
import {
  Plus,
  ChevronRight,
  Search,
  Sparkles,
  Send,
  Save,
  ArrowRight,
  Check,
  RotateCcw,
  Play,
  CheckCircle2,
  UserRound,
  CalendarDays,
  Flag,
  Loader2,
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
  Empty,
  Back,
  Field,
  Timeline,
  RecordLoading,
  roleNames,
  time,
} from "./shared";

const blank = {
  title: "",
  description: "",
  category: "系统优化",
  priority: "普通",
  expected_date: "",
  benefit: "",
};
const categories = [
  "系统优化",
  "现场改善",
  "数据报表",
  "流程优化",
  "知识问答",
  "其他",
];
const editStates = ["draft", "rejected", "withdrawn"];
export function Requests() {
  const { data, user } = useApp(),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState("全部"),
    [scope, setScope] = useState("全部");
  const rows = data.requests.filter(
    (r) =>
      (scope === "全部" || r.owner_id === user.id) &&
      (status === "全部" || r.status === status) &&
      `${r.title}${r.number}${r.owner_name}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <>
      <PageTitle
        eyebrow="XIAO LING TONG / 需求协同"
        title="小凌通需求"
        description="把业务问题说清楚，让每一条需求都有回应。"
      >
        <Button onClick={() => go("/requests/new")}>
          <Plus size={17} />
          发起需求
        </Button>
      </PageTitle>
      <section className="panel">
        <div className="tabs">
          {["全部", "我发起的"].map((t) => (
            <button
              key={t}
              className={scope === t ? "active" : ""}
              onClick={() => setScope(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="filter-bar">
          <label className="search">
            <Search size={17} />
            <input
              aria-label="搜索需求"
              placeholder="搜索需求名称、编号或申请人"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            aria-label="需求状态"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option>全部</option>
            {Object.entries({
              draft: "草稿",
              pending: "待审批",
              approved: "已通过",
              processing: "处理中",
              completed: "已完成",
              rejected: "已退回",
              withdrawn: "已撤回",
            }).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
          <span className="filter-count">共 {rows.length} 条需求</span>
        </div>
        <RequestTable rows={rows} />
      </section>
    </>
  );
}
export function RequestDetail({ id }) {
  return id === "new" ? <NewRequest /> : <ExistingRequest key={id} id={id} />;
}
function RequestFields({ value, setValue, disabled = false }) {
  const set = (k, v) => setValue({ ...value, [k]: v });
  return (
    <div className="fields">
      <Field label="需求标题" required wide>
        <input
          value={value.title}
          maxLength={100}
          disabled={disabled}
          placeholder="用一句话概括你希望解决的问题"
          onChange={(e) => set("title", e.target.value)}
        />
      </Field>
      <Field label="需求类型" required>
        <select
          value={value.category}
          disabled={disabled}
          onChange={(e) => set("category", e.target.value)}
        >
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      <Field label="优先级" required>
        <select
          value={value.priority}
          disabled={disabled}
          onChange={(e) => set("priority", e.target.value)}
        >
          {["普通", "较高", "紧急"].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      <Field
        label="需求描述"
        required
        wide
        hint="描述当前情况、存在的问题与期望实现的功能，至少 10 字。"
      >
        <textarea
          rows={6}
          disabled={disabled}
          value={value.description}
          maxLength={5000}
          placeholder="例如：目前每天下班前都需要人工汇总产线日报，希望能够自动获取数据…"
          onChange={(e) => set("description", e.target.value)}
        />
      </Field>
      <Field label="预期收益" wide>
        <textarea
          rows={3}
          disabled={disabled}
          value={value.benefit}
          maxLength={5000}
          placeholder="这项改善能带来什么价值？如节省时间、提高质量等"
          onChange={(e) => set("benefit", e.target.value)}
        />
      </Field>
      <Field label="期望完成日期">
        <input
          type="date"
          disabled={disabled}
          value={value.expected_date}
          onChange={(e) => set("expected_date", e.target.value)}
        />
      </Field>
    </div>
  );
}
function NewRequest() {
  const { user, users, notify } = useApp(),
    [form, setForm] = useState(blank),
    [prompt, setPrompt] = useState(""),
    [busy, work] = useWork(),
    [prefilling, setPrefilling] = useState(false),
    [aiUsed, setAiUsed] = useState(false);
  const manager = users.find((u) => u.id === user.manager_id);
  async function save(submit) {
    await work(
      async () => {
        const row = await api("/requests", { method: "POST", body: form });
        if (submit) {
          try {
            await api(`/requests/${row.id}/actions`, {
              method: "POST",
              body: { action: "submit", version: row.version },
            });
          } catch (e) {
            go(`/requests/${row.id}`);
            throw e;
          }
        }
        go(`/requests/${row.id}`);
      },
      submit ? "需求已提交审批" : "草稿已保存",
    );
  }
  return (
    <>
      <Back to="/requests" />
      <PageTitle
        title="发起新需求"
        description="从现场出发，把你的问题与想法告诉我们。"
      />
      <div className="detail-layout">
        <div>
          <section className="ai-panel">
            <div className="section-heading">
              <h2>
                <Sparkles size={20} />
                小凌通智能预填
              </h2>
              <span className="pill">模拟 AI</span>
            </div>
            <p>说说你想解决的问题，小凌通帮你整理成需求草稿。</p>
            <textarea
              aria-label="描述业务需求"
              rows={3}
              maxLength={5000}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="例如：每天需要花一小时汇总班组产量，希望自动生成日报，并发送给班组长。"
            />
            <div className="ai-footer">
              <small>预填结果仅供参考，请核对后提交</small>
              <Button
                variant="secondary"
                busy={prefilling}
                onClick={async () => {
                  setPrefilling(true);
                  try {
                    const f = await api("/ai/prefill", {
                      method: "POST",
                      body: { text: prompt },
                    });
                    setForm({
                      ...form,
                      ...Object.fromEntries(
                        Object.keys(blank).map((k) => [k, f[k]]),
                      ),
                    });
                    setAiUsed(true);
                    notify("已整理需求，请补充预期收益和期望日期");
                  } catch (e) {
                    notify(e.message, "error");
                  } finally {
                    setPrefilling(false);
                  }
                }}
              >
                <Sparkles size={15} />
                智能整理
              </Button>
            </div>
          </section>
          <section className="panel form-panel">
            <div className="section-heading">
              <h2>需求信息</h2>
              {aiUsed && <span className="muted">已使用模拟智能预填</span>}
            </div>
            <RequestFields value={form} setValue={setForm} />
            <div className="form-actions">
              <Button
                variant="secondary"
                busy={busy}
                disabled={!manager}
                onClick={() => save(false)}
              >
                <Save size={16} />
                保存草稿
              </Button>
              <Button
                busy={busy}
                disabled={
                  !manager ||
                  form.title.trim().length < 4 ||
                  form.description.trim().length < 10
                }
                onClick={() => save(true)}
              >
                <Send size={16} />
                提交审批
              </Button>
            </div>
          </section>
        </div>
        <aside className="detail-aside">
          <section className="panel">
            <h3>提报与审批</h3>
            <div className="info-line">
              <span>申请人</span>
              <strong>{user.name}</strong>
            </div>
            <div className="info-line">
              <span>所属部门</span>
              <strong>{user.department}</strong>
            </div>
            <div className="info-line">
              <span>直属审批人</span>
              <strong>{manager?.name || "未配置"}</strong>
            </div>
            {!manager && (
              <p className="notice error">请切换到员工身份发起需求。</p>
            )}
            <div className="simple-steps">
              <div>
                <i>1</i>填写并提交需求
              </div>
              <div>
                <i>2</i>直属领导审批
              </div>
              <div>
                <i>3</i>运营接单处理
              </div>
              <div>
                <i>4</i>结果确认与归档
              </div>
            </div>
          </section>
          <section className="help-card">
            <Sparkles size={22} />
            <h3>清晰的描述，是改善的第一步</h3>
            <p>
              描述实际业务场景，说明当前痛点和期望结果，能帮助审批人与处理人更快理解你的需求。
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
function ExistingRequest({ id }) {
  const { user } = useApp(),
    [row, setRow, error] = useRecord(`/requests/${id}`),
    [busy, work] = useWork(),
    [comment, setComment] = useState("");
  if (!row) return <RecordLoading error={error} />;
  const canEdit = row.owner_id === user.id && editStates.includes(row.status);
  const action = async (name) =>
    work(async () => {
      let r = row;
      if (canEdit && name === "submit")
        r = await api(`/requests/${id}`, {
          method: "PATCH",
          body: { ...row, version: row.version },
        });
      await api(`/requests/${id}/actions`, {
        method: "POST",
        body: { action: name, version: r.version, comment },
      });
      setComment("");
    }, "操作成功，流程已更新");
  return (
    <>
      <Back to="/requests" />
      <PageTitle
        eyebrow={row.number}
        title={row.title || "未命名草稿"}
        description={`${row.owner_name} · ${row.department} · ${time(row.created_at)} 发起`}
      >
        <Badge status={row.status} />
      </PageTitle>
      <div className="workflow-strip">
        {[
          ["提交需求", ["draft", "rejected", "withdrawn"]],
          ["领导审批", ["pending"]],
          ["运营处理", ["approved", "processing"]],
          ["完成归档", ["completed"]],
        ].map(([name, states], i) => (
          <React.Fragment key={name}>
            <div className={states.includes(row.status) ? "current" : ""}>
              <span>{i + 1}</span>
              {name}
            </div>
            {i < 3 && <ArrowRight size={16} />}
          </React.Fragment>
        ))}
      </div>
      <div className="detail-layout">
        <section className="panel form-panel">
          <div className="section-heading">
            <h2>需求详情</h2>
            {canEdit && <span className="muted">可修改并重新提交</span>}
          </div>
          <RequestFields value={row} setValue={setRow} disabled={!canEdit} />
          {canEdit && (
            <div className="form-actions">
              <Button
                variant="secondary"
                busy={busy}
                onClick={() =>
                  work(
                    () =>
                      api(`/requests/${id}`, {
                        method: "PATCH",
                        body: { ...row, version: row.version },
                      }),
                    "草稿已保存",
                  )
                }
              >
                <Save size={16} />
                保存修改
              </Button>
              <Button busy={busy} onClick={() => action("submit")}>
                <Send size={16} />
                提交审批
              </Button>
            </div>
          )}
          {row.status === "pending" && row.owner_id === user.id && (
            <div className="form-actions">
              <Button
                variant="secondary"
                busy={busy}
                onClick={() => action("withdraw")}
              >
                <RotateCcw size={16} />
                撤回申请
              </Button>
            </div>
          )}
          {((row.status === "pending" && row.approver_id === user.id) ||
            (row.status === "processing" && row.assignee_id === user.id)) && (
            <div className="approval-box">
              <Field
                label={row.status === "processing" ? "处理结果" : "审批意见"}
              >
                <textarea
                  rows={3}
                  value={comment}
                  maxLength={2000}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={
                    row.status === "processing"
                      ? "请填写完成情况与验证结果"
                      : "请填写审批意见（退回时必填）"
                  }
                />
              </Field>
              <div className="form-actions">
                {row.status === "pending" ? (
                  <>
                    <Button
                      variant="danger"
                      busy={busy}
                      onClick={() => action("reject")}
                    >
                      退回修改
                    </Button>
                    <Button busy={busy} onClick={() => action("approve")}>
                      <Check size={16} />
                      审批通过
                    </Button>
                  </>
                ) : (
                  <Button busy={busy} onClick={() => action("complete")}>
                    <CheckCircle2 size={16} />
                    完成处理
                  </Button>
                )}
              </div>
            </div>
          )}
          {row.status === "approved" && user.role === "operator" && (
            <div className="form-actions">
              <Button busy={busy} onClick={() => action("start")}>
                <Play size={16} />
                接单并开始处理
              </Button>
            </div>
          )}
        </section>
        <aside className="detail-aside">
          <section className="panel">
            <h3>流程信息</h3>
            <div className="info-line">
              <span>审批人</span>
              <strong>{row.approver_name}</strong>
            </div>
            <div className="info-line">
              <span>处理人</span>
              <strong>{row.assignee_name || "待分配"}</strong>
            </div>
            <div className="info-line">
              <span>期望日期</span>
              <strong>{row.expected_date || "未指定"}</strong>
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

export function RequestTable({ rows }) {
  return rows.length ? (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>需求名称 / 编号</th>
            <th>需求类型</th>
            <th>优先级</th>
            <th>申请人</th>
            <th>状态</th>
            <th>更新时间</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} onClick={() => go(`/requests/${r.id}`)}>
              <td>
                <button className="table-title">
                  {r.title || "未命名草稿"}
                </button>
                <small>{r.number}</small>
              </td>
              <td>{r.category}</td>
              <td>
                <span
                  className={`priority ${r.priority === "紧急" ? "urgent" : r.priority === "较高" ? "high" : ""}`}
                >
                  <i />
                  {r.priority}
                </span>
              </td>
              <td>
                <span className="mini-avatar">{r.owner_name.slice(-1)}</span>
                {r.owner_name}
              </td>
              <td>
                <Badge status={r.status} />
              </td>
              <td className="muted">{time(r.updated_at)}</td>
              <td>
                <ChevronRight size={16} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty title="没有匹配的需求" text="调整筛选条件，或发起一条新需求" />
  );
}
