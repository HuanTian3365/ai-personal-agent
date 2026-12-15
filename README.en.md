<div align="center">

# huanyu-ht-ai-life

![HuanYu](resources/banner.jpg)

![Electron](https://img.shields.io/badge/Electron-Desktop-47848F?logo=electron&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white) ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![License](https://img.shields.io/badge/license-MIT-green)

HuanYu: a long-running desktop character app that is still the same person when closed and reopened.

[中文](README.md)

</div>

## About

A standalone desktop app I built for myself that opens directly onto "her" — HuanYu. It is not a chat client with plugins, nor a prompt pretending to be someone; the conversation graph, message storage, and UI are all implemented in this repository. It is currently in a polish phase, growing only on top of existing features.

## Getting Started

Requires Node.js and pnpm. Install dependencies and start:

```bash
pnpm install
pnpm dev
```

On first launch it generates config data at `~/.huanyu-dev/config.json`.

## Usage

After launch, manage conversations in the sidebar as workspace → group → conversation, and type in the chat page to start talking; sending while a reply is generating queues or inserts the message, and Stop interrupts the current turn.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Start in development |
| `pnpm devw` | Start in development with remote debugging port 9223 |
| `pnpm typecheck` | Type check (node + web) |
| `pnpm lint` | Lint |
| `pnpm build` | Type check and build |
| `pnpm build:win` | Build Windows installer |

## Origin

I built this for myself: I wanted a long-running character rather than a skin plus a prompt. Started from the electron-vite scaffold; the AI chain uses LangChain + LangGraph, and data lives in local SQLite.

## Licence

MIT License, see `LICENSE`.

## Sponsor

If this helped, you can buy me a coffee.

<img src="resources/微信.png" width="240" alt="WeChat payment code">

WeChat: scan to support

<img src="resources/支付宝.jpg" width="240" alt="Alipay payment code">

Alipay: scan to support
