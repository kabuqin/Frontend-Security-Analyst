# Analyze Auth Flow — 认证流程分析 Prompt

## 目的

重建并分析应用程序的认证流程，识别认证实现中的安全缺陷。

## 输入

检测后的输入类型和分析范围内的相关内容。

## 参考知识

风险编号体系参考 `knowledge/risk-catalog.md`（A-001 ~ A-006，T-001 ~ T-006）。

OAuth 流程参考 `knowledge/oauth-flows.md`。

## 分析步骤

### Step 1: 识别认证相关函数

扫描认证相关关键词:

**函数/变量名**: login / signin / authenticate / register / logout / refreshToken / verify / isAuthenticated / getToken / setToken

**URL/端点**: /login / /signin / /auth / /register / /logout / /token / /oauth / /authorize / /refresh

**关键操作**: API 调用（fetch/axios/xhr）到认证端点 / Token 存储读取 / Cookie 操作 / 加密操作

### Step 2: 重建认证流程

按数据流顺序重建:

```
用户输入 → 预处理 → 密码处理 → 请求组装 → 请求发送 → 响应处理 → 凭证存储 → 后续请求 → Token 刷新
```

每步记录: 执行的操作、使用的数据、调用的函数、数据变换过程。

### Step 3: 安全评估

对照 `knowledge/risk-catalog.md` 中的 AUTH 类（A-001 ~ A-006）和 TOKEN 类（T-001 ~ T-006）逐项排查:

- **凭证处理**: 密码是否加密传输？是否前端哈希？是否存在硬编码？
- **请求安全**: 是否 HTTPS？是否包含签名？CSRF 保护？
- **响应处理**: Token 返回方式？敏感信息泄露？错误处理信息泄露？
- **凭证存储**: 存储位置？Cookie 安全属性？跨页面持久化？
- **会话管理**: Token 刷新机制？刷新轮换？登出清除？
- **其他流程**: 用户枚举？密码重置安全？MFA 绕过？

### Step 4: 输出格式

使用 Mermaid 流程图展示认证过程，配合步骤详情表和风险发现列表。

#### 认证流程重建

```mermaid
sequenceDiagram
    participant User
    participant Browser
    participant API
    ...
```

#### 流程详情表

| 步骤 | 操作 | 数据 | 函数 | 安全关注 |

#### 安全发现

列出认证流程中的所有安全问题，引用 knowledge/risk-catalog.md 的风险编号。
