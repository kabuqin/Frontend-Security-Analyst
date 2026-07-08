# Risk Catalog — 前端安全风险分类目录

> 统一的风险分类目录。每个风险条目包含: 风险编号、名称、描述、严重等级、检测方法、修复建议。

---

## 风险等级定义

| 等级 | 标签 | 说明 |
|------|------|------|
| CRITICAL | 严重 | 可导致直接的系统完全受损、数据泄露、权限提升 |
| HIGH | 高危 | 可导致敏感信息泄露、认证绕过、重要功能被滥用 |
| MEDIUM | 中危 | 在特定条件下可被利用的安全缺陷 |
| LOW | 低危 | 安全最佳实践缺失，但利用难度高或影响有限 |
| INFO | 信息 | 仅供安全参考，非直接风险 |

---

## CRYPTO — 密码学风险

### C-001 固定 IV

- **名称**: 固定初始化向量 (Fixed IV)
- **描述**: 在 CBC/CTR/GCM 等模式中使用固定 IV，违反语义安全要求。攻击者可分析密文模式，推断明文信息。
- **严重等级**: HIGH
- **检测方法**: 在代码中发现 IV 为常量字符串或重复使用的变量
- **修复建议**: 每个加密操作使用 `crypto.getRandomValues()` 生成新的随机 IV

### C-002 ECB 模式

- **名称**: ECB 加密模式 (ECB Mode)
- **描述**: 使用 ECB 模式加密，相同的明文块产生相同的密文块，泄露明文模式信息。
- **严重等级**: HIGH
- **检测方法**: `mode:ECB` 或 CryptoJS 未指定 mode 参数（默认 ECB）
- **修复建议**: 使用 CBC 或 GCM 模式，并配合随机 IV

### C-003 弱密钥长度

- **名称**: 密钥长度不足 (Weak Key Length)
- **描述**: DES (56-bit) 或 RSA < 2048 bit 等短密钥，可被暴力破解。
- **严重等级**: CRITICAL (DES), HIGH (RSA-1024)
- **检测方法**: 检查密钥生成或导入时的长度参数
- **修复建议**: 使用 AES-256 或 RSA-2048+ 等足够长度的密钥

### C-004 硬编码密钥

- **名称**: 硬编码密钥 (Hardcoded Key)
- **描述**: 密钥以字符串或字节数组形式直接出现在源代码中。
- **严重等级**: CRITICAL
- **检测方法**: 代码中发现字符串或字节数组形式的密钥
- **修复建议**: 密钥应从服务端动态获取，或使用密钥协商协议

### C-005 私钥泄露

- **名称**: 客户端私钥泄露 (Private Key Leakage)
- **描述**: RSA 私钥、HMAC Secret、签名私钥等敏感凭证在客户端 JavaScript 中暴露。
- **严重等级**: CRITICAL
- **检测方法**: 代码中出现 `-----BEGIN RSA PRIVATE KEY-----` 等私钥格式
- **修复建议**: 私钥绝不应存储在客户端。使用非对称加密时，客户端仅存储公钥

### C-006 弱随机数

- **名称**: 弱随机数生成 (Weak Random Number Generation)
- **描述**: 使用 `Math.random()` 生成密钥、IV、nonce 等安全敏感随机值。`Math.random()` 不是密码学安全的随机数生成器 (CSPRNG)。
- **严重等级**: HIGH
- **检测方法**: 在加密/签名相关代码中发现 `Math.random()`
- **修复建议**: 使用 `crypto.getRandomValues()` (浏览器) 或 `crypto.randomBytes()` (Node.js)

### C-007 MD5 用于安全场景

- **名称**: MD5 用于安全敏感场景 (MD5 for Security)
- **描述**: 将 MD5 用于签名、密码哈希或证书验证。MD5 已被完全攻破（碰撞攻击）。
- **严重等级**: HIGH (签名/密码), MEDIUM (完整性校验)
- **检测方法**: 签名或认证相关代码中出现 `CryptoJS.MD5()` 或 `md5()`
- **修复建议**: 使用 SHA-256 替代 MD5，密码哈希使用 bcrypt/argon2

### C-008 SHA-1 用于安全场景

