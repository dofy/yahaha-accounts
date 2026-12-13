import { avatars, avatarColors } from './avatars.js'
import { minPasswordLength, maxPasswordLength } from './password.js'

const passwordRange = `${minPasswordLength}–${maxPasswordLength}`
export const passwordHint = `请设置 ${passwordRange} 位密码`

export const english = {
  账号中心: 'Accounts',
  个人资料: 'Your profile',
  登录用户名: 'Username',
  昵称: 'Display name',
  头像: 'Avatar',
  背景色: 'Background',
  随机: 'Shuffle',
  随机昵称: 'Shuffle display name',
  随机头像: 'Shuffle avatar',
  随机背景色: 'Shuffle background',
  保存资料: 'Save profile',
  '两个棋站共用昵称和头像。海战代号单独设置。':
    'Chess and Xiangqi share your name and avatar. Battleship uses a separate callsign.',
  '资料已保存。': 'Profile saved.',
  '登录状态已改变，请刷新页面。': 'Your session changed. Reload this page.',
  '请填写 1–32 位昵称并选择头像。':
    'Enter a display name of 1–32 characters and select an avatar.',
  登录: 'Sign in',
  注册: 'Sign up',
  已登录: 'Signed in',
  授权登录: 'Authorize access',
  账号操作: 'Account actions',
  用户名: 'Username',
  请输入用户名: 'Enter your username',
  '3–32 位，英文字母或数字开头，可含 _ 和 -。':
    '3–32 letters, numbers, underscores or hyphens. Start with a letter or number.',
  密码: 'Password',
  新密码: 'New password',
  请输入密码: 'Enter your password',
  [passwordHint]: `Use ${passwordRange} characters`,
  显示密码: 'Show password',
  原恢复码: 'Current recovery code',
  显示原恢复码: 'Show current recovery code',
  重设密码: 'Reset password',
  '请使用上次保存的恢复码验证身份。':
    'Verify your identity with the recovery code you saved.',
  粘贴已保存的恢复码: 'Paste your recovery code',
  '忘记密码？': 'Forgot password?',
  '下一步请保存恢复码，忘记密码时会用到。':
    'Next, save a recovery code in case you forget your password.',
  保存恢复码: 'Save your recovery code',
  '忘记密码时，用用户名和恢复码重设密码。请存入密码管理器，不要发给他人。':
    'You can reset your password with your username and this code. Store it in a password manager and keep it private.',
  账号恢复码: 'Recovery code',
  新恢复码: 'New recovery code',
  恢复码已隐藏: 'Recovery code hidden',
  显示: 'Show',
  隐藏: 'Hide',
  复制恢复码: 'Copy code',
  已复制: 'Copied',
  '重设成功后，原恢复码才会失效。请先保存这份新码。':
    'Save the new code now. Keep the current one until your password has been reset.',
  我已保存恢复码: 'I saved my recovery code',
  下一步: 'Continue',
  创建账号: 'Create account',
  确认重设密码: 'Reset password',
  返回登录: 'Back to sign in',
  返回修改: 'Edit details',
  '请先显示或复制恢复码，保存后再勾选。':
    'Show or copy the recovery code and save it before confirming.',
  '请将恢复码粘贴到密码管理器中保存。': 'Paste the code into your password manager.',
  '无法自动复制，请点「显示」后手动复制。':
    'Copy failed. Select Show and copy the code manually.',
  '请填写完整的 40 位原恢复码。': 'Enter all 40 characters of your current recovery code.',
  '退出未完成，请重试。': 'Could not sign out. Please try again.',
  '提交失败，请检查输入后重试。': 'Check your details and try again.',
  '授权未完成，请返回应用重试。': 'Authorization failed. Return to the app and try again.',
  '密码已重设，原恢复码已失效。请用新密码登录。':
    'Password reset. Your previous code has expired. Sign in with your new password.',
  '无法连接账号中心，请检查网络后重试。':
    'Unable to reach Yahaha Accounts. Check your connection and try again.',
  '尝试次数过多，请稍后再试。': 'Too many attempts. Try again later.',
  '请检查用户名和密码长度。': 'Check the username format and password length.',
  '用户名或恢复码有误。': 'Incorrect username or recovery code.',
  '恢复码已使用。': 'This recovery code has already been used.',
  '用户名不可用或注册失败。': 'Username unavailable or registration failed.',
  '用户名或密码有误。': 'Incorrect username or password.',
  支持以下应用: 'Use your account with',
  选择应用: 'Choose an app',
  此应用: 'this app',
  海战: 'Battleship',
  国际象棋: 'Chess',
  中国象棋: 'Xiangqi',
  允许: 'Allow',
  取消: 'Cancel',
  '已登录 Yahaha': 'Signed in to Yahaha',
  '退出账号中心后，已登录的应用需单独退出。':
    'Signing out here keeps you signed in to each app. Sign out there separately.',
  退出账号中心: 'Sign out of Yahaha',
  语言: 'Language',
  外观: 'Theme',
  自动: 'Auto',
  跟随系统: 'System',
  浅色: 'Light',
  深色: 'Dark',
}
for (const name of ['此应用', '海战', '国际象棋', '中国象棋']) {
  english['允许' + name + '获取你的 Yahaha 账号标识、昵称和头像？'] =
    'Allow ' + english[name] + ' to access your Yahaha account ID, display name and avatar?'
  english['登录后返回' + name] = 'Return to ' + english[name] + ' after signing in'
}

for (const { zh, en } of [...avatars, ...avatarColors]) english[zh] = en
