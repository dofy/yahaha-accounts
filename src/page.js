import metadata from '../package.json' with { type: 'json' }
import { avatarOptions, avatarColors, portrait } from './avatars.js'
import { icon } from './icons.js'
import { passwordHint } from './messages.js'
import { minPasswordLength, maxPasswordLength } from './password.js'

const apps = [
  ['battleship', '海战', 'ship', 'https://battleship.yahaha.net/'],
  ['chess-sprout', '国际象棋', 'knight', 'https://chess.yahaha.net/'],
  ['xiangqi-sprout', '中国象棋', 'xiangqi', 'https://xiangqi.yahaha.net/'],
]

function destinations(linked) {
  return `<div class="services">
    <p>${linked ? '选择应用' : '支持以下应用'}</p>
    <div>${apps
      .map(([, name, mark, href]) => {
        const text = icon(mark) + name
        return linked ? `<a href="${href}">${text}</a>` : `<span>${text}</span>`
      })
      .join('')}</div>
  </div>`
}

function reveal(id, name) {
  return `<button class="reveal" type="button" aria-controls="${id}" aria-label="显示${name}" aria-pressed="false">
    ${icon('eye')}${icon('hidden')}
  </button>`
}

function picker(key, label, options) {
  const list = 'pick-' + key
  return `<div class="picker">
    <button type="button" class="pick-trigger" role="combobox" aria-expanded="false"
      aria-controls="${list}" aria-label="${label}" aria-haspopup="listbox" data-preference="${key}">
      ${icon(key)}<span class="pick-text"></span>
      <span class="pick-chevron">${icon('down')}</span>
    </button>
    <div id="${list}" class="pick-menu" role="listbox" aria-label="${label}" popover="manual" hidden>
    ${options
      .map(
        ([
          value,
          name,
        ]) => `<div role="option" id="${list}-${value}" data-value="${value}" aria-selected="false">
        <span class="pick-text">${name}</span><span class="pick-check">${icon('check')}</span>
      </div>`,
      )
      .join('')}
    </div>
  </div>`
}

function credentials() {
  return `<div id="credentials">
    <nav aria-label="账号操作">
      <button type="button" data-mode="login" aria-pressed="true">${icon('login')}登录</button>
      <button type="button" data-mode="register" aria-pressed="false">${icon('register')}注册</button>
    </nav>
    <div id="reset" hidden>
      <h2>重设密码</h2>
      <p>请使用上次保存的恢复码验证身份。</p>
    </div>
    <div class="field">
      <label for="username">用户名</label>
      <div class="control">${icon('user')}
        <input id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="32" pattern="[a-zA-Z0-9][a-zA-Z0-9_\\-]{2,31}" placeholder="请输入用户名">
      </div>
      <small id="usernameRule" hidden>3–32 位，英文字母或数字开头，可含 _ 和 -。</small>
    </div>
    <div class="field" id="old" hidden>
      <label for="oldCode">原恢复码</label>
      <div class="control">${icon('key')}
        <input type="password" name="oldCode" id="oldCode" autocomplete="off" spellcheck="false" placeholder="粘贴已保存的恢复码" disabled>
        ${reveal('oldCode', '原恢复码')}
      </div>
    </div>
    <div class="field">
      <div class="line">
        <label for="password" id="passwordLabel">密码</label>
        <button type="button" data-mode="recover" class="text">${icon('key')}忘记密码？</button>
      </div>
      <div class="control">${icon('lock')}
        <input id="password" type="password" name="password" autocomplete="current-password" required minlength="${minPasswordLength}" maxlength="${maxPasswordLength}" data-hint="${passwordHint}" placeholder="请输入密码">
        ${reveal('password', '密码')}
      </div>
    </div>
    <p id="explain" class="note" hidden>下一步请保存恢复码，忘记密码时会用到。</p>
  </div>
  <section id="backup" hidden>
    <h2 tabindex="-1">保存恢复码</h2>
    <p>忘记密码时，用用户名和恢复码重设密码。请存入密码管理器，不要发给他人。</p>
    <div class="vault">
      <strong>${icon('key')}<span id="codeTitle">账号恢复码</span></strong>
      <code id="code" aria-label="恢复码已隐藏"></code>
      <div class="actions">
        <button type="button" id="show" aria-controls="code" aria-pressed="false">${icon('eye')}${icon('hidden')}<span>显示</span></button>
        <button type="button" id="copy">${icon('copy')}<span>复制恢复码</span></button>
      </div>
    </div>
    <p id="replacement" class="note" hidden>重设成功后，原恢复码才会失效。请先保存这份新码。</p>
    <label class="saved"><input name="saved" type="checkbox" disabled><span class="check-box">${icon('check')}</span>我已保存恢复码</label>
  </section>
  <button class="primary" id="submit" type="submit">
    <span data-action="login">${icon('login')}登录</span>
    <span data-action="next" hidden>${icon('shield')}下一步</span>
    <span data-action="register" hidden>${icon('register')}创建账号</span>
    <span data-action="recover" hidden>${icon('check')}确认重设密码</span>
  </button>
  <button type="button" class="text back" id="back" hidden>${icon('back')}<span>返回登录</span></button>`
}

