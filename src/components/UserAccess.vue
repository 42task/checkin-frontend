<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ChevronLeft, ChevronRight, LockKeyhole, RefreshCw, Search, X } from 'lucide-vue-next'
import { ApiError, searchUsers } from '../lib/api'
import type { AccessRole, AccessUser, UserPage } from '../types'
import DeviceAccessDialog from './DeviceAccessDialog.vue'

const emit = defineEmits<{ expired: [error: unknown] }>()
const roles = { all: '全部用户', manager: '设备管理员', user: '普通用户', root: '平台管理员' }
const role = ref<AccessRole | 'all'>('all')
const query = ref('')
const applied = ref('')
const data = ref<UserPage>({ items: [], page: 1, pageSize: 20, total: 0 })
const pages = computed(() => Math.max(1, Math.ceil(data.value.total / data.value.pageSize)))
const editing = ref<AccessUser>()
const busy = ref(false)
const error = ref('')
const message = ref('')

async function load(page = 1, notice = '') {
  if (busy.value) return
  busy.value = true
  error.value = ''
  message.value = notice
  try {
    data.value = await searchUsers(applied.value, role.value, page)
  } catch (cause) {
    if (cause instanceof ApiError && [401, 403].includes(cause.status)) emit('expired', cause)
    error.value = cause instanceof Error ? cause.message : '无法获取用户名单'
  } finally { busy.value = false }
}
function search() {
  applied.value = query.value.trim()
  void load()
}
function filter(key: typeof role.value) {
  role.value = key
  search()
}
function saved(user: AccessUser) {
  editing.value = undefined
  const name = user.nickname || `用户 #${user.id}`
  void load(data.value.page, user.deviceIds.length
    ? `${name} 现在可以管理 ${user.deviceIds.length} 台设备。`
    : `已撤销 ${name} 的设备管理权限，该账号已恢复为普通用户。`)
}
onMounted(() => void load())
</script>

<template>
  <section class="users" aria-labelledby="users-heading">
    <div class="page-heading">
      <div>
        <div class="page-eyebrow">USER ACCESS</div>
        <h1 id="users-heading">用户身份管理<span class="heading-dot"></span></h1>
        <p>只能为已绑定手机号的用户调整设备授权。请用户在小程序「我的」中绑定手机号后刷新名单。</p>
      </div>
      <button class="button secondary" type="button" :disabled="busy" @click="load(data.page)"><RefreshCw :size="15" />刷新名单</button>
    </div>
    <div class="device-panel" :aria-busy="busy">
      <div class="filters" role="group" aria-label="筛选用户身份">
        <button v-for="(label, key) in roles" :key="key" type="button" :aria-pressed="role === key" :disabled="busy" @click="filter(key)">{{ label }}</button>
      </div>
      <form class="find" @submit.prevent="search">
        <label class="search-input">
          <Search :size="16" />
          <input v-model="query" type="search" aria-label="搜索用户" maxlength="100" autocomplete="off" placeholder="搜索昵称、手机号或用户 ID" :disabled="busy" />
          <button v-if="query || applied" class="icon-button" type="button" aria-label="清除搜索" :disabled="busy" @click="query = ''; search()"><X :size="14" /></button>
        </label>
        <button class="button primary" :disabled="busy">搜索</button>
        <span v-if="!busy && !error">共 {{ data.total }} 位用户</span>
      </form>
      <p v-if="message" class="feedback" role="status">{{ message }}</p>
      <p v-if="error" class="feedback failure" role="alert">{{ error }} <button @click="load()">重试</button></p>
      <p v-else-if="busy" class="blank" role="status">正在加载用户…</p>
      <p v-else-if="!data.items.length" class="blank">没有符合条件的用户</p>
      <template v-else>
        <table aria-label="微信用户与设备权限">
          <thead><tr><th>微信用户</th><th>手机号</th><th>当前身份</th><th>可管理设备</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="user in data.items" :key="user.id">
              <td><strong>{{ user.nickname || '未设置昵称' }}</strong><small>用户 ID {{ user.id }}</small></td>
              <td>{{ user.phone || '未绑定手机号' }}</td>
              <td><span class="role" :class="user.role">{{ roles[user.role] }} · {{ user.role }}</span></td>
              <td>{{ user.role === 'root' ? '全部设备' : user.deviceIds.length + ' 台设备' }}</td>
              <td>
                <span v-if="user.role === 'root'" class="locked"><LockKeyhole :size="13" />身份受保护</span>
                <span v-else-if="!user.phone.trim()" class="locked"><LockKeyhole :size="13" />待绑定手机号</span>
                <button v-else type="button" class="button secondary" @click="editing = user">{{ user.deviceIds.length ? '调整授权' : '分配设备' }}</button>
              </td>
            </tr>
          </tbody>
        </table>
        <div class="pager">
          <button class="icon-button" aria-label="上一页" :disabled="data.page <= 1" @click="load(data.page - 1)"><ChevronLeft :size="17" /></button>
          <span>第 {{ data.page }} / {{ pages }} 页</span>
          <button class="icon-button" aria-label="下一页" :disabled="data.page >= pages" @click="load(data.page + 1)"><ChevronRight :size="17" /></button>
        </div>
      </template>
    </div>
    <DeviceAccessDialog v-if="editing" :user="editing" @saved="saved" @close="editing = undefined"
      @refresh="editing = undefined; load(data.page)" @expired="emit('expired', $event)" />
  </section>