- **名称**: SHA-1 用于安全敏感场景 (SHA-1 for Security)
- **描述**: 将 SHA-1 用于数字签名或证书验证。SHA-1 已被实际碰撞攻击证明不安全。
- **严重等级**: HIGH (签名), MEDIUM (完整性校验)
- **检测方法**: 发现 `SHA-1` 或 `SHA1` 用于签名/证书
- **修复建议**: 使用 SHA-256 及以上算法

### C-009 不安全的 RSA 填充

- **名称**: RSA 使用 PKCS1v1.5 填充 (Insecure RSA Padding)
- **描述**: RSA 使用 PKCS1v1.5 填充存在 Bleichenbacher 攻击风险。
- **严重等级**: HIGH
- **检测方法**: `RSAES-PKCS1-v1_5` 或 JSEncrypt 默认填充
- **修复建议**: 使用 RSA-OAEP 填充方案

### C-010 CryptoJS 默认 ECB

- **名称**: CryptoJS 默认使用 ECB 模式 (CryptoJS Default ECB)
- **描述**: `CryptoJS.AES.encrypt(data, key)` 不传 mode 参数时默认使用 ECB 模式。
- **严重等级**: HIGH
- **检测方法**: `CryptoJS.AES.encrypt` 调用缺少 mode 参数
- **修复建议**: 明确指定 `mode: CryptoJS.mode.CBC` 并传递 `iv`

### C-011 AES-GCM IV 复用

- **名称**: AES-GCM IV 复用 (GCM IV Reuse)
- **描述**: GCM 模式下复用 IV 会完全破坏安全性，可恢复密钥。
- **严重等级**: CRITICAL
- **检测方法**: 检查 IV 生成逻辑是否可能产生重复值
- **修复建议**: IV 使用 12 字节随机值，每次加密重新生成

### C-012 SM4 默认 ECB

- **名称**: SM4 默认使用 ECB 模式 (SM4 Default ECB)
- **描述**: `sm-crypto` 的 `sm4.encrypt()` 不传 mode 参数时默认使用 ECB 模式。
- **严重等级**: HIGH
- **检测方法**: `sm4.encrypt()` 调用缺少 mode 和 iv 参数
- **修复建议**: 明确指定 `mode: 'cbc'` 并传递随机 IV

---

## JWT — JWT 相关风险

### J-001 alg: none

- **名称**: JWT 使用 "none" 算法 (JWT Algorithm None)
- **描述**: JWT header 中设置 `"alg":"none"` 可绕过签名验证。
- **严重等级**: CRITICAL
- **检测方法**: JWT header 的 alg 字段为 "none"
- **修复建议**: 服务端验证 JWT 时拒绝 "none" 算法

### J-002 弱 HMAC 密钥

- **名称**: JWT HMAC 密钥强度不足 (Weak HMAC Secret)
- **描述**: HMAC 签名密钥为简单字符串（如 "secret"、"123456"），可被爆破。
- **严重等级**: HIGH
- **检测方法**: 代码中发现短字符串或常见词用作 JWT secret
- **修复建议**: 使用 >= 256 bit 随机密钥，优先使用 RS256/ES256

### J-003 kid 注入

- **名称**: JWT kid 参数注入 (kid Injection)
- **描述**: kid (Key ID) 值被直接用于文件操作或数据库查询，可造成路径遍历或注入。
- **严重等级**: HIGH
- **检测方法**: JWT header 包含 kid 字段，且服务端直接使用 kid 值
- **修复建议**: 验证 kid 格式，不使用 kid 操作文件系统或数据库

### J-004 JWK 注入

- **名称**: JWT JWK 嵌入公钥注入 (JWK Injection)
- **描述**: 服务端接受 JWT header 中的 jwk 字段并使用其中的公钥验证签名，攻击者可注入自己的公钥。
- **严重等级**: CRITICAL
- **检测方法**: JWT header 包含 jwk 字段
- **修复建议**: 不信任 header 中的 jwk，使用白名单密钥源

### J-005 算法混淆攻击

- **名称**: JWT 算法混淆攻击 (Algorithm Confusion)
- **描述**: 服务端同时支持 RS256 和 HS256，攻击者可将 alg 改为 HS256 并使用公钥作为 HMAC 密钥绕过验证。
- **严重等级**: CRITICAL
- **检测方法**: 服务端代码同时启用 HS256 和 RS256
- **修复建议**: 限制允许的算法列表，不根据 header 动态切换验证算法

