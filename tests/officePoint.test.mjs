import test from 'node:test'
import assert from 'node:assert/strict'
import { displayPoint, officePoint, normalizePoint } from '../src/views/content/officePoint.ts'
import { cities } from '../src/views/content/officeCities.ts'

test('佳汇大厦在底图与微信间转换时保持经纬度顺序', () => {
  const building = [118.78274, 32.05222]
  const saved = officePoint(building)
  assert.equal(saved, '118.787944,32.050165')
  assert.deepEqual(building, [118.78274, 32.05222])
  const [lng, lat] = displayPoint(saved)
  assert.ok(Math.abs(lng - building[0]) < 0.000001 && Math.abs(lat - building[1]) < 0.000001)
  assert.equal(officePoint([lng, lat]), saved)
})

test('高德选点保留原值，拒绝格式错误、越界、零点及空选', () => {
  assert.equal(normalizePoint(' 118.787944 ， 32.050165 '), '118.787944,32.050165')
  for (const invalid of ['', '118', '0,0', 'NaN,32', '32,118', '181,20', '118,91', '12,30,45']) {
    assert.equal(normalizePoint(invalid), '')
    assert.equal(displayPoint(invalid), undefined)
  }
  assert.equal(officePoint([NaN, 40]), '')
  assert.equal(officePoint([180.01, 20]), '')
})

test('城市定位点名称唯一且坐标有效', () => {
  assert.equal(new Set(cities.map(([name]) => name)).size, cities.length)
  assert.ok(cities.some(([name]) => name === '南京市'))
  for (const [name, lng, lat] of cities) {
    assert.ok(lng > 73 && lng < 136 && lat > 3 && lat < 54, name)
  }
})