function consent(name) {
  return `<section class="summary">
    <div class="seal">${icon('shield')}</div>
    <h2>授权登录</h2>
    <p>允许${name || '此应用'}获取你的 Yahaha 账号标识、昵称和头像？</p>
    <div class="actions">
      <button name="allow" value="no">${icon('cancel')}取消</button>
      <button name="allow" value="yes" class="primary">${icon('check')}允许</button>
    </div>
  </section>`
}

export const escape = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
function choices(name, title, shuffle, options, current, color) {
  return `<fieldset class="portraits${name === 'avatarColor' ? ' swatches' : ''}">
    <legend><span>
      <span>${title}</span>
      <small aria-live="polite"></small>
      <button type="button" class="shuffle" data-shuffle="${name}" aria-label="${shuffle}">
        ${icon('dice')}<span>随机</span>
      </button>
    </span></legend>
    <div>${options
      .map(([i, item]) => {
        const selected = i === current
        const svg = name === 'avatar' ? portrait(i, selected ? color : 0) : item.svg
        return `<label title="${item.zh}">
        <input type="radio" name="${name}" value="${i}" ${selected ? 'checked' : ''} aria-label="${item.zh}" data-fill="${item.bg ?? item.fill}">
        ${svg}
      </label>`
      })
      .join('')}</div>
  </fieldset>`
}

function profileEditor(name, avatar, avatarColor, linked) {
  return `<div class="field"><label for="nickname">昵称</label>
      <div class="control">${icon('user')}
        <input id="nickname" name="nickname" required maxlength="32" autocomplete="nickname" data-linked="${linked}" value="${escape(name)}">
        <button type="button" id="shuffleNickname" aria-label="随机昵称" title="随机昵称">${icon('dice')}</button>
      </div>
    </div>
    ${choices('avatar', '头像', '随机头像', avatarOptions, avatar, avatarColor)}
    ${choices('avatarColor', '背景色', '随机背景色', [...avatarColors.entries()], avatarColor)}
    <p class="profile-hint">两个棋站共用昵称和头像。海战代号单独设置。</p>
    <button class="primary" type="submit" value="save">${icon('check')}保存资料</button>`
}

function accountActions() {
  return `${destinations(true)}
    <button class="secondary" type="submit" value="logout" formnovalidate>${icon('logout')}退出账号中心</button>
    <p class="profile-hint">退出账号中心后，已登录的应用需单独退出。</p>`
}

function signedIn(editing, profile = {}) {
  const { username = '', name = '', avatar = 0, avatarColor = 0, linked = false } = profile
  return `<section class="identity">
    <div class="identity-heading">
      <span id="portrait">${portrait(avatar, avatarColor)}</span>
      <div>
        ${editing ? '<h2>编辑资料</h2>' : `<h2 translate="no" dir="auto">${escape(name)}</h2>`}
        <p><span>登录用户名</span> <b id="username" translate="no">${escape(username)}</b></p>
      </div>
      ${editing
        ? `<a class="profile-action" href="/">${icon('cancel')}取消</a>`
        : `<a class="profile-action" href="/account/edit">${icon('edit')}编辑资料</a>`}
    </div>
    ${editing ? profileEditor(name, avatar, avatarColor, linked) : ''}
    <output role="status" aria-live="polite"></output>
    ${editing ? '' : accountActions()}
  </section>`
}

export function page(view, params = new URLSearchParams(), profile) {
  const app = apps.find(
    ([id, , , href]) =>
      id === params.get('client_id') &&
      href + 'auth/callback' === params.get('redirect_uri'),
  )
  const title = { login: '登录', consent: '授权登录', account: '已登录', edit: '编辑资料' }[view]
  const signedInView = view === 'account' || view === 'edit'
  const action = { account: '/account/logout', edit: '/account/profile' }[view] || '/login'
  const contents = signedInView
    ? signedIn(view === 'edit', profile)
    : view === 'consent'
      ? consent(app?.[1])
      : credentials()
  // Only allow registered app labels. Escape user values in the account view.
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#081c36">
  <title>${title} · Yahaha 账号中心</title>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <script src="/preferences.js"></script>
  <link rel="stylesheet" href="/account.css">
  <script src="/account.js" type="module"></script>
</head>
<body>
  <main>
    <h1><img src="/logo.svg" width="52" height="55" alt=""><span>Yahaha</span>账号中心</h1>
    <div class="panel">
      ${view === 'login' && app ? `<p class="destination">${icon(app[2])}登录后返回${app[1]}</p>` : ''}
      <form data-view="${view}" method="post" action="${action}">
        ${contents}
        ${signedInView ? '' : '<output role="status" aria-live="polite"></output>'}
      </form>
      ${view === 'login' && !app ? destinations(false) : ''}
    </div>
    <div class="preferences">
      ${picker('language', '语言', [
        ['auto', '自动'],
        ['zh', '中文'],
        ['en', 'English'],
      ])}
      ${picker('theme', '外观', [
        ['auto', '跟随系统'],
        ['light', '浅色'],
        ['dark', '深色'],
      ])}
    </div>
    <footer class="credits">
      <span>© ${new Date().getFullYear()} Seven</span>
      <span>Powered by <a href="https://yahaha.net/" rel="noreferrer" target="_blank">yahaha.net</a></span>
      <samp>v${metadata.version}</samp>
    </footer>
  </main>
</body>
</html>`
}
