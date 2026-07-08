# Analyze Crypto — 加密分析 Prompt

## 目的

对输入内容中的客户端加密实现进行系统性分析。

## 输入

检测后的输入类型和分析范围内的相关内容。

## 参考知识

分析时查阅 `knowledge/crypto-algorithms.md` 获取各算法的代码特征、安全参数和风险速查表。

风险编号体系参考 `knowledge/risk-catalog.md`（C-001 ~ C-012）。

## 分析步骤

### Step 1: 算法识别

从代码中扫描并识别加密算法。按以下类别逐一排查:

1. **对称加密**: AES-CBC / AES-ECB / AES-GCM / AES-CTR / DES / 3DES / SM4
2. **非对称加密**: RSA-OAEP / RSA-PKCS1v1.5 / SM2 / ECC / ECDH
3. **哈希函数**: MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512 / SM3
4. **消息认证码**: HMAC-MD5 / HMAC-SHA1 / HMAC-SHA256 / HMAC-SHA512
5. **密钥派生**: PBKDF2 / Scrypt / HKDF / Argon2
6. **编码类**: Base64 / Base64URL / Hex （标记为非安全相关）

每个算法记录: 名称、模式、填充方式、库、代码位置。

### Step 2: 密钥和参数提取

逐项提取并评估:

- **密钥**: 来源（硬编码/动态/下发）、长度、存储方式、是否泄露
- **IV**: 来源（固定/随机）、长度（AES 应为 16 bytes）、是否复用
- **Salt**: 来源（固定/随机）、用途、是否缺失
- **其他**: PBKDF2 迭代次数、GCM tagLength、CTR 计数器

### Step 3: 安全评估

对照 `knowledge/risk-catalog.md` 中的 CRYPTO 类（C-001 ~ C-012）逐项排查。重点关注:

**高风险信号**: ECB 模式 / 固定 IV / 密钥硬编码 / 私钥泄露 / MD5/SHA-1 用于安全场景 / PKCS1v1.5 填充 / 无参数指定时 CryptoJS/SM4 默认 ECB / GCM IV 复用

**中风险信号**: Math.random 用于加密 / 密钥长度不足 / CBC 无 MAC / PBKDF2 迭代 < 10000

### Step 4: 输出格式

每个加密发现输出以下格式:

```markdown
### 发现 N: [算法名称] — [风险摘要]

| 属性 | 值 |
|------|-----|
| 算法 | ... |
| 库 | ... |
| 密钥来源 | ... |
| IV | ... |
| 填充 | ... |
| 风险等级 | ... |
| 风险编号 | ... |

**分析**: ...

**修复建议**:
1. ...
```

### Step 5: 重点检查

- 每个加密操作的参数是否完整
- 密钥的生命周期管理
- 加密结果如何传输（是否附带 IV）
- 是否实现了认证加密
- 加密和签名/编码的组合顺序是否正确
