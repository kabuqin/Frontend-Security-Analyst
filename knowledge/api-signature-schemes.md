# API Signature Schemes — API 签名方案分析知识

> 前端 API 签名方案的识别与分析方法。涵盖常见签名流程、参数提取、安全评估。

---

## 1. 签名方案概述

API 签名用于确保请求的完整性和真实性，防止请求被篡改。前端 API 签名方案通常涉及以下要素:

| 要素 | 说明 | 常见参数名 |
|------|------|-----------|
| 时间戳 | 防止重放攻击 | `timestamp`, `t`, `_t`, `time`, `ts` |
| 随机数 | 防止重放攻击 | `nonce`, `rand`, `random`, `_nonce` |
| 请求参数 | 签名的输入数据 | body / query string |
| 密钥 | 签名使用的凭证 | `secret`, `appSecret`, `key` |
| 签名算法 | 计算签名的方法 | MD5 / SHA / HMAC / RSA / SM2 |
| 签名值 | 最终的签名结果 | `sign`, `signature`, `_signature`, `sig` |

---

## 2. 常见签名方案

### 2.1 参数排序 + MD5 签名

最常见的简单签名方案。将所有参数排序后拼接，附加密钥，计算 MD5。

```javascript
function sign(params, secret) {
    // 1. 移除 sign 参数本身
    delete params.sign

    // 2. 按键名字典序排序
    const keys = Object.keys(params).sort()

    // 3. 拼接 key=value
    const parts = keys.map(key => `${key}=${params[key]}`)

    // 4. 附加密钥
    parts.push(`key=${secret}`)

    // 5. 或拼接后前后加密钥
    // const str = parts.join('&')
    // const raw = secret + str + secret

    // 6. 计算 MD5
    const raw = parts.join('&')
    const sign = CryptoJS.MD5(raw).toString()

    return sign
}

// 使用
const params = {
    timestamp: Date.now(),
    nonce: Math.random().toString(36),
    userId: '123',
    amount: '100'
}
params.sign = sign(params, 'mySecretKey')
```

**识别特征**:
- `Object.keys(obj).sort()` 或 `.sort()` 排序
- `key=value` 拼接模式
- 最后计算 MD5

**安全风险**:
- **MD5 碰撞**: 理论上可构造碰撞，伪造签名
- **密钥泄露**: 密钥在前端硬编码
- **重放攻击**: 若 timestamp 未参与签名或未验证
- **参数遗漏**: 某些关键参数未参与签名

### 2.2 时间戳 + Nonce + Body + HMAC 签名

更安全的方案，使用 HMAC 算法替代 MD5。

```javascript
async function signRequest(method, path, body, secret) {
    const timestamp = Date.now().toString()
    const nonce = generateRandomString(32)

    // 1. 构建待签名字符串
    const signStr = [
        method.toUpperCase(),    // HTTP 方法
        path,                     // 请求路径
        timestamp,                // 时间戳
        nonce,                    // 随机数
        JSON.stringify(body)      // 请求体
    ].join('\n')

    // 2. 计算 HMAC-SHA256
    const signature = CryptoJS.HmacSHA256(signStr, secret).toString(CryptoJS.enc.Hex)

    // 3. 返回签名结果和参数
    return {
        'X-Timestamp': timestamp,
        'X-Nonce': nonce,
        'X-Signature': signature
    }
}

// 使用
const headers = await signRequest('POST', '/api/order', orderData, appSecret)
fetch('/api/order', {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        ...headers
    },
    body: JSON.stringify(orderData)
})
```

**识别特征**:
- 拼接 `method + path + timestamp + nonce + body`
- 使用 HMAC-SHA256 而非简单 MD5
- 签名值放在自定义 header 中

**安全风险**:
- **密钥泄露**: 密钥在客户端硬编码
- **nonce 熵不足**: 使用 `Math.random()` 生成 nonce
- **body 序列化不一致**: JSON.stringify 的顺序未保证

### 2.3 阿里云/腾讯云风格签名

国内云服务商常见的签名方式，具有一定复杂性。

```javascript
// 简化版 — 阿里云签名风格
function aliSign(params, secret) {
    // 1. 去除 Sign 参数
    delete params.Sign

    // 2. 参数排序
    const sortedKeys = Object.keys(params).sort()

    // 3. 构造 Canonicalized Query String
    const canonicalized = sortedKeys
        .map(key => {
            const value = params[key]
            // 对 key 和 value 进行 URL 编码
            return `${percentEncode(key)}=${percentEncode(value)}`
        })
        .join('&')

    // 4. 构造 StringToSign
    const stringToSign = `${method}&${percentEncode('/')}&${percentEncode(canonicalized)}`

    // 5. 计算 HMAC-SHA1
    const signature = CryptoJS.HmacSHA1(stringToSign, secret + '&').toString(CryptoJS.enc.Base64)

    return signature
}
```

**识别特征**:
- URL 编码处理 (`encodeURIComponent` / `percentEncode`)
- 复杂的字符串拼接规则
- `StringToSign` 概念
- 使用 HMAC-SHA1

### 2.4 RSA 签名方案

使用 RSA 私钥进行签名，公钥验证。

