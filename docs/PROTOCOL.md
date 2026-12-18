# 三秒记本地桥接协议（v0.1）

三秒记桌面应用启动时在本地开启一个只读/追加 HTTP 端点；插件通过 `bridge.json` 发现地址和令牌。

## Discovery

默认路径：

- Windows: `%LOCALAPPDATA%\QuickNote\bridge.json`
- 其它环境或测试：`THREE_NOTE_BRIDGE_FILE` 指向 JSON 文件

```json
{
  "port": 17321,
  "token": "random hex token",
  "pid": 12345,
  "startedAt": 1796965249301,
  "url": "http://127.0.0.1:17321"
}
```

- 文件只在应用运行期间存在；退出时删除。
- 端口默认 `17321`，被占用时会自动尝试下一个端口。
- 插件每次调用时重新读取该文件，因此应用重启后无需重启会话工具。

## Authentication

- `GET /health`：不需要 token。
- 其它接口必须带：
  - `Authorization: Bearer <token>`，或
  - `X-Three-Note-Token: <token>`

## Endpoints

### `GET /health`

```http
GET /health HTTP/1.1
Host: 127.0.0.1:17321
```

```json
{ "ok": true, "app": "三秒记", "pid": 12345 }
```

### `POST /notes`

请求：

```http
POST /notes HTTP/1.1
Authorization: Bearer <token>
Content-Type: application/json

{ "body": "明天下午三点评审", "request_id": "optional-id" }
```

- `body` 不能为空；最大 20 万字符（由应用限制）。
- `request_id` 可选，应用在 5 分钟内对同一 id 去重。
- 成功返回 `201`：

```json
{
  "ok": true,
  "note": {
    "id": "uuid",
    "title": "明天下午三点评审",
    "created_at": 1796965249301,
    "updated_at": 1796965249301
  }
}
```

### `GET /notes?query=&limit=`

- `query` 支持中文子串；为空时返回最近的笔记。
- `limit` 1–100，默认 20。
- 返回：

```json
{
  "ok": true,
  "notes": [
    { "id": "uuid", "title": "…", "preview": "…", "updated_at": 0 }
  ]
}
```

## Errors

```json
{ "ok": false, "error": "unauthorized" }
```

常见状态：`400` 参数错误、`401` token 错误、`404` 未知路径。

## Scope

协议只开放追加与搜索，不提供更新、删除、导出。内容存储在本机三秒记 SQLite 中；插件不保存正文。
