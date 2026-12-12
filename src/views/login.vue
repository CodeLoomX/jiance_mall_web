<template>
  <main class="login">
    <div class="brand-panel">
      <img class="brand-logo" :src="logo" :alt="companyName" width="639" height="304" />
      <div class="brand-caption">
        <h1>运营管理平台</h1>
        <p>南京建策科技股份有限公司</p>
      </div>
    </div>

    <div class="login-backdrop" aria-hidden="true">
      <div v-for="corner in ['top', 'bottom']" :key="corner" class="molecule" :class="corner">
        <span v-for="n in 6" :key="n" class="bond" :style="{ '--step': n }"></span>
      </div>
    </div>

    <section class="login-panel" aria-label="账号登录">
      <header class="login-heading">
        <h2>账号登录</h2>
      </header>

      <el-form
        ref="loginRef"
        :model="loginForm"
        :rules="loginRules"
        label-position="top"
        size="large"
        hide-required-asterisk
        @submit.prevent="handleLogin"
        @input="loginError = ''"
      >
        <el-form-item label="账号" prop="username">
          <el-input
            v-model="loginForm.username"
            name="username"
            autocomplete="username"
            placeholder="请输入账号"
            :readonly="loading"
          />
        </el-form-item>

        <el-form-item label="密码" prop="password">
          <el-input
            v-model="loginForm.password"
            name="password"
            :type="passwordVisible ? 'text' : 'password'"
            autocomplete="current-password"
            placeholder="请输入密码"
            :readonly="loading"
          >
            <template #suffix>
              <button
                class="password-toggle"
                type="button"
                :aria-label="passwordVisible ? '隐藏密码' : '显示密码'"
                @mousedown.prevent
                @click="passwordVisible = !passwordVisible"
              >
                <el-icon><View v-if="passwordVisible" /><Hide v-else /></el-icon>
              </button>
            </template>
          </el-input>
        </el-form-item>

        <el-form-item v-if="captchaEnabled" label="验证码" prop="code">
          <div class="captcha-row">
            <el-input
              ref="codeInput"
              v-model="loginForm.code"
              name="code"
              placeholder="请输入验证码"
              autocomplete="off"
              :disabled="!codeUrl"
              :readonly="loading"
            />
            <button
              type="button"
              class="captcha-button"
              :aria-label="codeUrl ? '刷新验证码' : '重新加载验证码'"
              :disabled="captchaLoading || loading"
              @click="refreshCaptcha(true)"
            >
              <img v-if="codeUrl" :src="codeUrl" alt="验证码" @error="codeUrl = ''" />
              <span v-else>{{ captchaLoading ? '加载中' : '点击重试' }}</span>
              <el-icon :class="{ 'is-loading': captchaLoading }"><RefreshRight /></el-icon>
            </button>
          </div>
        </el-form-item>

        <div v-if="loginError" class="login-error" role="alert">{{ loginError }}</div>
        <div class="login-actions">
          <el-checkbox v-model="rememberAccount" :disabled="loading" @change="onRememberChange">
            记住账号
          </el-checkbox>
          <el-button
            class="login-button"
            type="primary"
            native-type="submit"
            :loading="loading"
            :disabled="captchaUnavailable"
          >
            {{ loading ? '登录中…' : '登录' }}
          </el-button>
        </div>
        <router-link v-if="register" class="register-link" to="/register">立即注册</router-link>
      </el-form>
    </section>
  </main>
</template>

<script setup lang="ts">
import Cookies from 'js-cookie'
import { getCodeImg } from '@/api/login'
import logo from '@/assets/logo/jiance.png'
import useUserStore from '@/store/modules/user'
import type { LoginForm } from '@/types/api/login'

const companyName = import.meta.env.VITE_APP_TITLE
const userStore = useUserStore()
const route = useRoute()
const router = useRouter()
const loginRef = useTemplateRef('loginRef')
const codeInput = useTemplateRef('codeInput')
const register = false

// 清理旧版「记住密码」留下的凭据，仅沿用已记住的账号。
Cookies.remove('password')
const rememberAccount = ref(Cookies.get('rememberMe') === 'true')
const loginForm = reactive<LoginForm>({
  username: rememberAccount.value ? Cookies.get('username') || '' : '',
  password: '',
  code: '',
  uuid: ''
})
const loginRules = {
  username: [{ required: true, whitespace: true, message: '请输入账号' }],
  password: [{ required: true, message: '请输入密码' }],
  code: [{ required: true, whitespace: true, message: '请输入验证码' }]
}

