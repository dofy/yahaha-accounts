# Yahaha 账号后台

[账号后台](https://auth.yahaha.net/admin) 使用 Cloudflare Zero Trust Access 登录。管理员用已授权的 Cloudflare 账号完成验证。用户通过原有的 Yahaha 登录页进入账号中心。

## 账号操作

- **搜索用户**支持按用户名或昵称搜索，也支持精确查找用户 ID。可以按正常、封禁、待重置密码筛选。
- **封禁**会阻止登录和使用恢复码，并撤销账号中心、海战、国际象棋、中国象棋的现有登录会话和 OAuth 令牌。解封后需要重新登录。
- **发起密码重置**会替换原有恢复码，锁定密码登录，并撤销账号中心及三款游戏的会话和 OAuth 令牌。恢复码只显示一次，30 分钟内有效。请通过私下渠道交给用户，让用户在登录页选「忘记密码？」设置新密码并保存自己的新恢复码。如果恢复码丢失或过期，可以重新发起重置。
- **数据报表**涵盖账号总量、封禁和待重置数量、有效会话、近 30 天注册趋势及 OAuth 应用。注册趋势按 UTC 分天。第一方应用可跳过授权确认，因此已记录授权不等于独立登录人数。
- **操作记录**保留时间、管理员身份、操作和目标用户。

三款游戏会在访问账号功能时重新校验会话。海战还会在已连接的对局中校验玩家的会话，并在会话失效后断开连接。游客功能仍可使用，服务端保存的进度和战绩会保留。

## 上线配置

1. 在 Cloudflare Access 创建 **Self-hosted** 应用，添加 `auth.yahaha.net/admin` 和 `auth.yahaha.net/admin/*` 两个目标。选择 **Cloudflare** 身份提供商作为唯一登录方式。新建一条可复用的 **Allow** 策略，**Include** 设为单个管理员邮箱，并将策略关联到该应用。
2. 在 `yahaha-accounts` Worker 的生产环境设置 `ADMIN_ACCESS_ISSUER`、`ADMIN_ACCESS_AUD`、`ADMIN_EMAIL`。前两项使用团队地址（含 `https://`，末尾无斜线）和该应用的 **Application Audience (AUD)**，第三项填写策略里的同一邮箱。Worker 会核对令牌的签名、有效期、签发方、受众和邮箱。缺少任一配置时，Worker 返回 HTTP 403。
3. 在发布 Worker 前，对生产 `yahaha-accounts` D1 应用管理后台和会话撤销迁移。先发布账号中心，再发布三款游戏，让游戏 Worker 能通过私有 Service Binding 校验会话。
4. 使用无登录态浏览器打开 `/admin`，确认进入 Access 验证；用管理员邮箱登录后确认用户列表、数据报表和操作记录可打开。再确认不同邮箱被拒绝，普通 `/login` 和 OIDC discovery 仍可访问。封禁和密码重置请使用专用测试用户验收。

紧急收回后台权限时，可撤销 Access Allow 策略和现有 Access 会话。移除 Worker 的 `ADMIN_EMAIL` 或 `ADMIN_ACCESS_AUD` 也会立即关闭 Worker 对后台的授权。

相关文档 [Cloudflare Access 应用路径](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/) 和 [Worker JWT 验证](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)。
