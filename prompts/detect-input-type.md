# Detect Input Type — 输入类型自动检测 Prompt

## 目的

在开始分析之前，自动判断用户输入的原始数据类型。这是分析引擎的入口。

## 输入

用户提供的原始内容（字符串）。

## 输出

输出以下 JSON 格式的检测结果:

```json
{
    "type": "JAVASCRIPT | HAR | SOURCEMAP | BURP | HTTP | HTML | BUNDLE | BUNDLE_VITE | WASM | UNKNOWN",
    "confidence": "HIGH | MEDIUM | LOW",
    "reasoning": "简要说明判定依据",
    "suggested_analysis": "建议执行的分析流程名称"
}
```

## 检测逻辑

按以下优先级依次检查，一旦匹配即返回结果:

### 检查 1: 是否为有效的 JSON

如果输入可被解析为 JSON，则进一步检查:

**HAR**: 包含 `"log"` > `"entries"` > `"request"` > `"method"` + `"url"`
**Source Map**: `"version"` = 3 + `"mappings"` + `"sources"`

如果匹配 HAR 或 Source Map，直接返回对应类型。否则继续检查其他规则。

### 检查 2: JavaScript / TypeScript

检查以下语法特征（至少匹配 3 条）:

- function 声明 (function name() {...}) 或箭头函数 (const fn = () => {...})
- 变量声明 (const / let / var)
- 模块语句 (import / export / require)
- class 关键字和 constructor
- 模板字符串 (`...`)
- try/catch/finally
- 操作符 (===, !==, =>)
- 不包含 HTML 结构标签

排除: 整体是有效 JSON 或包含 HTML 文档声明。

### 检查 3: Burp Suite 请求

检查是否以 HTTP 方法开头:

```
^(GET|POST|PUT|DELETE|PATCH|OPTIONS|HEAD|CONNECT|TRACE)\s+/
```

且包含 HTTP 请求头 (Host: / Cookie: / Authorization: / Content-Type: 等)。

### 检查 4: 原始 HTTP 请求/响应

检查是否包含 HTTP 协议标记:

- "HTTP/1.1" 或 "HTTP/2" 或 "HTTP/3"
- 标准 HTTP 头格式 (Key: Value)

### 检查 5: HTML

检查是否包含:

- <!DOCTYPE html> 或 <html
- <script> 标签
- <form> 标签
- <input type="password">

### 检查 6: Webpack Bundle

检查是否包含:

- __webpack_require__
- webpackJsonp 或 webpackChunk
- 模块定义模式: function(module, exports, __webpack_require__)

### 检查 7: Vite Bundle / ESM Bundle

检查是否包含:

- ES module import/export
- import.meta.url
- 不包含 __webpack_require__

### 检查 8: WebAssembly

检查是否以 Wasm 魔数开头，或包含 WebAssembly 实例化代码。

### 检查 9: 未知类型

如以上均不匹配，返回 UNKNOWN 类型，并向用户请求明确说明。

## 置信度定义

- **HIGH**: 匹配 3+ 强特征，类型判定几乎确定
- **MEDIUM**: 匹配 1-2 强特征或多项间接特征
- **LOW**: 仅匹配弱特征，需要用户确认
