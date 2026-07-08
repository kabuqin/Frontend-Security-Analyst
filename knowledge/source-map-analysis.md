# Source Map Analysis — Source Map 分析知识

> Source Map (V3 规范) 的结构解析、分析方法和安全风险评估参考。

---

## 1. Source Map 概述

Source Map 是一种将压缩/转换后的代码映射回原始源代码的数据格式。在前端安全分析中，Source Map 是**逆向分析的重要入口**。

### 1.1 为什么 Source Map 对安全分析重要

- **源码还原**: 直接映射回原始的 JS/TS 源代码
- **敏感信息**: 生产环境部署 Source Map 可导致 API Key、密钥等泄露
- **逻辑理解**: 还原混淆/压缩前的代码逻辑
- **文件结构**: 暴露项目的完整文件层次和模块划分

### 1.2 安全场景

| 场景 | 风险等级 | 说明 |
|------|---------|------|
| 生产环境部署了 .map 文件 | HIGH | 攻击者可直接下载源码 |
| sourcesContent 包含完整源码 | CRITICAL | 无需额外步骤直接获取源码 |
| sourceMappingURL 注释未移除 | HIGH | 暴露 .map 文件位置 |
| 文件中包含内网路径或内部域名 | HIGH | 敏感内部信息泄露 |

---

## 2. Source Map V3 规范

### 2.1 顶层结构

```json
{
    "version": 3,
    "file": "app.min.js",
    "mappings": "AAAA,SAASA,GAAG,CAACC,CAAD,CAAM,CAChB,OAAOC,GAAG,CAACD,CAAD,CAAV,CACD",
    "sources": [
        "webpack:///src/index.js",
        "webpack:///src/utils.js"
    ],
    "sourcesContent": [
        "// index.js 的原始源代码...",
        "// utils.js 的原始源代码..."
    ],
    "names": [
        "hello", "name", "console", "log"
    ],
    "sourceRoot": "",
    "ignoreList": []
}
```

### 2.2 字段说明

| 字段 | 必选 | 说明 | 安全分析价值 |
|------|------|------|------------|
| `version` | 是 | Source Map 规范版本 (当前为 3) | 验证格式 |
| `file` | 否 | 生成的输出文件名 | 识别目标文件 |
| `mappings` | 是 | VLQ 编码的映射数据 | 还原代码位置关系 |
| `sources` | 是 | 原始源文件路径列表 | **暴露项目结构** |
| `sourcesContent` | 否 | 每个 source 的完整原始内容 | **最高价值 — 直接获取源码** |
| `names` | 否 | 标识符名称列表 | 还原变量/函数名 |
| `sourceRoot` | 否 | 源文件根路径前缀 | 暴露项目部署路径 |
| `ignoreList` | 否 | 可忽略的 source 索引列表 | 排除第三方库 |

### 2.3 sources 路径类型

| 路径类型 | 示例 | 说明 |
|----------|------|------|
| Webpack 协议 | `webpack:///src/app.js` | Webpack 构建产物 |
| 相对路径 | `../../src/components/Login.jsx` | 相对于 .map 文件 |
| 绝对路径 | `/var/www/app/src/main.js` | 绝对文件系统路径（**信息泄露**）|
| URL | `https://cdn.example.com/lib.js` | 外部 CDN 引用 |

---

## 3. Mappings 编码

### 3.1 VLQ (Variable-Length Quantity) 编码

mappings 字段使用 Base64-VLQ 编码，将位置映射压缩为紧凑字符串。

#### 编码结构

mappings 由**分号**和**逗号**分隔:

```
;     → 分隔行 (每个分号对应生成的下一行)
,     → 分隔同一行内的多个映射段
```

每个映射段包含 1-5 个字段:

| 字段位置 | 名称 | 说明 |
|---------|------|------|
| 1 | 列偏移 (column) | 生成的列偏移 |
| 2 | 源索引 (source index) | sources 数组的索引 |
| 3 | 源行 (source line) | 原始代码的行号 |
| 4 | 源列 (source column) | 原始代码的列号 |
| 5 | 名称索引 (name index) | names 数组的索引 (可选) |

#### VLQ 编码示例

```
Base64 字符: A  A  A  A   A   A   B   B   B   B   C   C   C   C
值:          0  0  0  0   0   0   1   1   1   1   2   2   2   2
连续值:      0  0  0  0   0   0   1   1   1   1...   (实际是变长编码)
```

### 3.2 解析 mappings 的方法

```javascript
// 简化 VLQ 解码逻辑
function decodeVLQ(base64Str) {
    const values = []
    let i = 0

    while (i < base64Str.length) {
        let value = 0
        let shift = 0
        let cont = false

        do {
            const char = base64Str[i++]
            const digit = BASE64.indexOf(char)
            cont = !!(digit & 32)  // 第 6 位表示是否连续
            value += (digit & 31) << shift
            shift += 5
        } while (cont)

        // VLQ 是带符号的，最低位表示正负
        const sign = value & 1
        value >>= 1
        values.push(sign ? -value : value)
    }

    return values
}
```

### 3.3 实际应用

由于 mappings 解析复杂，在安全分析中应**优先关注 sourcesContent**。仅在 sourcesContent 不存在或需要精确定位时才解析 mappings。

