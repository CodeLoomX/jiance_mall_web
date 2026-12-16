import { computed, ref, type Ref } from '@vue/runtime-core'
import { detail, states, type Filters } from '@/api/business'

type TradeItem = { id: number; name: string; type: 'course' | 'product'; state: 'online' | 'offline' | 'deleted' }

// 类型和编号一起定位项目，避免课程与商品编号相同时串单。
export function useTradeItems(query: Ref<Filters>) {
  const items = ref<TradeItem[]>([])
  let itemRequest = 0
  async function reloadItems(visible = true) {
    if (!visible) return
    const request = ++itemRequest
    const data = await detail<TradeItem[]>('order/items')
    if (request === itemRequest) items.value = data
  }
  const itemKey = computed({
    get: () => (query.value.itemId ? query.value.type + '-' + query.value.itemId : ''),
    set: (value: string | undefined) => {
      const [type, id] = (value || '').split('-')
      if (type) query.value.type = type
      query.value.itemId = id
    }
  })
  const itemOptions = computed(() =>
    items.value
      .filter((i) => !query.value.type || query.value.type === i.type)
      .map((i) => {
        const status = { online: '', offline: '[已下架] ', deleted: '[已删除] ' }[i.state]
        return { key: i.type + '-' + i.id, label: status + states[i.type] + ' #' + i.id + ' · ' + i.name }
      })
  )

  const selectedItem = computed(() =>
    items.value.find((i) => i.type === query.value.type && String(i.id) === query.value.itemId)
  )
  return { reloadItems, itemKey, itemOptions, selectedItem }
}