### J-006 过期验证缺失

- **名称**: JWT 过期验证缺失 (Missing Expiration Validation)
- **描述**: 未验证 JWT 的 `exp` (expiration) 声明，允许使用已过期的 Token。
- **严重等级**: HIGH
- **检测方法**: 使用 `jwt.decode()` 而非 `jwt.verify()`，或未检查错误
- **修复建议**: 使用 `jwt.verify()` 并检查错误，或手动验证 exp

### J-007 Payload 敏感信息

- **名称**: JWT Payload 包含敏感信息 (Sensitive Data in Payload)
- **描述**: JWT payload 中包含密码、密钥等敏感数据。Payload 仅 Base64 编码，非加密。
- **严重等级**: HIGH
- **检测方法**: 解码 JWT payload 后发现敏感字段
- **修复建议**: 不在 JWT payload 中存储敏感信息，使用引用标识

---

## TOKEN — Token 相关风险

### T-001 Token 硬编码

- **名称**: Token 在前端硬编码 (Hardcoded Token)
- **描述**: API Token、Access Token 等以字符串形式直接出现在 JavaScript 代码中。
- **严重等级**: CRITICAL
- **检测方法**: 代码中发现静态 Token 字符串
- **修复建议**: Token 应在认证流程中动态获取

### T-002 不安全 Token 存储

- **名称**: Token 存储在不安全位置 (Insecure Token Storage)
- **描述**: Token 存储在 `localStorage` 或 `sessionStorage`，无 XSS 防护。
- **严重等级**: HIGH
- **检测方法**: `localStorage.setItem('token', ...)` 或 `sessionStorage.setItem('token', ...)`
- **修复建议**: 优先使用 HttpOnly + Secure + SameSite Cookie 或内存存储

### T-003 Token 无过期

- **名称**: Token 无过期或过期时间过长 (No Token Expiration)
- **描述**: Token 未设置过期时间，或过期时间过长（超过 7 天）。
- **严重等级**: MEDIUM
- **检测方法**: 分析 Token 生成代码中缺失 expiresIn/exp 设置
- **修复建议**: 设置合理的 Token 过期时间（Access Token 建议 1h）

### T-004 Token URL 泄露

- **名称**: Token 在 URL 中传递 (Token in URL)
- **描述**: Token 作为 URL query string 参数传递，可能被 Referer header、浏览器历史、日志记录泄露。
- **严重等级**: HIGH
- **检测方法**: URL 中包含 `token`、`access_token`、`jwt` 等参数
- **修复建议**: Token 应放入 `Authorization: Bearer` header

### T-005 刷新 Token 未轮换

- **名称**: 刷新 Token 未轮换 (Refresh Token Rotation Missing)
- **描述**: 刷新 Token 可被重复使用，不存在轮换机制。
- **严重等级**: MEDIUM
- **检测方法**: 检查 Token 刷新逻辑是否废弃旧的 refresh token
- **修复建议**: 每次刷新时返回新的 refresh token，废弃旧的

### T-006 Session 固定

- **名称**: Session 固定攻击 (Session Fixation)
- **描述**: 登录前后 Session ID 未变更，攻击者可诱使用户使用攻击者指定的 Session。
- **严重等级**: HIGH
- **检测方法**: 对比登录请求前后的 Cookie/Session ID 是否一致
- **修复建议**: 登录成功后重新生成 Session ID

---

## SIGN — API 签名风险

### S-001 签名密钥泄露

- **名称**: API 签名密钥在客户端泄露 (Signature Key Leakage)
- **描述**: 签名使用的密钥在 JavaScript 代码中硬编码。
- **严重等级**: CRITICAL
- **检测方法**: 签名函数中发现硬编码的 secret/appSecret
- **修复建议**: 签名密钥不应存储在客户端，应通过服务端代理签名

### S-002 重放攻击风险

- **名称**: 签名缺少重放防护 (No Replay Protection)
- **描述**: 签名方案中不包含时间戳或 nonce，允许请求重放。
- **严重等级**: HIGH
- **检测方法**: 签名参数中缺少 timestamp 和 nonce
- **修复建议**: 在签名中加入时间戳和随机数，服务端验证

