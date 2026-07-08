/**
 * 示例: 经过轻微混淆的登录 JavaScript 代码
 *
 * 此示例模拟了一个真实的登录流程:
 * - 使用 CryptoJS.AES 加密密码 (ECB 模式, 硬编码密钥)
 * - 使用 JSEncrypt RSA 公钥加密对称密钥
 * - API 请求签名 (MD5)
 * - JWT Token 处理
 * - Token 存储在 localStorage
 */

var _0x4b3c = ['encrypt', 'AES', 'CryptoJS', 'toString', 'Base64', 'parse',
    'HmacSHA256', 'MD5', 'sort', 'join', 'random', 'floor', 'ceil',
    'getItem', 'setItem', 'removeItem', 'token', 'userInfo',
    'login', 'password', 'username', 'admin', 'POST',
    'application/json', 'stringify', 'parse', 'then', 'catch',
    'status', 'data', 'code', 'message', '200', '401',
    'Authorization', 'Bearer ', 'X-Sign', 'X-Timestamp', 'X-Nonce',
    '/api/v2/login', '/api/v2/refresh', '/api/v2/public-key',
    'access_token', 'refresh_token', 'expires_in'
];

function _0x5c2e(_0x1234) {
    var _0xabcd = _0x4b3c[_0x1234];
    return _0xabcd;
}

// ====== 配置 ======
var CONFIG = {
    API_BASE: 'https://api.example.com',
    APP_ID: 'wx_app_2024',
    APP_SECRET: 'sk_abc123_def456_ghi789'
};

var AES_KEY = 'a1b2c3d4e5f6g7h8';
var FIXED_IV = '0102030405060708';

