import test from 'node:test'
import assert from 'node:assert/strict'
import { matchesPlace, searchResults } from '../src/views/content/officeSearch.ts'

test('公司名支持区域前后置、工商全称、简称和楼宇地址', () => {
  const address = '南京市玄武区珠江路185号佳汇大厦4楼403室'
  for (const q of ['南京建策科技', '南京 建策', '南京市玄武区 建策科技', '玄武建策科技', '建策科技 南京',
    '南京建策科技股份有限公司', '建策科技', '南京佳汇大厦', '南京珠江路185号', '玄武区佳汇大厦']) {
    assert.ok(matchesPlace(q, '建策科技', address), q)
  }
  for (const q of ['苏州建策科技', '南京其他科技', '建策科技 雨花台区', '股份有限公司', '  ']) {
    assert.equal(matchesPlace(q, '建策科技', address), false, q)
  }
  assert.ok(matchesPlace('上海星河软件', '星河软件有限责任公司', '上海市浦东新区'))
})

const feature = (name, city, coordinates = [118.69885, 32.16854], type = 'house') => ({
  properties: { name, city, state: '江苏省', type }, geometry: { type: 'Point', coordinates }
})

test('联网结果必须完整匹配公司和区域，拒绝相似企业与错误坐标', () => {
  const inputs = [
    feature('南京亚派科技股份有限公司', '南京市'),
    feature('建策科技', '苏州市'),
    feature('南京建策科技', '南京市', [320, 15]),
    feature('建策科技', '南京市', [118.78, 32.05]),
    null
  ]
  const result = searchResults('南京建策科技', inputs, '南京市')
  assert.equal(result.length, 1)
  assert.equal(result[0].name, '建策科技')
  assert.deepEqual(result[0].point, [118.78, 32.05])
  assert.equal(result[0].precise, true)
  assert.equal(searchResults('南京建策科技', inputs.slice(0, 3), '南京市').length, 0)
})

test('道路仅用于缩小范围，不能直接当作公司位置', () => {
  const [place] = searchResults('南京珠江路', [feature('珠江路', '南京市', [118.78, 32.05], 'street')])
  assert.equal(place.precise, false)
})
