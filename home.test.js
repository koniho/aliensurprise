import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { alien } from './src/alien.js'
import { breakable } from './src/impact.js'
import { item } from './src/models.js'
import { Game, stages } from './src/game.js'
import { householdSizes, sizes } from './src/catalog.js'
import { createHouse } from './src/house.js'
import { FLOOR, fly, layout, homeThrow, nearest } from './src/motion.js'
import { BAY, START_X, WALK_SPEED, bayAt, rooms } from './src/route.js'

function rng(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} vs ${b}`)

test('the home serves all 15 additions with five alien snacks per nine throws', () => {
  const extra = Object.keys(householdSizes)
  assert.equal(extra.length, 15)
  for (const name of extra) {
    assert.ok(stages[0].snacks.includes(name))
    assert.ok(!stages.some((s) => s.humans.includes(name)))
    assert.ok(!stages.slice(1).some((s) => s.snacks.includes(name)))
    assert.ok(sizes[name] > 0)
  }
  const g = new Game(370, rng(3))
  g.startLevel()
  // Protect the entire menu rotation so the throw order can be inspected.
  g.bonus = 55
  const names = [],
    good = [],
    openings = new Set()
  let last = 0
  for (let t = 0; t < 60 * 55 && names.length < 36; t++) {
    if (g.thrown !== last) {
      const i = g.items.at(-1)
      names.push(i.name)
      if (stages[0].snacks.includes(i.name)) good.push(i.name)
      openings.add(bayAt(i.flight.source.index).kind)
      if (names.length % 9 === 0)
        assert.equal(good.length, (names.length / 9) * 5)
      last = g.thrown
    }
    const occupied = [...g.items, ...g.impacts].map((i) => i.name)
    assert.equal(new Set(occupied).size, occupied.length)
    g.update(1 / 60)
  }
  assert.equal(names.length, 36)
  assert.deepEqual(new Set(good), new Set(stages[0].snacks))
  assert.ok(openings.size >= 7)
  assert.equal(g.energy, 1)
  assert.equal(g.count, 0)
})

test('the perspective camera and the tosses agree on moving entry and exit points', () => {
  const house = createHouse()
  const random = rng(90)
  for (const width of [320, 370, 640, 1422, 1800]) {
    const field = layout(width)
    house.resize(width)
    function check(door, travel, point) {
      const { y, z } = bayAt(door.index)
      house.step({ time: 0, travel, field, state: 'playing', openings: [] })
      house.camera.updateMatrixWorld()
      const ndc = new Vector3(door.index * BAY, y, z).project(house.camera)
      near(point.x, (ndc.x * width) / 2)
      near(point.y, 400 * (1 + ndc.y))
      assert.ok(Math.abs(ndc.x) < 1)
      assert.equal(nearest([point], point, field), undefined)
    }
    for (let i = -3; i < rooms.length + 2; i++) {
      const travel = i * BAY - 60
      for (const returning of [true, false]) {
        const f = homeThrow(
          field,
          travel,
          i % 2 ? 1 : -1,
          returning,
          null,
          random,
        )
        const obj = { name: 'duck', size: 1 }
        fly(obj, f, 0, field.radius)
        check(f.source, travel, obj)
        fly(obj, f, f.duration / 2, field.radius)
        assert.equal(obj.size, 1)
        assert.equal(nearest([obj], obj, field), obj)
        assert.ok(obj.y > f.y)
        fly(obj, f, f.duration, field.radius)
        if (returning) check(f.exit, travel + f.duration * WALK_SPEED, obj)
        else near(obj.y, FLOOR + field.radius)
      }
    }
  }
})

test('an untouched return leaves through a second opening without a floor hit', () => {
  const g = new Game(370, rng(35))
  g.startLevel()
  while (g.thrown < 4) g.update(0.02)
  const item = g.items.at(-1)
  const exit = item.flight.exit
  assert.ok(exit)
  while (g.time < item.born + item.flight.duration - 0.2) g.update(0.02)
  assert.ok(g.openings.some((o) => o.index === exit.index))
  const hits = g.breaks
  for (let i = 0; i < 15; i++) g.update(0.02)
  assert.ok(!g.items.includes(item))
  assert.equal(g.breaks, hits)
  assert.equal(g.count, 0)
  near(g.travel, START_X + g.time * WALK_SPEED)
  g.reset()
  assert.equal(g.travel, START_X)
  assert.equal(g.openings.length, 0)
})

test('a caught return stays in the hand as the room moves, and can be dropped', () => {
  const g = new Game(390, rng(110))
  g.startLevel()
  while (g.thrown < 4) g.update(0.02)
  for (let i = 0; i < 35; i++) g.update(0.02)
  const item = g.items.at(-1)
  assert.ok(item.flight.exit)
  assert.ok(g.grab({ x: item.x, y: item.y }, 1))
  g.move({ x: 80, y: 430 }, 1)
  for (let i = 0; i < 150; i++) g.update(0.02)
  assert.equal(g.drag.item, item)
  near(item.x, 80)
  near(item.y, 442)
  g.release(1)
  assert.ok(!item.flight.exit)
  for (let i = 0; i < 40; i++) g.update(0.02)
  assert.ok(g.impacts.some((hit) => hit.name === item.name))
})

test('resizing during a throw preserves its spin and matches the new floor or doorway', () => {
  for (const [before, after] of [
    [370, 1731],
    [1731, 370],
  ]) {
    const game = new Game(before, rng(49))
    game.startLevel()
    for (let i = 0; i < 15; i++) game.update(0.02)
    const item = game.items[0]
    const { angle, turn } = item
    const { duration } = item.flight
    game.resize(after)
    near(item.angle, angle)
    near(item.turn, turn)
    near(item.flight.duration, duration)
    assert.ok(Math.abs(item.x) < after / 2)
    const end = { name: item.name, size: 1 }
    fly(end, item.flight, duration, game.field.radius)
    near(end.y, FLOOR + game.field.radius)
    while (game.thrown < 4) game.update(0.02)
    const leaving = game.items.at(-1)
    while (game.time - leaving.born < leaving.flight.duration - 0.26)
      game.update(0.02)
    game.resize(before)
    const { exit } = leaving.flight
    assert.ok(Math.abs(exit.x) < before / 2)
    assert.ok(game.openings.includes(exit))
    fly(end, leaving.flight, leaving.flight.duration, game.field.radius)
    near(exit.x, end.x)
    near(exit.y, end.y)
  }
})

test('every new snack can be caught, scores a bite and does not break after eating', () => {
  const left = new Set(Object.keys(householdSizes))
  const game = new Game(370, rng(289))
  for (let i = 0; left.size && i < 3; i++) {
    game.startLevel()
    for (let j = 0; j < 900 && game.state === 'playing'; j++) {
      game.update(0.05)
      const item = game.items.find(
        (item) => left.has(item.name) && item.size > 0.95 && item.y > 320,
      )
      if (!item) continue
      const before = game.count
      assert.ok(game.grab({ x: item.x, y: item.y }, 3))
      assert.equal(game.release(3, game.field.mouth), 'chew')
      assert.equal(game.count, before + 1)
      assert.ok(!game.items.includes(item))
      assert.ok(!game.impacts.some((hit) => hit.name === item.name))
      left.delete(item.name)
    }
  }
  assert.deepEqual([...left], [])
})

test('a returning item stays in view and uses a different opening on narrow and wide screens', () => {
  const random = rng(31367)
  for (const width of [235, 290, 370, 800, 1220, 1690, 3000]) {
    const field = layout(width)
    for (let i = 0; i < 240; i++) {
      const start = random() * BAY * rooms.length
      const f = homeThrow(field, start, i % 2 ? -1 : 1, true, null, random)
      assert.notEqual(f.exit.index, f.source.index)
      const item = { name: 'hanger', size: 1 }
      for (let k = 0; k <= 40; k++) {
        fly(item, f, (f.duration * k) / 40, field.radius)
        assert.ok(Math.abs(item.x) - field.radius * item.size < width / 2)
      }
    }
  }
})

test('every 3D opening moves and closes again as the camera passes the furniture', () => {
  const house = createHouse()
  const field = layout(370)
  house.resize(field.width)
  for (let index = 0; index < rooms.length; index++) {
    const travel = index * BAY
    const openings = [{ index, time: 0 }]
    function surfaces(time) {
      house.step({ time, travel, openings, field, state: 'playing' })
      house.scene.updateMatrixWorld()
      const transforms = []
      house.scene.traverseVisible((o) => {
        if (!o.material?.isMeshToonMaterial) return
        assert.ok(o.material.gradientMap.isDataTexture)
        transforms.push(o.matrixWorld.toArray())
      })
      return transforms
    }
    const rest = surfaces(0)
    assert.notDeepEqual(surfaces(0.27), rest, rooms[index].kind)
    assert.deepEqual(surfaces(0.9), rest, rooms[index].kind)
  }
})

test('the nearer hand reaches for an object relative to the walking alien', () => {
  const game = new Game(1600, rng(1414))
  const hero = alien()
  for (const side of [-1, 1]) {
    game.startLevel()
    const snack = game.items[0]
    const x = game.field.heroX + side * 145
    assert.ok(x < 0, 'both positions are left of screen center')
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