```javascript
function rsaSign(data, privateKey) {
    // 使用 jsrsasign
    const sig = new KJUR.crypto.Signature({'alg': 'SHA256withRSA'})
    sig.init(privateKey)
    sig.update(data)
    return sig.sign()

    // 或使用 jsencrypt + 自定义
}

// 请求
const signStr = `${method}&${path}&${timestamp}&${body}`
const signature = rsaSign(signStr, clientPrivateKey)

fetch('/api/data', {
    headers: {
        'X-Signature': signature,
        'X-Timestamp': timestamp
    }
})
```

**识别特征**:
- 使用 RSA 算法 (非对称签名)
- `SHA256withRSA` 算法名出现
- `KJUR.crypto.Signature` 方法

**安全风险**:
- **私钥泄露**: RSA 私钥在前端代码中泄露 — 这是 CRITICAL 风险
- **公钥未验证**: 客户端可能未验证服务端返回的公钥

### 2.5 SM2 国密签名

```javascript
const sm2 = require('sm-crypto').sm2

function sm2Sign(data, privateKey) {
    const sig = sm2.doSignature(data, privateKey)
    return sig  // hex string
}

// 请求
const signData = `${timestamp}${nonce}${JSON.stringify(body)}`
const signature = sm2Sign(signData, privateKey)
```

**识别特征**:
- `sm2.doSignature` / `sm2.doSign`
- 国密相关库

---

## 3. 签名流程重建方法

在分析未知签名方案时，按照以下步骤重建:

### Step 1: 识别签名参数

在请求参数中查找以下模式的 key:

| 模式 | 可能参数名 |
|------|-----------|
| sign* | sign, signature, _signature, signData, signed |
| time* | timestamp, ts, t, time, date |
| nonce* | nonce, nonceStr, random, rand, _nonce |
| key* | appKey, app_key, appId, accessKey, access_key, ak |
| secret* | secret, appSecret, app_secret, sk |

### Step 2: 定位签名生成函数

在代码中搜索:
```
.sign
.signature
signature
CryptoJS.Hmac
CryptoJS.MD5
.sort()
.join('')
.concat
```

### Step 3: 追踪数据流

```
原始参数 (params)
    ↓
移除 sign 参数
    ↓
参数排序 (sort)
    ↓
参数拼接 (join)
    ↓
附加密钥 (secret)
    ↓
哈希计算 (MD5/SHA/HMAC)
    ↓
签名值 (sign)
```

### Step 4: 列出签名参数表

| 参数 | 是否参与签名 | 来源 | 说明 |
|------|------------|------|------|
| timestamp | 是 | 客户端生成 | UNIX 毫秒时间戳 |
| nonce | 是 | 客户端生成 | 32 位随机字符串 |
| userId | 是 | 用户输入 | 用户标识 |
| amount | 是 | 用户输入 | 金额 |
| sign | **否** | 计算得到 | 签名值本身 |

### Step 5: 评估安全性

- **防篡改**: 所有关键参数是否参与签名？
- **防重放**: 是否有 timestamp 和 nonce？服务端是否验证？
- **密钥安全**: 签名密钥是否暴露在客户端？
- **算法强度**: 是否使用弱算法 (MD5/SHA-1)？

---

## 4. 安全风险评估

| 风险 | 说明 | 严重等级 |
|------|------|---------|
| **签名密钥硬编码** | 密钥直接出现在 JavaScript 源代码中 | CRITICAL |
| **无时间戳** | 签名中无时间戳，无法防重放 | HIGH |
| **无 nonce** | 签名中无随机数，重放攻击窗口 | HIGH |
| **MD5 签名** | 使用 MD5 进行签名 (碰撞可伪造) | HIGH |
| **SHA-1 签名** | 使用 SHA-1 签名 (理论碰撞) | MEDIUM |
| **参数遗漏** | 关键请求参数未参与签名 | HIGH |
| **签名未验证** | 客户端计算了签名但服务端未验证 | CRITICAL |
| **重放窗口过大** | 时间戳验证窗口 > 5 分钟 | MEDIUM |
| **nonce 熵不足** | nonce 使用 `Math.random()` 生成 | MEDIUM |
| **签名覆盖性不足** | 请求体(body)未参与签名 | MEDIUM |
| **序列化不一致** | body 序列化方式导致签名不匹配 | LOW |

---

## 5. 常见库识别

| 代码模式 | 签名方案 |
|----------|---------|
| `CryptoJS.MD5(...)` + `.sort()` | 参数排序 + MD5 |
| `CryptoJS.HmacSHA256(...)` | HMAC-SHA256 签名 |
| `KJUR.crypto.Signature` + `RSA` | RSA 数字签名 |
| `sm2.doSignature()` | SM2 国密签名 |
| `createHash('md5').update(...)` | MD5 签名 (Node.js) |
| `createHmac('sha256', ...)` | HMAC-SHA256 (Node.js) |
| `jsrsasign` + `SHA256withRSA` | RSA-SHA256 签名 |
| `percentEncode()` + `HMAC-SHA1` | 云服务商风格签名 |

---

## 6. 签名分析检查清单

- [ ] 签名参数列表完全识别
- [ ] 签名生成流程完全重建
- [ ] 密钥来源和存储方式明确
- [ ] 签名算法强度评估
- [ ] 重放防护评估 (timestamp + nonce)
- [ ] 参数覆盖完整性评估
- [ ] 服务端验证推断
- [ ] 是否存在绕过签名的可能
