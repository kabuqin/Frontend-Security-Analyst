# OAuth Flows — OAuth 2.0 / OIDC 流程分析知识

> OAuth 2.0 和 OpenID Connect 流程的前端安全分析参考。

---

## 1. OAuth 2.0 基础概念

### 角色

| 角色 | 说明 | 前端关注点 |
|------|------|-----------|
| Resource Owner | 资源所有者（用户） | 用户的浏览器/客户端 |
| Client | 第三方应用（前端应用） | 前端应用是 OAuth Client |
| Authorization Server | 授权服务器 | 认证和 Token 发放端点 |
| Resource Server | 资源服务器 | API 服务 |

### Token 类型

| Token | 用途 | 生命周期 |
|-------|------|---------|
| Authorization Code | 授权码（一次性） | 短 (几分钟) |
| Access Token | 访问资源 | 短 (通常 1h) |
| Refresh Token | 刷新 Access Token | 长 (天/月) |
| ID Token (OIDC) | 用户身份信息 | 同 Access Token |

---

## 2. 前端常见 OAuth 流程

### 2.1 Authorization Code Flow (推荐)

适用于有后端的应用。前端将用户引导至授权服务器，获取 authorization code 后由后端兑换 Token。

```
前端浏览器                   授权服务器                   前端后端
    |                          |                          |
    |--- 1. 引导用户授权 ------>|                          |
    |   ?response_type=code    |                          |
    |   &client_id=xxx         |                          |
    |   &redirect_uri=xxx      |                          |
    |   &scope=openid+profile  |                          |
    |   &state=random_string   |                          |
    |                          |                          |
    |<-- 2. 重定向到 redirect_uri ---                      |
    |    ?code=authorization_code                          |
    |    &state=random_string                              |
    |                          |                          |
    |--- 3. 将 code 发给后端 -->|                          |
    |                          |                          |
    |                          |--- 4. code+secret 换 Token -->|
    |                          |<-- 5. access_token+refresh_token --
    |                          |                          |
    |<-- 6. 返回 Token 给前端 --|                          |
```

**安全关注点**:

- `state` 参数防止 CSRF — 必须验证 state 值的一致性
- `redirect_uri` 必须严格验证 — 防止开放重定向
- Authorization code 必须一次性使用
- PKCE (Proof Key for Code Exchange) 进一步增加安全性

#### PKCE 流程

```javascript
// 前端生成 code_verifier 和 code_challenge
function generatePKCE() {
    const verifier = generateRandomString(128)  // 43-128 字符
    const challenge = base64url(sha256(verifier))

    // 存储 verifier 用于后续兑换
    sessionStorage.setItem('code_verifier', verifier)

    return { verifier, challenge }
}

// 引导用户到授权 URL
const { verifier, challenge } = generatePKCE()
const authUrl = `https://auth.example.com/authorize?
    response_type=code&
    client_id=app_client_id&
    redirect_uri=https://app.example.com/callback&
    code_challenge=${challenge}&
    code_challenge_method=S256&
    state=${randomState}`

window.location.href = authUrl
```

### 2.2 Implicit Flow (已弃用)

**不应再使用**。Access Token 直接在 URL fragment 中返回，存在 Token 泄露风险。

```
前端浏览器                   授权服务器
    |                          |
    |--- 授权请求 -------------->|
    |   response_type=token     |
    |                          |
    |<-- 重定向到 redirect_uri --|
    |    #access_token=xxx      |
    |    &token_type=Bearer     |
    |    &expires_in=3600       |
```

**风险**:
- Token 暴露在 URL 中
- 浏览器历史记录中残留 Token
- 无法安全存储 Token
- 无 Refresh Token
- **OAuth 2.0 Security BCP 已禁止此模式**

### 2.3 Authorization Code + PKCE (SPA 推荐)

当前 SPA 应用的标准 OAuth 2.0 流程。

```javascript
// 1. 配置 OAuth 客户端
const oauthConfig = {
    authorizationEndpoint: 'https://auth.example.com/authorize',
    tokenEndpoint: 'https://auth.example.com/token',
    clientId: 'spa_client_id',
    redirectUri: 'https://app.example.com/callback',
    scope: 'openid profile email api:read'
}

// 2. 生成 PKCE 参数并跳转到授权页面
async function login() {
    const codeVerifier = generateRandomString(128)
    const codeChallenge = await sha256(codeVerifier)
        .then(hash => base64url(hash))

    // 存储 code_verifier 在内存或 sessionStorage
    sessionStorage.setItem('oauth_code_verifier', codeVerifier)

    // 生成 state 参数
    const state = generateRandomString(32)
    sessionStorage.setItem('oauth_state', state)

    // 构建授权 URL
    const params = new URLSearchParams({
        response_type: 'code',
        client_id: oauthConfig.clientId,
        redirect_uri: oauthConfig.redirectUri,
        scope: oauthConfig.scope,
        state: state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256'
    })

    window.location.href = `${oauthConfig.authorizationEndpoint}?${params}`
}

// 3. 处理回调（在 callback 页面）
async function handleCallback() {
    const urlParams = new URLSearchParams(window.location.search)
    const code = urlParams.get('code')
    const returnedState = urlParams.get('state')
    const storedState = sessionStorage.getItem('oauth_state')

    // 验证 state
    if (returnedState !== storedState) {
        throw new Error('State mismatch! CSRF attack detected.')
    }

    // 用 code + code_verifier 交换 Token
    const codeVerifier = sessionStorage.getItem('oauth_code_verifier')

    const response = await fetch(oauthConfig.tokenEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            grant_type: 'authorization_code',
            code: code,
            redirect_uri: oauthConfig.redirectUri,
            client_id: oauthConfig.clientId,
            code_verifier: codeVerifier
        })
    })

    const tokens = await response.json()
    // tokens = { access_token, refresh_token (可选), id_token (OIDC), expires_in }
}
```

