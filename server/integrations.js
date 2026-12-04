// Replace these adapters locally after configuring real authentication and credentials.
export const connectors = [
  {
    id: "ai",
    name: "小凌通智能预填",
    mode: "mock",
    description: "根据关键词整理字段，提交前由申请人确认",
  },
  {
    id: "wecom",
    name: "企业微信通知",
    mode: "mock",
    description: "审批消息写入模拟发件箱，不向外发送",
  },
  {
    id: "knowledge",
    name: "SOP 知识库",
    mode: "mock",
    description: "同步已发布版本，记录模拟同步状态",
  },
  {
    id: "organization",
    name: "组织架构",
    mode: "mock",
    description: "本地演示员工、直属领导与运营人员",
  },
];

export function prefill(text) {
  const category = /报表|汇总|统计|日报/.test(text)
    ? "数据报表"
    : /流程|审批|借用/.test(text)
      ? "流程优化"
      : /知识|问答|故障/.test(text)
        ? "知识问答"
        : /物料|现场|产线/.test(text)
          ? "现场改善"
          : "系统优化";
  return {
    title: text.split(/[。！!\n]/)[0].slice(0, 60),
    description: text,
    category,
    priority: /紧急|停线|急需/.test(text) ? "紧急" : "普通",
    benefit: "",
    expected_date: "",
    mode: "mock",
    missing: ["预期收益", "期望完成日期"],
    notice: "这是模拟智能预填，请核对字段后提交。",
  };
}