// ====== 加密模块 ======
var CryptoModule = {
    /**
     * 使用 AES-CBC 加密数据
     * 风险: 硬编码密钥 + 固定 IV, 且 IV 长度只有 8 字节
     */
    encryptAES: function(data) {
        var key = CryptoJS.enc.Utf8.parse(AES_KEY);
        var iv = CryptoJS.enc.Hex.parse(FIXED_IV);

        var encrypted = CryptoJS.AES.encrypt(data, key, {
            iv: iv,
            mode: CryptoJS.mode.CBC,
            padding: CryptoJS.pad.Pkcs7
        });

        return encrypted.toString();
    },

    /**
     * 使用 RSA 公钥加密 (PKCS1v1.5)
     * 公钥从服务端获取
     */
    encryptRSA: function(data, publicKey) {
        var encrypt = new JSEncrypt();
        encrypt.setPublicKey(publicKey);
        return encrypt.encrypt(data);
    },

    /**
     * 生成签名 - 参数排序 + MD5
     * 风险: 使用 MD5 签名, APP_SECRET 硬编码
     */
    generateSign: function(params) {
        var keys = Object.keys(params).sort();
        var parts = [];

        for (var i = 0; i < keys.length; i++) {
            var key = keys[i];
            if (key === 'sign') continue;
            parts.push(key + '=' + params[key]);
        }

        parts.push('key=' + CONFIG.APP_SECRET);
        var rawStr = parts.join('&');
        return CryptoJS.MD5(rawStr).toString().toLowerCase();
    },

    /**
     * 生成 nonce
     * 风险: 使用 Math.random, 非 CSPRNG
     */
    generateNonce: function() {
        var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        var result = '';
        for (var i = 0; i < 32; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    }
};

// ====== API 客户端 ======
var ApiClient = {
    refreshTokenInProgress: null,

    request: function(method, path, body) {
        var token = TokenManager.getToken();
        var timestamp = Date.now().toString();
        var nonce = CryptoModule.generateNonce();

        var headers = {
            'Content-Type': 'application/json',
            'X-Timestamp': timestamp,
            'X-Nonce': nonce
        };

        if (token) {
            headers['Authorization'] = 'Bearer ' + token;
        }

        // 对 POST 请求生成签名
        if (body) {
            var signParams = {
                timestamp: timestamp,
                nonce: nonce,
                appId: CONFIG.APP_ID,
                body: JSON.stringify(body)
            };
            headers['X-Sign'] = CryptoModule.generateSign(signParams);
        }

        var url = CONFIG.API_BASE + path;

        return fetch(url, {
            method: method,
            headers: headers,
            body: body ? JSON.stringify(body) : null
        })
        .then(function(response) {
            if (response.status === 401) {
                return TokenManager.refreshToken()
                    .then(function() {
                        return ApiClient.request(method, path, body);
                    });
            }
            return response.json();
        });
    }
};

// ====== 认证模块 ======
var AuthModule = {
    /**
     * 获取 RSA 公钥
     */
    getPublicKey: function() {
        return fetch(CONFIG.API_BASE + '/api/v2/public-key')
            .then(function(r) { return r.text(); });
    },

    /**
     * 登录流程
     *
     * 1. 获取 RSA 公钥
     * 2. 生成随机对称密钥
     * 3. 用 RSA 加密对称密钥
     * 4. 用 AES 加密密码
     * 5. 发送登录请求
     * 6. 处理响应获取 Token
     */
    login: function(username, password) {
        var self = this;

        return this.getPublicKey()
            .then(function(publicKey) {
                // 使用 AES-CBC 加密密码 (固定 IV)
                var encryptedPassword = CryptoModule.encryptAES(password);

                // 使用 RSA 加密 AES 密钥 (PKCS1v1.5)
                var encryptedKey = CryptoModule.encryptRSA(AES_KEY, publicKey);

                var loginData = {
                    username: username,
                    encryptedPassword: encryptedPassword,
                    encryptedKey: encryptedKey,
                    appId: CONFIG.APP_ID,
                    timestamp: Date.now().toString()
                };

                var sign = CryptoModule.generateSign(loginData);
                loginData.sign = sign;

                return ApiClient.request('POST', '/api/v2/login', loginData);
            })
            .then(function(response) {
                if (response.code === 200) {
                    var tokenData = {
                        accessToken: response.data.access_token,
                        refreshToken: response.data.refresh_token,
                        expiresIn: response.data.expires_in,
                        userInfo: response.data.userInfo
                    };

                    TokenManager.saveToken(tokenData);
                    return tokenData;
                } else {
                    throw new Error(response.message || 'Login failed');
                }
            });
    },

    /**
     * 登出
     */
    logout: function() {
        TokenManager.clearToken();
        window.location.href = '/login.html';
    }
};

// ====== Token 管理模块 ======
var TokenManager = {
    /**
     * 保存 Token 信息
     * 风险: Token 存储在 localStorage, XSS 可窃取
     */
    saveToken: function(tokenData) {
        localStorage.setItem('access_token', tokenData.accessToken);
        localStorage.setItem('refresh_token', tokenData.refreshToken || '');

        if (tokenData.expiresIn) {
            var expiry = Date.now() + tokenData.expiresIn * 1000;
            localStorage.setItem('token_expiry', expiry.toString());
        }

        if (tokenData.userInfo) {
            localStorage.setItem('user_info', JSON.stringify(tokenData.userInfo));
        }
    },

    /**
     * 获取 Access Token
     */
    getToken: function() {
        // 风险: 未检查 Token 是否过期
        return localStorage.getItem('access_token');
    },

    /**
     * 刷新 Token
     * 风险: 刷新 Token 存储在 localStorage, 且无轮换
     */
    refreshToken: function() {
        var refreshToken = localStorage.getItem('refresh_token');
        if (!refreshToken) {
            AuthModule.logout();
            return Promise.reject(new Error('No refresh token'));
        }

        var timestamp = Date.now().toString();
        var refreshData = {
            refreshToken: refreshToken,
            appId: CONFIG.APP_ID,
            timestamp: timestamp
        };

        var sign = CryptoModule.generateSign(refreshData);
        refreshData.sign = sign;

        return fetch(CONFIG.API_BASE + '/api/v2/refresh', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(refreshData)
        })
        .then(function(r) { return r.json(); })
        .then(function(response) {
            if (response.code === 200) {
                TokenManager.saveToken({
                    accessToken: response.data.access_token,
                    refreshToken: response.data.refresh_token,
                    expiresIn: response.data.expires_in
                });
                return response.data.access_token;
            } else {
                AuthModule.logout();
                throw new Error('Token refresh failed');
            }
        });
    },

    /**
     * 清除 Token
     */
    clearToken: function() {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('token_expiry');
        localStorage.removeItem('user_info');
    }
};

// ====== UI 绑定 ======
function doLogin() {
    var username = document.getElementById('username').value;
    var password = document.getElementById('password').value;

    if (!username || !password) {
        alert('Please enter username and password');
        return;
    }

    document.getElementById('loginBtn').disabled = true;
    document.getElementById('loginBtn').textContent = 'Logging in...';

    AuthModule.login(username, password)
        .then(function(tokenData) {
            console.log('Login success', tokenData);
            window.location.href = '/dashboard.html';
        })
        .catch(function(err) {
            console.error('Login failed', err);
            alert('Login failed: ' + err.message);
            document.getElementById('loginBtn').disabled = false;
            document.getElementById('loginBtn').textContent = 'Login';
        });
}

// ====== 初始化 ======
document.addEventListener('DOMContentLoaded', function() {
    var loginBtn = document.getElementById('loginBtn');
    if (loginBtn) {
        loginBtn.addEventListener('click', doLogin);
    }

    // 检查是否已登录
    var token = TokenManager.getToken();
    if (token) {
        // 仅前端检查, 不安全
        console.log('User already logged in');
    }
});
