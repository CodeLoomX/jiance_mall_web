<template>
  <div class="ops-page">
    <Workspace
      title="产品商城"
      :columns="['商品名称', '价格', '购买方式', '上架状态', '更新时间']"
      :widths="['', '15%', '14%', '12%', '16%']"
      action-width="236px"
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
        <el-button v-if="can(prefix + 'add')" type="primary" icon="Plus" @click="edit()">新增商品</el-button>
      </template>
      <template #filters>
        <el-input v-model.trim="query.keyword" placeholder="搜索商品、分类或标签" clearable @clear="search" />
        <el-select v-model="query.category" placeholder="全部分类" clearable @change="search">
          <el-option v-for="c in categories" :key="c" :value="c" />
        </el-select>
        <el-select v-model="query.status" placeholder="上架状态" clearable @change="search">
          <el-option label="已上架" value="1" /><el-option label="已下架" value="0" />
        </el-select>
        <el-select v-model="query.pay" placeholder="支付设置" clearable @change="search">
          <el-option label="已开启" value="1" /><el-option label="已关闭" value="0" />
        </el-select>
        <el-select v-model="query.recommended" placeholder="首页推荐" clearable @change="search">
          <el-option label="已推荐" value="1" /><el-option label="未推荐" value="0" />
        </el-select>
      </template>
      <tr v-for="row in rows" :key="row.id">
        <td>
          <div class="ops-record">
            <el-image v-if="row.iconUrl" :src="media(row.iconUrl)" fit="contain" class="ops-thumb" />
            <div>
              <div class="ops-name">{{ row.name }}</div>
              <small>#{{ row.id }} · {{ row.category }}{{ row.isHomeRecommend ? ' · 首页推荐' : '' }}</small>
            </div>
          </div>
        </td>
        <td data-label="价格">
          {{ row.onlinePayEnabled && mockPayment ? money(row.priceFen) + ' / ' + row.unit : row.priceLabel || '按需报价' }}
        </td>
        <td data-label="购买方式">{{ purchaseMode(row.onlinePayEnabled) }}</td>
        <td data-label="上架状态">
          <span class="ops-status" :class="{ live: row.status === '1' }">{{
            row.status === '1' ? '已上架' : '已下架'
          }}</span>
        </td>
        <td data-label="更新时间">{{ row.updateTime?.slice(0, 16) }}</td>
        <td>
          <SaleActions
            type="product"
            @toggle="publish(row)"
            @remove="remove(row.name, () => send('product/' + row.id, undefined, 'delete'))"
            :row="row"
            @edit="edit(row)"
            @manual="manual?.start(undefined, $event)"
          />
        </td>
      </tr>
    </Workspace>
    <ManualOrder ref="manual" @saved="load" />
    <EditorPanel
      v-model="open"
      :title="form.id ? '编辑商品' : '新增商品'"
      :value="form"
      :busy="busy"
      :width="680"
      @save="save"
    >
      <el-form-item label="商品名称" required><el-input v-model.trim="form.name" maxlength="100" /></el-form-item>
      <div class="ops-grid">
        <el-form-item label="分类" required>
          <el-select v-model="form.category" filterable allow-create default-first-option placeholder="选择或输入分类">
            <el-option v-for="c in categories" :key="c" :value="c" />
          </el-select>
        </el-form-item>
        <el-form-item label="商品标签"><el-input-tag v-model="tags" :limit="12" placeholder="回车添加" /></el-form-item>
      </div>
      <el-form-item label="商品简介">
        <MarkdownEditor v-model="form.intro" :rows="2" :maxlength="800" />
      </el-form-item>
      <el-form-item label="详细内容">
        <MarkdownEditor v-model="form.content" :rows="3" :maxlength="10000" />
      </el-form-item>
      <div class="section">
        <h3>商品配置</h3>
        <el-button v-if="!locked" link type="primary" icon="Plus" @click="form.specs.push({ name: '', value: '' })"
          >添加参数</el-button
        >
      </div>
      <div class="spec" v-for="(spec, i) in form.specs" :key="i">
        <el-input v-model.trim="spec.name" placeholder="参数名" maxlength="40" :disabled="locked" />
        <el-input v-model.trim="spec.value" placeholder="参数值或配置说明" maxlength="200" :disabled="locked" />
        <el-button v-if="!locked" icon="Delete" text aria-label="删除参数" @click="form.specs.splice(i, 1)" />
      </div>
      <div class="section">
        <h3>价格与购买</h3>
        <span v-if="locked">下架后可修改价格和配置</span>
      </div>
      <div class="ops-grid">
        <el-form-item label="咨询报价"
          ><el-input v-model.trim="form.priceLabel" placeholder="按需报价" :disabled="locked" maxlength="60"
        /></el-form-item>
        <el-form-item label="支付开关">
          <el-switch v-model="form.onlinePayEnabled" class="mr10" />
          <span>{{ purchaseMode(form.onlinePayEnabled) }}</span>
        </el-form-item>
      </div>
      <template v-if="form.onlinePayEnabled">
        <div class="ops-grid">
          <el-form-item label="单份收款金额（元）" required
            ><el-input-number
              v-model="form.price"
              :min="0.01"
              :max="21474836.47"
              :precision="2"
              :controls="false"
              :disabled="locked"
          /></el-form-item>
          <el-form-item label="计价单位" required
            ><el-input v-model.trim="form.unit" placeholder="如 月、套、次" :disabled="locked" maxlength="30"
          /></el-form-item>
        </div>
        <el-form-item label="交付说明" required
          ><el-input v-model.trim="form.deliveryDesc" type="textarea" maxlength="500"
        /></el-form-item>
      </template>
      <ContactSelect v-model="form.contactId" />
      <div class="section">
        <h3>商城展示</h3>
        <el-checkbox v-model="form.isHomeRecommend" :true-value="1" :false-value="0">首页推荐</el-checkbox>
      </div>
      <div class="ops-grid">
        <el-form-item label="排序"
          ><el-input-number v-model="form.sortOrder" :min="1" :precision="0" controls-position="right"
        /></el-form-item>
        <el-form-item label="首页快捷位"
          ><el-select v-model="form.shortcut" clearable placeholder="不展示">
            <el-option :value="1" label="商品位一" /><el-option :value="2" label="商品位二" /> </el-select
        ></el-form-item>
        <el-form-item label="首页标签"><el-input v-model="form.homeTag" maxlength="60" /></el-form-item>
        <el-form-item label="副标题"><el-input v-model="form.subLabel" maxlength="100" /></el-form-item>
        <el-form-item label="商品图片"><Photo v-model="form.iconUrl" /></el-form-item>
      </div>
    </EditorPanel>
  </div>
