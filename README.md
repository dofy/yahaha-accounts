<div align="center">
  <img src="src/logo.svg" alt="" width="66">
  <h1>Yahaha Accounts</h1>
  <p>One sign-in for Battleship, Chess Sprout and Xiangqi Sprout.</p>
  <p><strong><a href="https://auth.yahaha.net/login">Sign in or register</a></strong> · <a href="#account-recovery">Account recovery</a> · <a href="#connect-an-app">Integrate an app</a> · <a href="#local-development">Run locally</a></p>
</div>

![Yahaha Accounts sign-in screen in English with the system dark theme](docs/images/sign-in.png)

| App | What follows you |
| --- | --- |
| [Battleship](https://battleship.yahaha.net/) | Signed-in battle results. Your callsign stays separate. |
| [Chess Sprout](https://chess.yahaha.net/) | Your shared name and avatar, chess lessons and saved games |
| [Xiangqi Sprout](https://xiangqi.yahaha.net/) | The same name and avatar with separate Xiangqi lessons and games |

The account center uses your browser language and system appearance by default. Choose English or Simplified Chinese and System, Light or Dark below any form. These choices stay in this browser and can be changed without losing your place.

## Create an account

Open the [account center](https://auth.yahaha.net/login) and select **Sign up**.

1. Pick a username with 3–32 characters. Start with an English letter or digit. You can also use underscores and hyphens. Sign-in ignores letter case.
2. Choose a unique password with 6–128 characters and select **Continue**.
3. Select **Copy code** to copy the recovery code without revealing it, or **Show** to view it. Save it in a password manager. Select **I saved my recovery code**, then **Create account**.

## Update your profile

Each new account gets a random avatar, background color and display name in the sign-up language. The 50 adjectives and 36 avatars produce 1,800 names per language, such as **Clever Fox** or **Gentle T. rex**. People can share a display name. Your sign-in username stays separate.

Open [Yahaha Accounts](https://auth.yahaha.net/) to see your avatar, display name and username. Select **Edit profile** to make changes. Changing your avatar keeps the adjective and updates the name to match. Type your own name to keep it when switching avatars. The dice beside the name choose a new adjective and turn matching back on. Changing the background only changes its color. Choose **Save profile** to remember your selections across devices or **Cancel** to discard them.

On the first chess sign-in, a guest profile you explicitly saved can replace untouched registration defaults once. An untouched guest keeps the account's generated profile. Future sign-ins use your account profile. Both sites refresh the display name and avatar through the private `ChessProfiles` binding when you return to a chess tab. Lessons and games remain in the chess database. Battleship keeps its own callsign.

## Account recovery

> [!IMPORTANT]
> There is no email or phone reset. Only a hash of the 40-character recovery code is stored on the server. You cannot retrieve the code later. Keep it private and separate from the chess apps' save sync codes.

Select **Forgot password?** on the sign-in screen. Enter your username, current recovery code and new password. Save the replacement code before submitting. A successful reset invalidates the previous code and revokes all sessions at the account center. Each app manages its own sessions.

## Connect an app

The service runs on Cloudflare Workers and D1 with Better Auth and the OAuth Provider plugin. The production issuer is `https://auth.yahaha.net/api/auth`. The [discovery document](https://auth.yahaha.net/api/auth/.well-known/openid-configuration) lists the authorization, token, UserInfo, and signing key endpoints.

The [client migration](migrations/0002_first_party_clients.sql) registers three first-party public clients. Each uses the authorization code flow with PKCE (`S256`) and the `openid profile` scopes. Use the issuer and subject (`iss`, `sub`) together to identify a user. For the display name and avatar, fetch UserInfo and verify that its `sub` matches the ID token. See the [chess integration guide (Chinese)](docs/chess-integration.md) for callback URLs and profile synchronization.

## Admin console

Administrators sign in to [the admin console](https://auth.yahaha.net/admin) through Cloudflare Access. Search for a username, display name, or user ID and open the account to ban it, unban it, or start a password reset. Reports cover registrations, active account-center sessions, recorded application consents and live OAuth access tokens. The audit log records each completed admin action.

An admin password reset locks password sign-in, revokes sessions across all three games and the account center, and displays a replacement recovery code once. Send that code privately to the account holder. They have 30 minutes to enter it on the **Forgot password?** screen and set a new password. A fresh reset replaces the previous code. Banning also revokes all sessions and blocks sign-in until the ban is lifted. After a ban or reset, the player signs in again to access their existing gameplay records.

The game reports show saved games and course progress for both chess sites, plus Battleship results. Open a site's records to inspect saved moves, filter lessons by completion or review players' results. Open an account first to limit the same views to one player. See the [admin deployment guide](docs/admin.md) for database bindings and verification.

## Local development

Use Node.js 22.18 or later and npm. Install the locked dependencies with `npm ci --legacy-peer-deps`.

Set `YAHAHA_ACCOUNTS_D1_ID` in your shell to the ID of the D1 database bound as `DB`. In an untracked `.dev.vars` file, set `AUTH_ORIGIN` to the exact local origin printed by the dev server (including the port) and `AUTH_SECRET` to a fresh value generated from at least 32 cryptographically random bytes.

Apply the migrations to local storage and start the development server.

```sh
npx cf d1 migrations apply "$YAHAHA_ACCOUNTS_D1_ID" --local
npm run dev
```

## Verification

`npm test` applies the migrations to an in-memory SQLite database and exercises all three clients. It checks display names, one-time guest adoption, PKCE, token signatures, nonce values, the shared subject, UserInfo, and authorization code replay rejection. The page tests check the shared branding, icon labels, hidden recovery fields, and registered callback labels.

```sh
npm test
npm run build
npm audit --omit=dev
```

The sign-in, consent and profile pages display the release version from `package.json` alongside the Seven copyright and [Yahaha](https://yahaha.net/) credit. The account center remains online-only and registers no service worker.

## Deployment

Open a pull request against `main`. GitHub Actions runs the tests, builds the Worker and checks the deployment with placeholder D1 IDs for accounts and both game databases. You can merge your own pull request without another review. Direct pushes to `main` are blocked.

After a merge, Cloudflare Workers Builds runs `npm ci --legacy-peer-deps`, `npm test` and `npm run build`. Only a successful build proceeds to `npx --no-install cf deploy --prebuilt`. Other branches do not deploy. Keep `YAHAHA_ACCOUNTS_D1_ID` in the production build settings and `AUTH_SECRET` in the Worker runtime. On `main`, Workers Builds binds the existing `chess-sprout` and `battleship-game` databases by name. Apply production D1 migrations separately.

To verify a release, open the new `main` commit on GitHub and look for the `Workers Builds: yahaha-accounts` check. Match the commit SHA to the production build in Cloudflare. If the check is missing, confirm that the [Cloudflare Workers and Pages GitHub App](https://github.com/settings/installations) has access to `dofy/yahaha-accounts`.

### Manual deployment

Set `YAHAHA_ACCOUNTS_D1_ID` to the target database ID. For manual production deployments, also set `CHESS_SPROUT_D1_ID` and `BATTLESHIP_D1_ID` before building to retain both game reports. Store the production `AUTH_SECRET` as a Workers secret and reuse it across deployments. The JWT plugin generates signing keys and stores them in D1.

```sh
npx cf d1 migrations apply "$YAHAHA_ACCOUNTS_D1_ID"
npm run deploy
```
