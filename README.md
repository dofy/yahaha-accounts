# Yahaha Accounts

Yahaha Accounts provides OpenID Connect single sign-on for [Battleship](https://battleship.yahaha.net/), [Chess Sprout](https://chess.yahaha.net/), and [Xiangqi Sprout](https://xiangqi.yahaha.net/). It runs on Cloudflare Workers and D1 using Better Auth and its OAuth Provider plugin.

## Create or recover an account

Choose **Sign in** in any of the three apps or open the [account center](https://auth.yahaha.net/login). Select the registration tab to create an account.

- Choose a case-insensitive username of 3–32 characters. Start with a letter or digit. The remaining characters can be English letters, digits, hyphens, or underscores.
- Choose a password of 12–128 characters.
- Choose **下一步** (Next). The recovery code stays masked until you choose **显示** (Show). You can also use **复制恢复码** (Copy recovery code) without revealing it. Save it in a password manager, check **我已保存恢复码**, then choose **创建账号** (Create account). You can go back to edit the form without changing the pending code.

There is no email or phone reset. Treat the 40-character recovery code like a password. Only a hash is stored on the server, so you cannot retrieve it from your account later. The code is separate from the chess apps’ save sync codes.

If you forget your password, choose **忘记密码？** (Forgot password) on the sign-in page. Enter your username, current recovery code, and new password. Save the replacement recovery code before submitting. Keep the current code until the reset succeeds. A successful reset invalidates the previous code and revokes all sessions at the account center. Each app manages its own local sessions.

## Connect an app

The production issuer is `https://auth.yahaha.net/api/auth`. The [discovery document](https://auth.yahaha.net/api/auth/.well-known/openid-configuration) lists the authorization, token, UserInfo, and signing key endpoints.

The [client migration](migrations/0002_first_party_clients.sql) registers three first-party public clients. Each uses the authorization code flow with PKCE (`S256`) and the `openid profile` scopes. Use the issuer and subject (`iss`, `sub`) together to identify a user. For the display name, fetch UserInfo and verify that its `sub` matches the ID token. See the [chess integration guide (Chinese)](docs/chess-integration.md) for callback URLs and profile linking.

## Local development

Use Node.js 22.18 or later and npm. Install the locked dependencies with `npm ci --legacy-peer-deps`.

Set `YAHAHA_ACCOUNTS_D1_ID` in your shell to the ID of the D1 database bound as `DB`. In an untracked `.dev.vars` file, set `AUTH_ORIGIN` to the exact local origin printed by the dev server (including the port) and `AUTH_SECRET` to a fresh value generated from at least 32 cryptographically random bytes.

Apply the migrations to local storage and start the development server.

```sh
npx cf d1 migrations apply "$YAHAHA_ACCOUNTS_D1_ID" --local
npm run dev
```

## Verification

`npm test` applies both migrations to an in-memory SQLite database and exercises all three clients. It checks PKCE, token signatures, nonce values, the shared subject, UserInfo, and authorization code replay rejection. The page tests check the shared branding, icon labels, hidden recovery fields, and registered callback labels.

```sh
npm test
npm run build
npm audit --omit=dev
```

## Deployment

Open a pull request against `main`. GitHub Actions runs the login tests, builds the Worker and checks the deployment with a placeholder D1 ID. You can merge your own pull request without another review. Direct pushes to `main` are blocked.

After a merge, Cloudflare Workers Builds runs `npm ci --legacy-peer-deps`, `npm test` and `npm run build`. Only a successful build proceeds to `npx --no-install cf deploy --prebuilt`. Other branches do not deploy. Keep `YAHAHA_ACCOUNTS_D1_ID` in the production build settings and `AUTH_SECRET` in the Worker runtime. Apply production D1 migrations separately.

To verify a release, open the new `main` commit on GitHub and look for the `Workers Builds: yahaha-accounts` check. Match the commit SHA to the production build in Cloudflare. If the check is missing, confirm that the [Cloudflare Workers and Pages GitHub App](https://github.com/settings/installations) has access to `dofy/yahaha-accounts`.

### Manual deployment

Set `YAHAHA_ACCOUNTS_D1_ID` to the target database ID. Store the production `AUTH_SECRET` as a Workers secret and reuse it across deployments. The JWT plugin generates signing keys and stores them in D1.

```sh
npx cf d1 migrations apply "$YAHAHA_ACCOUNTS_D1_ID"
npm run deploy
```
