# API 概览

接口前缀 `/api`。除 health、demo/users、auth/login 外都需要 session Cookie。POST / PATCH 须带 `X-Requested-With: CollaborationCenter`；JSON 请求使用 `Content-Type: application/json`。写请求的 `version` 来自上次读取记录，冲突返回 409。

## 身份与共用服务

| 方法 | 路径           | 用途                                  |
| ---- | -------------- | ------------------------------------- |
| GET  | /health        | 版本与运行模式                        |
| GET  | /demo/users    | 演示账号                              |
| POST | /auth/login    | `{user_id}`，仅模拟登录               |
| POST | /auth/logout   | 删除当前会话                          |
| GET  | /me            | 当前身份                              |
| GET  | /users         | 模拟员工目录                          |
| GET  | /connectors    | 模拟适配器目录                        |
| GET  | /notifications | 当前用户模拟通知                      |
| POST | /ai/prefill    | `{text}` → 可编辑需求字段与 mock 标识 |

## 小凌通

- `GET /requests`、`POST /requests`：授权列表、创建草稿。
- `GET /requests/:id`：详情及 events。
- `PATCH /requests/:id`：`{version,title,description,category,priority,expected_date,benefit}`。
- `POST /requests/:id/actions`：`{version,action,comment}`。

动作：submit、withdraw、approve、reject、start、complete。拒绝审批与完成处理必须填写 comment。提交要求标题至少 4 字、描述至少 10 字。审批人由用户 manager_id 决定，不接受客户端覆盖。

## SOP

- `GET /sops`、`POST /sops`：可见列表、创建 `{title,markdown}`。
- `GET /sops/:id`：工作稿或授权发布内容、历史版本摘要与流转事件。
- `PATCH /sops/:id`：`{version,title,markdown}`，保存为工作稿。
- `POST /sops/:id/actions`：`{version,action,comment}`。
- `GET /sops/:id/versions/:revision`：只读发布快照。

动作：submit、withdraw、approve、reject、publish、sync。sync 为运营角色模拟操作，只作用于最新已发布版本。工作稿 version 为并发控制计数，published_version / revision 为发布序号，两者含义不同。

## 通用表单

- `GET /templates`：已发布模板，运营还可见草稿。
- `POST /templates`、`PATCH /templates/:id`：`{title,description,fields,version?}`。
- `POST /templates/:id/publish`：`{version}`。
- `GET /templates/:id/export`：xlsx 字段定义。
- `POST /templates/import`：原始 xlsx 文件，Content-Type 为 `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`，最大 2MB；返回解析字段供确认，不直接保存。
- `GET /forms`、`POST /forms`：授权列表、创建 `{template_id,owner_id?}`，非运营只能为自己发起。
- `GET /forms/:id`：填写数据、模板快照、流转历史。
- `PATCH /forms/:id`：`{version,data:{字段标识:字符串值}}`，只接受当前角色字段。
- `POST /forms/:id/actions`：`{version,action,comment}`，动作 submit / advance / reject。
- `GET /forms/:id/export`：xlsx 填写内容和流转记录。

字段定义：`{id,label,type,role,span,required,options}`。类型为 text / textarea / date / number / select，角色 employee / leader / operator，span 为 1（半行）或 2（整行）。字段标识必须唯一，以英文字母开头，最多 60 字段。

Excel “字段定义”工作表七列：字段标识、字段名称、类型、填写角色、必填（是/否）、列宽（1/2）、选项（`|` 分隔）。拒绝公式、超链接、富文本单元格。

## 错误格式

`{"error":"可读错误说明"}`。400 输入校验失败、401 未登录、403 无操作权限、404 不存在或无权访问、409 状态 / 版本冲突、413 超出请求大小、500 未预期错误。
