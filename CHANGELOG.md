# CHANGELOG

> 界面埋点契约（`data-action` / `data-role` / `data-mode` / `data-hy-*`）的破坏性变更记录。
> 规则见 `docs/02-规范/07.界面埋点规范.md` §6.3：改名 / 删除 / 改键名都要记这里，并通知 MCP 侧。

## 2026-12-11

### 改名（破坏性）

| 旧 | 新 | 原因 |
|---|---|---|
| `composer-primary` | `composer-submit` | `primary` 是形容词，违反 §3.1 规则 2；`modes` 仍是 `send` / `queue` / `stop` |

### `data-*` 键名统一加 `hy-` 前缀（破坏性）

| 旧 | 新 |
|---|---|
| `data-conversation-id` | `data-hy-conversation-id` |
| `data-group-id` | `data-hy-group-id` |
| `data-workspace-id` | `data-hy-workspace-id` |
| `data-draft-id` | `data-hy-draft-id` |
| `data-queue-id` | `data-hy-queue-id` |
| `data-turn-id` | `data-hy-turn-id` |
| `data-sort-mode` | `data-hy-sort-mode` |
| `data-archive-filter` | `data-hy-archive-filter` |
| `data-tab` | `data-hy-tab` |
| `data-model` | `data-hy-model` |
| `data-effort` | `data-hy-effort` |

### 删 `data-mode`（破坏性）

| 元素 | 旧 | 新 |
|---|---|---|
| `conversation-archive` | `data-mode="archive" / "unarchive"` | `data-hy-archived="true" / "false"` |
| `conversation-pin` | `data-mode="pin" / "unpin"` | `data-hy-pinned="true" / "false"` |

### 埋点位置变更（行为修复）

| 元素 | 旧 | 新 |
|---|---|---|
| `conversation-open` | 挂在会话行 `li`（被 dnd-kit listeners 挡住，点不动） | 挂到行内 `a`（真正接收点击的元素） |

### 新增

- 可交互元素补 `aria-label`：会话行 `a`、`textarea`、`group-create`、`queue-item-save`、`queue-item-cancel`、`composer-submit`。