const passwordVisible = ref(false)
const loading = ref(false)
const loginError = ref('')
const captchaEnabled = ref(true)
const captchaLoading = ref(false)
const codeUrl = ref('')
const captchaUnavailable = computed(() => captchaLoading.value || (captchaEnabled.value && !codeUrl.value))

function onRememberChange() {
  if (!rememberAccount.value) {
    Cookies.remove('username')
    Cookies.remove('rememberMe')
  }
}

async function refreshCaptcha(focus = false) {
  if (captchaLoading.value) return
  captchaLoading.value = true
  loginForm.code = ''
  loginForm.uuid = ''
  codeUrl.value = ''

  try {
    const result = await getCodeImg({ showError: false })
    captchaEnabled.value = result.captchaEnabled !== false
    if (captchaEnabled.value && result.img && result.uuid) {
      loginForm.uuid = result.uuid
      codeUrl.value = 'data:image/jpeg;base64,' + result.img
    }
  } catch {
    // 图片加载失败时保留刷新入口，防止用过期的验证码提交。
    captchaEnabled.value = true
  } finally {
    captchaLoading.value = false
    loginRef.value?.clearValidate('code')
  }

  if (focus && codeUrl.value) {
    await nextTick()
    codeInput.value?.focus()
  }
}

function redirectAfterLogin() {
  const { redirect, ...query } = route.query
  const target = router.resolve(typeof redirect === 'string' && redirect.startsWith('/') ? redirect : '/')
  return router.push({
    path: target.path,
    query: { ...target.query, ...query },
    hash: target.hash || route.hash
  })
}

async function handleLogin() {
  if (loading.value || captchaUnavailable.value) return
  loading.value = true
  loginError.value = ''
  try {
    const valid = await loginRef.value?.validate().catch(() => false)
    if (!valid) return
    await userStore.login(loginForm)
    if (rememberAccount.value) {
      Cookies.set('username', loginForm.username.trim(), { expires: 30 })
      Cookies.set('rememberMe', 'true', { expires: 30 })
    }
    await redirectAfterLogin()
  } catch (error) {
    if (userStore.token) {
      loginError.value = '已登录，页面加载失败，请刷新重试'
      return
    }
    loginError.value = error instanceof Error ? error.message : '登录失败，请重试'
    if (captchaEnabled.value) await refreshCaptcha(true)
  } finally {
    loading.value = false
  }
}

refreshCaptcha()
</script>

<style lang="scss" scoped>
.login {
  --login-surface: #f3f7fd;
  --login-panel: rgba(255, 255, 255, .91);
  --login-panel-border: rgba(255, 255, 255, .95);
  --login-glow-blue: #c6dfff;
  --login-glow-teal: #cfeff5;
  --login-text: #152439;
  --login-label: #303f51;
  --login-muted: #68798f;
  --login-border: #d4deea;
  --login-input: #fff;
  --login-code: #f0f5fb;
  --el-color-primary: #1464c8;
  --el-border-radius-base: 7px;
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(360px, 1fr);
  align-items: center;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--login-surface);
  color: var(--login-text);
  font-family: "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif;
}

html.dark .login {
  --login-surface: #101c30;
  --login-panel: rgba(24, 36, 54, .94);
  --login-panel-border: rgba(178, 212, 255, .15);
  --login-glow-blue: #1d4270;
  --login-glow-teal: #164158;
  --login-text: #f1f5fb;
  --login-label: #dae4f1;
  --login-muted: #9caec4;
  --login-border: #425570;
  --login-input: #111d2d;
  --login-code: #273850;
}

