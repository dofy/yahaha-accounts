# Yahaha 账号

海战、国际象棋和中国象棋共用的 OpenID Connect 账号中心。生产 issuer 为 `https://auth.yahaha.net/api/auth`。[棋站接入说明](docs/chess-integration.md)

## 注册和恢复

在应用内选择登录，或打开 `https://auth.yahaha.net/login`。用户名为 3–32 位字母、数字、连字符或下划线，首字符为字母或数字，大小写等价。密码为 12–128 个字符。注册时将恢复码保存在密码管理器中。找回账号需要用户名、现有恢复码和新密码，成功后旧恢复码失效，同时吊销账号中心已有会话。第三方应用各自管理其本地会话。

## 开发和部署

使用 Node.js 22.18 以上版本及 npm。运行 `npm ci --legacy-peer-deps` 后可用 `npm run build` 构建。项目使用 Better Auth、OAuth Provider、Workers 和 D1。D1 绑定为 DB，部署前设置 YAHAHA_ACCOUNTS_D1_ID 为目标 D1 的 ID。执行 `npx cf d1 migrations apply "$YAHAHA_ACCOUNTS_D1_ID"` 按序应用 SQL，本地开发加 `--local`。三个第一方 public client 已在迁移中登记。允许的 scope 为 openid 和 profile。

本地开发将 AUTH_SECRET 和 AUTH_ORIGIN 放在未跟踪的 .dev.vars 中。为 AUTH_SECRET 生成至少 32 字节的密码学安全随机值，AUTH_ORIGIN 填本地开发源。运行 `npm run dev`。线上密钥由 Workers secret 管理，每次普通部署复用已有密钥。发布使用 `npm run deploy`。签名密钥由 JWT 插件生成并保存在账号 D1 中。

## 验证

`npm test` 会用内存 SQLite 应用两份迁移，再为三个客户端走授权码、PKCE 和 UserInfo 流程，检查签名、nonce、稳定的 sub 及授权码只能使用一次。`npm audit --omit=dev` 可检查生产依赖的已知安全公告。
