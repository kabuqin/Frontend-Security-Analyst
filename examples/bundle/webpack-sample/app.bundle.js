/**
 * 简化的 Webpack Bundle 示例 (app.bundle.js)
 * 
 * 模拟了一个小型 Webpack 5 构建产物，包含 6 个模块。
 * 展示了模块依赖关系、加密调用、API endpoint 等安全相关代码。
 */
(function(modules) {
    var installedModules = {};

    function __webpack_require__(moduleId) {
        if (installedModules[moduleId]) {
            return installedModules[moduleId].exports;
        }
        var module = installedModules[moduleId] = {
            i: moduleId,
            l: false,
            exports: {}
        };
        modules[moduleId].call(module.exports, module, module.exports, __webpack_require__);
        module.l = true;
        return module.exports;
    }

    __webpack_require__.m = modules;
    __webpack_require__.c = installedModules;

    return __webpack_require__(__webpack_require__.s = 0);
})
({
    // 模块 0: 入口
    0: function(module, __webpack_exports__, __webpack_require__) {
        "use strict";
        __webpack_require__.r(__webpack_exports__);

        var _login__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(1);
        var _app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(4);

        document.getElementById('app').innerHTML = _app__WEBPACK_IMPORTED_MODULE_1__["render"]();

        document.getElementById('loginBtn')
            .addEventListener('click', function() {
                var username = document.getElementById('username').value;
                var password = document.getElementById('password').value;

                _login__WEBPACK_IMPORTED_MODULE_0__["login"](username, password)
                    .then(function(data) {
                        window.location.href = '/dashboard';
                    })
                    .catch(function(err) {
                        alert('Login failed: ' + err.message);
                    });
            });
    },
    // 模块 1: auth/login.js
    1: function(module, __webpack_exports__, __webpack_require__) {
        "use strict";
        __webpack_require__.r(__webpack_exports__);
        __webpack_require__.d(__webpack_exports__, "login", function() { return login; });

        var _crypto__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(2);
        var _api__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(3);
        var _config__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(5);

        function login(username, password) {
            var publicKey = _api__WEBPACK_IMPORTED_MODULE_1__["apiClient"].get(
                _config__WEBPACK_IMPORTED_MODULE_2__["CONFIG"].API_BASE + '/api/v2/public-key'
            );

            var AES_KEY = 'a1b2c3d4e5f6g7h8';
            var encryptedPwd = _crypto__WEBPACK_IMPORTED_MODULE_0__["encryptAES"](password, AES_KEY);
            var encryptedKey = _crypto__WEBPACK_IMPORTED_MODULE_0__["encryptRSA"](AES_KEY, publicKey);

            var timestamp = Date.now().toString();
            var loginData = {
                username: username,
                encryptedPassword: encryptedPwd,
                encryptedKey: encryptedKey,
                appId: _config__WEBPACK_IMPORTED_MODULE_2__["CONFIG"].APP_ID,
                timestamp: timestamp
            };

            loginData.sign = _crypto__WEBPACK_IMPORTED_MODULE_0__["md5sign"](loginData,
                _config__WEBPACK_IMPORTED_MODULE_2__["CONFIG"].APP_SECRET);

            return _api__WEBPACK_IMPORTED_MODULE_1__["apiClient"].post(
                _config__WEBPACK_IMPORTED_MODULE_2__["CONFIG"].API_BASE + '/api/v2/login',
                loginData
            );
        }
    },
    // 模块 2: crypto/index.js
    2: function(module, __webpack_exports__, __webpack_require__) {
        "use strict";
        __webpack_require__.r(__webpack_exports__);
        __webpack_require__.d(__webpack_exports__, "encryptAES", function() { return encryptAES; });
        __webpack_require__.d(__webpack_exports__, "encryptRSA", function() { return encryptRSA; });
        __webpack_require__.d(__webpack_exports__, "md5sign", function() { return md5sign; });

        var CryptoJS = __webpack_require__(6);

        var AES_KEY = 'a1b2c3d4e5f6g7h8';
        var FIXED_IV = '0102030405060708';

        function encryptAES(data) {
            var key = CryptoJS.enc.Utf8.parse(AES_KEY);
            var iv = CryptoJS.enc.Hex.parse(FIXED_IV);
            var encrypted = CryptoJS.AES.encrypt(data, key, {
                iv: iv,
                mode: CryptoJS.mode.CBC,
                padding: CryptoJS.pad.Pkcs7
            });
            return encrypted.toString();
        }

        function encryptRSA(data, publicKey) {
            // JSEncrypt 库调用
            var encrypt = new window.JSEncrypt();
            encrypt.setPublicKey(publicKey);
            return encrypt.encrypt(data);
        }

        function md5sign(params, secret) {
            var keys = Object.keys(params).sort();
            var parts = [];
            for (var i = 0; i < keys.length; i++) {
                if (keys[i] === 'sign') continue;
                parts.push(keys[i] + '=' + params[keys[i]]);
            }
            parts.push('key=' + secret);
            return CryptoJS.MD5(parts.join('&')).toString().toLowerCase();
        }
    },
    // 模块 3: api/client.js
    3: function(module, __webpack_exports__, __webpack_require__) {
        "use strict";
        __webpack_require__.r(__webpack_exports__);
        __webpack_require__.d(__webpack_exports__, "apiClient", function() { return apiClient; });

        var _config__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(5);

        var apiClient = {
            request: function(method, path, body) {
                var token = localStorage.getItem('access_token');
                var timestamp = Date.now().toString();
                var nonce = Math.random().toString(36).substring(2);

                var headers = {
                    'Content-Type': 'application/json',
                    'X-Timestamp': timestamp,
                    'X-Nonce': nonce
                };

                if (token) {
                    headers['Authorization'] = 'Bearer ' + token;
                }

                var url = _config__WEBPACK_IMPORTED_MODULE_0__["CONFIG"].API_BASE + path;
                var options = { method: method, headers: headers };

                if (body) {
                    options.body = JSON.stringify(body);
                }

                return fetch(url, options).then(function(r) { return r.json(); });
            },
            get: function(path) { return this.request('GET', path); },
            post: function(path, body) { return this.request('POST', path, body); }
        };
    },
    // 模块 4: app/index.js
    4: function(module, __webpack_exports__, __webpack_require__) {
        "use strict";
        __webpack_require__.r(__webpack_exports__);
        __webpack_require__.d(__webpack_exports__, "render", function() { return render; });

        function render() {
            return '<div><h1>Login</h1><input id="username" placeholder="Username"/>' +
                '<input id="password" type="password" placeholder="Password"/>' +
                '<button id="loginBtn">Login</button></div>';
        }
    },
    // 模块 5: config/constants.js
    5: function(module, __webpack_exports__, __webpack_require__) {
        "use strict";
        __webpack_require__.r(__webpack_exports__);
        __webpack_require__.d(__webpack_exports__, "CONFIG", function() { return CONFIG; });

        var CONFIG = {
            API_BASE: 'https://api.example.com',
            API_BASE_INTERNAL: 'http://192.168.1.100:8080',
            APP_ID: 'wx_app_2024',
            APP_SECRET: 'sk_abc123_def456_ghi789',
            STRIPE_KEY: 'pk_live_ABCDEFGHIJKLMNOPQRSTUVWXYZ',
            SENTRY_DSN: 'https://xxx@sentry.example.com/1'
        };
    },
    // 模块 6: crypto-js 引用 (外部库 stub)
    6: function(module, exports) {
        module.exports = window.CryptoJS;
    }
});
