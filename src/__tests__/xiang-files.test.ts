import { describe, expect, it } from 'vitest'
import { getXiang, XIANG } from '../core/xiang'
import { VIRTUE } from '../core/xiang/virtue'
import { ELEMENT } from '../core/xiang/element'
import { DIRECTION_EARLIER, DIRECTION_LATER } from '../core/xiang/direction'
import { FAMILY } from '../core/xiang/family'
import { BODY } from '../core/xiang/body'
import { ANIMAL } from '../core/xiang/animal'
import { PLANT } from '../core/xiang/plant'
import { SEASON } from '../core/xiang/season'
import { COLOR } from '../core/xiang/color'
import { QUOTES } from '../core/xiang/quotes'
import { XIANG_FIELD_LABELS } from '../core/xiang/labels'

/** 拆分前的八卦取象真值：拆文件只能改结构，不能改内容 */
const TRUTH: Record<
  number,
  {
    virtue: string
    element: string
    later: string
    earlier: string
    family: string
    body: string
    animal: string
    plant: string
    season: string
    color: string | null
  }
> = {
  1: { virtue: '健', element: '金', later: '西北', earlier: '南', family: '父', body: '首', animal: '马', plant: '木果', season: '立冬', color: '大赤' },
  2: { virtue: '悦', element: '金', later: '正西', earlier: '东南', family: '少女', body: '口', animal: '羊', plant: '泽、巫、口舌', season: '秋分', color: null },
  3: { virtue: '丽', element: '火', later: '正南', earlier: '正东', family: '中女', body: '目', animal: '雉、鳖、蟹、龟', plant: '科上槁', season: '夏至', color: null },
  4: { virtue: '动', element: '木', later: '正东', earlier: '东北', family: '长男', body: '足', animal: '龙', plant: '苍筤竹、萑苇', season: '春分', color: '玄黄' },
  5: { virtue: '入', element: '木', later: '东南', earlier: '西南', family: '长女', body: '股', animal: '鸡', plant: '木', season: '立夏', color: '白' },
  6: { virtue: '陷', element: '水', later: '正北', earlier: '正西', family: '中男', body: '耳', animal: '豕', plant: '沟渎、弓轮', season: '冬至', color: '赤' },
  7: { virtue: '止', element: '土', later: '东北', earlier: '西北', family: '少男', body: '手', animal: '狗、鼠', plant: '果蓏、坚多节之木', season: '立春', color: null },
  8: { virtue: '顺', element: '土', later: '西南', earlier: '正北', family: '母', body: '腹', animal: '牛', plant: '布、釜、大舆', season: '立秋', color: '黑' },
}

describe('取象分类文件', () => {
  it('八卦十个维度的值与拆分前完全一致', () => {
    for (let n = 1; n <= 8; n += 1) {
      const t = TRUTH[n]
      const x = getXiang(n)
      expect(x.virtue.value).toBe(t.virtue)
      expect(x.element.value).toBe(t.element)
      expect(x.directionLater.value).toBe(t.later)
      expect(x.directionEarlier.value).toBe(t.earlier)
      expect(x.family.value).toBe(t.family)
      expect(x.body.value).toBe(t.body)
      expect(x.animal.value).toBe(t.animal)
      expect(x.plant.value).toBe(t.plant)
      expect(x.season.value).toBe(t.season)
      expect(x.color === null ? null : x.color.value).toBe(t.color)
    }
  })

  it('每个维度文件独立导出自己的数据', () => {
    expect(VIRTUE[1]).toBe('健')
    expect(ELEMENT[6]).toBe('水')
    expect(DIRECTION_LATER[3]).toBe('正南')
    expect(DIRECTION_EARLIER[1]).toBe('南')
    expect(FAMILY[8]).toBe('母')
    expect(BODY[4]).toBe('足')
    expect(ANIMAL[4]).toBe('龙')
    expect(PLANT[3]).toBe('科上槁')
    expect(SEASON[2]).toBe('秋分')
    expect(COLOR[2]).toBeNull()
    expect(QUOTES[1]).toHaveLength(5)
  })

  it('组装后各维度出处标注正确', () => {
    const x = getXiang(1)
    expect(x.virtue.source).toBe('说卦传')
    expect(x.family.source).toBe('说卦传')
    expect(x.body.source).toBe('说卦传')
    expect(x.element.source).toBe('汉代象数')
    expect(x.season.source).toBe('汉代象数')
    expect(x.directionEarlier.source).toBe('邵雍先天')
  })

  it('维度标签表覆盖十个必显维度并带色', () => {
    expect(XIANG_FIELD_LABELS.map((l) => l.key)).toEqual([
      'virtue',
      'element',
      'directionLater',
      'directionEarlier',
      'family',
      'body',
      'animal',
      'plant',
      'season',
      'color',
    ])
  })

  it('越界取象抛错', () => {
    expect(() => getXiang(9)).toThrow()
  })

  it('八卦齐全', () => {
    expect(Object.keys(XIANG)).toHaveLength(8)
  })
})
