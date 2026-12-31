import { test } from 'node:test'
import assert from 'node:assert/strict'
import { operationsMenu } from '../src/router/operations.ts'

function menu(path, parts) {
  return { path, component: 'Layout', children: parts.map(component => ({ component, meta: {} })) }
}
const roots = [
  menu('/trade', ['order/index','customer/index']),
  menu('/business', ['course/index','course/category','course/schedule','product/index']),
  menu('/content', ['content/banner','content/notice','content/academy','content/intro','content/tabbar','content/gallery','content/contact']),
  menu('/system', ['admin/user'])
]
test('业务导航统一四字，保留原系统菜单，关联页仍可通过独立地址打开', () => {
  const routes = operationsMenu(roots, () => true)
  assert.equal(routes.at(-1), roots.at(-1))
  const groups = routes.slice(0,-1)
  assert.deepEqual(groups.map(g => g.meta.title), ['售课管理','教务排班','客户服务','内容运营'])
  const items = groups.flatMap(g => g.children)
  assert.equal(items.filter(c => !c.hidden).length, 11)
  assert.ok([...groups,...items].every(c => c.meta.title.length === 4))
  assert.equal(items.find(c => c.path === 'category').meta.activeMenu, '/business/course')
  assert.equal(new Set(items.filter(c => c.component === 'order/index').map(c => c.name)).size, 4)
})
test('接待岗只显示到访预约，单独授权的课程分类不隐藏', () => {
  const routes = operationsMenu([menu('/trade',['order/index']),menu('/business',['course/category'])], p => p.endsWith(':visit'))
  const items = routes.flatMap(g => g.children)
  assert.deepEqual(items.map(c => c.path), ['category','visit'])
  assert.ok(items.every(c => !c.hidden))
  assert.deepEqual(operationsMenu([menu('/trade',['order/index'])], () => false), [])
})
