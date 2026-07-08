# Analysis Report: Burp Suite 请求/响应

> 针对示例 Burp Suite 导出文件的完整安全分析报告。

---

## 1. Overview

- **输入类型**: BURP (置信度: HIGH)
- **分析范围**: 3 对请求/响应（登录、用户信息获取、Token 刷新）
- **总体风险等级**: HIGH

### 关键发现

1. [HIGH] 登录请求包含前端加密凭证（`encryptedPassword` 密文），签名使用 MD5
2. [MEDIUM] Cookie SameSite=Lax 配置，CSRF 防护不足
3. [MEDIUM] Token 在 JSON body 中明文传输，同时存在 Cookie 凭证
4. [INFO] CORS 配置允许特定 Origin，但启用了 `Access-Control-Allow-Credentials`

---

## 2. Authentication

### 认证流程

从 3 对请求/响应中重建的认证流程:

```mermaid
sequenceDiagram
    participant User
    participant Browser
    participant API

    User->>Browser: 输入凭证
    Browser->>Browser: 加密 + 签名
    Browser->>API: POST /api/v2/login
    Note over Browser,API: Headers: X-Timestamp, X-Nonce, X-Sign<br>Body: encryptedPassword, encryptedKey
    API-->>Browser: 200 + Set-Cookie + access_token

    Browser->>API: GET /api/v2/user/profile
    Note over Browser,API: Authorization: Bearer + Cookie
    API-->>Browser: 200 {user profile}
```

### 关键观察

- Cookie `session_id` 在登录时通过 Set-Cookie 设置（Secure + HttpOnly + SameSite=Lax）
- Access Token 同时通过 JSON body 返回
- 后续请求同时携带 Cookie 和 Authorization header — 双重凭证

---

## 3. Crypto

### 请求加密分析

**POST /api/v2/login 请求体**:
```json
{
  "username": "admin",
  "encryptedPassword": "U2FsdGVkX18egBUh0+Mi6LBFz3Ea7G9qYwT5vRnP8kC4JhN1oWx2zA==",
  "encryptedKey": "gO1xZ5tL8pQ3rY7vW2mN4cK6hJ9sD0fB1yU5iA3sD4fG5hJ6kL7zX8cV9bN0m",
  "sign": "a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2"
}
```

**发现**:
- `encryptedPassword` - 32 字符 Base64，为 AES 加密结果
- `encryptedKey` - RSA 加密的 AES 密钥
- `sign` - 32 位 hex，MD5 签名

### 响应 Token 分析

**access_token**: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhZG1pbiIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTc0OTk3NDQwMCwiZXhwIjoxNzQ5OTc4MDAwfQ.8X5nL2zT7yKf9aG4cR1sD3vW6mB8nJ0kQ2yU5iA7sD4f`

解码 Header: `{"alg":"HS256","typ":"JWT"}`
解码 Payload: `{"sub":"admin","role":"admin","iat":1749974400,"exp":1749978000}`

---

## 4. Signature

### 签名方案

自定义参数排序 + 附加密钥 + MD5。

### 签名参数

从登录请求提取:

| 参数名 | 值 | 参与签名 |
|--------|------|---------|
| username | admin | 是 |
| encryptedPassword | U2FsdGVkX18... | 是 |
| encryptedKey | gO1xZ5tL8p... | 是 |
| appId | wx_app_2024 | 是 |
| timestamp | 1749974400123 | 是 |
| sign | a7b8c9d0e... | 否 |

### Sign 值分析

- 长度: 32 hex → MD5
- X-Sign header 中的值 (`e99a18c...`) 与 body 中的 sign (`a7b8c9d...`) 不同
- 推测 X-Sign 是对 header 参数 + 密钥的签名，body sign 是对 body 参数 + 密钥的签名

---

## 5. Token

### 双重凭证分析

该应用中同时存在两种凭证机制:

| 凭证类型 | 传输方式 | 安全属性 |
|---------|---------|---------|
| access_token | Authorization: Bearer header | 无 Cookie 安全属性 |
| refresh_token | JSON body | 应用层保护 |
| session_id | Cookie (Set-Cookie) | Secure + HttpOnly + SameSite=Lax |

### 安全问题

- **CSRF 风险**: SameSite=Lax 在某些场景下可被利用
- **会话混淆**: 同时存在 Token 和 Session Cookie，可能导致会话管理混乱
- **Token 在 body 中传输**: Refresh Token 在 JSON body 中传输，可能被日志记录泄露

---

## 6. Risk

| 编号 | 风险名称 | 严重等级 | 受影响组件 | 描述 | 修复建议 |
|------|---------|---------|-----------|------|---------|
| R-001 | S-004 MD5 签名 | HIGH | POST /api/v2/login | 签名使用 MD5 算法，body 和 header 签名值不同但均为 32 位 hex | 替换为 HMAC-SHA256 |
| R-002 | Cookie SameSite 配置 | MEDIUM | Set-Cookie header | SameSite=Lax 在 GET 请求中可被 CSRF 利用 | 使用 SameSite=Strict |
| R-003 | 双重凭证机制 | MEDIUM | 认证系统 | 同时使用 Token 和 Session Cookie，增加攻击面 | 统一凭证机制 |
| R-004 | Refresh Token 在 body | MEDIUM | POST /api/v2/refresh | Refresh Token 在 JSON body 中明文传输 | 使用 HTTPS + 加密传输 |
| R-005 | CORS 允许凭证 | INFO | Access-Control-Allow-Credentials | 允许跨域携带凭证 | 确认业务必要性 |

---

## 7. Conclusion

### 总体评估

Burp 导出的请求/响应对展示了一个存在多个安全缺陷的认证系统。最主要的风险是 MD5 签名算法和 Cookie 的 SameSite 配置不足。双重凭证机制增加了攻击面和维护复杂度。

### 修复优先级

1. 签名算法替换为 HMAC-SHA256
2. Cookie SameSite 升级为 Strict
3. 统一认证凭证机制（Token 或 Session Cookie，非两者并存）
4. Refresh Token 传输加密
