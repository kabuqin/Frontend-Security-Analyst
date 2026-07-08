# Webpack Bundle Analysis — Webpack/Vite Bundle 分析知识

> 前端构建产物 (Bundle) 的结构分析与安全评估参考。

---

## 1. Webpack Bundle 结构

### 1.1 基本结构

Webpack 打包产物是一个**立即执行函数表达式 (IIFE)**，包含运行时和模块字典。

```javascript
/******/ (function(modules) {  // webpackBootstrap
/******/  // 模块缓存
/******/  var installedModules = {};
/******/
/******/  // 模块加载函数
/******/  function __webpack_require__(moduleId) {
/******/      // ...
/******/  }
/******/
/******/  // 入口模块
/******/  return __webpack_require__(__webpack_require__.s = 0);
/******/ })
/******/ ({
/******/   // 模块字典 (Modules Map)
/******/   0: function(module, __webpack_exports__, __webpack_require__) {
/******/       // 模块 0 的代码
/******/   },
/******/   1: function(module, __webpack_exports__, __webpack_require__) {
/******/       // 模块 1 的代码
/******/   },
/******/   // ...
/******/ });
```

### 1.2 关键标识符

| 标识符 | 说明 | 检测用途 |
|--------|------|---------|
| `__webpack_require__` | 模块加载核心函数 | 识别 Webpack bundle |
| `__webpack_require__.s` | 入口模块 ID | 定位入口 |
| `__webpack_require__.c` | 模块缓存 | 分析已加载模块 |
| `__webpack_require__.m` | 模块数组 | 枚举所有模块 |
| `__webpack_require__.d` | 定义 getter | esm 导出特性 |
| `__webpack_require__.o` | hasOwnProperty | 属性检查 |
| `__webpack_require__.r` | 标记 esm 模块 | ESM 模块识别 |
| `__webpack_require__.n` | 兼容处理 | CommonJS 互操作 |
| `webpackJsonp` / `webpackChunk` | 异步 chunk 加载 | 识别异步模块 |
| `window.webpackJsonp` | 全局 JSONP 数组 | 旧版 Webpack（< v4）|

### 1.3 模块定义模式

**CommonJS 模块**:
```javascript
// 模块 ID: 值对
{
    0: function(module, exports, __webpack_require__) {
        const utils = __webpack_require__(1)
        module.exports = { /* ... */ }
    }
}
```

**ESM 模块** (Webpack):
```javascript
{
    0: function(module, __webpack_exports__, __webpack_require__) {
        "use strict"
        __webpack_require__.r(__webpack_exports__)
        __webpack_require__.d(__webpack_exports__, "default", function() {
            return _Login__WEBPACK_IMPORTED_MODULE_0__
        })
        const _Login__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(1)
    }
}
```

**JSON 模块**:
```javascript
{
    5: function(module, exports) {
        module.exports = JSON.parse('{"apiUrl":"https://..."}')
    }
}
```

---

## 2. 分析工具与方法

### 2.1 模块提取

将 Webpack bundle 格式化，提取模块 ID 到模块内容的映射:

```javascript
// 1. 找到模块字典（大括号对象）
// 2. 提取每个模块: [模块ID] = function(...) { ... }

// 提取关键信息:
// - 模块 ID (数字或字符串)
// - 模块中的字符串字面量
// - 模块中的函数调用
// - 模块依赖关系 (通过 __webpack_require__)
```

### 2.2 依赖图重建

从模块中提取所有 `__webpack_require__(id)` 调用，构建依赖图:

```javascript
// 模块 0 依赖模块 1, 2
// 模块 1 依赖模块 3
// 模块 2 无依赖
// 模块 3 依赖模块 4

// 依赖图:
// 0 → 1 → 3 → 4
// 0 → 2
```

**方法**: 扫描每个模块函数体中的 `__webpack_require__` 调用，提取参数 ID。

### 2.3 敏感字符串搜索

在 bundle 中搜索以下模式:

```javascript
// 字符串搜索模式
/https?:\/\/[^"'\s]+/g      // URL 模式
/[A-Za-z0-9+/]{40,}={0,2}/g  // Base64 模式
/-----BEGIN\s/               // 密钥模式
/sk_live_|sk_test_/g         // Stripe 密钥
/AKIA[0-9A-Z]{16}/g          // AWS Access Key
/LTAI[a-zA-Z0-9]{12,}/g      // 阿里云 AccessKey
```

---

## 3. 常见混淆模式

### 3.1 字符串混淆

```javascript
// 混淆前
const key = 'mySecretKey123'

// 混淆后
var _0x1234 = ['6d795365637265744b6579313233']  // hex 编码
var key = atob(_0x1234[0])  // 解码后得到 'mySecretKey123'

// 或使用数组存储字符串
var _0xabcd = ['bXlTZWNyZXRLZXkxMjM=', 'bW9yZVNlY3JldA==']
function _0x5c6e(_0x1234) {
    return atob(_0xabcd[_0x1234 - 1])
}
```

