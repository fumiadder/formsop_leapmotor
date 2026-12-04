import React, { Suspense, lazy, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  ClipboardList,
  BookOpen,
  Files,
  Inbox,
  Plug,
  Bell,
  Search,
  Plus,
  ArrowUpRight,
  ChevronRight,
  Menu,
  X,
  CheckCircle2,
  Clock3,
  Send,
  Sparkles,
  LogOut,
  Leaf,
  ShieldCheck,
} from "lucide-react";
import {
  Context,
  api,
  go,
  roleNames,
  statusNames,
  time,
  Badge,
  Button,
  PageTitle,
  Empty,
  Modal,
} from "./shared";
import { Requests, RequestDetail, RequestTable } from "./requests";
const Sops = lazy(() => import("./sops").then((m) => ({ default: m.Sops })));
const SopDetail = lazy(() =>
  import("./sops").then((m) => ({ default: m.SopDetail })),
);
import { Forms, FormDetail } from "./forms";
import "./style.css";

const navigation = [
  ["dashboard", "工作台", LayoutDashboard],
  ["requests", "小凌通需求", ClipboardList],
  ["sops", "SOP 知识中心", BookOpen],
  ["forms", "通用表单", Files],
  ["tasks", "任务中心", Inbox],
  ["integrations", "连接器管理", Plug],
];
function App() {
  const [user, setUser] = useState(null),
    [users, setUsers] = useState([]),
    [boot, setBoot] = useState(true),
    [data, setData] = useState({
      requests: [],
      sops: [],
      forms: [],
      templates: [],
      notifications: [],
      connectors: [],
    }),
    [epoch, setEpoch] = useState(0),
    [route, setRoute] = useState(location.hash.slice(1) || "/dashboard"),
    [toast, setToast] = useState(null),
    [mobile, setMobile] = useState(false),
    [bell, setBell] = useState(false),
    [loadError, setLoadError] = useState(""),
    [switching, setSwitching] = useState(false);
  const notify = (message, type = "success") => setToast({ message, type });
  const refresh = () => setEpoch((x) => x + 1);
  useEffect(() => {
    api("/demo/users")
      .then(setUsers)
      .catch((e) => setLoadError(e.message));
    api("/me")
      .then(setUser)
      .catch(() => {})
      .finally(() => setBoot(false));
    const listener = () => {
      setRoute(location.hash.slice(1) || "/dashboard");
      setMobile(false);
    };
    window.addEventListener("hashchange", listener);
    return () => window.removeEventListener("hashchange", listener);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoadError("");
    const keys = [
      "requests",
      "sops",
      "forms",
      "templates",
      "notifications",
      "connectors",
    ];
    Promise.all(keys.map((k) => api(`/${k}`)))
      .then((values) => {
        if (active)
          setData(Object.fromEntries(keys.map((k, i) => [k, values[i]])));
      })
      .catch((e) => {
        if (active) setLoadError(e.message);
      });
    return () => {
      active = false;
    };
  }, [user, epoch]);
  async function login(id) {
    setSwitching(true);
    try {
      const u = await api("/auth/login", {
        method: "POST",
        body: { user_id: id },
      });
      setData({
        requests: [],
        sops: [],
        forms: [],
        templates: [],
        notifications: [],
        connectors: [],
      });
      setUser(u);
      go("/dashboard");
    } catch (e) {
      notify(e.message, "error");
    } finally {
      setSwitching(false);
    }
  }
  const tasks = user
    ? [
        ...data.requests
          .filter(
            (r) =>
              (r.status === "pending" && r.approver_id === user.id) ||
              (r.status === "approved" && user.role === "operator") ||
              (r.status === "processing" && r.assignee_id === user.id),
          )
          .map((r) => ({ ...r, module: "需求", path: `/requests/${r.id}` })),
        ...data.sops
          .filter(
            (r) =>
              (r.status === "pending" &&
                user.role === "leader" &&
                r.owner_id !== user.id) ||
              (r.status === "approved" &&
                (user.id === r.owner_id || user.role === "operator")),
          )
          .map((r) => ({ ...r, module: "SOP", path: `/sops/${r.id}` })),
        ...data.forms
          .filter(
            (r) =>
              ({
                draft: r.owner_id,
                pending_leader: r.leader_id,
                pending_operator: r.operator_id,
              })[r.status] === user.id,
          )
          .map((r) => ({ ...r, module: "表单", path: `/forms/${r.id}` })),
      ]
    : [];
  const context = { user, users, data, epoch, notify, refresh, tasks };
  if (boot) return <div className="loading fullscreen">正在进入协同中心…</div>;
  if (!user)
    return (
      <div className="login-page">
        <div className="login-brand">
          <div className="brand-symbol">
            <Leaf />
          </div>
          <span>制造业务协同中心</span>
        </div>
        <div className="login-panel">
          <span className="eyebrow">MANUFACTURING COLLABORATION</span>
          <h1>
            让每一次协作
            <br />
            都有清晰的下一步。
          </h1>
          <p>需求、标准与表单，连接制造现场的日常工作。</p>
          <div className="login-card">
            <div className="section-heading">
              <h2>进入演示工作区</h2>
              <span className="pill">V1.1 · 模拟数据</span>
            </div>
            <p>选择身份，体验从业务发起到审批归档的完整流程。</p>
            {users.map((u) => (
              <button
                key={u.id}
                className="account"
                disabled={switching}
                onClick={() => login(u.id)}
              >
                <span className={`avatar ${u.role}`}>{u.name.slice(-2)}</span>
                <span>
                  <strong>{u.name}</strong>
                  <small>
                    {u.department} · {roleNames[u.role]}
                  </small>
                </span>
                <ArrowUpRight size={18} />
              </button>
            ))}
            {loadError && <p className="error">{loadError}</p>}
          </div>
          <small className="login-foot">
            <ShieldCheck size={14} />
            当前环境仅使用虚构员工与测试数据
          </small>
        </div>
        <div className="login-art">
          <div className="orbit one" />
          <div className="orbit two" />
          <div className="art-grid" />
          <div className="art-caption">
            <span>
              CONNECT IDEAS.
              <br />
              MOVE WORK FORWARD.
            </span>
            <p>从一个想法，到一次改善。</p>
          </div>
        </div>
        {toast && (
          <div role="alert" className="toast error">
            {toast.message}
          </div>
        )}
      </div>
    );
  const parts = route.split("/").filter(Boolean),
    section = parts[0] || "dashboard",
    id = parts[1],
    title = navigation.find((n) => n[0] === section)?.[1] || "工作台";
  return (
    <Context.Provider value={context}>
      <div className="app">
        <aside className={`sidebar ${mobile ? "visible" : ""}`}>
          <div className="brand">
            <div className="brand-symbol">
              <Leaf size={22} />
            </div>
            <div>
              <strong>制造业务协同中心</strong>
              <span>COLLABORATION CENTER</span>
            </div>
          </div>
          <div className="workspace-label">
            工作空间 <span>制造运营</span>
          </div>
          <nav>
            {navigation.map(([key, label, Icon], i) => (
              <React.Fragment key={key}>
                {i === 5 && <div className="nav-divider" />}
                <button
                  className={section === key ? "active" : ""}
                  onClick={() => go(`/${key}`)}
                >
                  <Icon size={19} />
                  <span>{label}</span>
                  {key === "tasks" && tasks.length > 0 && <b>{tasks.length}</b>}
                </button>
              </React.Fragment>
            ))}
          </nav>
          <div className="sidebar-note">
            <span className="small-logo">
              <Sparkles size={17} />
            </span>
            <strong>小凌通，让协作更轻松</strong>
            <p>
              从需求提报开始
              <br />
              把好想法变成新进展
            </p>
            <button onClick={() => go("/requests/new")}>
              发起一个需求 <ArrowUpRight size={14} />
            </button>
          </div>
          <div className="sidebar-bottom">
            <span className="live-dot" />
            云端演示环境 <span>V1.1</span>
          </div>
        </aside>
        {mobile && (
          <div className="sidebar-scrim" onClick={() => setMobile(false)} />
        )}
        <div className="workspace">
          <header className="topbar">
            <div className="breadcrumb">
              <button
                className="icon-btn mobile-menu"
                aria-label="打开导航"
                onClick={() => setMobile(true)}
              >
                <Menu size={20} />
              </button>
              <span>协同中心</span>
              <ChevronRight size={14} />
              <strong>{title}</strong>
            </div>
            <div className="header-right">
              <span className="demo-pill">
                <span />
                模拟环境
              </span>
              <button
                className="icon-btn notification"
                aria-label="通知中心"
                onClick={() => setBell(true)}
              >
                <Bell size={19} />
                {data.notifications.length > 0 && <i />}
              </button>
              <div className="header-divider" />
              <span className={`avatar small ${user.role}`}>
                {user.name.slice(-2)}
              </span>
              <select
                aria-label="切换演示身份"
                value={user.id}
                disabled={switching}
                onChange={(e) => login(e.target.value)}
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} · {roleNames[u.role]}
                  </option>
                ))}
              </select>
              <button
                className="icon-btn"
                aria-label="退出登录"
                onClick={async () => {
                  await api("/auth/logout", { method: "POST" });
                  setUser(null);
                }}
              >
                <LogOut size={16} />
              </button>
            </div>
          </header>
          <main key={user.id}>
            <Suspense fallback={<div className="loading">正在加载模块…</div>}>
              {loadError && (
                <div className="notice error">
                  {loadError}
                  <button onClick={refresh}>重试</button>
                </div>
              )}
              {section === "dashboard" ? (
                <Dashboard />
              ) : section === "requests" ? (
                id ? (
                  <RequestDetail id={id} />
                ) : (
                  <Requests />
                )
              ) : section === "sops" ? (
                id ? (
                  <SopDetail id={id} />
                ) : (
                  <Sops />
                )
              ) : section === "forms" ? (
                id ? (
                  <FormDetail id={id} />
                ) : (
                  <Forms />
                )
              ) : section === "tasks" ? (
                <Tasks />
              ) : section === "integrations" ? (
                <Integrations />
              ) : (
                <Empty title="页面不存在">
                  <Button onClick={() => go("/dashboard")}>回到工作台</Button>
                </Empty>
              )}
            </Suspense>
          </main>
          <footer className="page-footer">
            <span>制造业务协同中心</span>
            <span>让流程有序，让协作高效</span>
          </footer>
        </div>
        {toast && (
          <div role="alert" className={`toast ${toast.type}`}>
            {toast.type === "success" ? (
              <CheckCircle2 size={18} />
            ) : (
              <X size={18} />
            )}
            <span>{toast.message}</span>
            <button aria-label="关闭提示" onClick={() => setToast(null)}>
              <X size={15} />
            </button>
          </div>
        )}
        {bell && (
          <Modal title="通知中心" onClose={() => setBell(false)}>
            <div className="notice">企业微信模拟消息 · 未向真实账号发送</div>
            <div className="notification-list">
              {data.notifications.length ? (
                data.notifications.map((n) => (
                  <button
                    key={`${n.entity_type}-${n.id}`}
                    onClick={() => {
                      setBell(false);
                      go(
                        `/${{ request: "requests", sop: "sops", form: "forms" }[n.entity_type]}/${n.entity_id}`,
                      );
                    }}
                  >
                    <Bell size={18} />
                    <span>
                      {n.content}
                      <small>{time(n.created_at)} · 模拟送达</small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                ))
              ) : (
                <Empty title="暂无通知" />
              )}
            </div>
          </Modal>
        )}
      </div>
    </Context.Provider>
  );
}
function Dashboard() {
  const { user, data, tasks } = React.useContext(Context);
  const req = data.requests,
    completed = req.filter((r) => r.status === "completed").length;
  return (
    <>
      <PageTitle
        eyebrow="WORKSPACE / 工作台"
        title={`${user.name}，欢迎回来`}
        description="每一个好想法，都值得被看见。今天的协作从这里开始。"
      >
        <span className="date-chip">
          {new Intl.DateTimeFormat("zh-CN", {
            timeZone: "Asia/Shanghai",
            year: "numeric",
            month: "long",
            day: "numeric",
            weekday: "long",
          }).format(new Date())}
        </span>
      </PageTitle>
      <section className="hero">
        <div>
          <div className="hero-label">
            <span />
            小凌通 · 业务协同助手
          </div>
          <h2>
            让现场的需求，
            <br />
            走向真正的改善。
          </h2>
          <p>描述你的想法，智能整理需求，一站跟进进度。</p>
          <Button onClick={() => go("/requests/new")}>
            <Plus size={17} />
            发起需求
            <ArrowUpRight size={17} />
          </Button>
        </div>
        <div className="hero-visual">
          <div className="hero-grid" />
          <div className="float-label label-one">
            <Sparkles size={17} />
            灵感，变成清晰的需求
          </div>
          <div className="visual-core">
            <Leaf size={48} />
            <div className="core-line" />
            <span>XIAO LING TONG</span>
          </div>
          <div className="float-label label-two">
            <CheckCircle2 size={17} />
            协作，让改变发生
          </div>
          <div className="visual-ring" />
          <div className="visual-ring second" />
        </div>
        <span className="hero-index">01 / COLLABORATE BETTER</span>
      </section>
      <div className="stats">
        {[
          [ClipboardList, "可见需求", req.length, "从想法到落地", "green"],
          [Clock3, "待我处理", tasks.length, "跨模块统一待办", "amber"],
          [CheckCircle2, "已完成需求", completed, "每一次协作都有回响", "blue"],
          [
            BookOpen,
            "已发布 SOP",
            data.sops.filter((s) => s.published_version).length,
            "让经验成为标准",
            "purple",
          ],
        ].map(([Icon, label, value, note, color]) => (
          <div className="stat" key={label}>
            <div className={`stat-icon ${color}`}>
              <Icon size={21} />
            </div>
            <span>{label}</span>
            <strong>{String(value).padStart(2, "0")}</strong>
            <small>{note}</small>
          </div>
        ))}
      </div>
      <div className="dashboard-columns">
        <section className="panel">
          <div className="section-heading">
            <h2>
              待我处理 <span className="count">{tasks.length}</span>
            </h2>
            <button className="text-btn" onClick={() => go("/tasks")}>
              查看全部 <ChevronRight size={15} />
            </button>
          </div>
          {tasks.length ? (
            <div className="task-preview">
              {tasks.slice(0, 4).map((t) => (
                <button key={t.path} onClick={() => go(t.path)}>
                  <span
                    className={`task-type ${t.module === "SOP" ? "purple" : ""}`}
                  >
                    {t.module}
                  </span>
                  <div>
                    <strong>{t.title}</strong>
                    <small>
                      {t.owner_name} · {time(t.updated_at)}
                    </small>
                  </div>
                  <Badge status={t.status} />
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          ) : (
            <div className="all-done">
              <CheckCircle2 size={36} />
              <h3>当前待办已全部处理</h3>
              <p>新的审批与填写任务会在这里汇总</p>
            </div>
          )}
        </section>
        <section className="panel shortcuts">
          <div className="section-heading">
            <h2>快捷入口</h2>
            <span className="muted">常用工作</span>
          </div>
          {[
            [
              BookOpen,
              "SOP 知识中心",
              "查阅标准作业，让经验有迹可循",
              "/sops",
              "purple",
            ],
            [
              Files,
              "员工表单",
              "带教记录、员工访谈，一处办理",
              "/forms",
              "blue",
            ],
            [
              ClipboardList,
              "我的需求",
              "查看审批意见，跟进处理进度",
              "/requests",
              "green",
            ],
          ].map(([Icon, label, desc, path, color]) => (
            <button key={path} onClick={() => go(path)}>
              <span className={`shortcut-icon ${color}`}>
                <Icon size={22} />
              </span>
              <div>
                <strong>{label}</strong>
                <small>{desc}</small>
              </div>
              <ArrowUpRight size={18} />
            </button>
          ))}
        </section>
      </div>
      <section className="panel recent">
        <div className="section-heading">
          <h2>最近的需求</h2>
          <button className="text-btn" onClick={() => go("/requests")}>
            全部需求 <ChevronRight size={15} />
          </button>
        </div>
        <RequestTable rows={req.slice(0, 5)} />
      </section>
      <div className="environment-note">
        <ShieldCheck size={15} />
        <span>
          当前为云端演示版本，所有人员与业务数据均为模拟数据。企业微信、AI
          与知识库尚未连接真实服务。
        </span>
      </div>
    </>
  );
}
function Tasks() {
  const { tasks } = React.useContext(Context),
    [type, setType] = useState("全部");
  const rows = tasks.filter((t) => type === "全部" || t.module === type);
  return (
    <>
      <PageTitle
        eyebrow="TASK CENTER"
        title="任务中心"
        description="需求审批、SOP 审核与表单填写，汇总到一个待办列表。"
      />
      <section className="panel">
        <div className="tabs">
          {["全部", "需求", "SOP", "表单"].map((t) => (
            <button
              key={t}
              className={t === type ? "active" : ""}
              onClick={() => setType(t)}
            >
              {t}
              {t === "全部" && <span>{tasks.length}</span>}
            </button>
          ))}
        </div>
        {rows.length ? (
          <div className="full-task-list">
            {rows.map((t) => (
              <button key={t.path} onClick={() => go(t.path)}>
                <span className="task-type">{t.module}</span>
                <div>
                  <strong>{t.title}</strong>
                  <small>
                    {t.owner_name} · {time(t.updated_at)}
                  </small>
                </div>
                <Badge status={t.status} />
                <span className="task-handle">
                  去处理 <ArrowUpRight size={16} />
                </span>
              </button>
            ))}
          </div>
        ) : (
          <Empty
            title="当前没有待处理任务"
            text="切换右上角的演示身份，体验不同角色的工作环节"
          />
        )}
      </section>
    </>
  );
}
function Integrations() {
  const { data } = React.useContext(Context);
  return (
    <>
      <PageTitle
        eyebrow="INTEGRATIONS"
        title="连接器管理"
        description="通过统一适配接口连接业务系统。云端阶段使用模拟服务。"
      />
      <div className="notice">
        <ShieldCheck size={18} />
        所有连接器处于模拟模式。正式凭据须在本地配置，当前页面不收集或保存真实密钥。
      </div>
      <div className="connector-grid">
        {data.connectors.map((c) => (
          <section className="panel connector" key={c.id}>
            <div className="section-heading">
              <span className="connector-icon">
                <Plug size={24} />
              </span>
              <span className="pill">Mock · 已启用</span>
            </div>
            <h2>{c.name}</h2>
            <p>{c.description}</p>
            <div className="connector-detail">
              <span>运行环境</span>
              <strong>云端测试</strong>
            </div>
            <div className="connector-detail">
              <span>接入方式</span>
              <strong>服务端适配器</strong>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
