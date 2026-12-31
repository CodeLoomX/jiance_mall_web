import type { RouterVo } from '@/types'

// 只重排服务端已授权的页面。关联页面保留原权限和独立地址。
export function operationsMenu(routes: RouterVo[], allowed: (permission: string) => boolean) {
  const icons: Record<string, string> = { order: 'list', pending: 'peoples', inquiry: 'message', visit: 'date' }
  const roots = ['/business', '/trade', '/content']
  const menus = routes.filter(r => roots.includes(r.path || '') && r.component === 'Layout')
  const items = menus.flatMap(m => m.children || [])
  const used = new Set<RouterVo>()
  const groups: (RouterVo & { children: RouterVo[] })[] = []
  function group(path: string, title: string, icon: string) {
    const children: RouterVo[] = []
    groups.push({ path, name: path.slice(1) + 'Menu', component: 'Layout', redirect: 'noRedirect',
      alwaysShow: true, meta: { title, icon }, children })
    return (component: string, key: string, label: string, parent?: string) => {
      const source = items.find(item => item.component === component)
      if (!source) return
      used.add(source)
      const related = parent && children.find(c => c.path === parent && !c.hidden)
      children.push({ ...source, path: key, hidden: Boolean(related || source.hidden),
        ...(component === 'order/index' ? { name: 'Trade' + key } : {}),
        meta: { ...source.meta, title: label, icon: icons[key] || source.meta?.icon, ...(related ? { activeMenu: path + '/' + parent } : {}) } })
    }
  }
  const course = allowed('business:scope:course')
  const sales = course || allowed('business:scope:product')
  const sell = group('/business', course ? '售课管理' : '交易管理', 'shopping')
  sell('course/index', 'course', '课程管理')
  sell('course/category', 'category', '课程分类', 'course')
  if (sales) sell('order/index', 'order', course ? '报名订单' : '商品订单')

  const teach = group('/teach', '教务排班', 'date')
  if (course) teach('order/index', 'pending', '学员排班')
  teach('course/schedule', 'schedule', '班级管理')

  const service = group('/trade', '客户服务', 'peoples')
  if (sales) service('order/index', 'inquiry', '咨询跟进')
  if (allowed('business:scope:visit')) service('order/index', 'visit', '到访预约')
  service('customer/index', 'customer', '客户档案')
  service('content/contact', 'contact', '顾问客服', 'inquiry')

  const content = group('/content', '内容运营', 'documentation')
  content('content/banner', 'banner', '首页设置')
  content('content/notice', 'notice', '首页公告', 'banner')
  content('content/tabbar', 'tabbar', '底部导航', 'banner')
  content('product/index', 'product', '产品展示')
  content('content/intro', 'intro', '企业学院')
  content('content/academy', 'academy', '学院介绍', 'intro')
  content('content/gallery', 'gallery', '图片素材')
  for (const menu of menus) {
    const group = groups.find(g => g.path === menu.path)
    for (const item of menu.children || []) {
      if (!used.has(item) && item.component !== 'order/index') group?.children.push(item)
    }
  }
  return [...groups.filter(g => g.children.some(c => !c.hidden)), ...routes.filter(r => !menus.includes(r))]
}