### 2.4 Client Credentials Flow

**不用于前端**。此流程不需要用户交互，适用于服务端到服务端的通信。在前端代码中发现此流程的凭证是严重安全隐患。

```javascript
// 危险！前端不应使用 client_credentials
fetch('/token', {
    method: 'POST',
    body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: 'xxx',
        client_secret: 'yyy'  // 前端泄露 client_secret！
    })
})
```

---

## 3. OIDC (OpenID Connect)

OIDC 在 OAuth 2.0 之上添加身份认证层，引入 ID Token (JWT 格式)。

### ID Token Claims

```json
{
  "iss": "https://auth.example.com",
  "sub": "user_123456",
  "aud": "client_app_id",
  "exp": 1700000000,
  "iat": 1699996400,
  "nonce": "random_nonce_string",
  "auth_time": 1699996400,
  "at_hash": "hash_of_access_token",
  "email": "user@example.com",
  "email_verified": true
}
```

### 前端验证 ID Token

```javascript
// jose 库验证
import { jwtVerify } from 'jose'

const { payload, protectedHeader } = await jwtVerify(
    idToken,
    jwks,  // 从授权服务器的 JWKS 端点获取
    {
        issuer: 'https://auth.example.com',
        audience: 'client_app_id',
        algorithms: ['RS256']
    }
)
```

---

## 4. 安全风险

### 4.1 CSRF 攻击 (缺少 state 参数)

**问题**: OAuth 流程中的 `state` 参数缺失或未验证。

**检测**: 在授权请求中未发现 `state` 参数，或回调处理中未比对 state 值。

**修复**: 生成加密随机的 state 值，在回调中严格比对。

### 4.2 redirect_uri 开放重定向

**问题**: 授权服务器未严格验证 `redirect_uri`，允许任意 URL。

**检测**: 代码中的 `redirect_uri` 使用通配符或动态拼接。

**修复**: 在授权服务器注册精确的 redirect_uri。

### 4.3 Token 泄露 (Implicit Flow)

**问题**: 使用已弃用的 Implicit Flow。

**检测**: `response_type=token` 出现在授权请求中。

**修复**: 迁移到 Authorization Code + PKCE。

### 4.4 Client Secret 在前端泄露

**问题**: `client_secret` 出现在前端 JavaScript 代码中。

**检测**: 前端代码中发现 `client_secret`、`clientSecret` 等变量。

**修复**: SPA 不应使用 client_secret，应使用 PKCE。

### 4.5 弱 PKCE

**问题**: 
- `code_challenge_method` 为 `plain` 而非 `S256`
- `code_verifier` 熵不足 (< 43 字符或使用可预测随机数)

**检测**: 检查 PKCE 参数配置。

### 4.6 Token 存储不安全

**问题**: Access Token / Refresh Token 存储在 localStorage 或 sessionStorage。

**检测**: 分析 Token 的存储代码。

**风险评估**: XSS 可窃取 storage 中的 Token。

### 4.7 缺少 nonce (OIDC)

**问题**: OIDC 认证请求中缺少 `nonce` 参数，导致 ID Token 可被重放。

**检测**: 授权请求缺少 `nonce`，或 ID Token 验证时未验证 nonce。

### 4.8 前端 token 验证绕过

**问题**: 前端进行 Token 验证决定 UI 展示，但后端未验证。

```javascript
// 危险！仅前端检查 Token
if (jwt_decode(token).role === 'admin') {
    showAdminPanel()
}
// 后端应同样验证 role
```

---

## 5. 安全检查清单

### 授权请求

- [ ] 使用 `response_type=code`（非 `token`）
- [ ] 包含 `state` 参数且是加密随机值
- [ ] 使用 PKCE 且 `code_challenge_method=S256`
- [ ] 包含 `scope` 且最小权限原则
- [ ] OIDC 时包含 `nonce` 参数
- [ ] `redirect_uri` 是固定的精确 URL

### Token 兑换

- [ ] 使用 `grant_type=authorization_code`
- [ ] 包含 `code_verifier`（PKCE）
- [ ] 不使用 `client_secret`（SPA 场景）
- [ ] 使用 HTTPS 传输

### Token 存储

- [ ] 不使用 localStorage 存储 Token
- [ ] 优先使用 HttpOnly Cookie 或内存
- [ ] Refresh Token 存储在更安全的位置

### Token 使用

- [ ] 使用 `Authorization: Bearer` 头
- [ ] Access Token 作用域最小化
- [ ] Token 具有合理的过期时间

### 登出

- [ ] 支持单个会话登出 (logout)
- [ ] 支持全局登出 (OIDC RP-Initiated Logout)
- [ ] 登出时清除本地存储的 Token

---

## 6. 常见第三方 OAuth 库

| 库 | 平台 | 说明 |
|----|------|------|
| `oauth-js` / `hello.js` | 浏览器 | 支持多种 OAuth 提供者 |
| `js-client-oauth2` | 浏览器 | 轻量 OAuth 2.0 客户端 |
| `openid-client` | Node.js | OIDC 客户端 |
| `@okta/okta-auth-js` | 浏览器 | Okta OAuth 实现 |
| `@auth0/auth0-spa-js` | 浏览器 | Auth0 SPA 实现 |
| `@azure/msal-browser` | 浏览器 | Microsoft 身份认证 |

对于这些库的安全配置，需要检查是否启用了 PKCE、是否验证 state、Token 存储方式等。
