import React, { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import {
  Plus,
  Search,
  BookOpen,
  ArrowUpRight,
  Save,
  Send,
  Upload,
  RefreshCw,
  Bold,
  Italic,
  List,
  ListOrdered,
  Heading2,
  Quote,
  Download,
  History,
  Check,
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
} from "./shared";
export function MarkdownEditor({ value, onChange, readOnly = false }) {
  const [mode, setMode] = useState("visual");
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      Markdown,
    ],
    content: value,
    contentType: "markdown",
    editable: !readOnly,
    onUpdate: ({ editor }) => onChange?.(editor.getMarkdown()),
  });
  useEffect(() => {
    if (editor && !editor.isDestroyed && value !== editor.getMarkdown())
      editor.commands.setContent(value, {
        contentType: "markdown",
        emitUpdate: false,
      });
  }, [value, editor]);
  useEffect(() => {
    if (editor && !editor.isDestroyed) editor.setEditable(!readOnly);
  }, [readOnly, editor]);
  return (
    <div className={`markdown-editor ${readOnly ? "read-only" : ""}`}>
      {!readOnly && (
        <>
          <div className="editor-modes">
            <button
              className={mode === "visual" ? "active" : ""}
              onClick={() => setMode("visual")}
            >
              可视化编辑
            </button>
            <button
              className={mode === "markdown" ? "active" : ""}
              onClick={() => setMode("markdown")}
            >
              Markdown
            </button>
            <span>两种模式同步保存</span>
          </div>
          {mode === "visual" && (
            <div className="editor-toolbar">
              {[
                [
                  Bold,
                  "加粗",
                  () => editor?.chain().focus().toggleBold().run(),
                ],
                [
                  Italic,
                  "斜体",
                  () => editor?.chain().focus().toggleItalic().run(),
                ],
                [
                  Heading2,
                  "二级标题",
                  () =>
                    editor?.chain().focus().toggleHeading({ level: 2 }).run(),
                ],
                [
                  List,
                  "无序列表",
                  () => editor?.chain().focus().toggleBulletList().run(),
                ],
                [
                  ListOrdered,
                  "有序列表",
                  () => editor?.chain().focus().toggleOrderedList().run(),
                ],
                [
                  Quote,
                  "引用",
                  () => editor?.chain().focus().toggleBlockquote().run(),
                ],
              ].map(([Icon, label, fn]) => (
                <button
                  key={label}
                  aria-label={label}
                  title={label}
                  onClick={fn}
                >
                  <Icon size={17} />
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {mode === "markdown" && !readOnly ? (
        <textarea
          className="markdown-source"
          aria-label="Markdown 正文"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={100000}
        />
      ) : (
        <EditorContent editor={editor} />
      )}
    </div>
  );
}
export function Sops() {
  const { data, user } = useApp(),
    [search, setSearch] = useState(""),
    [tab, setTab] = useState("全部");
  const rows = data.sops.filter(
    (s) =>
      (tab === "全部" ||
        (tab === "已发布" && s.published_version) ||
        (tab === "我起草的" && s.owner_id === user.id)) &&
      s.title.includes(search),
  );
  return (
    <>
      <PageTitle
        eyebrow="STANDARD OPERATING PROCEDURES"
        title="SOP 知识中心"
        description="沉淀现场经验，让每一次作业都有标准可循。"
      >
        <Button
          disabled={user.role === "leader"}
          onClick={() => go("/sops/new")}
        >
          <Plus size={17} />
          新建 SOP
        </Button>
      </PageTitle>
      <section className="panel">
        <div className="tabs">
          {["全部", "已发布", "我起草的"].map((t) => (
            <button
              key={t}
              className={t === tab ? "active" : ""}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="filter-bar">
          <label className="search">
            <Search size={17} />
            <input
              aria-label="搜索 SOP"
              placeholder="搜索 SOP 标题"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <span className="filter-count">共 {rows.length} 份文档</span>
        </div>
      </section>
      <div className="sop-grid">
        {rows.map((s) => (
          <button
            className="sop-card"
            key={s.id}
            onClick={() => go(`/sops/${s.id}`)}
          >
            <div className="section-heading">
              <div className="document-icon">
                <BookOpen size={24} />
              </div>
              <Badge status={s.status} />
            </div>
            <span className="sop-department">{s.department}</span>
            <h2>{s.title}</h2>
            <p>{s.markdown.replace(/[#*`>]/g, "").slice(0, 80)}…</p>
            <div className="sop-card-bottom">
              <span>
                {s.owner_name} · {time(s.updated_at, true)}
              </span>
              <strong>
                {s.published_version
                  ? `已发布 V${s.published_version}`
                  : "未发布"}{" "}
                <ArrowUpRight size={15} />
              </strong>
            </div>
          </button>
        ))}
      </div>
      {!rows.length && <Empty title="暂无 SOP 文档" />}
    </>
  );
}
export function SopDetail({ id }) {
  return id === "new" ? <NewSop /> : <ExistingSop key={id} id={id} />;
}
function NewSop() {
  const [title, setTitle] = useState(""),
    [markdown, setMarkdown] = useState(
      "# 作业指导书\n\n## 目的与适用范围\n\n\n## 作业准备\n\n\n## 操作步骤\n\n1. \n\n## 注意事项\n\n",
    ),
    [busy, work] = useWork();
  return (
    <>
      <Back to="/sops" />
      <PageTitle
        title="新建 SOP"
        description="编写清晰、可执行的标准作业指导书。"
      />
      <section className="panel form-panel">
        <Field label="文档标题" required>
          <input
            aria-label="文档标题"
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：设备日常点检作业指导书"
          />
        </Field>
        <MarkdownEditor value={markdown} onChange={setMarkdown} />
        <div className="form-actions">
          <Button
            busy={busy}
            onClick={() =>
              work(async () => {
                const row = await api("/sops", {
                  method: "POST",
                  body: { title, markdown },
                });
                go(`/sops/${row.id}`);
              }, "SOP 草稿已保存")
            }
          >
            <Save size={16} />
            保存草稿
          </Button>
        </div>
      </section>
    </>
  );
}
function ExistingSop({ id }) {
  const { user, notify } = useApp(),
    [row, setRow, error] = useRecord(`/sops/${id}`),
    [busy, work] = useWork(),
    [editing, setEditing] = useState(false),
    [comment, setComment] = useState(""),
    [oldVersion, setOldVersion] = useState(null);
  if (!row) return <RecordLoading error={error} />;
  const author = row.owner_id === user.id,
    canEdit = author && ["draft", "rejected", "published"].includes(row.status),
    isEditing =
      canEdit && (editing || ["draft", "rejected"].includes(row.status));
  async function act(action) {
    await work(
      async () => {
        let r = row;
        if (isEditing && action === "submit")
          r = await api(`/sops/${id}`, { method: "PATCH", body: { ...row } });
        await api(`/sops/${id}/actions`, {
          method: "POST",
          body: { action, version: r.version, comment },
        });
        setEditing(false);
        setComment("");
      },
      action === "sync" ? "已记录模拟同步结果" : "SOP 状态已更新",
    );
  }
  return (
    <>
      <Back to="/sops" />
      <PageTitle
        eyebrow={`SOP · ${row.department}`}
        title={row.title}
        description={`${row.owner_name} 创建 · ${row.published_version ? `最新发布 V${row.published_version}` : "尚未发布"} · ${time(row.updated_at)} 更新`}
      >
        <Badge status={row.status} />
        {canEdit && row.status === "published" && !editing && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            修订文档
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => {
            const blob = new Blob([row.markdown], {
                type: "text/markdown;charset=utf-8",
              }),
              url = URL.createObjectURL(blob),
              a = document.createElement("a");
            a.href = url;
            a.download = `${row.title}.md`;
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          <Download size={16} />
          导出 Markdown
        </Button>
      </PageTitle>
      <div className="detail-layout">
        <section className="panel form-panel">
          {isEditing && (
            <Field label="文档标题" required>
              <input
                value={row.title}
                maxLength={120}
                onChange={(e) => setRow({ ...row, title: e.target.value })}
              />
            </Field>
          )}
          {isEditing && row.published_version && (
            <div className="notice">
              修订工作稿不会改变已发布版本，新内容需要重新审核发布。
            </div>
          )}
          <MarkdownEditor
            value={row.markdown}
            onChange={(markdown) => setRow({ ...row, markdown })}
            readOnly={!isEditing}
          />
          {isEditing && (
            <div className="form-actions">
              <Button
                variant="secondary"
                busy={busy}
                onClick={() =>
                  work(
                    () => api(`/sops/${id}`, { method: "PATCH", body: row }),
                    "工作稿已保存",
                  )
                }
              >
                <Save size={16} />
                保存工作稿
              </Button>
              <Button busy={busy} onClick={() => act("submit")}>
                <Send size={16} />
                提交审核
              </Button>
            </div>
          )}
          {row.status === "pending" && author && (
            <div className="form-actions">
              <Button
                variant="secondary"
                busy={busy}
                onClick={() => act("withdraw")}
              >
                撤回审核
              </Button>
            </div>
          )}
          {row.status === "pending" && user.role === "leader" && !author && (
            <div className="approval-box">
              <Field label="审核意见">
                <textarea
                  rows={3}
                  value={comment}
                  maxLength={2000}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="退回时请说明需要修改的内容"
                />
              </Field>
              <div className="form-actions">
                <Button
                  variant="danger"
                  busy={busy}
                  onClick={() => act("reject")}
                >
                  退回修改
                </Button>
                <Button busy={busy} onClick={() => act("approve")}>
                  <Check size={16} />
                  审核通过
                </Button>
              </div>
            </div>
          )}
          {row.status === "approved" &&
            (author || user.role === "operator") && (
              <div className="form-actions">
                <Button busy={busy} onClick={() => act("publish")}>
                  <Upload size={16} />
                  发布新版本
                </Button>
              </div>
            )}
        </section>
        <aside className="detail-aside">
          <section className="panel">
            <div className="section-heading">
              <h3>发布版本</h3>
              <History size={17} />
            </div>
            {row.versions?.length ? (
              row.versions.map((v) => (
                <button
                  className="version-row"
                  key={v.revision}
                  onClick={async () => {
                    try {
                      setOldVersion(
                        await api(`/sops/${id}/versions/${v.revision}`),
                      );
                    } catch (e) {
                      notify(e.message, "error");
                    }
                  }}
                >
                  <span className="version-label">V{v.revision}</span>
                  <div>
                    <strong>{time(v.created_at)}</strong>
                    <small>
                      {v.sync_status === "simulated"
                        ? "知识库：模拟同步完成"
                        : "知识库：未同步"}
                    </small>
                  </div>
                  <ArrowUpRight size={15} />
                </button>
              ))
            ) : (
              <p className="muted">审核通过后可发布首个版本</p>
            )}
            {user.role === "operator" && row.published_version && (
              <Button
                variant="secondary"
                busy={busy}
                onClick={() => act("sync")}
              >
                <RefreshCw size={15} />
                模拟同步最新发布版
              </Button>
            )}
          </section>
          <section className="panel">
            <h3>流转记录</h3>
            <Timeline events={row.events} />
          </section>
        </aside>
      </div>
      {oldVersion && (
        <Modal
          wide
          title={`历史版本 V${oldVersion.revision} · ${oldVersion.title}`}
          onClose={() => setOldVersion(null)}
        >
          <MarkdownEditor value={oldVersion.markdown} readOnly />
        </Modal>
      )}
    </>
  );
}
