# Yahaha 账号后台

[账号后台](https://auth.yahaha.net/admin) 使用 Cloudflare Zero Trust Access 登录。管理员用已授权的 Cloudflare 账号完成验证。用户通过原有的 Yahaha 登录页进入账号中心。

## 账号操作

- **搜索用户**支持按用户名或昵称搜索，也支持精确查找用户 ID。可以按正常、封禁、待重置密码筛选。
- **封禁**会阻止登录和使用恢复码，并撤销账号中心、海战、国际象棋、中国象棋的现有登录会话和 OAuth 令牌。解封后需要重新登录。
- **发起密码重置**会替换原有恢复码，锁定密码登录，并撤销账号中心及三款游戏的会话和 OAuth 令牌。恢复码只显示一次，30 分钟内有效。请通过私下渠道交给用户，让用户在登录页选「忘记密码？」设置新密码并保存自己的新恢复码。如果恢复码丢失或过期，可以重新发起重置。
- **数据报表**涵盖账号总量、封禁和待重置数量、有效会话、近 30 天注册趋势及 OAuth 应用。注册趋势按 UTC 分天。第一方应用可跳过授权确认，因此已记录授权不等于独立登录人数。
- **操作记录**保留时间、管理员身份、操作和目标用户。

## 游戏数据

「游戏数据」显示全站汇总，在「用户管理」中打开账号则显示个人数据。点击卡片中的数字或「对局记录」「课程进度」进入明细。两个入口都沿用后台的 Access 身份验证，按页只读查询，每页最多 20 条。明细不读取房间内容或游戏会话，不向浏览器返回游戏库的账号标识。

- 国际象棋和中国象棋共用一个库。以游戏端相同的签发方和用户 ID 计算存档归属，按 `games.variant` 区分棋种。好友双方各自保存的对局分别计数。可按人机、好友或棋谱筛选，展开查看已保存的棋步和自定义起始局面。存档没有胜负或认输标记时显示「未记录结果」。
- 课程取自 `training_stats` 和 `lesson_progress`，中国象棋包含 `x-` 课程和 `xo-` 开局应变。完成时间大于零才算完成，棋谱复盘另存于 `book_progress`，不计为课程。两站课程调整后，在同级目录备好 `chess-sprout` 和 `xiangqi-sprout`，用 Node 24 运行 `node scripts/sync-lessons.mjs` 更新课程目录。旧版杀局单独保留原名。
- 棋类游戏只保存不可逆的账号摘要。全站明细最多匹配最近注册的 500 个账号，未匹配到的记录仍会显示。个人页直接按当前账号精确查询，不受此限制。
- 大海战按 `results.subject` 关联用户。全站对局数按 `game` 去重，胜负按每位已登录玩家的战绩计数。仅显示对局短编号和已记录的参战账号、胜负。个人胜率为胜场数除以战绩条数。
- 不包含未上传的本地存档。未配置的游戏显示「未接入」，查询失败单独提示，其余游戏和账号操作仍可使用。

Cloudflare Workers Builds 在 `main` 上发布时按下表中的名称绑定现有游戏库。首次发布前核对部署账号和库名，避免自动创建同名空库。手动发布生产版本时，构建前要设置以下两个变量来保留绑定。其余环境按需设置，数据库 ID 不要提交到仓库。

| 构建变量 | Worker 绑定 | 现有 D1 数据库 |
| --- | --- | --- |
| `CHESS_SPROUT_D1_ID` | `CHESS_DB` | `chess-sprout` |
| `BATTLESHIP_D1_ID` | `BATTLESHIP_DB` | `battleship-game` |

上线前用 `npm run build` 和 `npx --no-install cf deploy --prebuilt --dry-run` 核对绑定。直接绑定 D1 会让账号 Worker 获得访问游戏数据库的权限，当前只读限制由查询代码实现。无需对游戏库执行迁移。

三款游戏会在访问账号功能时重新校验会话。海战还会在已连接的对局中校验玩家的会话，并在会话失效后断开连接。游客功能仍可使用，服务端保存的进度和战绩会保留。

## 上线配置

1. 在 Cloudflare Access 创建 **Self-hosted** 应用，添加 `auth.yahaha.net/admin` 和 `auth.yahaha.net/admin/*` 两个目标。选择 **Cloudflare** 身份提供商作为唯一登录方式。新建一条可复用的 **Allow** 策略，**Include** 设为单个管理员邮箱，并将策略关联到该应用。
2. 在 `yahaha-accounts` Worker 的生产环境设置 `ADMIN_ACCESS_ISSUER`、`ADMIN_ACCESS_AUD`、`ADMIN_EMAIL`。前两项使用团队地址（含 `https://`，末尾无斜线）和该应用的 **Application Audience (AUD)**，第三项填写策略里的同一邮箱。Worker 会核对令牌的签名、有效期、签发方、受众和邮箱。缺少任一配置时，Worker 返回 HTTP 403。
3. 在发布 Worker 前，对生产 `yahaha-accounts` D1 应用管理后台和会话撤销迁移。先发布账号中心，再发布三款游戏，让游戏 Worker 能通过私有 Service Binding 校验会话。
4. 使用无登录态浏览器打开 `/admin`，确认进入 Access 验证；用管理员邮箱登录后确认用户列表、数据报表和操作记录可打开。再确认不同邮箱被拒绝，普通 `/login` 和 OIDC discovery 仍可访问。封禁和密码重置请使用专用测试用户验收。

紧急收回后台权限时，可撤销 Access Allow 策略和现有 Access 会话。移除 Worker 的 `ADMIN_EMAIL` 或 `ADMIN_ACCESS_AUD` 也会立即关闭 Worker 对后台的授权。

相关文档 [Cloudflare Access 应用路径](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/) 和 [Worker JWT 验证](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)。
