<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { Search, X } from 'lucide-vue-next'
import { ApiError, assignUserDevices, getDevices } from '../lib/api'
import type { AccessUser, Device } from '../types'

const props = defineProps<{ user: AccessUser }>()
const emit = defineEmits<{ close: []; refresh: []; expired: [error: unknown]; saved: [user: AccessUser] }>()
const modal = ref<HTMLDialogElement>()
const devices = ref<Device[]>([])
const checked = ref([...props.user.deviceIds])
const query = ref('')
const onlySelected = ref(false)
const reviewing = ref(false)
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const stale = ref(false)
const original = new Set(props.user.deviceIds)
const selected = computed(() => new Set(checked.value))
const added = computed(() => devices.value.filter(d => selected.value.has(d.id) && !original.has(d.id)))
const removed = computed(() => devices.value.filter(d => !selected.value.has(d.id) && original.has(d.id)))
const filtered = computed(() => {
  const term = query.value.trim().toLowerCase()
  return devices.value.filter(d => (!onlySelected.value || selected.value.has(d.id))
    && [d.name, String(d.id), d.uuid, d.ip, d.ipLocation || ''].some(s => s.toLowerCase().includes(term)))
})
function fail(cause: unknown) {
  if (cause instanceof ApiError && [401,403].includes(cause.status)) return emit('expired', cause)
  stale.value = cause instanceof ApiError && [404,409].includes(cause.status)
  error.value = cause instanceof Error ? cause.message : '请求失败，请重试。'
}
onMounted(async () => {
  modal.value?.showModal()
  try {
    const list = await getDevices()
    if (props.user.deviceIds.some(id => !list.some(d => d.id === id))) {
      throw new ApiError('设备信息已变化，请刷新名单后重新选择。', 409)
    }
    devices.value = list.sort((a,b) => Number(original.has(b.id)) - Number(original.has(a.id)) || b.id - a.id)
  } catch (cause) { fail(cause) }
  finally { loading.value = false }
})
async function review(value: boolean) {
  reviewing.value = value
  error.value = ''
  await nextTick()
  modal.value?.focus()
}
async function save() {
  if (!reviewing.value || saving.value || stale.value || (!added.value.length && !removed.value.length)) return
  saving.value = true
  error.value = ''
  try { emit('saved', await assignUserDevices(props.user, checked.value)) }
  catch (cause) { fail(cause) }
  finally { saving.value = false }
}
</script>

<template>
  <Teleport to="body">
    <dialog ref="modal" class="access-editor" aria-labelledby="access-title" @cancel.prevent="!saving && emit('close')">
      <header>
        <div>
          <h2 id="access-title">{{ reviewing ? '确认设备授权' : '分配管理设备' }}</h2>
          <p>{{ user.nickname || '未设置昵称' }} · 用户 ID {{ user.id }} · {{ user.phone || '未绑定手机号' }}</p>
        </div>
        <button type="button" class="icon-button" aria-label="关闭" :disabled="saving" @click="emit('close')"><X :size="18" /></button>
      </header>
      <p v-if="error" role="alert" class="danger">{{ error }}</p>
      <p v-if="loading" role="status">正在读取设备…</p>
      <template v-else-if="!stale && !reviewing && devices.length">
        <label class="search-input">
          <Search :size="16" />
          <input v-model="query" type="search" aria-label="搜索可分配设备" placeholder="搜索设备名称、ID、UUID、IP 或归属地" />
        </label>
        <div class="selection">
          <label><input v-model="onlySelected" type="checkbox" />仅看已选（{{ checked.length }}）</label>
          <button type="button" :disabled="!checked.length" @click="checked = []">清空选择</button>
        </div>
        <div class="choices" role="group" aria-label="可管理设备">
          <label v-for="d in filtered" :key="d.id" :class="{ chosen: selected.has(d.id) }">
            <input v-model="checked" type="checkbox" :value="d.id" />
            <span><strong>{{ d.name }} · #{{ d.id }}</strong><small v-if="d.uuid && d.name !== d.uuid">{{ d.uuid }}</small><small v-if="d.ip">{{ d.ip }} {{ d.ipLocation }}</small></span>
          </label>
          <p v-if="!filtered.length">没有符合条件的设备</p>
        </div>
      </template>
      <div v-else-if="reviewing && !stale" class="changes">
        <p v-if="checked.length">保存后，该用户将以设备管理员身份管理 {{ checked.length }} 台设备。</p>
        <p v-else class="danger">将移除所有设备授权。该用户将恢复为普通用户，无法再登录管理后台。</p>
        <section v-for="group in [{ title: '新增', items: added }, { title: '移除', items: removed }]" :key="group.title">
          <template v-if="group.items.length">
            <strong>{{ group.title }} {{ group.items.length }} 台</strong>
            <p v-for="d in group.items" :key="d.id">{{ d.name }} · #{{ d.id }}</p>
          </template>
        </section>
      </div>
      <p v-else-if="!error">暂无可分配设备</p>
      <footer>
        <button v-if="stale || (error && !devices.length)" class="button secondary" @click="emit('refresh')">刷新名单</button>
        <template v-else-if="reviewing">
          <button class="button secondary" :disabled="saving" @click="review(false)">返回修改</button>
          <button class="button primary" :class="{ revoke: !checked.length }" :disabled="saving" @click="save">{{ saving ? '保存中…' : checked.length ? '确认保存' : '确认撤销管理权限' }}</button>
        </template>
        <template v-else>
          <span>新增 {{ added.length }} 台 · 移除 {{ removed.length }} 台</span>
          <button class="button secondary" @click="emit('close')">取消</button>
          <button class="button primary" :disabled="!added.length && !removed.length" @click="review(true)">核对变更</button>
        </template>
      </footer>
    </dialog>
  </Teleport>
</template>

<style scoped>
.access-editor { margin:auto; padding:22px; width:min(540px,94vw); max-width:94vw; max-height:90dvh; border:0; border-radius:14px; color:#222; font-size:13px; box-shadow:0 12px 50px #0002; overflow-wrap:anywhere; }
.access-editor[open] { display:flex; flex-direction:column; gap:16px; }
.access-editor::backdrop { background:#101b2259; backdrop-filter:blur(3px); }
header,footer,.selection,.selection label,.choices label { display:flex; align-items:center; gap:10px; }
header,.selection { justify-content:space-between; }
header h2 { font-size:19px; }
header p,.changes p,small { color:#686e6a; line-height:1.5; margin-top:5px; }
.search-input { width:100%; flex:none; }
.search-input input,.choices span { min-width:0; }
input[type=checkbox] { width:17px; height:17px; accent-color:#069f58; flex:none; cursor:pointer; }
.selection button { color:#285db4; }
.choices,.changes { min-height:80px; max-height:46dvh; overflow:auto; overscroll-behavior:contain; }
.choices { border:1px solid #e4e9e6; border-radius:8px; }
.choices label,.choices p { padding:12px; cursor:pointer; }
.choices label + label { border-top:1px solid #e8edea; }
.choices label.chosen { background:#effbf4; }
small { display:block; font-size:12px; }
.changes section { margin-top:14px; }
.danger { color:#b02c22; background:#fff2ef; padding:12px; border-radius:8px; }
footer { justify-content:flex-end; padding-top:14px; border-top:1px solid #eee; flex-wrap:wrap; }
footer span { margin-right:auto; font-size:12px; color:#626865; }
footer .revoke { background:#c3362d; border-color:#c3362d; color:white; }
@media(max-width:480px) { .access-editor { padding:16px; gap:10px; } footer span { width:100%; } }
</style>
