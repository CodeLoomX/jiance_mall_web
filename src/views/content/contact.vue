<template>
  <div class="ops-page">
    <Workspace
      title="顾问客服"
      :columns="['联系人 / 客服', '联系电话', '微信号', '二维码', '使用位置']"
      :widths="['21%', '18%', '18%', '10%', '']"
      action-width="138px"
      v-model:page="page"
      v-model:size="size"
      :total="total"
      :loading="loading"
      :busy="busy"
      :failed="failed"
      @load="load"
      @search="search"
      @reset="reset"
    >
      <template #actions>
        <el-button v-if="editable" type="primary" icon="Plus" @click="edit()">新增联系方式</el-button>
      </template>
      <template #before-table>
        <CustomerServiceSetting :editable="editable" />
      </template>
      <template #filters>
        <el-input v-model.trim="query.keyword" clearable placeholder="搜索名称、电话或微信号" @clear="search" />
      </template>
      <tr v-for="row in rows" :key="row.id">
        <td>
          <div class="ops-name">{{ row.name }}</div>
          <small v-if="row.isCompany" class="ops-status live">公司默认客服</small>
        </td>
        <td data-label="联系电话">{{ row.phone || '—' }}</td>
        <td data-label="微信号">{{ row.wechat || '—' }}</td>
        <td data-label="二维码">
          <el-image
            v-if="row.qrcodeUrl"
            fit="contain"
            class="ops-thumb"
            :src="media(row.qrcodeUrl)"
            :preview-src-list="[media(row.qrcodeUrl)]"
            preview-teleported
          />
          <span v-else>—</span>
        </td>
        <td data-label="使用位置">{{ usage(row) || '尚未使用' }}</td>
        <td>
          <div class="ops-actions">
            <el-button v-if="editable" link type="primary" @click="edit(row)">编辑</el-button>
            <el-button
              v-if="can('business:contact:remove')"
              link
              type="danger"
              :disabled="!!usage(row)"
              @click="remove(row.name, () => send('contact/' + row.id, undefined, 'delete'))"
              >删除</el-button
            >
          </div>
        </td>
      </tr>
    </Workspace>
    <EditorPanel
      v-model="open"
      :title="form.id ? '编辑联系方式' : '新增联系方式'"
      :value="form"
      :busy="busy"
      @save="save"
    >
      <el-form-item label="联系人或客服名称" required
        ><el-input v-model.trim="form.name" maxlength="80" placeholder="如 课程教务、商城客服"
      /></el-form-item>
      <el-form-item label="联系电话"
        ><el-input v-model.trim="form.phone" maxlength="32" placeholder="手机、含区号座机或 400/800 服务号"
      /></el-form-item>
      <el-form-item label="微信号"><el-input v-model.trim="form.wechat" maxlength="80" /></el-form-item>
      <el-form-item label="微信二维码"><Photo v-model="form.qrcodeUrl" /></el-form-item>
      <p class="ops-muted">{{ usage(form) ? '保存后同步更新至' + usage(form) : '电话、微信号和二维码至少填写一项' }}</p>
    </EditorPanel>
  </div>
</template>
<script setup lang="ts" name="Contact">
import { ref } from '@vue/runtime-core'
import { list, send, type Contact, type Filters } from '@/api/business'
import Workspace from '@/components/Operations/Workspace.vue'
import EditorPanel from '@/components/Operations/EditorPanel.vue'
import Photo from '@/components/Operations/Photo.vue'
import CustomerServiceSetting from './CustomerServiceSetting.vue'
import { media } from '@/components/Operations/media'
import { can, invalid, useWorkspace } from '@/components/Operations/workspace'
const editable = can('business:contact:edit')
const { query, open, rows, page, size, total, loading, busy, failed, load, search, reset, run, remove } = useWorkspace(
  (q: Filters) => list<Contact>('contact', q),
  (): Filters => ({})
)
const form = ref<Contact>({ name: '' })
function usage(row: Contact) {
  return [
    row.isCompany && '公司及跟随默认的项目',
    row.courses && row.courses + ' 门指定课程',
    row.products && row.products + ' 件指定商品'
  ]
    .filter(Boolean)
    .join('、')
}
function edit(row?: Contact) {
  form.value = row ? { ...row } : { name: '' }
  open.value = true
}
function save() {
  const { id, version, name, phone, wechat, qrcodeUrl } = form.value
  if (!name) return invalid('请填写联系人或客服名称')
  if (!phone && !wechat && !qrcodeUrl) return invalid('请填写电话、微信号或上传二维码')
  return run(async () => {
    await send('contact', { id, version, name, phone, wechat, qrcodeUrl })
    open.value = false
  })
}
</script>
