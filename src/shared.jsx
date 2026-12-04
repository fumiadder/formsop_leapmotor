import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  Check,
  Circle,
  Clock3,
  Loader2,
  X,
  FileText,
} from "lucide-react";
export const Context = createContext(null);
export const useApp = () => useContext(Context);
export const roleNames = {
  employee: "员工",
  leader: "主管 / 审批人",
  operator: "运营 / 人事",
};
export const statusNames = {
  draft: "草稿",
  pending: "待审批",
  approved: "已通过",
  processing: "处理中",
  completed: "已完成",
  rejected: "已退回",
  withdrawn: "已撤回",
  published: "已发布",
  pending_leader: "待主管填写",
  pending_operator: "待人事归档",
};
export const actionNames = {
  create: "创建",
  edit: "保存",
  submit: "提交审批",
  approve: "审批通过",
  reject: "退回修改",
  withdraw: "撤回",
  start: "开始处理",
  complete: "处理完成",
  publish: "发布版本",
  sync: "同步知识库",
  advance: "确认并流转",
};
export const time = (v, short = false) =>
  v
    ? new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        month: "2-digit",
        day: "2-digit",
        ...(short ? {} : { hour: "2-digit", minute: "2-digit", hour12: false }),
      }).format(new Date(v))
    : "—";
export async function api(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "CollaborationCenter",
      ...options.headers,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "请求失败");
  return data;
}
export const go = (path) => {
  window.location.hash = path;
};
export function Badge({ status }) {
  return (
    <span className={`badge ${status}`}>
      <span />
      {statusNames[status] || status}
    </span>
  );
}
export function Button({
  children,
  variant = "primary",
  busy = false,
  disabled = false,
  ...props
}) {
  return (
    <button className={`btn ${variant}`} disabled={busy || disabled} {...props}>
      {busy ? <Loader2 size={16} className="spin" /> : null}
      {children}
    </button>
  );
}
export function Empty({
  title = "暂无记录",
  text = "新的业务记录会显示在这里",
  children,
}) {
  return (
    <div className="empty">
      <FileText size={32} />
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}
export function PageTitle({ eyebrow, title, description, children }) {
  return (
    <div className="page-title">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      <div className="title-actions">{children}</div>
    </div>
  );
}
export function Back({ to, label = "返回列表" }) {
  return (
    <button className="back" onClick={() => go(to)}>
      <ArrowLeft size={15} />
      {label}
    </button>
  );
}
export function Field({ label, required, children, hint, wide }) {
  const control = React.isValidElement(children)
    ? React.cloneElement(children, {
        "aria-label": children.props["aria-label"] || label,
        "aria-required": required || undefined,
      })
    : children;
  return (
    <label className={`field ${wide ? "wide" : ""}`}>
      <span>
        {label}
        {required && <b aria-hidden="true"> *</b>}
      </span>
      {control}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Timeline({ events = [] }) {
  return (
    <div className="timeline">
      {events.map((e, i) => (
        <div className="timeline-item" key={e.id}>
          <i className={i === events.length - 1 ? "current" : ""}>
            {i === events.length - 1 ? (
              <Clock3 size={13} />
            ) : (
              <Check size={12} />
            )}
          </i>
          <div>
            <strong>{actionNames[e.action] || e.action}</strong>
            <span className="muted">
              {e.actor_name} · {time(e.created_at)}
            </span>
            {e.comment && <p>{e.comment}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}
export function Modal({ title, onClose, children, wide = false }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previousFocus = document.activeElement;
    const focusable = () =>
      Array.from(
        dialogRef.current?.querySelectorAll(
          'button:not(:disabled), a[href], input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
        ) || [],
      ).filter((element) => element.getClientRects().length > 0);
    focusable()[0]?.focus();
    const listener = (e) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key !== "Tab") return;
      const elements = focusable();
      const first = elements[0],
        last = elements.at(-1);
      if (!first) {
        e.preventDefault();
        return;
      }
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", listener);
    const prior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", listener);
      document.body.style.overflow = prior;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);
  return (
    <div className="overlay" onClick={onClose}>
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`modal ${wide ? "large" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="关闭" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
export function useRecord(path) {
  const { epoch, notify } = useApp(),
    [record, setRecord] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setError("");
    setRecord(null);
    api(path)
      .then((r) => {
        if (active) setRecord(r);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [path, epoch]);
  return [record, setRecord, error];
}
export function useWork() {
  const { notify, refresh } = useApp(),
    [busy, setBusy] = useState(false);
  return [
    busy,
    async (fn, message) => {
      if (busy) return;
      setBusy(true);
      try {
        const value = await fn();
        if (message) notify(message);
        refresh();
        return value;
      } catch (e) {
        notify(e.message, "error");
      } finally {
        setBusy(false);
      }
    },
  ];
}
export function RecordLoading({ error }) {
  return error ? (
    <div className="notice error">{error}</div>
  ) : (
    <div className="loading">
      <Loader2 className="spin" />
      正在加载…
    </div>
  );
}
