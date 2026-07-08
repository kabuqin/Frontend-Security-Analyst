# Analysis Report: Webpack Bundle (app.bundle.js)

> 针对示例 Webpack Bundle `app.bundle.js` 的完整安全分析报告。

---

## 1. Overview

- **输入类型**: BUNDLE (置信度: HIGH)
- **分析范围**: 6 个模块 + 1 个外部依赖 (CryptoJS)
- **构建工具**: Webpack 5
- **总体风险等级**: CRITICAL

### 关键发现

1. [CRITICAL] 配置模块 (模块 5) 泄露大量敏感信息：API 签名密钥、Stripe 公钥、内网 API 地址
2. [CRITICAL] AES 加密密钥硬编码在模块 2 中
3. [HIGH] Token 存储在 `localStorage`（模块 3）
4. [HIGH] 签名使用 MD5 算法（模块 2）
5. [MEDIUM] 内网 API 地址泄露 (`http://192.168.1.100:8080`)

---

## 2. 模块结构分析

### 模块依赖图

```
模块 0 (入口: app)
├── 模块 1 (auth/login.js)
│   ├── 模块 2 (crypto/index.js)
│   │   └── 模块 6 (CryptoJS)
│   ├── 模块 3 (api/client.js)
│   │   └── 模块 5 (config/constants.js)
│   └── 模块 5 (config/constants.js)
├── 模块 4 (app/index.js)
└── 模块 5 (config/constants.js)
```

### 模块摘要

| 模块 ID | 名称 | 标记 | 行数 | 说明 |
|---------|------|------|------|------|
| 0 | 入口 | - | 25 | 页面初始化 + 事件绑定 |
| 1 | auth/login.js | [Auth] [Crypto] | 30 | 登录流程：加密 + 签名 + API 调用 |
| 2 | crypto/index.js | [Crypto] [Key] [Sign] | 40 | AES/RSA/MD5 实现，含硬编码密钥 |
| 3 | api/client.js | [API] [Token] | 35 | HTTP 客户端，localStorage Token |
| 4 | app/index.js | - | 10 | UI 渲染 |
| 5 | config/constants.js | [Config] [Key] [Leak] | 10 | **高危**: 多个密钥泄露 |
| 6 | CryptoJS (外部) | - | - | 加密库 |

---

## 3. 敏感内容分析

### 3.1 模块 5 — 配置泄露 (CRITICAL)

```javascript
var CONFIG = {
    API_BASE: 'https://api.example.com',
    API_BASE_INTERNAL: 'http://192.168.1.100:8080',   // 内网地址泄露
    APP_ID: 'wx_app_2024',
    APP_SECRET: 'sk_abc123_def456_ghi789',             // 签名密钥泄露
    STRIPE_KEY: 'pk_live_ABCDEFGHIJKLMNOPQRSTUVWXYZ',  // Stripe 公钥泄露
    SENTRY_DSN: 'https://xxx@sentry.example.com/1'     // 监控服务配置泄露
};
```

**发现的敏感信息**:

| 信息 | 值 | 严重等级 | 风险编号 |
|------|-----|---------|---------|
| APP_SECRET | sk_abc123_def456_ghi789 | CRITICAL | S-001 |
| STRIPE_KEY | pk_live_ABCDEFGHIJKLMNOPQRSTUVWXYZ | HIGH | L-002 |
| API_BASE_INTERNAL | http://192.168.1.100:8080 | MEDIUM | L-003 |
| SENTRY_DSN | https://xxx@sentry.example.com/1 | LOW | - |

### 3.2 模块 2 — 加密实现缺陷 (HIGH)

```javascript
var AES_KEY = 'a1b2c3d4e5f6g7h8';
var FIXED_IV = '0102030405060708';
// ...
return CryptoJS.MD5(parts.join('&')).toString().toLowerCase();
```

**发现**: 硬编码 AES 密钥、固定 IV、MD5 签名。

### 3.3 模块 3 — Token 不安全存储 (HIGH)

```javascript
var token = localStorage.getItem('access_token');
```

**发现**: Token 从 `localStorage` 读取，XSS 可窃取。

---

## 4. 高危模块标记

```mermaid
graph TD
    subgraph "高危模块分布"
        M1["模块 1 [Auth][Crypto]"] --> M2["模块 2 [Crypto][Key][Sign]<br/>⚠️ 硬编码密钥 / MD5"]
        M1 --> M3["模块 3 [API][Token]<br/>⚠️ localStorage Token"]
        M1 --> M5["模块 5 [Config][Key][Leak]<br/>🔴 多个密钥泄露"]
        M3 --> M5
        M0["模块 0 [Entry]"] --> M1
    end
```

---

## 5. Risk

| 编号 | 风险名称 | 严重等级 | 模块 | 描述 | 修复建议 |
|------|---------|---------|------|------|---------|
| R-001 | S-001 签名密钥泄露 | CRITICAL | 5 | APP_SECRET 在 bundle 中硬编码 | 签名由后端代理 |
| R-002 | C-004 硬编码密钥 | CRITICAL | 2 | AES_KEY 硬编码 | 密钥动态获取 |
| R-003 | L-002 Stripe 公钥泄露 | HIGH | 5 | Stripe 公钥在 bundle 中暴露 | 使用限制权限的密钥 |
| R-004 | C-001 固定 IV | HIGH | 2 | AES-CBC 使用固定 IV | 随机生成 IV |
| R-005 | S-004 MD5 签名 | HIGH | 2 | 使用 MD5 签名 | HMAC-SHA256 |
| R-006 | T-002 不安全存储 | HIGH | 3 | Token 在 localStorage | HttpOnly Cookie |
| R-007 | L-003 内网地址泄露 | MEDIUM | 5 | 内网 API 地址暴露 | 使用环境变量 |
| R-008 | L-004 Sentry DSN 泄露 | LOW | 5 | Sentry 配置暴露 | 限制 DSN 权限 |

---

## 6. Conclusion

### 总体评估

该 Webpack Bundle 严重泄露敏感凭证。最严重的问题是配置模块（模块 5）集中暴露了签名密钥、内网地址和第三方服务密钥，这些信息可被攻击者直接利用。

### TOP 3 紧急问题

1. **配置模块泄露** — 模块 5 中包含 4 项敏感信息，立即轮换所有已泄露的密钥
2. **AES 密钥硬编码** — 模块 2 中的加密密钥可被提取
3. **MD5 签名** — 模块 2 中使用 MD5 进行 API 签名

### 修复建议

1. 轮换 `APP_SECRET` 和 Stripe 密钥
2. 加密密钥从服务端动态获取
3. 将配置信息从 bundle 中移除，改用运行时注入
4. 移除 bundle 中的内网地址，使用环境变量管理
