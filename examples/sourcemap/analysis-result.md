# Analysis Report: app.min.js.map (Source Map)

> 针对示例 Source Map 文件 `app.min.js.map` 的完整安全分析报告。

---

## 1. Overview

- **输入类型**: SOURCEMAP (置信度: HIGH)
- **分析范围**: 8 个源文件的完整还原，包含 `sourcesContent`
- **总体风险等级**: CRITICAL

### 关键发现

1. [CRITICAL] Source Map 包含完整的 `sourcesContent`，所有源文件完全暴露
2. [CRITICAL] 配置文件中包含 API 签名密钥 `APP_SECRET` 和 API Base URL
3. [CRITICAL] AES 加密密钥 `AES_KEY` 硬编码在源码中
4. [HIGH] Token 存储在 `localStorage` 的实现细节暴露
5. [HIGH] 完整项目结构（8 个模块）完全暴露

---

## 2. 还原的项目结构

```
webpack:///src/
├── index.js              ← 入口文件（内容为 null）
├── auth/
│   └── login.js          ← 登录流程实现
├── crypto/
│   ├── aes.js            ← AES 加密实现（硬编码密钥 + 固定 IV）
│   └── rsa.js            ← RSA 加密实现
├── api/
│   ├── client.js          ← API 客户端（签名、Token 处理）
│   └── signature.js       ← MD5 签名实现
├── config/
│   └── constants.js       ← 配置（API Key 泄露！）
└── utils/
    └── token.js           ← Token 管理（localStorage 存储）
```

---

## 3. 还原的源码分析

### 3.1 config/constants.js — 配置泄露 (CRITICAL)

```javascript
export const CONFIG = {
  API_BASE: 'https://api.example.com',
  APP_ID: 'wx_app_2024',
  APP_SECRET: 'sk_abc123_def456_ghi789'  // 签名密钥泄露！
};
```

**风险**: API 签名密钥 `sk_abc123_def456_ghi789` 完全暴露。攻击者可利用此密钥伪造请求签名。

**风险编号**: S-001 (签名密钥泄露)

### 3.2 crypto/aes.js — 硬编码密钥 + 固定 IV (HIGH)

```javascript
const AES_KEY = 'a1b2c3d4e5f6g7h8';
const FIXED_IV = '0102030405060708';
```

**风险**: AES 密钥和 IV 均硬编码，IV 长度仅 8 字节。

**风险编号**: C-001, C-004

### 3.3 crypto/rsa.js — PKCS1v1.5 填充 (HIGH)

```javascript
const encrypt = new JSEncrypt();
encrypt.setPublicKey(publicKey);
return encrypt.encrypt(data);  // 默认 PKCS1v1.5
```

**风险编号**: C-009

### 3.4 api/signature.js — MD5 签名 (HIGH)

```javascript
return CryptoJS.MD5(parts.join('&')).toString().toLowerCase();
```

**风险编号**: S-004

### 3.5 utils/token.js — localStorage 存储 (HIGH)

```javascript
localStorage.setItem('access_token', tokenData.accessToken);
localStorage.setItem('refresh_token', tokenData.refreshToken || '');
```

**风险编号**: T-002

---

## 4. 安全风险评估

| 编号 | 风险名称 | 严重等级 | 来源文件 | 描述 | 修复建议 |
|------|---------|---------|---------|------|---------|
| R-001 | Source Map 泄露 | CRITICAL | app.min.js.map | 生产环境部署了包含 sourcesContent 的 Source Map，完整源码暴露 | 移除生产环境的 .map 文件 |
| R-002 | S-001 签名密钥泄露 | CRITICAL | config/constants.js | APP_SECRET 在源码中明文暴露 | 签名由后端代理 |
| R-003 | C-004 硬编码密钥 | CRITICAL | crypto/aes.js | AES 密钥硬编码 | 密钥动态获取 |
| R-004 | C-001 固定 IV | HIGH | crypto/aes.js | 固定 IV + 长度不足 | 随机生成 IV |
| R-005 | C-009 不安全 RSA 填充 | HIGH | crypto/rsa.js | JSEncrypt 默认 PKCS1v1.5 | 使用 OAEP |
| R-006 | S-004 MD5 签名 | HIGH | api/signature.js | MD5 签名算法 | HMAC-SHA256 |
| R-007 | T-002 不安全存储 | HIGH | utils/token.js | localStorage 存储 Token | HttpOnly Cookie |

---

## 5. Conclusion

### 总体评估

该 Source Map 文件包含了完整的 `sourcesContent`，导致 8 个源文件的全部源代码暴露。其中最严重的是配置文件中硬编码的 API 签名密钥，攻击者可直接利用该密钥伪造任何 API 请求。

### 修复建议

1. **立即**从生产环境移除所有 `.map` 文件或限制访问
2. 轮换已泄露的 `APP_SECRET` 签名密钥
3. 轮换已泄露的 `AES_KEY` 加密密钥
4. 对源码中的其他安全缺陷按风险优先级修复

### 影响范围

- 所有使用泄露密钥的应用和用户数据都可能受到影响
- 攻击者可完全重建客户端逻辑，分析所有 API 端点
