# Analysis Report: obfuscated-login.js

> 针对示例文件 `obfuscated-login.js` 的完整安全分析报告。

---

## 1. Overview

- **输入类型**: JAVASCRIPT (置信度: HIGH)
- **分析范围**: 完整登录流程 JavaScript 代码 (login, crypto, api, token 模块)
- **总体风险等级**: CRITICAL

### 关键发现

1. [CRITICAL] AES 加密密钥硬编码在 JavaScript 源码中 (`AES_KEY = 'a1b2c3d4e5f6g7h8'`)
2. [CRITICAL] API 签名密钥硬编码 (`APP_SECRET = 'sk_abc123_def456_ghi789'`)
3. [HIGH] AES-CBC 使用固定 IV (`FIXED_IV = '0102030405060708'`)，且长度仅 8 字节
4. [HIGH] Token 存储在 localStorage，XSS 可窃取
5. [HIGH] API 签名使用 MD5 算法
6. [MEDIUM] nonce 使用 `Math.random()` 生成，非 CSPRNG

---

## 2. Authentication

### 认证流程

```mermaid
sequenceDiagram
    participant User as 用户
    participant Browser as 浏览器
    participant API as API 服务

    User->>Browser: 输入用户名/密码
    activate Browser

    Browser->>API: GET /api/v2/public-key
    activate API
    API-->>Browser: RSA 公钥
    deactivate API

    Browser->>Browser: AES-CBC 加密密码 (固定 IV, 硬编码密钥)
    Browser->>Browser: RSA 加密 AES 密钥 (PKCS1v1.5)
    Browser->>Browser: 组装登录参数 + MD5 签名
    Browser->>API: POST /api/v2/login (加密数据 + 签名)
    activate API
    API-->>Browser: {access_token, refresh_token, expires_in}
    deactivate API

    Browser->>Browser: Token 存储到 localStorage
    Browser-->>User: 跳转 dashboard

    deactivate Browser
```

### 步骤详情

| 步骤 | 操作 | 输入 | 输出 | 函数 | 安全关注 |
|------|------|------|------|------|---------|
| 1 | 获取 RSA 公钥 | - | PEM 公钥 | getPublicKey() | - |
| 2 | AES 加密密码 | password + AES_KEY + FIXED_IV | 密文 | encryptAES() | C-001, C-004 |
| 3 | RSA 加密密钥 | AES_KEY + RSA 公钥 | 密文 | encryptRSA() | C-009 (PKCS1v1.5) |
| 4 | 参数签名 | loginData + APP_SECRET | MD5 sign | generateSign() | S-001, S-004 |
| 5 | 登录请求 | POST /api/v2/login | Token 数据 | login() | - |
| 6 | Token 存储 | Token | localStorage | saveToken() | T-002 |

### 安全问题

- **前端认证逻辑完全可逆**: 整个认证流程的加密、签名、传输逻辑完全在前端实现，攻击者可完整重建。
- **无密码强度控制**: 前端未做密码复杂度验证。

---

## 3. Crypto

### 发现 1: AES-CBC — 硬编码密钥 + 固定 IV

| 属性 | 值 |
|------|-----|
| 算法 | AES-CBC |
| 库 | CryptoJS |
| 模式 | CBC |
| 填充 | PKCS7 |
| 密钥来源 | 硬编码字符串 "a1b2c3d4e5f6g7h8" (16 bytes) |
| 密钥长度 | 128 bit |
| IV | 固定值 "0102030405060708" |
| IV 长度 | 8 bytes (标准应为 16 bytes) |
| 用途 | 用户密码加密 |
| 代码位置 | `CryptoModule.encryptAES()` |

**分析**: 该 AES-CBC 实现同时存在两个安全问题:
1. 加密密钥以字符串形式直接硬编码在源码中。任何人可以从中提取密钥。
2. 使用了固定的 8 字节 IV，违反语义安全要求。

**风险等级**: HIGH

**风险编号**: C-001 (固定 IV), C-004 (硬编码密钥)

