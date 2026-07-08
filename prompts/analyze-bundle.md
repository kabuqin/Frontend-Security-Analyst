# Analyze Bundle — Bundle 分析 Prompt

## 目的

分析 Webpack/Vite 构建产物的模块结构、依赖关系和安全相关代码。

## 输入

检测后的 Bundle 内容 (Webpack / Vite / ESM 格式)。

## 参考知识

分析时查阅 `knowledge/webpack-bundle-analysis.md` 获取 Webpack/Vite 结构特征和混淆模式。

风险编号体系参考 `knowledge/risk-catalog.md`（L-001 ~ L-005）。

## 分析步骤

### Step 1: 确定构建类型

| 特征 | 构建工具 |
|------|---------|
| `__webpack_require__` + IIFE | Webpack |
| `webpackJsonp` / `webpackChunk` | Webpack (异步) |
| ES module `import`/`export` 无 `__webpack_require__` | Vite / Rollup |
| `define` + `require` (非 `__webpack_require__`) | AMD |

### Step 2: 提取模块结构

记录模块总数、入口模块、每个模块的 ID 和依赖关系。

### Step 3: 重建模块依赖图

提取依赖关系并输出依赖图。

### Step 4: 扫描敏感内容

在 bundle 中搜索:

- **API 端点**: `https?://`、`/api/`、`/v[0-9]/`
- **密钥和凭证**: 硬编码密钥 / Base64 密钥 / `-----BEGIN` 私钥
- **加密与认证**: CryptoJS / WebCrypto / login / auth / token / sign / signature
- **敏感字符串**: LTAI / AKIA / sk_live / 内网 IP / debug 端点

### Step 5: 标记高危模块

在依赖图中标记: [Crypto] [Auth] [Sign] [Token] [Key] [API] [Config]

### Step 6: 输出格式

#### Bundle 概览

| 属性 | 值 |

#### 模块依赖图

```
Entry → module N [标记] → ...
```

#### 敏感内容发现

| 模块 ID | 标记 | 发现 | 风险等级 |

#### Bundle 安全评估
