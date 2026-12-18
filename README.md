# dsh-memo-bridge

[![test](https://github.com/MagicMOl/dsh-memo-bridge/actions/workflows/test.yml/badge.svg)](https://github.com/MagicMOl/dsh-memo-bridge/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

一个 **DeepSeek Harness (DSH) 插件**：把任意会话连接到本机「三秒记」桌面备忘录。

在任意会话里说「把明天下午三点评审记录到备忘录」，模型调用 `memo_add`，事项立即写入三秒记；三秒记主窗口列表实时刷新。也可以说「备忘录里有没有关于 T10b 的记录？」调用 `memo_search`。

- 仅连接本机 `127.0.0.1`，不联网、不上传。
- 只开放追加笔记与搜索；不提供删除、修改、导出。
- 插件本身不保存笔记；数据在本机三秒记的 SQLite 中。
- 兼容 DSH 的 Host 插件机制，无需修改 DSH 源码。

> 状态：实验性本地工具（0.1.0）。三秒记桌面应用是独立项目，不在本仓库内；本仓库只包含 DSH 插件。

## 工具

| 工具 | 参数 | 说明 |
|---|---|---|
| `memo_add` | `text: string` | 追加一条笔记。包含用户原话中的时间、人物、动作，不要只写摘要。 |
| `memo_search` | `query: string`, `limit?: number` | 搜索本机笔记；返回标题、摘要、id、更新时间。 |

示例：

> 用户：把明天下午三点评审记录到备忘录
>
> 模型调用：`memo_add({ "text": "明天下午三点评审" })`
>
> 返回：`{ "ok": true, "note": { "id": "…", "title": "明天下午三点评审", "created_at": 0, "updated_at": 0 } }`

## 前置条件

1. **三秒记桌面应用**正在本机运行，并已开启本地会话桥接（v0.1+）。
2. 应用会生成：
   - Windows：`%LOCALAPPDATA%\QuickNote\bridge.json`
   - 其他系统/自定义：通过环境变量 `THREE_NOTE_BRIDGE_FILE` 指定。
3. 安装 DSH 已安装并打开对应 profile。

`bridge.json` 由三秒记应用生成，请不要手动提交到 Git（见 `.gitignore`）：

```json
{
  "port": 17321,
  "token": "<random token>",
  "pid": 12345,
  "startedAt": 0,
  "url": "http://127.0.0.1:17321"
}
```

应用退出时会删除该文件。三秒记未运行时，工具会返回可读错误，不会静默丢内容。

## 安装

### 方式 A：DSH 插件管理

1. 克隆本仓库：

   ```bash
   git clone https://github.com/MagicMOl/dsh-memo-bridge.git
   cd dsh-memo-bridge
   ```

2. 在 DSH 的 **Plugins** 页面选择 **Add plugin**，指向克隆后的仓库目录。
3. 确认插件为启用状态；在**新会话**里说「把明天下午三点评审记录到备忘录」。

### 方式 B：通过已有会话的工具安装

已有 DSH 会话可以调用 `plugin_manager`：

```text
plugin_manager install_bundle <本仓库的绝对路径>
```

安装后可在 **Plugins** 看到“三秒记会话桥接”，新会话会获得 `memo_add` / `memo_search`。

> 不同 DSH 版本的本地目录安装入口以当前版本 UI 为准；本插件不要求发布到 npm。

## 工作原理

```
DSH 会话
  └─ memo_add / memo_search（DSH Host plugin）
       └─ 读取 %LOCALAPPDATA%\QuickNote\bridge.json
            └─ HTTP 127.0.0.1:17321（Bearer token）
                 └─ 三秒记主进程 → SQLite → notes:changed → 主窗口实时刷新
```

- 插件通过 `THREE_NOTE_BRIDGE_FILE`（可选）覆盖 `bridge.json` 路径，便于测试或非标准安装。
- DSH 重启或新会话不需要重新配置；只要三秒记在运行，工具即可用。

## 本地桥接协议

三秒记应用提供以下本机 HTTP 接口；插件只使用其中两个：

| 方法 | 路径 | 认证 | 说明 |
|---|---|---|---|
| `GET` | `/health` | 无 | 健康检查 |
| `POST` | `/notes` | `Authorization: Bearer <token>` | `{ body, request_id? }`；追加笔记 |
| `GET` | `/notes?query=&limit=` | `Authorization: Bearer <token>` | 搜索笔记 |

详见 [docs/PROTOCOL.md](docs/PROTOCOL.md)。

## 隐私与安全

- **本地优先**：只访问 `127.0.0.1`，不发起外部网络请求。
- **令牌**：随机 token 存在本机 `bridge.json`；同用户进程可读，只用于本机回环接口，不面向多用户主机做隔离。
- **最小权限**：插件只调用追加/搜索接口，不提供删除、修改、导出。
- **不记录正文**：插件不落盘、不日志正文；笔记存储与备份由三秒记应用负责。
- **出问题**：见 [SECURITY.md](SECURITY.md)。

## 开发与测试

要求 Node.js 22.12+（使用内置 `fetch` 与 `AbortSignal.timeout`）。插件没有运行时 npm 依赖。

```bash
node test/plugin.test.mjs
```

测试覆盖：
- 插件注册 `memo_add` / `memo_search`；
- 通过临时 `bridge.json` 和模拟 HTTP 服务测试写入、搜索、Bearer token；
- 三秒记未运行时的错误提示。

## 兼容性

| 项 | 支持 |
|---|---|
| DSH | Host 插件（bundle + patch），使用 `ctx.tools.register` |
| 三秒记 | 提供本机 bridge 的 v0.1+ 桌面应用 |
| 操作系统 | 应用支持的 Windows；插件本身仅依赖 Node 内置模块 |
| Node.js | >= 22.12 |

## 限制

- 三秒记必须已启动；插件不会自动拉起桌面应用。
- 目前只支持追加与搜索，不支持更新/删除/导出。
- 不是通用备忘录 API：桥接协议由三秒记 v0.1 提供。
- 不做多用户/局域网/远程同步。
- 这是 DSH Host 工具插件，不提供独立的聊天 UI。

## English overview

**dsh-memo-bridge** is a local-first DeepSeek Harness plugin that exposes two tools to every session: `memo_add` and `memo_search`. It talks to the local Sanseji desktop memo over an authenticated loopback HTTP bridge (`127.0.0.1`) using the token from `bridge.json`. Notes are stored only by the desktop app; this plugin never uploads or logs content. It supports append and search only, no delete/update/export.

## License

[MIT](LICENSE) © 2026 MagicMOl