**修复建议**:
1. 密钥通过 API 动态获取，而非硬编码
2. 每次加密使用 `crypto.getRandomValues()` 生成 16 字节随机 IV，并随密文传输
3. 考虑升级为 AES-GCM

### 发现 2: RSA — PKCS1v1.5 填充

| 属性 | 值 |
|------|-----|
| 算法 | RSA |
| 库 | JSEncrypt |
| 填充 | PKCS1v1.5 (JSEncrypt 默认) |
| 密钥类型 | RSA 公钥 (从服务端获取) |
| 用途 | 加密 AES 密钥 |
| 代码位置 | `CryptoModule.encryptRSA()` |

**分析**: JSEncrypt 默认使用 PKCS1v1.5 填充，存在 Bleichenbacher 攻击风险。

**风险等级**: HIGH

**风险编号**: C-009 (不安全的 RSA 填充)

**修复建议**: 使用 RSA-OAEP 填充方案，或升级到支持 OAEP 的库。

### 发现 3: MD5 用作签名

| 属性 | 值 |
|------|-----|
| 算法 | MD5 |
| 库 | CryptoJS.MD5 |
| 用途 | API 请求签名 |
| 代码位置 | `CryptoModule.generateSign()` |

**分析**: MD5 已被完全攻破（碰撞攻击），不适合用于签名场景。

**风险等级**: HIGH

**风险编号**: C-007 (MD5 用于签名), S-004 (MD5 签名)

**修复建议**: 替换为 HMAC-SHA256。

---

## 4. Signature

### 签名方案

参数排序 + 附加密钥 + MD5。

### 签名参数表

| 参数 | 来源 | 参与签名 | 必选 | 说明 |
|------|------|---------|------|------|
| timestamp | Date.now() | yes | yes | 请求时间戳 |
| nonce | Math.random() | yes | yes | 请求随机数 |
| appId | CONFIG.APP_ID | yes | yes | 应用 ID |
| body | JSON.stringify | yes | yes | 请求体 |
| key | CONFIG.APP_SECRET | yes | yes | 签名密钥 (硬编码) |
| sign | 计算 | no | yes | 签名结果 |

### 签名流程

```mermaid
graph LR
    params[收集参数] --> sort[按键排序]
    sort --> join[拼接 key=value&]
    join --> addKey[追加 key=secret]
    addKey --> md5[CryptoJS.MD5]
    md5 --> lower[转小写]
    lower --> sign[sign 值]
```

### 安全评估

1. **S-001 — 签名密钥硬编码**: `APP_SECRET` 以字符串形式出现在源码中，CRITICAL 风险
2. **S-004 — MD5 签名算法**: MD5 碰撞已可实际利用，HIGH 风险
3. **S-002 — 部分重放防护**: 包含 timestamp 和 nonce，但 nonce 使用 Math.random 生成，熵不足

---

## 5. Token

### Token 类型

JWT (Bearer Token)

### Token 生命周期

```
1. 生成: 服务端在登录成功时返回 access_token + refresh_token
2. 传输: 通过 Authorization: Bearer header 传输
3. 存储: localStorage (access_token, refresh_token, token_expiry, user_info)
4. 使用: 每次 API 请求携带 Authorization: Bearer header
5. 刷新: 401 时自动使用 refresh_token 刷新
6. 销毁: logout() 清除 localStorage
```

### Token 结构 (根据代码推断)

`access_token` 和 `refresh_token` 为 JWT 格式的 Token。

### 安全问题

- **T-002 — 不安全存储**: Token 存储在 `localStorage`，任何 XSS 漏洞都可窃取 Token
- **T-003 — Token 过期验证缺失**: `getToken()` 方法未检查 `token_expiry`
- **T-005 — 刷新 Token 无轮换**: 刷新后未废弃旧的 refresh_token

---

## 6. Call Graph