**识别特征**:
- 数字替换函数: `function(_0x..., _0x...)`
- 大量 `_0x` 前缀的变量名
- `atob` / `btoa` / `Buffer.from` 解码调用
- 字符串数组 + 索引访问模式

### 3.2 控制流平坦化

```javascript
// 原始代码
if (user.role === 'admin') {
    grantAccess()
} else {
    denyAccess()
}

// 平坦化后
var _0xflow = [4, 2, 1, 3]
while (true) {
    switch (_0xflow.shift()) {
        case 1:
            if (user.role === 'admin') _0xflow.push(3)
            else _0xflow.push(2)
            break
        case 2:
            denyAccess()
            continue
        case 3:
            grantAccess()
            continue
        case 4:
            break
    }
    break
}
```

**识别特征**:
- `while (true)` + `switch` 结构
- `_0x` 前缀的控制流变量
- `push`, `shift` 操作控制流
- 大量看似无意义的分支

### 3.3 死代码注入

```javascript
// 原始代码
const result = a + b

// 注入后
const _0xdead1 = someComplexFunction(1, 2, 3)
const _0xdead2 = anotherFunction('useless', 'data')
const _0xdead3 = _0xdead1 * _0xdead2 / 3.14
const result = a + b  // 真正有用的代码
```

**识别特征**:
- 大量变量声明但后续未引用
- 函数调用的返回值未被使用
- 可安全删除的代码块

### 3.4 动态属性访问

```javascript
// 原始代码
fetch('/api/data')

// 混淆后
const _0xobj = { '0x1': 'fetch', '0x2': '/api/data' }
window[_0xobj['0x1']](_0xobj['0x2'])
```

---

## 4. Vite Bundle 结构

Vite 使用 Rollup 作为构建引擎，输出 ESM 格式的 bundle。

```javascript
// Vite 产物的典型结构
// 主 chunk (ES module)
import { defineComponent } from '/assets/vendor.abc123.js'

const __vite__mapDeps = (i, m = __vite__mapDeps, d = (m.f || (m.f = ['/assets/Login.xyz789.js']))) => i.map(n => d[n])

// 使用动态导入加载 chunk
const LoginPage = () => import('./Login.jsx')
```

### Vite 与 Webpack 的区别

| 特征 | Webpack | Vite |
|------|---------|------|
| 模块格式 | CommonJS (wrapped) | ESM (import/export) |
| 运行时 | `__webpack_require__` | 无特定运行时 |
| 分块 | `webpackJsonp` / `webpackChunk` | `import()` 动态导入 |
| 模块 ID | 数字 | 文件路径 / URL |
| 代码组织 | IIFE + 模块字典 | 独立的 ESM 文件 |

---

## 5. 安全分析检查清单

### 信息收集

- [ ] 确定构建工具 (Webpack / Vite / 其他)
- [ ] 提取所有模块 ID 和对应代码
- [ ] 重建模块依赖图
- [ ] 统计模块数量和大小

### 敏感信息搜索

- [ ] API endpoint 和内部 URL
- [ ] 硬编码的密钥和 Token
- [ ] 加密算法调用
- [ ] 认证相关逻辑
- [ ] 配置对象 (API keys, endpoints)
- [ ] 注释中的敏感信息

### 混淆分析

- [ ] 识别混淆类型 (字符串/控制流/死代码)
- [ ] 尝试还原关键字符串
- [ ] 识别 eval 和动态代码执行
- [ ] 评估混淆强度

### 风险评估

- [ ] 模块依赖图中标记高危模块
- [ ] 列出所有找到的敏感信息
- [ ] 评估敏感信息的利用难度
- [ ] 输出模块级别的安全发现

---

## 6. Chunk 分析参考

### 异步 Chunk 加载模式

```javascript
// Webpack 4+ (JSONP)
__webpack_require__.e(/* chunkId */ 1)
    .then(__webpack_require__.bind(null, 3))
    .then(module => { /* use module */ })

// 加载的 chunk 格式:
(window.webpackChunk = window.webpackChunk || [])
    .push([[chunkId], {
        1: function() { /* ... */ },
        2: function() { /* ... */ }
    }])
```

### chunk 命名

| 名称 | 含义 |
|------|------|
| `vendors~main` | 第三方库 vendor chunk |
| `common` | 公共模块 |
| `pages-login` | 页面级 chunk |
| `async-chunk` | 异步加载 chunk |

---

## 7. 工具参考

| 工具 | 用途 |
|------|------|
| `webpack-bundle-analyzer` | Webpack bundle 可视化分析 |
| `source-map-visualization` | Source Map 可视化 |
| `beautify` / `js-beautify` | Bundle 格式化/美化 |
| Burp Suite + JS Link Finder | 在爬虫结果中搜索 JS 端点 |
