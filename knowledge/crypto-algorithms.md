# Crypto Algorithms — 前端加密算法识别与分析知识

> 前端安全分析中的加密算法识别参考。涵盖算法特征、代码模式、安全参数、常见误用。

---

## 目录

1. [AES (Advanced Encryption Standard)](#1-aes-advanced-encryption-standard)
2. [DES / 3DES (Data Encryption Standard)](#2-des--3des)
3. [RSA](#3-rsa)
4. [SM2 (国密非对称算法)](#4-sm2-国密非对称算法)
5. [SM4 (国密对称算法)](#5-sm4-国密对称算法)
6. [HMAC (Hash-based Message Authentication Code)](#6-hmac)
7. [SHA (Secure Hash Algorithms)](#7-sha)
8. [MD5](#8-md5)
9. [CryptoJS 通用识别](#9-cryptojs-通用识别)
10. [WebCrypto API 通用识别](#10-webcrypto-api-通用识别)
11. [SM3 (国密哈希算法)](#11-sm3-国密哈希算法)
12. [PBKDF2 / 密钥派生](#12-pbkdf2--密钥派生)

---

## 1. AES (Advanced Encryption Standard)

### 概述

AES 是前端安全分析中最常遇到的对称加密算法。AES 本身是安全的，安全性取决于**工作模式**、**密钥管理**和 **IV 使用方式**。

### 算法参数

| 参数 | 标准值 | 安全说明 |
|------|--------|---------|
| 密钥长度 | 128 / 192 / 256 bit | 128 及以上安全，推荐 256 |
| 分组大小 | 128 bit (16 bytes) | 固定值 |
| 工作模式 | CBC / GCM / CTR / ECB / CFB / OFB | GCM 推荐，ECB **不安全** |
| 填充方式 | PKCS7 / PKCS5 / ZeroPadding / NoPadding | PKCS7 标准 |
| IV 长度 | 16 bytes (128 bit) | 必须为随机数，不能固定 |

### 代码模式识别

#### CryptoJS

```javascript
// AES-CBC (常见)
CryptoJS.AES.encrypt(plaintext, key, {
    iv: iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7
})

// AES-ECB (不安全 — 缺少 IV)
CryptoJS.AES.encrypt(plaintext, key)  // 默认 ECB 模式！
CryptoJS.AES.encrypt(plaintext, key, {
    mode: CryptoJS.mode.ECB
})

// AES-GCM (相对少见)
CryptoJS.AES.encrypt(plaintext, key, {
    iv: iv,
    mode: CryptoJS.mode.GCM,
    tagLength: 128
})
```

#### WebCrypto API

```javascript
// AES-CBC
const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-CBC', false, ['encrypt'])
const encrypted = await crypto.subtle.encrypt({
    name: 'AES-CBC',
    iv: ivBytes  // 必须为 16 字节
}, key, plaintext)

// AES-GCM (推荐)
const encrypted = await crypto.subtle.encrypt({
    name: 'AES-GCM',
    iv: ivBytes,  // 推荐 12 字节
    tagLength: 128  // 认证标签长度
}, key, plaintext)

// AES-CTR
const encrypted = await crypto.subtle.encrypt({
    name: 'AES-CTR',
    counter: counterBytes,  // 16 字节计数器
    length: 64  // 计数器位数
}, key, plaintext)
```

### 安全风险

| 风险 | 检测方法 | 严重等级 |
|------|---------|---------|
| **ECB 模式** | 发现 `mode:ECB` 或 CryptoJS 默认参数（无 mode 指定） | HIGH |
| **固定 IV** | IV 在代码中硬编码为常量字符串 | HIGH |
| **IV 复用** | 多个加密操作使用相同 IV | HIGH |
| **短密钥** | 密钥长度小于 128 bit | CRITICAL |
| **密钥硬编码** | 密钥以字符串/字节数组形式直接出现在代码中 | CRITICAL |
| **CryptoJS 默认 ECB** | 调用 `CryptoJS.AES.encrypt` 时未传入 mode 参数 — 默认使用 ECB | HIGH |
| **CBC 无 MAC** | 使用 CBC 模式但无认证标签，存在 padding oracle 攻击 | MEDIUM |

### 识别特征总结

看代码中是否出现:
1. `CryptoJS.AES` → 标记为 AES
2. `crypto.subtle.encrypt` + `'AES-CBC'` / `'AES-GCM'` / `'AES-CTR'` → 标记为对应模式
3. `aes-js` / `aesjs` npm 包 → 标记为 AES
4. `node-forge` `cipher.createCipher('AES-CBC')` → 标记为 AES

---

## 2. DES / 3DES

### 概述

DES 是已被攻破的加密标准，56-bit 密钥可被暴力破解。虽然 3DES 安全性有所提升，但已被 NIST 标记为弃用，推荐使用 AES 替代。

### 算法参数

| 参数 | DES | 3DES |
|------|-----|------|
| 密钥长度 | 56 bit | 112 / 168 bit |
| 分组大小 | 64 bit (8 bytes) | 64 bit |
| 工作模式 | CBC / ECB / CFB / OFB | 同 DES |
| 安全性 | **不安全** | 弃用 |

### 代码模式识别

```javascript
// CryptoJS DES
CryptoJS.DES.encrypt(plaintext, key, {
    mode: CryptoJS.mode.CBC,
    iv: iv
})

// CryptoJS TripleDES
CryptoJS.TripleDES.encrypt(plaintext, key, {
    mode: CryptoJS.mode.CBC,
    iv: iv
})

// node-forge DES
forge.cipher.createCipher('DES-CBC', key)
```

### 安全风险

| 风险 | 严重等级 |
|------|---------|
| 使用 DES | CRITICAL (56-bit 密钥可爆破) |
| 使用 3DES | HIGH (弃用算法) |
| DES ECB 模式 | CRITICAL |

---

## 3. RSA

### 概述

RSA 是前端中最常见的非对称加密算法，通常用于加密对称密钥或少量数据。

### 算法参数

| 参数 | 标准值 | 安全说明 |
|------|--------|---------|
| 密钥长度 | 2048 / 4096 bit | 1024 及以下不安全 |
| 填充方案 | OAEP / PKCS1v1.5 | OAEP 安全，PKCS1v1.5 **不安全** |
| 用途 | encrypt / decrypt / sign / verify | 需区分使用场景 |

### 代码模式识别

#### WebCrypto API

```javascript
// RSA-OAEP (安全)
const key = await crypto.subtle.importKey('spki', publicKeyBytes, {
    name: 'RSA-OAEP',
    hash: 'SHA-256'  // 或 SHA-1（不安全）
}, false, ['encrypt'])

const encrypted = await crypto.subtle.encrypt({
    name: 'RSA-OAEP'
}, key, plaintext)

// RSA-PKCS1v1.5 (不安全)
const encrypted = await crypto.subtle.encrypt({
    name: 'RSAES-PKCS1-v1_5'
}, key, plaintext)

// RSA 签名
const signature = await crypto.subtle.sign({
    name: 'RSASSA-PKCS1-v1_5',
    hash: 'SHA-256'
}, privateKey, data)
```

#### JSEncrypt / Node-forge

```javascript
// JSEncrypt (常见于前端登录)
var encrypt = new JSEncrypt()
encrypt.setPublicKey(publicKeyPEM)
var encrypted = encrypt.encrypt(password)

// node-forge
forge.pki.publicKeyFromPem(pem)
var encrypted = publicKey.encrypt(data, 'RSA-OAEP')
```

#### 常见前端模式（公钥加密密码）

```javascript
// 典型登录加密流程
function encryptPassword(password) {
    var encrypt = new JSEncrypt()
    encrypt.setPublicKey('-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEF...')
    return encrypt.encrypt(password)
}

// 或
fetch('/api/public-key')
    .then(r => r.text())
    .then(pubKey => {
        var enc = new JSEncrypt()
        enc.setPublicKey(pubKey)
        return enc.encrypt(password)
    })
```

### 安全风险

| 风险 | 检测方法 | 严重等级 |
|------|---------|---------|
| **短密钥** | RSA 密钥长度 < 2048 bit | CRITICAL |
| **PKCS1v1.5 填充** | 使用 `RSAES-PKCS1-v1_5` 或 `JSEncrypt` 默认 | HIGH |
| **私钥泄露** | 客户端代码中出现 RSA 私钥 | CRITICAL |
| **公钥固定** | 公钥硬编码在前端代码中，无法轮换 | MEDIUM |
| **SHA-1 用于 OAEP** | `RSA-OAEP` + `SHA-1` | MEDIUM |
| **仅加密无签名** | RSA 用于加密但未验证数据来源 | MEDIUM |
| **JSEncrypt 默认不安全** | JSEncrypt 默认使用 PKCS1v1.5 填充 | HIGH |

---

## 4. SM2 (国密非对称算法)

### 概述

SM2 是中国国家密码管理局发布的椭圆曲线公钥密码算法标准 (GM/T 0003-2012)。基于 ECC，等效于 ECDSA/ECDH。

### 算法参数

| 参数 | 值 |
|------|-----|
| 曲线 | SM2 特定曲线 (sm2p256v1) |
| 密钥长度 | 256 bit |
| 功能 | 加密 / 签名 / 密钥交换 |
| 标准 | GM/T 0003-2012 |

### 代码模式识别

#### sm-crypto (最常用)

```javascript
const sm2 = require('sm-crypto').sm2

// SM2 加密
const cipherText = sm2.doEncrypt(msg, publicKey)
// 或
const cipherMode = 1  // 1: C1C3C2, 0: C1C2C3
const cipherText = sm2.doEncrypt(msg, publicKey, cipherMode)

// SM2 解密
const plainText = sm2.doDecrypt(cipherText, privateKey)

// SM2 签名
const sigValue = sm2.doSign(msg, privateKey)
const sigValueHex = sm2.doSignature(msg, privateKey)

// SM2 验签
const verify = sm2.doVerify(msg, sigValueHex, publicKey)
```

#### WebAssembly 实现

```javascript
// 国密 SM2 Wasm 实现 (常见于国产浏览器环境)
const sm2 = new SmCrypto()
const encrypted = sm2.sm2Encrypt(data, publicKey)
```

### 安全风险

| 风险 | 严重等级 |
|------|---------|
| **私钥在客户端泄露** | CRITICAL |
| **随机数生成弱** (复用 k 值) | CRITICAL |
| **签名未验证** | HIGH |
| **使用 C1C2C3 模式 (非标准)** | MEDIUM |

---

## 5. SM4 (国密对称算法)

### 概述

SM4 是中国国家密码管理局发布的对称加密算法标准 (GM/T 0002-2012)，分组长度 128 bit，密钥长度 128 bit。

### 算法参数

| 参数 | 值 |
|------|-----|
| 密钥长度 | 128 bit |
| 分组大小 | 128 bit (16 bytes) |
| 工作模式 | ECB / CBC / CFB / OFB / GCM (扩展) |
| 填充方式 | PKCS7 |
| IV 长度 | 16 bytes (CBC 模式需要) |

### 代码模式识别

#### sm-crypto

```javascript
const sm4 = require('sm-crypto').sm4

// SM4-CBC 加密
const encrypted = sm4.encrypt(plaintext, key, {
    iv: iv,  // 16 字节
    mode: 'cbc'
})

// SM4-ECB 加密 (不安全)
const encrypted = sm4.encrypt(plaintext, key)

// SM4-CBC 解密
const decrypted = sm4.decrypt(encrypted, key, {
    iv: iv,
    mode: 'cbc'
})
```

#### 其他实现

```javascript
// WebAssembly 国密实现
const sm4 = new SmCrypto()
const encrypted = sm4.sm4Encrypt(data, key, iv)

// gm-crypt (Node.js)
const sm4 = require('gm-crypt').sm4
sm4.encrypt(plaintext, key)
```

### 安全风险

| 风险 | 严重等级 |
|------|---------|
| **ECB 模式** (sm-crypto 默认) | HIGH |
| **固定 IV** | HIGH |
| **密钥硬编码** | CRITICAL |

---

## 6. HMAC

### 概述

HMAC (Hash-based Message Authentication Code) 结合哈希函数和密钥进行消息认证。

### 算法参数

| 参数 | 说明 |
|------|------|
| 底层哈希 | MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512 |
| 密钥 | 任意长度，推荐 >= 哈希输出长度 |
| 输出 | 哈希长度 (128/160/256/384/512 bit) |

### 代码模式识别

```javascript
// CryptoJS HMAC
CryptoJS.HmacMD5(data, key)
CryptoJS.HmacSHA1(data, key)
CryptoJS.HmacSHA256(data, key)
CryptoJS.HmacSHA512(data, key)

// WebCrypto HMAC
const key = await crypto.subtle.importKey('raw', keyBytes, {
    name: 'HMAC',
    hash: {name: 'SHA-256'}  // 或 SHA-1, SHA-384, SHA-512
}, false, ['sign'])

const signature = await crypto.subtle.sign('HMAC', key, data)

// Node.js
const hmac = crypto.createHmac('sha256', key)
hmac.update(data)
hmac.digest('hex')

// 第三方库
import { createHmac } from 'crypto-js'
createHmac('sha256', key).update(data).digest('hex')
```

### 安全风险

| 风险 | 严重等级 |
|------|---------|
| **HMAC-MD5** (MD5 已攻破) | MEDIUM |
| **HMAC-SHA1** | LOW (有理论碰撞风险) |
| **密钥硬编码** | CRITICAL |
| **短密钥** (< 128 bit) | HIGH |
| **密钥可预测** (基于用户特征生成) | HIGH |

---

## 7. SHA

### 概述

SHA (Secure Hash Algorithm) 系列哈希函数。SHA-256 和 SHA-512 安全，SHA-1 已弃用。

### 算法家族

| 算法 | 输出长度 | 安全状态 |
|------|---------|---------|
| SHA-1 | 160 bit (20 bytes) | 不安全 (已攻破碰撞) |
| SHA-224 | 224 bit | 安全 |
| SHA-256 | 256 bit | 安全 |
| SHA-384 | 384 bit | 安全 |
| SHA-512 | 512 bit | 安全 |
| SHA-3 (256/384/512) | 可变 | 安全 |

### 代码模式识别

```javascript
// CryptoJS SHA
CryptoJS.SHA1(data)
CryptoJS.SHA256(data)
CryptoJS.SHA512(data)

// WebCrypto
const hash = await crypto.subtle.digest('SHA-256', data)  // SHA-1, SHA-384, SHA-512

// Node.js
crypto.createHash('sha256').update(data).digest('hex')

// sjcl
sjcl.hash.sha256.hash(data)
```

### 安全风险

| 风险 | 严重等级 |
|------|---------|
| **SHA-1 用于签名/证书** | HIGH |
| **SHA-1 用于完整性校验** | LOW |
| **无 salt 的哈希 (密码场景)** | HIGH (彩虹表攻击) |
| **单次迭代哈希 (密码场景)** | HIGH (快速爆破) |

---

## 8. MD5

### 概述

MD5 已被完全攻破，存在已知的碰撞攻击。**不应**用于任何安全场景。

### 代码模式识别

```javascript
// CryptoJS
CryptoJS.MD5(data)

// 第三方库 (md5.js / blueimp-md5)
md5(data)

// Node.js
crypto.createHash('md5').update(data).digest('hex')

// SparkMD5
SparkMD5.hash(data)
SparkMD5.ArrayBuffer.hash(data)
```

### 安全风险

| 风险 | 严重等级 |
|------|---------|
| **MD5 用于密码哈希** | CRITICAL |
| **MD5 用于签名** | HIGH (碰撞可伪造签名) |
| **MD5 用于完整性校验** | MEDIUM (碰撞攻击) |
| **MD5 用于 API 签名** | HIGH (签名可伪造) |

> **注意**: MD5 在非安全场景（如校验下载完整性、非对抗性哈希）中仍然可用，但不推荐。

---

## 9. CryptoJS 通用识别

CryptoJS 是最常见的前端加密库，覆盖多种算法。

### 库识别

```javascript
// 通过 CDN 引入
<script src="https://cdnjs.cloudflare.com/ajax/libs/crypto-js/4.1.1/crypto-js.min.js"></script>

// npm 引入
import CryptoJS from 'crypto-js'
const CryptoJS = require('crypto-js')

// 自定义构建
import { AES, enc, mode, pad } from 'crypto-js'
```

### 所有方法调用模式

```javascript
// 加密
CryptoJS.AES.encrypt(data, key, options)
CryptoJS.DES.encrypt(data, key, options)
CryptoJS.TripleDES.encrypt(data, key, options)
CryptoJS.Rabbit.encrypt(data, key)
CryptoJS.RC4.encrypt(data, key)

// 解密
CryptoJS.AES.decrypt(encrypted, key, options)

// 哈希
CryptoJS.MD5(data)
CryptoJS.SHA1(data)
CryptoJS.SHA256(data)
CryptoJS.SHA512(data)
CryptoJS.SHA3(data, {outputLength: 256})

// HMAC
CryptoJS.HmacMD5(data, key)
CryptoJS.HmacSHA1(data, key)
CryptoJS.HmacSHA256(data, key)

// 编码
CryptoJS.enc.Utf8.parse(str)
CryptoJS.enc.Hex.parse(hex)
CryptoJS.enc.Base64.parse(b64)
CryptoJS.enc.Hex.stringify(words)
CryptoJS.enc.Base64.stringify(words)
```

### CryptoJS 的默认配置

| 情景 | 默认值 | 安全影响 |
|------|--------|---------|
| `AES.encrypt(data, key)` | ECB 模式 | **不安全** |
| `AES.encrypt(data, key, {})` | ECB 模式 | **不安全** |
| `mode` 未指定 | ECB | **不安全** |
| `padding` 未指定 | Pkcs7 | 安全 |
| `iv` 未指定且为 ECB | 不使用 IV | N/A |

> **关键安全检查点**: 任何时候看到 `CryptoJS.AES.encrypt` 调用，必须检查第三个参数是否指定了 `mode` 和 `iv`。如果未指定，默认使用 ECB 模式，这是一个 HIGH 严重等级的风险。

---

## 10. WebCrypto API 通用识别

WebCrypto API (crypto.subtle) 是浏览器内置的加密 API，不需要额外加载库。

### 方法识别

```javascript
// 加密
crypto.subtle.encrypt(algorithm, key, data)
// algorithm: {name: 'AES-CBC', iv: ...} | {name: 'AES-GCM', iv: ..., tagLength: ...} | {name: 'RSA-OAEP'}

// 解密
crypto.subtle.decrypt(algorithm, key, data)

// 签名
crypto.subtle.sign(algorithm, key, data)
// algorithm: {name: 'HMAC'} | {name: 'RSASSA-PKCS1-v1_5'} | {name: 'ECDSA'}

// 摘要
crypto.subtle.digest(algorithm, data)
// algorithm: 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512'

// 密钥生成
crypto.subtle.generateKey(algorithm, extractable, keyUsages)
// algorithm: {name: 'AES-GCM', length: 256} | {name: 'RSA-OAEP', modulusLength: 2048, ...}

// 密钥导入
crypto.subtle.importKey(format, keyData, algorithm, extractable, usages)

// 密钥导出
crypto.subtle.exportKey(format, key)
```

### 安全风险

| 风险 | 严重等级 |
|------|---------|
| `extractable: true` | MEDIUM |
| 使用 `'SHA-1'` 作摘要 | MEDIUM |
| `'RSAES-PKCS1-v1_5'` | HIGH |
| 密钥未受限制的 usages | LOW |

---

## 11. SM3 (国密哈希算法)

### 概述

SM3 是中国国家密码管理局发布的密码哈希算法标准 (GM/T 0004-2012)，输出 256 bit 哈希值，等效于 SHA-256。

### 代码模式识别

```javascript
// sm-crypto
const sm3 = require('sm-crypto').sm3
const hash = sm3(data)

// WebAssembly 实现
const sm3 = new SmCrypto()
const hash = sm3.sm3(data)
```

### 安全风险

安全性良好，目前未发现有效攻击。

---

## 12. PBKDF2 / 密钥派生

### 概述

PBKDF2 (Password-Based Key Derivation Function 2) 用于从密码派生加密密钥。

### 代码模式识别

```javascript
// CryptoJS
const key = CryptoJS.PBKDF2(password, salt, {
    keySize: 256 / 32,  // 密钥长度字数
    iterations: 10000,
    hasher: CryptoJS.algo.SHA256
})

// WebCrypto
const key = await crypto.subtle.deriveKey({
    name: 'PBKDF2',
    salt: saltBytes,
    iterations: 100000,
    hash: 'SHA-256'
}, baseKey, derivedKeyAlgorithm, extractable, keyUsages)
```

### 安全风险

| 风险 | 严重等级 |
|------|---------|
| iterarions < 10000 | MEDIUM |
| salt 固定 / 硬编码 | HIGH |
| 使用 MD5 作 hasher | HIGH |

---

## 附录: 算法快速识别表

| 代码模式 | 算法 | 安全等级 |
|----------|------|---------|
| `CryptoJS.AES.encrypt` + 无 mode | AES-ECB | **危险** |
| `CryptoJS.AES.encrypt` + `mode:CBC` + `iv:常量` | AES-CBC | **危险(固定IV)** |
| `CryptoJS.AES.encrypt` + `mode:CBC` + `iv:随机` | AES-CBC | 安全 |
| `crypto.subtle.encrypt` + `AES-GCM` | AES-GCM | 安全 |
| `CryptoJS.DES.encrypt` | DES | **危险** |
| `JSEncrypt().encrypt()` | RSA-PKCS1v1.5 | **危险** |
| `crypto.subtle.encrypt` + `RSA-OAEP` + `SHA-256` | RSA-OAEP | 安全 |
| `sm2.doEncrypt()` | SM2 | 安全 |
| `sm4.encrypt()` 无 mode | SM4-ECB | **危险** |
| `sm4.encrypt()` + `mode:'cbc'` + `iv:随机` | SM4-CBC | 安全 |
| `CryptoJS.HmacSHA256` | HMAC-SHA256 | 安全 |
| `CryptoJS.MD5` | MD5 | **危险** (碰撞攻破) |
| `crypto.subtle.digest('SHA-1')` | SHA-1 | **危险** (碰撞攻破) |
| `CryptoJS.SHA256` | SHA-256 | 安全 |
