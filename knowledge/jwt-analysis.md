# JWT Analysis — JWT 安全分析知识

> JSON Web Token (JWT, RFC 7519) 的前端安全分析参考。

---

## 1. JWT 结构

JWT 由三段 Base64URL 编码的字符串组成，以 `.` 分隔:

```
[header].[payload].[signature]
```

### 1.1 Header

**必选**:
- `alg` (algorithm): 签名算法，如 `HS256`, `RS256`, `ES256`, `none`

**可选**:
- `typ` (type): 通常为 `"JWT"`
- `kid` (key ID): 密钥标识符
- `jku` (JWK Set URL): JWK Set 的 URL
- `jwk` (JSON Web Key): 内嵌的公钥
- `crit` (critical): 必须理解的头部扩展

### 1.2 Payload (Claims)

**注册声明 (Registered Claims)**:
| 声明 | 全称 | 说明 |
|------|------|------|
| `iss` | Issuer | Token 签发者 |
| `sub` | Subject | Token 主题/用户标识 |
| `aud` | Audience | 接收方 |
| `exp` | Expiration Time | 过期时间 (UNIX 时间戳) |
| `nbf` | Not Before | 生效时间 |
| `iat` | Issued At | 签发时间 |
| `jti` | JWT ID | Token 唯一标识 |

**公开声明 (Public Claims)**: 在 IANA JSON Web Token Registry 注册或使用 Collision-Resistant Name (如 URI)。

**私有声明 (Private Claims)**: 双方约定的自定义声明。

### 1.3 Signature

签名生成公式:

```
signature = HMAC-SHA256(
    base64urlEncode(header) + "." + base64urlEncode(payload),
    secret
)
```

对于非对称算法 (RS256/ES256):
```
signature = RSA-SHA256(
    base64urlEncode(header) + "." + base64urlEncode(payload),
    privateKey
)
```

---

## 2. JWT 识别

### 2.1 字符特征

```
eyJ... (Base64URL 编码的 Header, 通常以 eyJ 开头)
```

JWT 字符串总是以 `eyJ` 开头（因为 `{"alg":` 的 Base64URL 编码），后面跟着一段字符串和 `.`。

### 2.2 代码模式

#### 前端生成 JWT

```javascript
// jsonwebtoken (Node.js)
const jwt = require('jsonwebtoken')
const token = jwt.sign(payload, secretOrPrivateKey, {
    algorithm: 'HS256',  // 或 RS256, ES256
    expiresIn: '1h'
})

// jose (JavaScript Object Signing and Encryption)
const { SignJWT } = require('jose')
const token = await new SignJWT(payload)
    .setProtectedHeader({alg: 'HS256'})
    .sign(secret)

// jsrsasign
const token = KJUR.jws.JWS.sign('HS256', payload, secret)
```

#### 前端验证/解码 JWT

```javascript
// jsonwebtoken
const decoded = jwt.verify(token, secretOrPublicKey)
const payload = jwt.decode(token)  // 不验证签名！

// jose
const { payload } = await jwtVerify(token, key)

// jwt-decode (前端常用，仅解码)
const payload = jwt_decode(token)
```

#### Token 存储

```javascript
// localStorage (常见但不安全)
localStorage.setItem('token', token)

// sessionStorage
sessionStorage.setItem('token', token)

// cookie
document.cookie = `token=${token}; path=/; Secure; HttpOnly; SameSite=Strict`

// 内存 (最安全)
let token = null
function setToken(t) { token = t }
function getToken() { return token }
```

#### Token 传输

```javascript
// Authorization header (标准方式)
fetch('/api/data', {
    headers: {
        'Authorization': 'Bearer ' + token
    }
})

// Cookie (自动携带)
// 或自定义头
fetch('/api/data', {
    headers: {
        'X-Auth-Token': token
    }
})
```

---

## 3. 常见攻击面

### 3.1 alg: none

攻击者将 header 中的 `alg` 修改为 `"none"`，使得服务端不验证签名。

**检测**:
```json
{"alg":"none","typ":"JWT"}
```

**修复**:
- 验证 JWT 时拒绝 `alg: "none"`
- 明确允许的算法列表，拒绝其余

### 3.2 弱密钥爆破

HMAC 算法 (HS256/HS384/HS512) 使用对称密钥，如果密钥强度不足，可被爆破。

**检测**: 在代码中发现 JWT 或签名密钥为简单字符串。

**修复**: 使用足够强度的密钥（>= 256 bit 随机），优先使用 RS256 或 ES256。

### 3.3 kid 注入

`kid` (Key ID) 头部用于从密钥库中查找密钥。如果其值被直接用于文件操作或数据库查询，可能引发注入攻击。

**检测**:
```json
{"alg":"HS256","kid":"../../../etc/passwd"}  // 路径遍历
{"alg":"HS256","kid":"' OR '1'='1"}          // SQL 注入
```

**修复**: 验证 kid 格式，不使用 kid 直接操作文件系统或数据库。

### 3.4 JWK 注入

如果服务器接受 header 中的 `jwk` 字段并使用其中的公钥验证签名，攻击者可以注入自己的公钥。

**检测**:
```json
{
  "alg":"RS256",
  "jwk": {
    "kty":"RSA",
    "n":"...",
    "e":"AQAB",
    "alg":"RS256"
  }
}
```

**修复**: 不信任 header 中的 jwk，使用白名单的密钥源。

### 3.5 jku (JWK Set URL) 未验证

服务器从 `jku` 指定的 URL 获取 JWK Set。如果 URL 不受信任，可被用于获取攻击者控制的公钥。

