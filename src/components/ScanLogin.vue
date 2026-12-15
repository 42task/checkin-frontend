<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { AlertCircle, LoaderCircle, QrCode, RefreshCw, Smartphone } from 'lucide-vue-next'
import type { Session } from '../types'
import { cancelScanLoginTicket, consumeScanLoginTicket, createScanLoginTicket, getScanLoginTicket } from '../lib/api'
import { createScanLoginController, type ScanLoginState } from '../lib/scan-login'

const emit = defineEmits<{ authenticated: [session: Session]; busy: [value: boolean] }>()
const state = ref<ScanLoginState>({ phase: 'idle', ticket: null, error: '' })
const controller = createScanLoginController({
  api: {
    create: createScanLoginTicket,
    get: getScanLoginTicket,
    consume: consumeScanLoginTicket,
    cancel: cancelScanLoginTicket,
  },
  onState: value => { state.value = value },
  onSession: session => emit('authenticated', session),
  onConsumeBusy: busy => emit('busy', busy),
})
const busy = computed(() => ['idle', 'creating', 'consuming'].includes(state.value.phase))
const activeTicket = computed(() => ['pending', 'scanned'].includes(state.value.phase) ? state.value.ticket : null)
const message = computed(() => ({
  idle: '正在准备小程序码…', creating: '正在生成小程序码…', pending: '等待微信扫码',
  scanned: '已扫码，请在手机上核对并确认', consuming: '手机已确认，正在登录…',
  expired: '小程序码已过期，请刷新', cancelled: '本次登录已取消，请刷新',
  consumed: '小程序码已使用', error: '扫码登录暂时不可用',
})[state.value.phase])
const countdown = ref('')
watch(activeTicket, (ticket, _, onCleanup) => {
  if (!ticket) return
  const expires = Date.parse(ticket.expiresAt)
  function tick() {
    const seconds = Math.max(0, Math.ceil((expires - Date.now()) / 1000))
    countdown.value = [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':')
  }
  tick()
  const timer = setInterval(tick, 1000)
  onCleanup(() => clearInterval(timer))
})
function imageError(event: Event) {
  controller.imageFailed((event.target as HTMLImageElement).dataset.ticket || '')
}
onMounted(() => { void controller.refresh() })
onBeforeUnmount(controller.dispose)
</script>

<template>
  <section class="scan-login" aria-label="微信小程序扫码登录" :aria-busy="busy">
    <div class="scan-code-frame">
      <img v-if="activeTicket && state.phase === 'pending'" :key="activeTicket.ticketId"
           :src="activeTicket.qrImage" :data-ticket="activeTicket.ticketId" width="222" height="222"
           alt="不加班管理后台登录小程序码" @error="imageError" />
      <LoaderCircle v-else-if="busy" :size="30" class="spin" />
      <Smartphone v-else-if="state.phase === 'scanned'" :size="64" :stroke-width="1.3" />
      <QrCode v-else :size="54" :stroke-width="1.4" />
    </div>
    <p role="status" class="scan-status">{{ message }}</p>
    <div v-if="activeTicket" class="verification">
      <p class="scan-source">登录来源 <strong>{{ activeTicket.origin }}</strong></p>
      <p class="scan-code" aria-label="六位确认码">{{ activeTicket.confirmationCode }}</p>
      <p>请核对手机上的六位确认码</p>
    </div>
    <p v-if="state.error" class="form-error" role="alert"><AlertCircle :size="16" />{{ state.error }}</p>
    <div class="scan-actions">
      <span v-if="activeTicket" role="timer">{{ countdown }} 后失效</span>
      <button type="button" class="button secondary scan-refresh" :disabled="busy" @click="controller.refresh"><RefreshCw :size="15" />刷新小程序码</button>
    </div>
  </section>
</template>

<style scoped>
.scan-login { text-align: center; font-size: 13px; color: #566a5d }
.scan-code-frame { width: min(242px, 100%); aspect-ratio: 1; margin: 0 auto; padding: 9px; border: 1px solid #dce6de; border-radius: 16px; background: #fff; display: grid; place-items: center; color: #07813f }
.scan-code-frame img { width: 100%; height: auto; object-fit: contain }
.scan-status { color: #25653e; font-weight: 500; font-size: 14px; margin: 15px auto }
.verification { background: #eaf6ee; border: 1px solid #d5e8da; padding: 14px 8px; border-radius: 12px; font-size: 12px }
.scan-source strong { color: #263e30; margin-inline-start: 5px; font-size: 13px }
.scan-code { font: 600 34px/1.3 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: .18em; padding-left: .18em; color: #123d26; margin-block: 5px }
.scan-actions { display: flex; justify-content: center; align-items: center; gap: 18px; margin-top: 16px; font-variant-numeric: tabular-nums; font-size: 12px; flex-wrap: wrap }
.scan-refresh { font-size: 12px; min-height: 38px; justify-content: center }
.scan-login .form-error { text-align: left; justify-content: center; overflow-wrap: anywhere }
@media (max-height: 760px) { .scan-code-frame { width: min(208px, 100%) } }
</style>