</template>

<style scoped>
.users { font-size: 13px; color: #252a29; }
.filters,.find,.pager,.locked { display:flex; align-items:center; gap:10px; }
.filters { padding:0 20px; gap:24px; border-bottom:1px solid #eee; }
.filters button { padding:17px 0; border-bottom:2px solid transparent; color:#636966; white-space:nowrap; font-size:13px; }
.filters button[aria-pressed=true] { color:#007f47; border-color:#07b963; font-weight:600; }
.find { padding:16px 20px; }
.find .search-input { width:320px; max-width:100%; min-width:0; }
.find input { min-width:0; }
.find input::-webkit-search-cancel-button { display:none; }
.find span { margin-left:auto; color:#646865; white-space:nowrap; }
.feedback { margin:0 20px 14px; padding:12px; border-radius:6px; background:#ebfaf1; color:#087849; overflow-wrap:anywhere; }
.failure { color:#ac2626; background:#fff1ef; }
.feedback button { text-decoration:underline; }
.blank { padding:54px 14px; text-align:center; color:#666; }
.users td { height:auto; padding:14px 20px; font-size:13px; }
.users th { padding:0 20px; font-size:12px; }
.users td:first-child { max-width:250px; white-space:normal; overflow-wrap:anywhere; }
.users small { display:block; margin-top:4px; color:#727875; font-size:12px; }
.role { display:inline-flex; padding:5px 9px; font-size:12px; border-radius:5px; color:#565e59; background:#f2f4f3; }
.role.manager { color:#007d45; background:#e7f8ef; }
.role.root { background:#edf3ff; color:#275dc0; }
.locked,.pager { color:#707773; font-size:12px; }
.pager { padding:14px 20px; justify-content:flex-end; }
@media (max-width:1000px) {
  .users table,.users tbody { display:block; }
  .users thead { display:none; }
  .users tbody tr { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:9px; align-items:center; padding:16px; border-top:1px solid #eee; }
  .users td { display:block; padding:0; border:0; font-size:12px; }
  .users td:nth-child(2) { grid-row:2; }
  .users td:nth-child(3),.users td:nth-child(5) { text-align:right; }
  .users td:nth-child(4) { grid-column:1; grid-row:3; }
  .users td:nth-child(5) { grid-column:2; grid-row:2/4; }
  .locked { justify-content:flex-end; }
  .filters { overflow-x:auto; gap:6px; padding:0 12px; justify-content:space-between; }
  .filters button { font-size:12px; }
  .find { padding:12px; flex-wrap:wrap; gap:8px; }
  .find .search-input { flex:1; min-width:165px; }
  .find span { font-size:12px; }
}
</style>