**检测**: header 中包含 `jku` 字段。

**修复**: 验证 jku URL 在白名单中，或禁止使用 jku。

### 3.6 过期验证缺失

服务器未验证 `exp` 声明，允许使用已过期的 Token。

**检测**: JWT payload 中包含 `exp` 字段，但代码中调用 `jwt.verify()` 时未检查错误，或使用 `jwt.decode()` 替代 `jwt.verify()`。

### 3.7 算法混淆攻击

当服务器使用 RS256 (非对称) 时，如果攻击者将 `alg` 改为 HS256 (对称)，服务器可能使用公钥（通常是公开的）作为 HMAC 密钥来验证签名。

**检测**: 接收 JWT 的服务端同时支持 RS256 和 HS256。

**修复**: 强制使用非对称算法时验证算法类型，不根据 header 动态切换算法验证逻辑。

### 3.8 敏感信息泄露

Payload 中包含敏感字段:

```json
{
  "sub": "1234567890",
  "name": "John Doe",
  "role": "admin",
  "password": "plaintext_password",  // 危险！
  "secretKey": "sk_test_xxxx"         // 危险！
}
```

**检测**: JWT payload 的解码内容。

### 3.9 CSRF 结合 JWT

JWT 存储在 Cookie 中，浏览器自动发送 Cookie，导致 CSRF 攻击。

**检测**: Cookie 中的 Token 未设置 `SameSite=Strict` 或 `SameSite=Lax`。

---

## 4. 安全配置指南

### 4.1 算法选择

| 场景 | 推荐算法 | 说明 |
|------|---------|------|
| 服务端签发生成，服务端验证 | HS256 | 对称，简单高效 |
| 多方验证，不共享密钥 | RS256 / ES256 | 非对称，公钥验证 |
| 前端生成 Token | 不应发生 | Token 应由服务端生成 |

### 4.2 jsonwebtoken 安全配置

```javascript
// 安全配置
const token = jwt.sign(
    { userId: user.id, role: user.role },
    secret,
    {
        algorithm: 'HS256',       // 明确指定算法
        expiresIn: '1h',          // 设置过期时间
        issuer: 'your-app',       // 设置签发者
        audience: 'your-client',  // 设置接收方
        jwtid: uuid.v4()          // 唯一 Token ID
    }
)

// 安全验证
const decoded = jwt.verify(token, secret, {
    algorithms: ['HS256'],        // 限制允许的算法！
    issuer: 'your-app',
    audience: 'your-client'
})
```

### 4.3 安全参数速查

| 参数 | 安全设置 | 风险 |
|------|---------|------|
| `algorithms` | 明确允许列表，如 `['HS256']` | 允许 `none` 或混合算法 |
| `expiresIn` | 设置合理过期时间 | 无过期或无限制过期 |
| `audience` | 验证 target 客户端 | 未验证导致 Token 被重放 |
| `issuer` | 验证签发者 | 未验证导致跨应用使用 |
| `subject` | 验证用户 | 未验证导致用户混淆 |
| `algorithms` 含 `RS256` 和 `HS256` | **不要同时启用** | 算法混淆攻击 |

---

## 5. 分析检查清单

在分析 JWT 相关实现时，逐一检查以下项目:

### 5.1 Token 生成

- [ ] Token 由服务端生成（前端不应生成 JWT）
- [ ] 使用了安全的签名算法（HS256/RS256/ES256，非 HS512 但不推荐 HS1）
- [ ] 密钥强度足够
- [ ] 设置了 `exp` (过期时间)
- [ ] 设置了 `iat` (签发时间)
- [ ] 使用了 `jti` 防止重放
- [ ] Payload 不包含敏感信息

### 5.2 Token 传输

- [ ] 使用 `Authorization: Bearer` header 传输
- [ ] 不通过 URL query string 传输
- [ ] 不通过 POST body 传输
- [ ] 传输使用 HTTPS

### 5.3 Token 存储

- [ ] 优先存储在 HttpOnly Cookie 或内存中
- [ ] 不存储在 localStorage（存在 XSS 泄露风险）
- [ ] 若使用 Cookie，设置 Secure + HttpOnly + SameSite=Strict

### 5.4 Token 验证

- [ ] 验证 `alg` 是否在白名单中
- [ ] 拒绝 `alg: none`
- [ ] 验证 `exp`
- [ ] 验证 `nbf`（如存在）
- [ ] 验证 `iss`（如存在）
- [ ] 验证 `aud`（如存在）
- [ ] 不使用 `jku` 和 `jwk` 动态获取密钥
- [ ] 验证 `kid` 格式安全（无注入风险）

### 5.5 Token 刷新

- [ ] 刷新 Token 也是 JWT（refresh token）
- [ ] 刷新 Token 有更长的过期时间但可撤销
- [ ] 刷新 Token 使用一次后失效（轮换）
- [ ] 刷新 Token 存储在安全位置

---

## 6. JWT 解码参考

| Base64URL 字符 | 原始 Base64 字符 | 说明 |
|---------------|-----------------|------|
| `-` | `+` | 第 62 字符替换 |
| `_` | `/` | 第 63 字符替换 |
| 去除末尾 `=` | `=` padding | padding 被移除 |

解码步骤:
1. 按 `.` 分割
2. 对每段进行 Base64URL → Base64 转换
3. 标准 Base64 解码

> **注意**: 第 1 段 (header) 总是以 `eyJ` 开头，对应 JSON 的 `{"` 字符。