### S-003 签名覆盖不足

- **名称**: 签名未覆盖所有关键参数 (Insufficient Signing Coverage)
- **描述**: 请求中的关键参数未参与签名，允许参数被篡改而不影响签名验证。
- **严重等级**: HIGH
- **检测方法**: 分析签名函数中使用的参数列表，与请求参数对比
- **修复建议**: 所有关键请求参数参与签名

### S-004 MD5 签名

- **名称**: 使用 MD5 进行 API 签名 (MD5 Signature)
- **描述**: 签名算法使用 MD5，存在碰撞攻击风险。
- **严重等级**: HIGH
- **检测方法**: 签名代码中包含 `CryptoJS.MD5()` 或 `md5()`
- **修复建议**: 使用 HMAC-SHA256 替代 MD5

### S-005 签名验证缺失

- **名称**: 服务端未验证签名 (Missing Signature Verification)
- **描述**: 客户端生成了签名但服务端未验证，签名形同虚设。
- **严重等级**: CRITICAL
- **检测方法**: 分析代码发现客户端签名函数但无匹配的服务端验证逻辑
- **修复建议**: 服务端实现签名验证

---

## AUTH — 认证流程风险

### A-001 前端认证绕过

- **名称**: 认证逻辑完全在前端实现 (Client-Side Auth Only)
- **描述**: 认证检查完全在前端实现，服务端不验证用户身份。仅通过 UI 隐藏未授权功能。
- **严重等级**: CRITICAL
- **检测方法**: 函数如 `checkAuth()`、`isLoggedIn()` 仅依赖前端变量
- **修复建议**: 所有敏感操作由后端验证用户身份和权限

### A-002 密码明文传输

- **名称**: 密码明文传输 (Plaintext Password Transmission)
- **描述**: 登录请求中密码以明文发送，无任何加密保护（HTTPS 除外）。
- **严重等级**: HIGH
- **检测方法**: POST body 中发现 `password=user_input` 未经加密处理
- **修复建议**: 即使使用 HTTPS，也建议在前端对密码进行哈希或加密

### A-003 凭证硬编码

- **名称**: 凭证在前端硬编码 (Hardcoded Credentials)
- **描述**: 用户名、密码、API Key 等登录凭证以字符串形式直接出现在代码中。
- **严重等级**: CRITICAL
- **检测方法**: 代码中发现用户名/密码字符串对或 API Key
- **修复建议**: 凭证通过认证流程动态获取，不在代码中硬编码

### A-004 OAuth CSRF (缺少 state)

- **名称**: OAuth CSRF 攻击 — 缺少 state 参数 (Missing OAuth State)
- **描述**: OAuth 授权请求中缺少 state 参数，攻击者可实施 CSRF 攻击，绑定受害者账户到攻击者会话。
- **严重等级**: HIGH
- **检测方法**: OAuth 授权请求 URL 中缺少 `state` 参数
- **修复建议**: 生成加密随机 state，在回调中严格比对

### A-005 OAuth redirect_uri 开放重定向

- **名称**: OAuth redirect_uri 开放重定向 (Open Redirect)
- **描述**: redirect_uri 参数验证不严格，允许攻击者劫持授权码。
- **严重等级**: HIGH
- **检测方法**: redirect_uri 使用通配符或动态拼接
- **修复建议**: 精确验证 redirect_uri 在白名单中

### A-006 MFA 绕过

- **名称**: 多因素认证可绕过 (MFA Bypass)
- **描述**: MFA 认证逻辑存在绕过路径（如跳过 MFA 步骤、直接调用 API）。
- **严重等级**: CRITICAL
- **检测方法**: 分析认证流程中 MFA 步骤的可跳过性
- **修复建议**: MFA 验证应在服务端严格执行，不可跳过

---

## LEAK — 信息泄露风险

### L-001 Source Map 泄露

- **名称**: 生产环境 Source Map 泄露 (Source Map Exposure)
- **描述**: 生产环境部署了 .map 文件，攻击者可下载并还原完整源代码。
- **严重等级**: CRITICAL (含 sourcesContent), HIGH (无 sourcesContent)
- **检测方法**: JavaScript 文件中保留 `sourceMappingURL` 注释
- **修复建议**: 生产环境移除 .map 文件或限制访问