</template>
<script setup lang="ts" name="Product">
import { computed, ref } from '@vue/runtime-core'
import ManualOrder from '../order/ManualOrder.vue'
import Workspace from '@/components/Operations/Workspace.vue'
import MarkdownEditor from '@/components/Operations/MarkdownEditor.vue'
import EditorPanel from '@/components/Operations/EditorPanel.vue'
import ContactSelect from '@/components/Operations/ContactSelect.vue'
import SaleActions from '@/components/Operations/SaleActions.vue'
import Photo from '@/components/Operations/Photo.vue'
import { media } from '@/components/Operations/media'
import { paymentChange, toggleSale, usePaymentMode } from '@/components/Operations/sales'
import { can, invalid, useWorkspace } from '@/components/Operations/workspace'
import { list, detail, send, money, type Product, type Filters } from '@/api/business'
const { mockPayment, purchaseMode } = usePaymentMode()
const manual = ref<InstanceType<typeof ManualOrder>>()
const prefix = 'business:product:'
let wasOnline = false
const categories = ref<string[]>([])
const { query, open, beginEdit, rows, page, size, total, loading, busy, failed, load, search, reset, run, remove } =
  useWorkspace(
    async (q: Filters) => {
      const result = await list<Product>('product', q)
      categories.value = result.categories || []
      return result
    },
    (): Filters => ({})
  )
type Model = Product & { price?: number }
const blank = (): Model => ({
  name: '',
  category: '',
  specs: [],
  status: '0',
  isHomeRecommend: 0,
  onlinePayEnabled: false,
  sortOrder: 10
})
const form = ref<Model>(blank())
const tags = computed({
  get: () =>
    (form.value.tags || '')
      .split(/[,，、]/)
      .map((tag) => tag.trim())
      .filter(Boolean),
  set: (values: string[]) => {
    form.value.tags = values.join(',')
  }
})
const locked = computed(() => form.value.status === '1')
async function edit(row?: Product) {
  const current = beginEdit()
  const data = row ? await detail<Product>('product/' + row.id) : blank()
  if (!current()) return
  wasOnline = data.onlinePayEnabled
  form.value = { ...data, price: data.priceFen == null ? undefined : data.priceFen / 100 }
  open.value = true
}
function save() {
  const { price, ...data } = form.value
  if (!data.name || !data.category) return invalid('请填写商品名称和分类')
  if (data.specs.some((spec) => !spec.value)) return invalid('请补全配置参数')
  if (data.onlinePayEnabled && (!price || !data.unit || !data.deliveryDesc))
    return invalid(locked.value ? '请先下架商品并设置收款金额、单位和交付说明' : '请填写收款金额、单位和交付说明')
  return run(async () => {
    const changed = data.id && wasOnline !== data.onlinePayEnabled
    const changeReason = changed ? await paymentChange('product', data.id!, data.onlinePayEnabled) : undefined
    if (changed && !changeReason) return false
    await send(
      'product',
      { ...data, changeReason, priceFen: price == null ? null : Math.round(price * 100) },
      data.id ? 'put' : 'post'
    )
    open.value = false
  })
}
async function publish(row: Product) {
  const off = row.status === '1'
  if (!(await toggleSale('product', row, mockPayment.value))) return
  return run(
    () => send('product/' + row.id + '/status', { status: off ? '0' : '1', version: row.version }, 'put'),
    off ? '已下架' : '已上架'
  )
}
</script>
<style scoped>
.section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 12px 0 16px;
  padding-top: 16px;
  border-top: 1px solid var(--rule);
}
.section span {
  color: var(--muted);
}
.spec {
  display: grid;
  grid-template-columns: 1fr 2fr auto;
  gap: 8px;
  margin-bottom: 12px;
}
</style>
