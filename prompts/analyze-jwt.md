# Analyze JWT — JWT 分析 Prompt

## 目的

分析 JWT Token 的结构、签名、声明和安全配置。

## 输入

JWT 字符串或 JWT 相关的代码实现。

## 参考知识

分析时查阅 `knowledge/jwt-analysis.md` 获取 JWT 攻击面列表和安全配置清单。

风险编号体系参考 `knowledge/risk-catalog.md`（J-001 ~ J-007）。

## 分析步骤

### Step 1: 识别和提取 JWT

**从字符串中提取**: 查找 `xxxxx.yyyyy.zzzzz` 格式字符串（通常以 `eyJ` 开头）。

**从代码中提取**: 搜索 `jwt.sign` / `jwt.verify` / `jwt_decode` 以及 `jsonwebtoken` / `jose` / `jsrsasign` 等库调用。

### Step 2: 解码并分析 Header

将第一段 Base64URL 解码为 JSON，检查:

- `alg` 是否为 "none"？ → J-001
- `kid` 是否可能被注入？ → J-003
- `jku` 是否指向不受信任的 URL？ → J-005
- `jwk` 是否存在（内嵌公钥）？ → J-004

### Step 3: 解码并分析 Payload

将第二段 Base64URL 解码为 JSON，检查:

- `exp` 是否存在且合理？ → J-006
- `nbf` 是否存在且合理？
- `aud` 是否匹配？`iss` 是否可信？
- `jti` 是否存在（防重放）？
- Payload 中是否包含敏感信息？ → J-007

### Step 4: 分析签名

**对称算法** (HS256/HS384/HS512): 密钥是否硬编码？长度是否足够？存在算法混淆攻击可能？

**非对称算法** (RS256/ES256): 公钥来源是否可信？私钥是否泄露？JWKS 端点是否可信？

### Step 5: 分析代码实现

- Token 生成时是否指定了 algorithm、expiresIn、issuer？
- Token 验证时是否限制了算法白名单？是否验证了 exp/iss/aud？
- 是否使用了 `jwt.decode()` 代替 `jwt.verify()`？
- Token 存储位置 (localStorage / sessionStorage / cookie / 内存)
- Cookie 安全属性 (Secure / HttpOnly / SameSite)

### Step 6: 输出格式

#### JWT 结构

| 部分 | 原始 (Base64URL) | 解码后 |
|------|-----------------|--------|
| Header | ... | ... |
| Payload | ... | ... |
| Signature | ... | [二进制签名数据] |

#### 安全评估

列出所有 JWT 相关的安全发现，引用 risk-catalog.md 中的风险编号。