### L-002 API Key 泄露

- **名称**: 第三方 API Key 在前端泄露 (API Key Leakage)
- **描述**: 第三方服务的 API Key、Access Key 等凭证在前端代码中。
- **严重等级**: HIGH
- **检测方法**: `LTAI`、`AKIA`、`sk_live_`、`sk_test_` 等模式
- **修复建议**: 通过后端代理 API 请求，不直接暴露 API Key

### L-003 内网地址泄露

- **名称**: JavaScript 中包含内网地址 (Internal IP Exposure)
- **描述**: 代码中包含内部 IP 地址、内网域名、开发环境 URL。
- **严重等级**: MEDIUM
- **检测方法**: 源代码中的 `192.168.`、`10.`、`172.`、`localhost`、`dev.` 模式
- **修复建议**: 使用环境变量管理不同环境的配置

### L-004 调试接口暴露

- **名称**: 调试/测试接口在生产环境暴露 (Debug Endpoint Exposure)
- **描述**: 生产环境的 JavaScript 中包含测试端点、debug 接口、mock 数据。
- **严重等级**: HIGH
- **检测方法**: 代码中的 `/debug`、`/test`、`/mock`、`/admin` 端点
- **修复建议**: 移除生产代码中的调试功能

### L-005 注释中敏感信息

- **名称**: 代码注释包含敏感信息 (Sensitive Info in Comments)
- **描述**: JavaScript 注释中包含密码、密钥、TODO 提醒、内部链接等。
- **严重等级**: MEDIUM
- **检测方法**: 扫描代码注释中的 `TODO:`、`FIXME:`、密码、URL
- **修复建议**: 移除注释中的敏感信息，使用外部问题追踪系统

---

## 风险索引

| 编号 | 名称 | 等级 |
|------|------|------|
| C-001 | 固定 IV | HIGH |
| C-002 | ECB 加密模式 | HIGH |
| C-003 | 弱密钥长度 | CRITICAL |
| C-004 | 硬编码密钥 | CRITICAL |
| C-005 | 私钥泄露 | CRITICAL |
| C-006 | 弱随机数 | HIGH |
| C-007 | MD5 用于安全场景 | HIGH |
| C-008 | SHA-1 用于安全场景 | HIGH |
| C-009 | 不安全的 RSA 填充 | HIGH |
| C-010 | CryptoJS 默认 ECB | HIGH |
| C-011 | AES-GCM IV 复用 | CRITICAL |
| C-012 | SM4 默认 ECB | HIGH |
| J-001 | JWT alg: none | CRITICAL |
| J-002 | 弱 HMAC 密钥 | HIGH |
| J-003 | kid 注入 | HIGH |
| J-004 | JWK 注入 | CRITICAL |
| J-005 | 算法混淆攻击 | CRITICAL |
| J-006 | 过期验证缺失 | HIGH |
| J-007 | Payload 敏感信息 | HIGH |
| T-001 | Token 硬编码 | CRITICAL |
| T-002 | 不安全 Token 存储 | HIGH |
| T-003 | Token 无过期 | MEDIUM |
| T-004 | Token URL 泄露 | HIGH |
| T-005 | 刷新 Token 未轮换 | MEDIUM |
| T-006 | Session 固定 | HIGH |
| S-001 | 签名密钥泄露 | CRITICAL |
| S-002 | 重放攻击风险 | HIGH |
| S-003 | 签名覆盖不足 | HIGH |
| S-004 | MD5 签名 | HIGH |
| S-005 | 签名验证缺失 | CRITICAL |
| A-001 | 前端认证绕过 | CRITICAL |
| A-002 | 密码明文传输 | HIGH |
| A-003 | 凭证硬编码 | CRITICAL |
| A-004 | OAuth CSRF (缺少 state) | HIGH |
| A-005 | OAuth 开放重定向 | HIGH |
| A-006 | MFA 绕过 | CRITICAL |
| L-001 | Source Map 泄露 | CRITICAL |
| L-002 | API Key 泄露 | HIGH |
| L-003 | 内网地址泄露 | MEDIUM |
| L-004 | 调试接口暴露 | HIGH |
| L-005 | 注释中敏感信息 | MEDIUM |
