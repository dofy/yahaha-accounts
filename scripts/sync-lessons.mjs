// Run manually with both Sprout checkouts next to this repository. CI uses the snapshot.
import { writeFile } from 'node:fs/promises'

const catalog = new Map()
for (const site of ['chess-sprout', 'xiangqi-sprout']) {
  const { chapters } = await import(`../../${site}/src/course.ts`)
  const { decisions } = await import(`../../${site}/src/trainingData.ts`)
  function add(id, lesson) {
    if (catalog.has(id) || /^(x-|xo-)/.test(id) !== (site === 'xiangqi-sprout'))
      throw new Error(`Unexpected lesson ID: ${id}`)
    catalog.set(id, lesson)
  }
  for (const { title: chapter, lessons } of chapters) {
    for (const l of lessons) {
      // Mirror LessonView. Board exercises count the learner's turns, excluding any opening reply.
      const total = l.targets?.length || l.mate?.depth || Math.ceil(l.line.length / 2) || 1
      const mode = l.targets || l.quiz ? 'direct' : l.side === 'b' ? 'reply' : 'turn'
      add(l.id, { chapter, title: l.title, total, mode })
    }
  }
  for (const d of decisions)
    add(d.id, { chapter: '开局应变', title: d.title[0], total: 1, mode: 'decision' })
}

// Numbered saves predate the new diagrams. Keep their original names and progress separate.
// Source: chess-sprout before e578533 and xiangqi-sprout before af2b9ce.
const positions = '双车 车马 车兵 车炮 车马兵 车炮兵 车马对车 车炮对马 双车一炮 车马炮 一车双马 双炮一马'.split(' ')
function legacy(prefix, depth, titles) {
  const chapter = (depth === 1 ? '一步杀' : '两步杀') + ' · 旧版'
  titles.forEach((title, i) => catalog.set(`${prefix}mate${depth}-${i}`, { chapter, title, total: depth, mode: 'turn' }))
}
legacy('', 1, '后车合围 双车封锁 象后联手 马守角落 自堵退路 远程配合 底线追击 三子协力 贴身将军 跨越长斜线 封住边路 后车搭档'.split(' '))
legacy('', 2, '各司其职 斜线封锁 马后配合 破除阻挡 边角围捕 后方支援 阶梯进攻 闪将开路'.split(' '))
for (const depth of [1, 2]) {
  const names = positions.filter((_, i) => depth === 1 || i !== 3)
  legacy('x-', depth, names.map((name, i) => `${name} · 杀局 ${i + 1}`))
}

const lines = [...catalog].map(([id, entry]) => `  ${JSON.stringify(id)}: ${JSON.stringify(entry)}`)
await writeFile(new URL('../src/lessons.json', import.meta.url), '{\n' + lines.join(',\n') + '\n}\n')
