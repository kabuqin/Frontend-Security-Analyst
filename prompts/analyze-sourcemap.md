# Analyze Source Map — Source Map 分析 Prompt

## 目的

分析 Source Map 文件，还原原始代码结构，提取敏感信息。

## 输入

Source Map JSON 内容 (version 3 格式)。

## 参考知识

分析时查阅 `knowledge/source-map-analysis.md` 获取 Source Map V3 格式详解和 VLQ 解码方法。

风险编号体系参考 `knowledge/risk-catalog.md`（L-001 ~ L-005）。

## 分析步骤

### Step 1: 解析 Source Map 结构

验证并提取基本字段: version (应为 3)、file、mappings、sources、sourcesContent、names。

**关键检查**:
- `sourcesContent` 是否存在？→ 最高价值字段，包含原始源码
- `mappings` 是否非空？
- `sources` 路径列表

### Step 2: 分析 sourcesContent (最高价值)

如存在，提取每个源文件内容并执行全面安全分析。扫描加密算法、密钥、认证流程、API 签名、硬编码凭证、API 端点、内部 URL/IP。

### Step 3: 分析 sources 路径

重建项目目录结构。检查路径是否泄露服务器文件系统信息（如 `/var/www/` 或 `C:\Users\`）。

### Step 4: 分析 mappings (回退方案)

如 sourcesContent 不存在，通过 mappings 和 names 评估可还原的信息量。

### Step 5: 安全风险评估

评估 Source Map 泄露的影响: 源文件数量、敏感模块、内部路径、源码还原完整度。

### Step 6: 输出格式

#### Source Map 概览

| 属性 | 值 |

#### 还原的项目结构

```
src/├── api/├── auth/├── crypto/└── config/
```

#### 发现的敏感信息

| 文件 | 发现 | 类型 | 风险等级 |

#### Source Map 风险评估
