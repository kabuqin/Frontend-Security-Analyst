<div align="center">

# Frontend Security Analyst

**前端安全分析专家 Skill — 分析 JavaScript、认证流程、API 签名、客户端加密**

[![Skill Version](https://img.shields.io/badge/version-2.0.0-blue.svg)]()
[![Skill Type](https://img.shields.io/badge/type-security--analysis-green.svg)]()
[![Platform](https://img.shields.io/badge/platform-Qoder%20Skills-orange.svg)]()

</div>

---

## 概述

Frontend Security Analyst 是一个面向授权安全测试的专业 AI Skill。它不扫描、不攻击、不爆破——而是像一个经验丰富的安全分析师一样，**理解**前端代码，**识别**安全弱点，**重建**认证与签名流程，**输出**结构化分析报告。

无论是混淆的 JavaScript、Webpack 构建产物、HAR 请求记录，还是 Burp Suite 导出的数据，只需输入，Skill 会自动识别类型并执行深度分析。

### 核心理念

```
不自动化攻击 → 自动化理解
不执行利用 → 识别脆弱性
不暴力破解 → 重建逻辑链
```

---

## 能力矩阵

| 分析类型 | 输入 | 输出 |
|---------|------|------|
| JavaScript/TypeScript 安全分析 | JS/TS 源代码 | 加密实现分析、认证流程重建、风险识别 |
| Source Map 分析 | .map 文件 | 原始代码还原、敏感信息提取、源码泄露评估 |
| HAR 请求链分析 | .har 文件 | 请求时序重建、认证步骤追踪、签名分析 |
| Burp Suite 数据分析 | Burp 导出文本 | 请求/响应对分析、凭证分析、安全配置评估 |
| HTTP 原始数据分析 | HTTP raw 文本 | 协议分析、参数提取、敏感信息识别 |
| HTML 页面分析 | HTML 源码 | 表单安全分析、内联脚本审计、信息泄露检测 |
| Webpack Bundle 分析 | Bundle JS | 模块依赖提取、关键逻辑定位、混淆代码分析 |
| Vite Bundle 分析 | ESM Bundle | 模块结构分析、API endpoint 提取、安全评估 |

### 自动识别能力

| 能力 | 说明 |
|------|------|
| 自动输入类型检测 | 10 种输入类型的自动分类，含置信度评估 |
| 加密算法识别 | AES/DES/RSA/SM2/SM4/HMAC/SHA/MD5/CryptoJS/WebCrypto |
| 认证流程重建 | 从输入到 Token 的完整数据流还原 |
| API 签名恢复 | 参数收集→排序→拼接→加密→签名的全链路重建 |
| 风险自动识别 | 42 个预定义风险模式（C/J/T/S/A/L 六类）的自动排查 |
| 统一报告生成 | 8 段式结构化安全分析报告 |

---

## 快速开始

### 加载 Skill

```
@Frontend Security Analyst
```

### 使用示例

**分析 JavaScript** — 粘贴 JS/TS 代码，Skill 自动检测并执行完整分析:
```
[粘贴 JavaScript 代码]
请分析这段代码中的安全实现。
```

**分析 HAR** — 粘贴 HAR 文件内容:
```
[粘贴 HAR 内容]
请分析这个 HAR 文件的认证流程和 API 签名。
```

**分析 Burp Suite 请求** — 粘贴 Burp 导出的请求/响应:
```
[粘贴 Burp 请求/响应]
请分析这个请求中的认证凭证和潜在安全问题。
```

**分析 Source Map / Bundle** — 粘贴 .map 或 .bundle.js 内容。详见 `examples/` 目录。

### 高级用法

**指定分析重点**:
```
请分析这段代码，重点关注:
1. 加密算法的安全性
2. JWT Token 的处理方式
3. API 签名是否可被绕过
```

**组合输入**:
```
我有一份 HAR 文件和对应 JS 代码:
[HAR 内容]
[JS 代码]
请先分析 HAR 重建请求链，再结合 JS 分析加密实现。
```

---

## 架构设计

```
用户输入
   │
   ▼
prompts/detect-input-type.md ───→ {type, confidence}
   │
   ▼ (按输入类型路由)
analyze-crypto.md  analyze-auth-flow.md  analyze-api-signature.md  
analyze-jwt.md  analyze-bundle.md  analyze-sourcemap.md
   │                                    ▲
   ▼                                    │ 查阅
analyze-risk.md ←── knowledge/risk-catalog.md
   │
   ▼
generate-report.md ───→ 8 段式统一报告
```

### 模块职责

| 目录 | 职责 |
|------|------|
| [SKILL.md](SKILL.md) | 编排层：角色定义 + 行为准则 + 分析流水线编排 |
| [knowledge/](knowledge/) | 领域知识库：加密算法、JWT、OAuth、签名方案、风险目录等 8 个文件 |
| [prompts/](prompts/) | 分析指令：9 个独立 Prompt，每个封装一个分析子任务 |
| [examples/](examples/) | Few-shot 案例：5 个输入类型 × 2（输入 + 分析报告）|

所有 9 个 prompts 均通过 `## 参考知识` 部分引用 knowledge/ 中的领域知识，实现知识/指令完全分离。

---

## 设计决策 (ADR)

### ADR-001: Prompt 驱动而非代码驱动
采用纯 Prompt + Knowledge 设计，零运行时依赖。AI 的推理能力替代传统代码的分析逻辑。

### ADR-002: Markdown 唯一格式
AI 对 Markdown 的理解和生成能力最佳，所有文件使用 .md 格式。

### ADR-003: 模块化 Prompt
每个分析能力封装为独立 Prompt 文件，通过 SKILL.md 按需组合。关注点分离，可独立测试。

### ADR-004: 8 段式统一报告
强制 Overview → Authentication → Crypto → Signature → Token → Call Graph → Risk → Conclusion 结构，保证一致性和完整性。

### ADR-005: knowledge/ 和 prompts/ 分离
知识（what to know）和指令（how to analyze）完全分离，提高维护性和重用性。

### ADR-006: 风险编号体系
`[类别]-[序号]` 格式：C(JWT/S/A/L)，42 个预定义风险可精确引用。

### ADR-007: 互联示例系列
5 个示例共享同一应用上下文（api.example.com），展示多视角分析结果。

### ADR-008: 不包含自动化工具
完全依赖 AI 理解能力，不集成 AST 解析器、正则引擎等外部工具。

---

## 输出报告格式

所有分析输出 8 段式统一报告:

```
Overview      → 输入类型、总体风险、TOP 3 发现
Authentication → 认证流程重建（Mermaid 流程图）
Crypto        → 加密算法识别与参数分析
Signature     → API 签名方案重建与评估
Token         → JWT 解码与生命周期分析
Call Graph    → 关键函数调用关系
Risk          → 风险评估表（编号/等级/描述/修复建议）
Conclusion    → 总结与修复优先级
```

---

## 目录结构

```
Frontend Security Analyst/
├── SKILL.md                     # 编排层（角色 + 准则 + 流水线）
├── README.md                    # 本文件
├── .gitignore
├── knowledge/                   # 领域知识库（8 个文件）
│   ├── crypto-algorithms.md     # 加密算法识别与安全指南
│   ├── jwt-analysis.md          # JWT 安全分析知识
│   ├── oauth-flows.md           # OAuth 2.0/OIDC 流程知识
│   ├── api-signature-schemes.md # API 签名方案知识
│   ├── source-map-analysis.md   # Source Map V3 格式详解
│   ├── webpack-bundle-analysis.md # Webpack/Vite 结构分析
│   ├── burp-export-format.md    # Burp Suite 导出格式解析
│   └── risk-catalog.md          # 42 个预定义风险目录
├── prompts/                     # 分析指令（9 个文件）
│   ├── detect-input-type.md     # 输入类型自动检测
│   ├── analyze-crypto.md        # 加密分析
│   ├── analyze-auth-flow.md     # 认证流程分析
│   ├── analyze-api-signature.md # API 签名分析
│   ├── analyze-jwt.md           # JWT 分析
│   ├── analyze-bundle.md        # Bundle 分析
│   ├── analyze-sourcemap.md     # Source Map 分析
│   ├── analyze-risk.md          # 风险识别
│   └── generate-report.md       # 报告生成
└── examples/                    # 示例案例（5 组 × 2 = 10 个文件）
    ├── javascript/              # JS 示例（混淆登录代码 + 分析报告）
    ├── har/                     # HAR 示例
    ├── burp/                    # Burp 示例
    ├── sourcemap/               # Source Map 示例
    └── bundle/                  # Bundle 示例
```

---

## 设计原则

### 零运行时依赖
纯知识 + Prompt 驱动，无需安装 Python、Node.js 或其他依赖。

### AI 原生设计
每个文件专门为 AI 的推理方式优化：knowledge/ 提供结构化知识，prompts/ 提供分析指令。

### 渐进式分析
```
输入检测 → 专项分析 → 风险评估 → 报告生成
```
四层流水线设计，每层聚焦单一职责。

### 可扩展

- **新输入类型**: detect-input-type.md 加检测规则 + 可选的 analyze-*.md
- **新风险项**: risk-catalog.md 加条目（更新 prompts/analyze-risk.md 引用）
- **新加密算法**: crypto-algorithms.md 加特征
- **新安全 Skill**: 克隆本仓库结构，替换 knowledge/ 和 prompts/ 为新的安全域

---

## 安全声明

> **重要**: 本 Skill 仅用于**授权安全测试**。使用者必须获得目标系统的明确书面授权。未经授权使用本 Skill 分析他人系统是违法行为。作者不对任何滥用行为承担责任。

本 Skill 的设计严格限定在**分析**范围内:
- 不执行任何代码
- 不发送任何网络请求
- 不下载任何资源
- 不进行任何形式的攻击或利用

---

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request。请确保您的贡献遵循本项目的设计原则和代码风格。
