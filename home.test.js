import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Matrix4, Vector3 } from 'three'
import { alien } from './src/alien.js'
import { breakable } from './src/impact.js'
import { item } from './src/models.js'
import { Game, stages } from './src/game.js'
import { householdSizes, sizes } from './src/catalog.js'
import { createHouse } from './src/house.js'
import { FLOOR, layout } from './src/motion.js'
import { project, rooms, routes } from './src/route.js'
import { spills } from './src/props.js'

function rng(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} vs ${b}`)

test('the home serves every addition with two alien snacks to each human food', () => {
  const extra = Object.keys(householdSizes)
  assert.equal(extra.length, 15)
  for (const name of extra) {
    assert.ok(stages[0].snacks.includes(name))
    assert.ok(!stages.some((s) => s.humans.includes(name)))
    assert.ok(sizes[name] > 0)
  }
  const g = new Game(370, rng(3))
  g.startLevel()
  g.swallows = () => false
  const names = [],
    seen = new Set()
  while (names.length < 36 && g.time < 60) {
    g.energy = 1
    g.update(1 / 60)
    for (const item of g.items)
      if (!seen.has(item)) {
        seen.add(item)
        names.push(item.name)
      }
    const occupied = [...g.items, ...g.impacts].map((i) => i.name)
    assert.equal(new Set(occupied).size, occupied.length)
  }
  const good = names.slice(0, 36).filter((n) => stages[0].snacks.includes(n))
  assert.equal(good.length, 24)
  assert.deepEqual(new Set(good), new Set(stages[0].snacks))
})


test('the perspective camera and the playfield agree on every container', () => {
  const house = createHouse()
  for (const width of [320, 640, 1800]) {
    house.resize(width)
    house.camera.position.set(500, 400, 1120)
    house.camera.updateMatrixWorld()
    for (const { containers } of routes)
      for (const c of containers) {
        const ndc = new Vector3(c.x, c.y, c.z).project(house.camera)
        const point = project(c, c.x, 500)
        near(point.x, (ndc.x * width) / 2)
        near(point.y, 400 * (1 + ndc.y))
      }
  }
})


test('a held item stays in the hand while the room rushes past', () => {
  const g = new Game(390, rng(110))
  g.startLevel()
  while (!g.items.length || g.items[0].size < 1) g.update(0.02)
  const item = g.items[0]
  assert.ok(g.grab({ x: item.x, y: item.y }, 1))
  g.move({ x: item.x, y: 630 }, 1)
  g.move({ x: 80, y: 630 }, 1)
  const { travel } = g
  for (let i = 0; i < 150; i++) g.update(0.02)
  assert.ok(g.travel > travel + 500)
  assert.equal(g.drag.item, item)
  near(item.x, 80)
  near(item.y, 642)
})


test('resizing keeps items, the alien and its next target in view', () => {
  for (const [before, after] of [
    [370, 1731],
    [1731, 370],
  ]) {
    const game = new Game(before, rng(49))
    game.startLevel()
    while (game.items.length < 2) game.update(0.02)
    const { angle } = game.items[0]
    game.resize(after)
    near(game.items[0].angle, angle)
    for (const item of game.items) assert.ok(Math.abs(item.x) < after / 2)
    const { smashed } = game
    for (let i = 0; i < 100; i++) {
      game.update(0.02)
      assert.ok(Math.abs(game.field.heroX) < after / 2)
    }
    assert.ok(game.smashed > smashed)
  }
})


test('every new snack can be caught, scores a bite and does not break after eating', () => {
  const left = new Set(Object.keys(householdSizes))
  const game = new Game(370, rng(289))
  game.swallows = () => false
  for (let i = 0; left.size && i < 6; i++) {
    game.startLevel()
    for (let j = 0; j < 900 && game.state === 'playing'; j++) {
      game.energy = 1
      game.update(0.05)
      const item = game.items.find(
        (item) => left.has(item.name) && item.size > 0.95 && item.y > 330,
      )
      if (!item) continue
      const before = game.count
      assert.ok(game.grab({ x: item.x, y: item.y }, 3))
      assert.equal(game.release(3, { ...game.field.mouth }), 'chew')
      assert.equal(game.count, before + 1)
      assert.ok(!game.items.includes(item))
      assert.ok(!game.impacts.some((hit) => hit.name === item.name))
      left.delete(item.name)
    }
  }
  assert.deepEqual([...left], [])
})

test('furniture opens when it is hit and never closes again', () => {
  const house = createHouse()
  const field = layout(370)
  house.resize(field.width)
  routes[0].containers.forEach((container) => {
    const damage = {}
    function surfaces(time) {
      house.step({
        time,
        travel: container.x,
        level: 0,
        damage,
        blow: null,
        mess: [],
        field,
        state: 'playing',
      })
      house.scene.updateMatrixWorld()
      const transforms = []
      house.scene.traverseVisible((o) => {
        if (o.material?.isMeshToonMaterial)
          transforms.push(o.matrixWorld.toArray())
      })
      return transforms
    }
    const rest = surfaces(0)
    damage[container.id] = { hits: 1, time: 0, worldX: container.x }
    assert.notDeepEqual(surfaces(0.2), rest, container.kind)
    const settled = surfaces(20)
    assert.notDeepEqual(settled, rest, container.kind)
    assert.deepEqual(surfaces(40), settled, container.kind)
  })
})

test('every blow spills litter that settles on the floor and stays there', () => {
  const house = createHouse()
  const game = new Game(370, rng(8))
  house.resize(370)
  game.startLevel()
  let before = 0
  while (game.smashed < 24) {
    game.energy = 1
    game.update(1 / 60)
    house.step(game)
    assert.ok(house.mess.total() >= before)
    before = house.mess.total()
  }
  assert.ok(before > 300)
  house.mess.step(game.time + 9, game.travel, routes[0].period)
  const place = new Matrix4(),
    at = new Vector3()
  for (const mesh of house.mess.root.children)
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, place)
      at.setFromMatrixPosition(place)
      assert.ok(at.y >= FLOOR && at.y < FLOOR + 14)
    }
  game.startLevel()
  house.step(game)
  assert.equal(house.mess.total(), 0)
  for (const { containers } of routes)
    for (const { kind } of containers) assert.ok(spills[kind], kind)
})


test('the nearer hand reaches for an object relative to the walking alien', () => {
  const game = new Game(1600, rng(1414))
  const hero = alien()
  for (const side of [-1, 1]) {
    game.startLevel()
    while (!game.items.length) game.update(1 / 60)
    const snack = game.items[0]
    game.items = [snack]
    const x = game.field.heroX + side * 145
    Object.assign(snack, { x, y: 435, size: 1 })
    assert.ok(game.grab({ x, y: 435 }, 7))
    assert.equal(game.drag.side, side)
    const reach = { side, x: side * 630, y: 301 }
    hero.pose({
      time: 1,
      age: 0,
      stride: 0.5,
      walking: true,
      look: { x: side, y: 1 },
      reach,
    })
    const bounds = new Box3().setFromObject(hero.root, true)
    const edge = side > 0 ? bounds.max.x : -bounds.min.x
    assert.ok(edge > 630 && edge < 700)
  }
})

test('both grips follow the tilted handle of the toothbrush', () => {
  const { grips } = breakable(item('toothbrush'), sizes.toothbrush)
  for (const side of [-1, 1]) {
    const { x, y } = grips[side]
    assert.ok(x < -0.2 && y < -0.5)
  }
})

test('the alien stays grounded through each stride and sinks lower as sleep approaches', () => {
  const hero = alien()
  function pose(sleepiness, stride = 0, sleep = false) {
    hero.pose({
      time: 0.6,
      age: 0,
      look: { x: 0, y: 0.3 },
      walking: !sleep,
      sleepiness,
      sleep,
      sleepAge: 1,
      stride,
    })
    const bounds = new Box3().setFromObject(hero.root, true)
    near(bounds.min.y, -198)
    assert.ok(bounds.max.y < 200)
    return bounds.max.y
  }
  const alert = pose(0)
  const drowsy = pose(0.55)
  const tired = pose(0.95)
  const sleeping = pose(1, 0, true)
  assert.ok(alert > drowsy && drowsy > tired && tired > sleeping)
  assert.ok(alert - sleeping > 35)
  for (let k = 0; k < 12; k++) pose(0.4, (k * Math.PI) / 6)
  near(pose(0), alert)
})

test('letting go partway through a grab retracts the paw without extending it first', () => {
  for (const side of [-1, 1]) {
    const hero = alien()
    function edge(time, reach) {
      hero.pose({
        time,
        age: 0,
        walking: true,
        stride: 0,
        look: { x: side, y: 0.3 },
        reach,
      })
      const box = new Box3().setFromObject(hero.root, true)
      return side > 0 ? box.max.x : -box.min.x
    }
    const resting = edge(0)
    const mid = edge(0.06, { side, x: 725 * side, y: 310, lift: 0.5 })
    assert.ok(mid > resting + 100)
    near(edge(0.06), mid)
    assert.ok(edge(0.12) < mid)
    assert.ok(edge(0.26) < resting + 12)
  }
})
