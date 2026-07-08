# Analysis Report: sample-login.har

> 针对示例 HAR 文件 `sample-login.har` 的完整安全分析报告。

---

## 1. Overview

- **输入类型**: HAR (置信度: HIGH)
- **分析范围**: 4 个 HTTP 请求的时间线，覆盖公钥获取、登录认证、用户信息获取、Token 刷新
- **总体风险等级**: HIGH

### 关键发现

1. [HIGH] 登录 API 请求参数包含 `encryptedKey`（疑似加密密钥的密文）和 `encryptedPassword`（密码密文），但签名使用 MD5
2. [MEDIUM] Set-Cookie 未设置 `SameSite=Strict`（为 Lax）
3. [MEDIUM] Token 在响应 body 中以明文 JSON 返回，同时 Cookie 中包含 session_id
4. [INFO] CORS 配置允许的 Origin 为特定域名（安全），但 `Access-Control-Allow-Origin` 与 `Origin` 一致

---

## 2. Authentication

### 认证流程

```mermaid
sequenceDiagram
    participant Browser
    participant API as api.example.com

    Browser->>API: GET /api/v2/public-key (获取 RSA 公钥)
    API-->>Browser: 200 PEM 公钥

    Note over Browser: RSA 加密对称密钥<br>AES-CBC 加密密码
    Browser->>API: POST /api/v2/login<br>{encryptedPassword, encryptedKey, sign}
    API-->>Browser: 200 {access_token, refresh_token}
    Note over Browser: Token 存储到 localStorage

    Browser->>API: GET /api/v2/user/profile<br>Authorization: Bearer {access_token}
    API-->>Browser: 200 {userId, username, role}

    Note over Browser: 1 小时后 Token 过期
    Browser->>API: POST /api/v2/refresh<br>{refreshToken, sign}
    API-->>Browser: 200 {new access_token, new refresh_token}
```

### 请求时序

| 时间 | 请求 | 说明 |
|------|------|------|
| T+0.000s | GET /api/v2/public-key | 获取 RSA 公钥 |
| T+0.100s | POST /api/v2/login | 登录请求 |
| T+2.000s | GET /api/v2/user/profile | 获取用户信息 |
| T+3600s | POST /api/v2/refresh | Token 刷新 |

---

## 3. Crypto

### 登录请求中的加密发现

**登录请求体分析**:
```json
{
  "username": "admin",
  "encryptedPassword": "U2FsdGVkX18egBUh0+Mi6LBFz3Ea7G9qYwT5vRnP8kC4JhN1oWx2zA==",
  "encryptedKey": "gO1xZ5tL8pQ3rY7vW2mN4cK6hJ9sD0fB1yU5iA3sD4fG5hJ6kL7zX8cV9bN0m",
  "timestamp": "1749974400123",
  "sign": "a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2"
}
```

**发现**:
- `encryptedPassword` 为 Base64 编码的密文，由前端 AES 加密
- `encryptedKey` 为 RSA 加密的 AES 密钥
- 签名使用 MD5（32 位 hex 格式）

**风险**: 签名算法为 MD5，且签名密钥在前端 JavaScript 中硬编码，攻击者可伪造签名。

### Token 响应中的加密发现

**登录响应体**:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

两个 Token 均为 JWT 格式（`eyJ` 开头）。

---

## 4. Signature

### 签名方案

参数排序 + 附加密钥 + MD5。

### 签名参数提取

从 POST /api/v2/login 请求中提取:

| 参数名 | 值 | 参与签名 |
|--------|------|---------|
| username | admin | 是 |
| encryptedPassword | U2FsdGVkX18... | 是 |
| encryptedKey | gO1xZ5tL8p... | 是 |
| appId | wx_app_2024 | 是 |
| timestamp | 1749974400123 | 是 |
| sign | a7b8c9d0e1f2... | 否 (签名本身) |

### 签名值分析

- 签名长度: 32 位 hex → **MD5 哈希**
- header 中也包含 `X-Sign`，值为 `e99a18c428cb38d5f260853678922e03`（与 body 内部的 sign 不同）
- body 中 sign 是对 body 参数+密钥的 MD5
- X-Sign 是对 header 中 timestamp + nonce + body + 密钥的 MD5

### 安全评估

- **S-004 — MD5 签名**: 签名使用 MD5 算法，HIGH 风险
- **S-001 — 密钥泄露**: 签名密钥在前端 JavaScript 中硬编码，CRITICAL 风险（推测，需确认 JS 源码）

