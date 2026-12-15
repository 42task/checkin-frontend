<script setup lang="ts">
import { ref } from 'vue'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Monitor, ShieldCheck, UserRound, LoaderCircle, AlertCircle } from 'lucide-vue-next'
import ScanLogin from './ScanLogin.vue'
import type { Session } from '../types'
const props = defineProps<{ busy: boolean; disabled?: boolean; error: string; demo: boolean; scanLoginEnabled?: boolean }>()
const emit = defineEmits<{ login: [username: string, password: string]; authenticated: [session: Session]; 'scan-busy': [busy: boolean]; retry: [] }>()
const username = ref('dirui')
const password = ref('')
const visible = ref(false)
const baseUrl = import.meta.env.BASE_URL
function submit() {
  if (props.demo && !props.busy && !props.disabled && username.value.trim() && password.value) emit('login', username.value.trim(), password.value)
}
</script>

<template>
  <main class="login-page">
    <section class="login-story" aria-label="不加班设备管理">
      <a class="brand login-brand" :href="baseUrl" aria-label="不加班首页"><span class="brand-symbol">不</span>不加班<span class="brand-caption">BUJIABAN</span></a>
      <div class="story-body">
        <span class="eyebrow light">设备管理</span>
        <h1>查看设备，<br />配置游戏场景<span class="green-period">.</span></h1>
        <p>选择设备，为它设置合适的游戏场景。</p>
        <div class="device-scene" aria-hidden="true">
          <div class="scene-ring ring-a"></div><div class="scene-ring ring-b"></div>
          <div class="scene-monitor monitor-back"><Monitor :size="70" :stroke-width="1" /></div>
          <div class="scene-monitor monitor-front"><div class="screen-dots"><i></i><i></i><i></i></div><Monitor :size="110" :stroke-width="0.85" /><span>DEVICE / SCENE</span><div class="screen-line"></div></div>
          <div class="connection-badge"><span class="status-dot online"></span>设备 · 游戏场景</div>
          <div class="scene-coordinates">BUJIABAN / DEVICE MANAGEMENT</div>
        </div>
      </div>
      <div class="story-footer"><span>不加班 · 设备管理后台</span><span>查看 / 配置 / 保存</span></div>
    </section>
    <section class="login-form-side">
      <span class="login-version">设备管理中心 <span>v1.0</span></span>
      <div class="login-form-wrap" :class="{ 'scan-only': !demo }">
        <div v-if="demo" class="login-lock"><LockKeyhole :size="24" :stroke-width="1.6" /></div>
        <h2>登录管理后台</h2>
        <p class="login-description">{{ demo ? '查看设备列表与游戏场景配置。' : '用微信扫描「不加班」小程序码，核对六位数字后在手机上确认登录。' }}</p>
        <slot name="environment" />
        <template v-if="!demo">
          <p v-if="busy" class="scan-loading" role="status"><LoaderCircle class="spin" :size="18" />正在连接登录服务…</p>
          <template v-else-if="!disabled">
            <ScanLogin v-if="scanLoginEnabled" @authenticated="session => emit('authenticated', session)" @busy="value => emit('scan-busy', value)" />
            <p v-if="error || !scanLoginEnabled" class="form-error" role="alert"><AlertCircle :size="16" />{{ error || '扫码登录尚未启用，请联系管理员检查配置。' }}</p>
            <button v-if="!scanLoginEnabled" class="button secondary" type="button" @click="emit('retry')">重新连接</button>
          </template>
        </template>
        <form v-else @submit.prevent="submit">
          <label for="username">用户名</label>
          <div class="input-with-icon"><UserRound :size="18" /><input id="username" v-model="username" name="username" autocomplete="username" required :disabled="busy || disabled" placeholder="输入用户名" /></div>
          <label for="password">密码</label>
          <div class="input-with-icon"><LockKeyhole :size="18" /><input id="password" v-model="password" :type="visible ? 'text' : 'password'" name="password" autocomplete="current-password" required :disabled="busy || disabled" placeholder="输入登录密码" /><button class="icon-button password-toggle" :disabled="busy || disabled" type="button" :aria-label="visible ? '隐藏密码' : '显示密码'" @click="visible = !visible"><EyeOff v-if="visible" :size="18" /><Eye v-else :size="18" /></button></div>
          <p v-if="error" class="form-error" role="alert"><AlertCircle :size="16" />{{ error }}</p>
          <button type="submit" class="button primary login-submit" :disabled="busy || disabled || !username.trim() || !password"><LoaderCircle v-if="busy" :size="18" class="spin" /><span>{{ busy ? '正在登录…' : '登录管理后台' }}</span><ArrowRight v-if="!busy" :size="18" /></button>
        </form>
        <p class="login-security"><ShieldCheck :size="15" />{{ !demo ? '仅 root 和 manager 可扫码登录设备管理后台' : '演示账号仅可管理样例设备' }}</p>
        <div v-if="demo" class="login-demo"><span class="status-dot amber"></span>本地演示环境 · 使用已分配的账号登录</div>
      </div>
      <footer class="login-footer"><span>© {{ new Date().getFullYear() }} 不加班</span><span>设备管理</span></footer>
    </section>
  </main>
</template>

<style scoped>
.scan-only { text-align: center; padding-block: 20px }
.scan-only .login-description { max-width: 26em; margin: 10px auto 20px; line-height: 1.75; text-wrap: balance }
.scan-only .login-security { margin-top: 16px; color: #61726a }
.scan-only .form-error, .scan-loading { justify-content: center; margin-bottom: 16px; text-align: left }
.scan-loading { display: flex; align-items: center; gap: 8px; color: #526056; font-size: 14px }
@media (max-width: 420px) { .scan-only h2 { font-size: 25px } }
</style>
