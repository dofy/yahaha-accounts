# 两个棋站接入 Yahaha 账号

账号中心由海战项目的开发 session 维护。棋站只实现自己的登录回调、会话和档案归属。注册、登录、恢复密码在账号中心完成。

| 配置 | 国际象棋 | 中国象棋 |
| --- | --- | --- |
| client_id | `chess-sprout` | `xiangqi-sprout` |
| redirect_uri | `https://chess.yahaha.net/auth/callback` | `https://xiangqi.yahaha.net/auth/callback` |
| issuer | `https://auth.yahaha.net/api/auth` | 相同 |
| scope | `openid profile` | 相同 |
| token_endpoint_auth_method | `none` | 相同 |

1. 服务端从 `https://auth.yahaha.net/api/auth/.well-known/openid-configuration` 读取元数据。固定期望的 issuer。回调地址逐字符匹配上表。
2. 本站 `GET /auth/login` 创建一次性登录事务。用安全随机源生成独立的 state、nonce 和 PKCE verifier，保存于本站服务端。用短期的 `__Host-` Cookie 将事务绑定到这个浏览器，属性为 `Path=/; HttpOnly; Secure; SameSite=Lax`。跳转到发现文档中的 authorization_endpoint，传 response_type=code、client_id、redirect_uri、scope、state、nonce、code_challenge_method=S256 以及 verifier 的 SHA-256 摘要的无填充 base64url 编码。
3. 回调在本站 Worker 完成。校验 state、浏览器 Cookie、事务有效期及返回的 iss，原子消费事务。在服务端向 token_endpoint POST 表单，传 grant_type=authorization_code、code、client_id、原 redirect_uri 和 code_verifier。public client 不需要 secret。
4. 从 jwks_uri 读取并缓存公钥，使用 OIDC 客户端库或 jose 验证 ID token 的签名、ES256 算法、iss、aud、exp、iat 和 nonce。检查 azp（若存在），要求 sub 有值。用 `(iss, sub)` 作为外部身份主键。如果需要展示昵称，用 access token 在服务端调用 userinfo_endpoint，校验它返回的 sub 与 ID token 一致，再取 name。本站创建自己的随机会话，Cookie 同样使用 host-only、HttpOnly、Secure、SameSite=Lax。成功后 303 到无参数的本站页面。本站登出用受同源校验的 POST 并吊销本站会话，账号中心的 SSO 会话独立。
5. 学习数据继续留在各站 D1。一个账号可拥有多个棋手档案。首次登录后显示可认领的档案，让用户选择。本机档案须明确选择导入，云档案须验证现有同步码，原子绑定且支持重试。已绑定到其他账号的档案不可覆盖；保持多人共用设备、游客、现有同步码和版本冲突处理可用。后续访问按已认证账号和档案归属授权。
6. 联调覆盖同一浏览器跨站免重复输入密码、不同浏览器登录同一账号、多个档案、登录取消/回调重放、退出本站，以及游客存档升级。开发环境使用独立测试 issuer/模拟 RP 或受控预览客户端，生产回调名单保持精确匹配。

海战的服务端客户端实现可参考海战仓库的 `worker/account.js`。两个棋站无需共享海战的数据库、密钥、Cookie 或部署流程。