.brand-panel {
  align-self: stretch;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: clamp(32px, 6vh, 64px) 9% clamp(48px, 9vh, 100px);
  color: #fff;
  background:
    linear-gradient(180deg, #09234d50, transparent 40%, #061d3b1a 57%, #021b3dd9),
    url('@/assets/images/login-office.jpg') 71% center / cover no-repeat #102d54;
}

.login-backdrop {
  position: absolute;
  inset: 0;
  grid-column: 2;
  overflow: hidden;
  pointer-events: none;
  z-index: -1;
  background:
    radial-gradient(ellipse at 100% 0%, var(--login-glow-teal), transparent 51%),
    radial-gradient(ellipse at 10% 100%, var(--login-glow-blue), transparent 56%),
    var(--login-surface);
}

// 每条键从六边形的一个顶点出发，旋转后与下一个顶点连接。
.molecule {
  position: absolute;
  font-size: clamp(68px, min(7vw, 11vh), 138px);
  width: 2em;
  height: 2em;
  color: #5194d5;
  opacity: .58;
  animation: drift 12s ease-in-out infinite alternate;

  &.top {
    top: -.08em;
    right: .08em;
    rotate: -12deg;
  }

  &.bottom {
    bottom: -.14em;
    left: .05em;
    rotate: 21deg;
    animation-delay: -9s;
    animation-duration: 15s;
  }
}

.bond {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 1em;
  height: 2px;
  transform-origin: left center;
  transform: rotate(calc(60deg * var(--step))) translateX(1em) rotate(120deg);
  background: linear-gradient(#fff, currentColor) left center / 94% 100% no-repeat;

  &::before {
    content: '';
    position: absolute;
    z-index: 1;
    translate: -50% -50%;
    rotate: calc(-60deg * var(--step) - 120deg);
    width: .23em;
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle at 65% 28%, #fff 4%, #daecff 22%, currentColor 68%, #c5eaff);
    box-shadow: inset 0 0 .03em #fff, 0 .05em .16em #1762bc3d;
  }

  &:nth-child(even)::before {
    width: .13em;
  }

  &:nth-child(odd)::after {
    content: '';
    position: absolute;
    width: 1.3em;
    height: 2px;
    transform-origin: left center;
    transform: rotate(-120deg);
    background: linear-gradient(90deg, currentColor, transparent);
  }
}

@keyframes drift {
  from { transform: translate(-.06em, -.07em) rotate(-5deg); }
  to { transform: translate(.09em, .12em) rotate(9deg); }
}

@media (prefers-reduced-motion: reduce) {
  .molecule {
    animation: none;
  }
}

.brand-logo {
  width: 142px;
  height: auto;
  filter: brightness(0) invert(1);
}

h1, h2 {
  margin: 0;
  font-weight: 600;
  line-height: 1.42;
  letter-spacing: .035em;
}

.brand-caption {
  h1 {
    font-size: clamp(25px, 3.5vw, 36px);
  }
  p {
    margin: 8px 0 0;
    color: #f3f7ff;
    font-size: 14px;
    line-height: 1.5;
    letter-spacing: .04em;
  }
}

.login-panel {
  width: min(calc(100% - 48px), 456px);
  margin: 20px auto;
  padding: clamp(26px, 3.3vw, 46px);
  background: var(--login-panel);
  border: 1px solid var(--login-panel-border);
  border-radius: 20px;
  box-shadow: 0 20px 60px #1e477d1a, 0 3px 12px #1e477d08;
  backdrop-filter: blur(18px);
}

.login-heading {
  margin-bottom: 33px;
  h2 {
    font-size: 26px;
  }
}

.login-panel :deep(.el-form-item) {
  margin-bottom: 20px;

  .el-form-item__label {
    color: var(--login-label);
    margin-bottom: 7px;
    font-size: 14px;
    font-weight: 500;
    line-height: 20px;
  }

  .el-input {
    --el-input-height: 44px;
    --el-input-bg-color: var(--login-input);
    --el-input-text-color: var(--login-text);
    --el-input-border-color: var(--login-border);
    --el-input-placeholder-color: #8796a9;
    font-size: 14px;
  }

  .el-input__wrapper {
    height: 44px;
    padding: 0 14px;
    &.is-focus {
      box-shadow: inset 0 0 0 1px var(--el-input-focus-border-color), 0 0 0 3px #1464c81c;
    }
  }
}

.password-toggle, .captcha-button {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 44px;
  padding: 0;
  border: 0;
  font: inherit;
  color: var(--login-muted);
  background: transparent;
  cursor: pointer;
  border-radius: var(--el-border-radius-base);

  .el-icon {
    font-size: 18px;
  }

  &:hover {
    color: var(--login-text);
  }

  &:focus-visible {
    outline: 2px solid var(--el-color-primary);
  }
}

.password-toggle {
  width: 44px;
  margin-right: -14px;
}

.captcha-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(116px, 45%, 155px);
  gap: clamp(8px, 3%, 12px);
  width: 100%;
}

.captcha-button {
  background: var(--login-code);
  overflow: hidden;

  img, span {
    flex: 1;
    min-width: 0;
  }

  img {
    height: 100%;
    object-fit: contain;
    filter: saturate(.45);
  }

  .el-icon {
    margin: 0 10px;
  }

  &:disabled {
    cursor: default;
  }
}

.login-error {
  color: var(--el-color-danger);
  margin-bottom: 14px;
  font-size: 14px;
  line-height: 1.5;
}

.login-panel .el-checkbox {
  height: 22px;
  margin-bottom: 19px;
  font-weight: 400;
  color: var(--login-label);

  :deep(.el-checkbox__label) {
    font-size: 13px;
  }
}

.login-button {
  --el-button-bg-color: #1464c8;
  --el-button-border-color: #1464c8;
  --el-button-hover-bg-color: #1159b5;
  --el-button-hover-border-color: #1159b5;
  width: 100%;
  height: 45px;
  font-size: 16px;
  font-weight: 500;
  letter-spacing: .18em;
  box-shadow: 0 5px 14px #1464c82b;
}

.register-link {
  display: block;
  margin-top: 14px;
  text-align: right;
  color: var(--el-color-primary);
}

@media (max-width: 639px), (max-width: 1200px) and (orientation: portrait) {
  .login {
    --overlap: clamp(28px, 5svh, 60px);
    grid-template-columns: 100%;
    grid-template-rows: auto 1fr;
    align-items: start;
    padding-bottom: max(14px, env(safe-area-inset-bottom));
  }

  .brand-panel {
    min-height: clamp(164px, 51svh - 144px, 38svh);
    padding: max(22px, 4svh, env(safe-area-inset-top)) max(7%, 50% - 202px) calc(var(--overlap) + 24px);
    background-position: center, 64% center;
    gap: 18px;
  }

  .brand-logo {
    width: 116px;
  }

  .brand-caption h1 {
    font-size: 26px;
  }

  .brand-caption p {
    font-size: 13px;
    margin-top: 5px;
  }

  .login-backdrop {
    grid-column: 1;
    grid-row: 2;
  }

  .molecule.top {
    display: none;
  }

  .molecule.bottom {
    font-size: clamp(76px, 9svh, 120px);
  }

  .login-panel {
    margin: calc(-1 * var(--overlap)) auto 0;
    width: min(calc(100% - 32px), 456px);
    padding: clamp(24px, 3.8svh, 42px) clamp(18px, 5.6vw, 40px);
    border-radius: 18px;
  }

  .login-heading {
    margin-bottom: clamp(20px, 3svh, 30px);
    h2 {
      font-size: 22px;
    }
  }

  .login-panel :deep(.el-form-item) {
    margin-bottom: clamp(20px, 2.7svh, 30px);
  }

  @media (max-height: 650px) {
    .brand-panel {
      min-height: 0;
      padding-block: max(14px, env(safe-area-inset-top)) calc(var(--overlap) + 16px);
      gap: 10px;
    }
    .brand-logo {
      width: 96px;
    }
    .brand-caption h1 {
      font-size: 22px;
    }
    .login-panel {
      padding-block: 18px;
    }
    .login-heading {
      display: none;
    }
  }
}

@media (min-width: 640px) and (max-height: 465px) {
  .login-heading {
    display: none;
  }
  .login-panel {
    margin-block: 8px;
    padding-block: 12px;
  }
  .login-actions {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: 16px;
  }
  .login-panel .login-actions .el-checkbox {
    margin: 0;
  }
  .login-panel :deep(.el-form-item) {
    margin-bottom: 18px;

    .el-form-item__label {
      margin-bottom: 4px;
    }
  }
}

@media (pointer: coarse) {
  .login-panel :deep(.el-input__inner) {
    font-size: 16px;
  }
  .login-panel .el-checkbox {
    height: 44px;
    margin: -10px 0 7px;
  }
}
</style>
