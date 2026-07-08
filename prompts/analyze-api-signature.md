# Analyze API Signature — API 签名分析 Prompt

## 目的

分析前端 API 签名方案的参数生成、排序、拼接、签名和验证全过程。

## 输入

检测后的输入类型和分析范围内的相关内容。

## 参考知识

分析时查阅 `knowledge/api-signature-schemes.md` 获取 5 种常见签名方案的特征和重建方法。

风险编号体系参考 `knowledge/risk-catalog.md`（S-001 ~ S-005）。

## 分析步骤

### Step 1: 定位签名相关代码

在代码中搜索签名相关关键词:

**参数名**: sign / signature / timestamp / ts / nonce / appKey / appId / secret / appSecret / accessKey

**函数名**: sign / generateSign / makeSign / getSignature / buildSignature / getNonce

**API 调用**: .sort() / .join() / MD5 / SHA / Hmac / encodeURIComponent

### Step 2: 重建签名生成流程

按 7 步重建: 参数收集 → 预处理 → 排序 → 拼接 → 哈希计算 → 格式化 → 附加到请求

具体重建方法参考 `knowledge/api-signature-schemes.md`。

### Step 3: 识别签名参数表

列出签名参数表，包含: 参数名、来源、是否参与签名、是否必选、说明。

### Step 4: 安全评估

对照 `knowledge/risk-catalog.md` 中的 SIGN 类（S-001 ~ S-005）逐项排查。重点评估:

- **密钥安全**: 是否硬编码？来源是否安全？
- **重放防护**: 是否包含 timestamp + nonce？时间戳窗口是否合理？
- **参数覆盖**: 所有关键参数是否参与签名？body/headers 是否覆盖？
- **算法强度**: 是否为 MD5？是否为 HMAC-SHA256 或 RSA/SM2？
- **服务端验证**: 签名是否确实由服务端验证？验证失败时是否信息泄露？

### Step 5: 输出格式

#### 签名方案概述

描述签名方案类型和总体安全评估。

#### 签名参数表

以表格列出所有参数。

#### 签名流程图

Mermaid 流程图展示签名过程。

#### 安全评估

列出每个签名相关的安全风险，引用 risk-catalog.md 的风险编号。
