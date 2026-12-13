# 两个棋站接入 Yahaha 账号

账号中心负责注册、登录、恢复密码、昵称和头像。棋站负责各自的回调和会话，共用一份棋手进度和棋局存档。海战代号独立。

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
5. 每个棋站在登录前只使用一个本地游客档案。登录后自动合并到同一账号的棋手数据。旧档案只作为历史备份提供下载。账号归属和版本冲突必须由服务端校验。
6. 两个棋站的 Worker 通过服务绑定访问 `yahaha-accounts` 的 `ChessProfiles` 命名入口。仅使用已核验会话中的身份读取昵称和头像。新账号的 `profileMode` 为 `default`。首次创建棋手档案时，未编辑过的游客保留注册时生成的资料，主动保存过的游客可以导入一次。昵称跟随头像时标记为 `linked`，手动输入后标记为 `custom`。这两种状态都禁止后续游客覆盖，用户只能在账号中心修改，点击昵称旁的骰子可恢复联动。原先已保存的账号资料保留不变。棋局与课程数据不提交给账号中心。
7. 联调覆盖同一浏览器跨站登录、不同浏览器登录同一账号、登录取消与回调重放、退出本站、游客升级、资料修改与旧档案备份。开发环境使用独立测试服务，生产回调名单保持精确匹配。