```mermaid
graph TD
    doLogin --> AuthModule.login
    AuthModule.login --> AuthModule.getPublicKey
    AuthModule.getPublicKey -->|GET| /api/v2/public-key

    AuthModule.login --> CryptoModule.encryptAES
    AuthModule.login --> CryptoModule.encryptRSA
    AuthModule.login --> CryptoModule.generateSign
    AuthModule.login --> ApiClient.request

    ApiClient.request --> CryptoModule.generateNonce
    ApiClient.request --> CryptoModule.generateSign
    ApiClient.request --> TokenManager.getToken
    ApiClient.request -->|401| TokenManager.refreshToken

    TokenManager.refreshToken --> CryptoModule.generateSign
    TokenManager.refreshToken --> TokenManager.saveToken

    CryptoModule.encryptAES -->|CryptoJS.AES.encrypt| AES-CBC
    CryptoModule.encryptRSA -->|JSEncrypt.encrypt| RSA-PKCS1v1.5
    CryptoModule.generateSign -->|CryptoJS.MD5| MD5
```

---

## 7. Risk

| 编号 | 风险名称 | 严重等级 | 受影响组件 | 描述 | 修复建议 |
|------|---------|---------|-----------|------|---------|
| R-001 | S-001 签名密钥泄露 | CRITICAL | CONFIG.APP_SECRET | API 签名密钥 "sk_abc123_def456_ghi789" 以字符串硬编码在源码中 | 签名由后端代理，不在前端存储密钥 |
| R-002 | C-004 硬编码密钥 | CRITICAL | CryptoModule.encryptAES | AES 密钥 "a1b2c3d4e5f6g7h8" 以字符串硬编码在源码中 | 密钥通过 API 动态获取 |
| R-003 | C-001 固定 IV | HIGH | CryptoModule.encryptAES | AES-CBC 使用固定 IV "0102030405060708"，长度仅 8 字节 | 每次加密生成随机 16 字节 IV |
| R-004 | C-009 不安全 RSA 填充 | HIGH | CryptoModule.encryptRSA | JSEncrypt 默认使用 PKCS1v1.5 填充 | 使用 RSA-OAEP |
| R-005 | S-004 MD5 签名 | HIGH | CryptoModule.generateSign | API 签名使用 MD5 算法 | 替换为 HMAC-SHA256 |
| R-006 | T-002 不安全存储 | HIGH | TokenManager.saveToken | Token 存储在 localStorage | 改为 HttpOnly Cookie |
| R-007 | C-006 弱随机数 | MEDIUM | CryptoModule.generateNonce | nonce 使用 Math.random() | 使用 crypto.getRandomValues() |
| R-008 | T-003 Token 无过期检查 | MEDIUM | TokenManager.getToken | getToken() 未检查 Token 是否过期 | 读取时验证过期时间 |
| R-009 | T-005 刷新 Token 未轮换 | MEDIUM | TokenManager.refreshToken | 刷新后未废弃旧的 refresh_token | 实现 Token 轮换机制 |

---

## 8. Conclusion

### 总体评估

该登录实现存在**严重安全缺陷**：加密密钥和签名密钥完全暴露在客户端 JavaScript 中，攻击者可提取所有凭证并解密加密数据。认证流程虽然设计了多层加密和签名，但由于密钥的硬编码，所有防护形同虚设。

### TOP 3 紧急问题

1. **签名密钥和 AES 密钥硬编码** — 立即将密钥移至后端，前端通过 API 动态获取
2. **Token 存储在 localStorage** — 迁移至 HttpOnly Cookie
3. **MD5 签名算法** — 替换为 HMAC-SHA256

### 修复优先级

| 优先级 | 风险编号 | 风险名称 | 估计工作量 |
|--------|---------|---------|-----------|
| P0 | R-001, R-002 | 密钥硬编码 | 大 (需后端改造) |
| P0 | R-006 | Token 不安全存储 | 中 |
| P1 | R-005 | MD5 签名 | 中 |
| P1 | R-003, R-004 | 加密参数不安全 | 中 |
| P2 | R-007, R-008, R-009 | 其他问题 | 小 |

### 后续建议

- 建议对后端登录 API 进行同步分析，验证服务端是否正确验证了签名
- 建议对 `/api/v2/refresh` Token 刷新端点进行安全测试
- 建议检查生产环境是否存在 Source Map 泄露，可能导致更多敏感信息暴露
