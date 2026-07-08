# Burp Export Format — Burp Suite 导出格式分析知识

> Burp Suite 导出数据格式解析与分析方法。

---

## 1. Burp Suite 请求/响应导出

### 1.1 基本格式

Burp Suite 的 "Copy as... → Copy to file" 功能导出的数据格式:

```
GET /api/login HTTP/1.1
Host: example.com
User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)
Accept: application/json
Accept-Language: en-US,en;q=0.9
Cookie: session=abc123
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNn72SZ7N8gV1IhDqBgKqnq5mP6TGjLgC_dSA3Q

======================================================
HTTP/1.1 200 OK
Content-Type: application/json
Set-Cookie: session=def456; Secure; HttpOnly
X-Request-Id: req-12345

{"token":"eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNn72SZ7N8gV1IhDqBgKqnq5mP6TGjLgC_dSA3Q","expiresIn":3600}
```

### 1.2 格式特征

| 特征 | 说明 |
|------|------|
| 请求行 | `METHOD PATH PROTOCOL` 格式 |
| 请求头 | 标准 HTTP header 格式 |
| 分隔符 | `===` / `---` 或 `======================================================` |
| 响应行 | `PROTOCOL STATUS_CODE STATUS_TEXT` |
| 响应头 | 标准 HTTP 响应 header |
| 空行 | 分隔 header 和 body |
| Base64 编码请求 | 某些场景下 body 可能是 Base64 编码 |

### 1.3 与 HAR 的对应关系

| Burp 字段 | HAR 字段 |
|-----------|---------|
| 请求行 (GET /api) | `request.method` + `request.url` |
| 请求头 | `request.headers[]` |
| 请求体 | `request.postData.text` |
| 响应行 (200 OK) | `response.status` + `response.statusText` |
| 响应头 | `response.headers[]` |
| 响应体 | `response.content.text` |

---

## 2. 分析方法

### 2.1 解析步骤

```
Step 1: 分隔请求和响应
        查找 ===...=== 分隔符或 HTTP/1.1 响应行
        ↓
Step 2: 解析请求
        - 提取 Method (GET/POST/PUT/DELETE)
        - 提取 Path (/api/login)
        - 提取 Protocol (HTTP/1.1)
        - 提取 Headers (Host, Cookie, Authorization, Content-Type)
        - 提取 Body (空行后的内容)
        ↓
Step 3: 解析响应
        - 提取 Protocol (HTTP/1.1, HTTP/2)
        - 提取 Status Code (200, 301, 401, 500)
        - 提取 Status Text (OK, Moved, Unauthorized)
        - 提取 Headers (Set-Cookie, Content-Type, CSP, CORS)
        - 提取 Body
        ↓
Step 4: 安全分析
        - 认证凭证分析
        - Token 分析
        - Cookie 安全属性
        - CORS 配置
        - CSP 策略
        - 敏感信息泄露
```

### 2.2 参数提取方法

从请求中提取参数的几种位置:

```http
// URL Query String
GET /api/login?username=admin&password=123456&timestamp=1700000000&sign=abc... HTTP/1.1

// POST Form Data
POST /api/login HTTP/1.1
Content-Type: application/x-www-form-urlencoded

username=admin&password=encrypted_value&sign=def...

// POST JSON Body
POST /api/login HTTP/1.1
Content-Type: application/json

{"username":"admin","password":"RSA_ENCRYPTED_VALUE","timestamp":1700000000}

// Headers
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
X-Signature: abcdef123456
X-Timestamp: 1700000000
X-Nonce: random123
```

---

## 3. 常见 Burp 导出场景

### 3.1 Intruder 攻击结果

```
GET /api/check?code=1234 HTTP/1.1
Host: example.com

======================================================
HTTP/1.1 200 OK
Content-Length: 10

correct=true

======================================================
GET /api/check?code=1235 HTTP/1.1
Host: example.com

======================================================
HTTP/1.1 200 OK
Content-Length: 11

correct=false
```

多个请求/响应对连续排列，用分隔符分开。

### 3.2 Repeater 手动请求

```
POST /api/reset-password HTTP/1.1
Host: example.com
Content-Type: application/json

{"email":"user@example.com","code":"123456","newPassword":"newpass123"}
```

单个请求/响应对。

### 3.3 Proxy 历史导出

包含完整的代理历史记录，格式同 Repeater 但包含多个条目。

---

## 4. 与 Base64 编码

Burp Suite 有时以 Base64 编码方式显示请求/响应内容:

```
POST /api/data HTTP/1.1
Host: example.com
Content-Type: application/json
Content-Transfer-Encoding: base64

eyJ1c2VybmFtZSI6ImFkbWluIiwicGFzc3dvcmQiOiIxMjM0NTYifQ==
```

**识别方法**: body 内容由 Base64 字符集组成，且长度是 4 的倍数。

---

## 5. 安全检查清单

针对 Burp 导出的每对请求/响应:

### 请求端
- [ ] 请求方法是否暴露敏感操作 (GET vs POST)
- [ ] URL query string 中是否有密码/Token 泄露
- [ ] Authorization header 类型和值
- [ ] Cookie 中的认证凭证
- [ ] 自定义 header 中的签名或认证信息
- [ ] POST body 中的敏感数据
- [ ] 是否存在加密/签名参数

### 响应端
- [ ] Set-Cookie 属性 (Secure/HttpOnly/SameSite)
- [ ] CORS header (Access-Control-Allow-Origin)
- [ ] CSP header (Content-Security-Policy)
- [ ] 响应 body 中的 Token、密钥泄露
- [ ] 错误信息中的堆栈/路径泄露
- [ ] 敏感数据在 body 中的明文传输

### 整体
- [ ] 请求链完整性和时序
- [ ] 认证流程的一致性
- [ ] 是否存在未加密的凭证传输
- [ ] TLS 版本 (是否强制 HTTPS)