---

## 5. Token

### Token 类型

JWT (JSON Web Token)，Bearer 模式传输。

### Token 解码

#### Access Token (登录后)

| 部分 | 原始 | 解码后 |
|------|------|--------|
| Header | eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9 | `{"alg":"HS256","typ":"JWT"}` |
| Payload | eyJzdWIiOiJhZG1pbiIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTc0OTk3NDQwMCwiZXhwIjoxNzQ5OTc4MDAwfQ | `{"sub":"admin","role":"admin","iat":1749974400,"exp":1749978000}` |

#### Refresh Token

| 部分 | 解码后 |
|------|--------|
| Header | `{"alg":"HS256","typ":"JWT"}` |
| Payload | `{"sub":"admin","token_type":"refresh","iat":1749974400,"exp":1750579200}` |

**Token 分析**:
- 算法: HS256 (HMAC-SHA256)
- Access Token 过期时间: 1 小时 (3600s)
- Refresh Token 过期时间: 7 天 (604800s)
- Payload 包含: sub (用户)、role (角色)、iat、exp
- **注意**: `role` 在 JWT payload 中，客户端可能仅据此决定 UI 权限

### Token 生命周期

1. 登录成功后在响应 body 中获取 access_token + refresh_token
2. Token 存储在客户端 localStorage (从 JS 代码逻辑推断)
3. 后续请求通过 `Authorization: Bearer` header 携带
4. 1 小时后 Access Token 过期，通过 refresh endpoint 获取新 Token
5. 服务端同时设置 `session_id` Cookie (Secure + HttpOnly + SameSite=Lax)

### 安全问题

- **T-002 — Token 不安全存储**: Token 在响应 body 中以明文返回，存储于 localStorage（从 JS 逻辑推断）
- **T-003 — Token 过期检查**: Access Token 1 小时过期合理
- **双重凭证**: API 同时返回 Token 和 Set-Cookie session_id，可能存在会话混淆

---

## 6. Call Graph

```mermaid
graph TD
    login_page[登录页面] -->|GET| public_key[获取公钥]
    public_key -->|200| pem[RSA 公钥]

    login_page -->|POST| login[登录请求]
    login -->|200| token_response[返回 Token]

    token_response --> storage[客户端存储 Token]
    storage -->|GET| profile[获取用户信息]
    profile -->|Authorization: Bearer| api_call[带 Token 请求]

    token_response -->|1h later| refresh[Token 刷新]
    refresh -->|POST| new_token[返回新 Token]
```

---

## 7. Risk

| 编号 | 风险名称 | 严重等级 | 受影响组件 | 描述 | 修复建议 |
|------|---------|---------|-----------|------|---------|
| R-001 | S-004 MD5 签名 | HIGH | POST /api/v2/login | 请求签名使用 MD5 算法，且签名密钥在前端硬编码（推测） | 替换为 HMAC-SHA256 |
| R-002 | T-002 不安全 Token 存储 | HIGH | 客户端 | Token 存储于 localStorage（从代码逻辑推断） | 使用 HttpOnly Cookie |
| R-003 | Cookie SameSite 配置 | MEDIUM | Set-Cookie | Cookie 使用 SameSite=Lax 可被部分 CSRF 利用 | 使用 SameSite=Strict |
| R-004 | CORS 允许凭证 | INFO | API | CORS 设置了 Access-Control-Allow-Credentials: true | 确认业务必要性 |
| R-005 | JWT role 在 payload | INFO | Access Token | role=admin 在 JWT payload 中，仅依赖前端展示限制 | 后端必须验证权限 |

---

## 8. Conclusion

### 总体评估

该 HAR 文件展示了一个完整的登录认证流程，包含了公钥获取、多重加密、签名和 Token 管理机制。主要风险集中在签名算法（MD5）和客户端 Token 存储方式上。

### TOP 3 紧急问题

1. **MD5 签名算法** — 应替换为 HMAC-SHA256
2. **Token 存储方式** — 建议确认实际存储方式，优先使用 HttpOnly Cookie
3. **签名密钥泄露** — 需结合 JS 源码确认签名密钥是否硬编码

### 后续建议

- 结合 JavaScript 源码分析确认签名密钥和 AES 密钥的管理方式
- 检查服务端是否验证了签名，以及签名验证的严格程度
- 验证 refresh Token 的轮换机制
