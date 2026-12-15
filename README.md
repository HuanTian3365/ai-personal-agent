<div align="center">

# huanyu-ht-ai-life

![幻雨](resources/banner.jpg)

![Electron](https://img.shields.io/badge/Electron-Desktop-47848F?logo=electron&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white) ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![License](https://img.shields.io/badge/license-MIT-green)

幻雨：一个长期运行的桌面角色应用，关掉再打开还是同一个人。

[English](README.en.md)

</div>

## 关于项目

这是我给自己做的独立桌面软件，启动后就是「她」——幻雨。它不是带插件的聊天客户端，也不靠 prompt 临时扮演；对话图、消息存储和界面都由这个仓库自己实现。现在处在优化阶段，只在已有功能上长。

## 如何开始

需要 Node.js 与 pnpm。装依赖后直接启动：

```bash
pnpm install
pnpm dev
```

首次启动会在 `~/.huanyu-dev/config.json` 生成配置数据。

## 如何使用

启动后在侧栏按「工作区 → 分组 → 对话」管理会话，在对话页输入消息开始对话；生成中再发消息可以排队或插队，点停止中断当前轮。

## 常用命令

| 命令 | 干什么 |
|---|---|
| `pnpm dev` | 开发启动 |
| `pnpm devw` | 开发启动并开远程调试端口 9223 |
| `pnpm typecheck` | 类型检查（node + web 两侧） |
| `pnpm lint` | lint |
| `pnpm build` | 类型检查并构建 |
| `pnpm build:win` | 打 Windows 安装包 |

## 项目来源

这是我给自己搭的软件：想要一个长期存在的角色，而不是一套皮肤加 prompt。骨架从 electron-vite 起步，AI 链路用 LangChain + LangGraph，数据落本地 SQLite。

## 项目授权

MIT License，见 `LICENSE`。

## 赞助作者

觉得有用，可以请我喝杯茶。

<img src="resources/微信.png" width="240" alt="微信收款码">

微信：扫码赞助

<img src="resources/支付宝.jpg" width="240" alt="支付宝收款码">

支付宝：扫码赞助