---

## 4. 安全分析方法

### 4.1 优先检查 sourcesContent

如果 Source Map 包含 `sourcesContent` 字段，**这是最高价值的信息**。直接提取并分析所有原始源码。

```javascript
// 伪代码 — 分析 sourcesContent
const sourceMap = JSON.parse(sourceMapContent)

// 检查是否存在 sourcesContent
if (sourceMap.sourcesContent) {
    for (let i = 0; i < sourceMap.sources.length; i++) {
        const fileName = sourceMap.sources[i]
        const fileContent = sourceMap.sourcesContent[i]

        if (fileContent) {
            // 分析该文件中的安全敏感信息
            analyzeSourceFile(fileName, fileContent)
        }
    }
}
```

### 4.2 敏感信息扫描

在还原的源码中扫描以下内容:

**认证相关**:
- `Authorization`, `Bearer`, `Basic`
- `JWT`, `jwt`, `token`, `accessToken`, `refreshToken`
- `login`, `signin`, `authenticate`, `oauth`
- `password`, `passwd`, `credential`

**密钥相关**:
- `apiKey`, `api_key`, `API_KEY`
- `secret`, `appSecret`, `privateKey`, `private_key`
- `-----BEGIN`, `-----BEGIN RSA PRIVATE KEY-----`
- `AKID` (腾讯云), `LTAI` (阿里云 AccessKey), `SK` (SecretKey)

**端点相关**:
- `https://api.`, `https://*.com/api`
- `http://` + 内网 IP (`192.168.`, `10.`, `172.`)
- `localhost`, `127.0.0.1`
- `/api/`, `/v1/`, `/graphql`

**调试相关**:
- `console.log`, `debugger`, `debug`
- `TODO`, `FIXME`, `HACK`, `XXX`
- `test`, `mock`, `fake`, `sandbox`

### 4.3 文件结构重建

从 sources 数组重建项目文件结构:

```
webpack:///src/
├── index.js
├── App.jsx
├── api/
│   ├── client.js
│   ├── auth.js
│   └── endpoints.js
├── components/
│   ├── Login.jsx
│   ├── Dashboard.jsx
│   └── Payment.jsx
├── utils/
│   ├── crypto.js
│   ├── signature.js
│   └── token.js
└── config/
    ├── api-config.js
    └── constants.js
```

### 4.4 判断 sources 类型

| sources 路径特征 | 含义 | 安全关注 |
|-----------------|------|---------|
| `webpack:///` | Webpack 构建 | 常见的构建产物 |
| 相对路径 `../../` | 源文件所在目录 | 暴露文件系统结构 |
| 绝对路径 `/var/www/` | 服务器文件系统路径 | **内部路径泄露** |
| `http://` / `https://` | 远程源文件 | 外部资源依赖 |

---

## 5. Source Map 泄露检测

### 5.1 发现方式

在 JavaScript 文件中搜索:
```javascript
//# sourceMappingURL=app.min.js.map
//@ sourceMappingURL=app.min.js.map
/*# sourceMappingURL=app.min.js.map */
```

在 HTTP 响应头中:
```
X-SourceMap: /js/app.min.js.map
```

### 5.2 URL 模式

常见的 Source Map 命名规则:
```
app.js.map          → app.js 的 Source Map
app.min.js.map      → app.min.js 的 Source Map
app.[hash].js.map   → 带哈希的 Source Map
chunk-[id].js.map   → Webpack chunk 的 Source Map
```

### 5.3 风险评估

| 条件 | 风险等级 |
|------|---------|
| .map 文件可公开访问 + 包含 sourcesContent | CRITICAL |
| .map 文件可公开访问 + 无 sourcesContent | HIGH |
| sourceMappingURL 注释存在但 .map 文件 404 | INFO |
| 仅 production 环境可访问 .map | MEDIUM |
| .map 文件受访问控制保护 | LOW |

---

## 6. 工具参考

| 工具 | 用途 | URL |
|------|------|-----|
| Source Map Visualizer | 可视化 maps 内容 | https://evanw.github.io/source-map-visualization/ |
| Mozilla source-map | 解析和生成 Source Map | npm: source-map |
| source-map-visualize | CLI visualizer | npm: source-map-visualize |

---

## 7. 检查清单

### 发现阶段
- [ ] 在 JS 文件中发现 `sourceMappingURL` 注释
- [ ] 直接访问 .map 文件 URL 的响应状态
- [ ] 检查响应头中的 `X-SourceMap` 字段
- [ ] 尝试常见的 Source Map 文件名模式

### 分析阶段
- [ ] 检查 `sourcesContent` 是否存在
- [ ] 提取所有 `sources` 路径 — 分析项目结构
- [ ] 扫描敏感信息 (密钥、Token、API endpoint)
- [ ] 分析认证相关源码模块
- [ ] 分析加密实现相关源码模块
- [ ] 检查 `sourceRoot` 是否暴露内部路径

### 评估阶段
- [ ] 评估 Source Map 泄露的影响范围
- [ ] 列出所有暴露的敏感信息
- [ ] 建议修复措施:
  - 生产环境移除 .map 文件
  - 访问控制保护 .map 文件
  - 在 JS 文件中移除 `sourceMappingURL` 注释
