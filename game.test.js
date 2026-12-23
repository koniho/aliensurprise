import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, stages } from './src/game.js'
import { BREAK_TIME, FLOOR, fly, layout, launch } from './src/motion.js'
import { item } from './src/models.js'
import { Box3 } from 'three'
import { breakable, split } from './src/impact.js'

const devices = [
  [320, 740],
  [390, 844],
  [412, 915],
  [540, 960],
  [768, 1024],
  [1280, 720],
  [844, 390],
]
function rng(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function advance(game, seconds) {
  const frames = Math.floor(seconds * 60)
  for (let i = 0; i < frames; i++) game.update(1 / 60)
  game.update(seconds - frames / 60)
}
const point = ({ x, y }) => ({ x, y })
const close = (a, b, tolerance = 1e-6) =>
  assert.ok(Math.abs(a - b) < tolerance, `${a} does not equal ${b}`)
function playing(seed = 42, width = 370) {
  const game = new Game(width, rng(seed))
  game.startLevel()
  advance(game, 0.68)
  return game
}
function catchOne(game, good) {
  const menu = stages[game.level].snacks
  for (let i = 0; i < 110; i++) {
    const item = game.items.find(
      (s) =>
        !s.rejected &&
        s.size >= 0.8 &&
        menu.includes(s.name) === good &&
        Math.abs(s.x) < game.field.width / 2 - game.field.radius * 0.6 &&
        s.y > 320,
    )
    if (item) {
      assert.ok(game.grab(point(item), 7))
      assert.equal(game.drag.item, item)
      return item
    }
    advance(game, 0.1)
  }
  assert.fail('No available item')
}

test('both edges produce rising, tumbling, accelerating arcs ending on the floor', () => {
  const random = rng(10)
  for (const [w, h] of devices) {
    const field = layout((w * 800) / h)
    assert.ok(field.radius * 2 >= Math.min(field.width * 0.36, 150))
    for (const side of [-1, 1]) {
      for (let i = 0; i < 24; i++) {
        const shot = launch(field, i % 3, side, random)
        assert.ok(side * shot.x > field.width / 2 + field.radius)
        assert.ok(shot.vy > 0 && shot.g > 0)
        const start = { size: 1 },
          peak = { size: 1 },
          late = { size: 1 },
          end = { size: 1 }
        fly(start, shot, 0, field.radius)
        const duration = fly(peak, shot, shot.vy / shot.g, field.radius)
        fly(late, shot, duration * 0.84, field.radius)
        fly(end, shot, duration + 0.2, field.radius)
        assert.ok(peak.y > start.y + 100 && peak.y > late.y)
        assert.ok(peak.y + field.radius < 800)
        assert.ok(Math.abs(peak.x) < field.width / 2)
        assert.ok(Math.abs(end.x) + field.radius < field.width / 2)
        assert.ok(side * end.x < 0)
        close(end.y, FLOOR + field.radius)
        assert.notEqual(peak.angle, late.angle)
        assert.notEqual(start.pitch, late.pitch)
        assert.notEqual(peak.turn, end.turn)
        assert.ok(Math.abs(end.angle - start.angle) > 0.65)
      }
    }
  }
})
test('each stage shortens flight and increases throw frequency', () => {
  const game = new Game(370, () => 0.5)
  let previous = Infinity,
    gap = Infinity
  for (let l = 0; l < 3; l++) {
    game.startLevel(l)
    const a = game.items[0]
    const duration = fly({ size: 1 }, a.flight, 0, game.field.radius)
    assert.ok(duration < previous)
    assert.ok(game.nextThrow - game.time < gap)
    previous = duration
    gap = game.nextThrow - game.time
  }
})
test('a missed throw breaks exactly once, cannot be picked up, and clears its debris', () => {
  const game = playing()
  const first = game.items[0]
  const duration = fly({ size: 1 }, first.flight, 0, game.field.radius)
  advance(game, duration - game.time - 0.001)
  assert.ok(game.items.includes(first))
  game.update(0.002)
  assert.ok(!game.items.includes(first))
  assert.equal(game.impacts[0].name, first.name)
  close(game.impacts[0].y, FLOOR + game.field.radius)
  assert.equal(game.grab(point(game.impacts[0]), 1), false)
  assert.equal(game.breaks, 1)
  assert.equal(game.count, 0)
  advance(game, BREAK_TIME)
  assert.equal(game.impacts.length, 0)
  assert.equal(game.breaks, 1)
})
test('a last-moment catch stays in hand while the other items fall and break', () => {
  const game = playing(1)
  const first = game.items[0]
  const duration = fly({ size: 1 }, first.flight, 0, game.field.radius)
  advance(game, duration - game.time - 0.025)
  assert.ok(game.grab(point(first), 1))
  assert.equal(game.grab(point(first), 2), false)
  game.release(2)
  game.move({ x: 58, y: 420 }, 1)
  advance(game, 5.1)
  assert.equal(game.drag.item, first)
  assert.ok(game.breaks >= 3)
  close(first.x, 58)
  assert.equal(game.items.filter((x) => x.name === first.name).length, 1)
  const good = stages[0].snacks.includes(first.name)
  assert.equal(game.move({ x: 0, y: 15 }, 1), good ? 'chew' : 'reject')
  assert.equal(game.count, good ? 1 : 0)
})
test('dropping an item resumes gravity and it can only be saved in midair', () => {
  const game = playing()
  const item = catchOne(game, true)
  game.move({ x: 100, y: 425 }, 7)
  advance(game, 0.15)
  game.release(7)
  const dropped = item.y
  advance(game, 0.19)
  assert.ok(item.y < dropped)
  assert.ok(game.grab(point(item), 4))
  game.release(4)
  advance(game, 0.64)
  assert.ok(!game.items.includes(item))
  assert.ok(game.impacts.some((h) => h.name === item.name))
  assert.equal(game.count, 0)
})
test('a human item gets spat out, cannot be caught again and still breaks', () => {
  const game = playing()
  const food = catchOne(game, false)
  assert.equal(game.move(game.field.mouth, 7), 'reject')
  assert.equal(game.count, 0)
  assert.equal(game.reaction.good, false)
  assert.equal(game.grab(point(food), 4), false)
  advance(game, 0.43)
  assert.ok(game.impacts.some((h) => h.name === food.name))
})
function catchByName(name) {
  const level = stages.findIndex(
    (stage) => stage.snacks.includes(name) || stage.humans.includes(name),
  )
  assert.ok(level >= 0)
  const game = new Game(370, rng(72))
  game.startLevel(level)
  // Keep the alien awake while waiting for a specific menu entry.
  game.bonus = 51
  for (let i = 0; i < 500; i++) {
    advance(game, 0.1)
    const item = game.items.find(
      (s) =>
        s.name === name && s.size >= 0.95 && s.y > 320 && Math.abs(s.x) < 160,
    )
    if (item) {
      assert.ok(game.grab(point(item), 1))
      assert.equal(game.drag.item, item)
      return game
    }
  }
  assert.fail('Missing from the playfield: ' + name)
}
test('the four earlier snacks still score without a target', () => {
  for (const name of ['bulb', 'hanger', 'pillow', 'steamer']) {
    const game = catchByName(name)
    assert.equal(game.move(game.field.mouth, 1), 'chew')
    assert.equal(game.count, 1)
  }
})
test('the full menu has no planet items and every item splits into six visible pieces', () => {
  const names = new Set(stages.flatMap((s) => s.snacks.concat(s.humans)))
  assert.ok(!names.has('comet') && !names.has('lava'))
  for (const name of names) {
    const { pieces, vertices } = split(item(name))
    assert.equal(pieces.length, 6, name)
    assert.ok(vertices.every(Number.isFinite))
    for (const piece of pieces)
      assert.ok(piece.pivot.children[0].geometry.index.count > 0)
  }
})
test('the home walk and both later stages complete a run at phone and desktop sizes', () => {
  for (const [w, h] of devices) {
    const game = playing(w, (w * 800) / h)
    for (let l = 0; l < stages.length; l++) {
      assert.equal(game.level, l)
      for (let i = 1; i <= game.goal; i++) {
        catchOne(game, true)
        assert.equal(game.move(game.field.mouth, 7), 'chew')
        assert.equal(game.count, i)
        if (i === 2) assert.equal(game.bonus, l === 0 ? 8 : 2)
      }
      advance(game, 0.55)
    }
    assert.equal(game.state, 'won')
  }
})
test('hunger starts on play, survives rotation and resets on restart', () => {
  const game = playing()
  assert.ok(game.energy < 1)
  catchOne(game, true)
  game.move(game.field.mouth, 7)
  catchOne(game, true)
  game.resize(1300)
  assert.equal(game.drag, null)
  assert.equal(game.count, 1)
  advance(game, 15)
  assert.equal(game.state, 'asleep')
  game.startLevel()
  assert.equal(game.count, 0)
  assert.equal(game.energy, 1)
  assert.equal(game.breaks, 0)
  assert.equal(game.impacts.length, 0)
})

test('the hanger flips faster than the steamer and the pillow sways independently', () => {
  const field = layout(370)
  const shot = launch(field, 0, 1, () => 0.5)
  function pose(name, t) {
    const obj = { size: 1, name }
    fly(obj, shot, t, field.radius)
    return obj
  }
  const hanger = pose('hanger', 1)
  const steamer = pose('steamer', 1)
  const pillow = pose('pillow', 1)
  assert.ok(Math.abs(hanger.angle) > 2 * Math.abs(steamer.angle))
  assert.ok(Math.abs(pillow.turn) > Math.abs(steamer.turn))
  assert.notEqual(pose('pillow', 0.45).pitch, pillow.pitch)
  close(hanger.x, steamer.x)
  close(steamer.y, pillow.y)
})
test('landing changes pose around a grounded edge before the model breaks apart', () => {
  const field = layout(370)
  for (const [name, radius] of [
    ['hanger', 54],
    ['pillow', 55],
    ['steamer', 47],
    ['bulb', 45],
  ]) {
    const flight = launch(field, 0, -1, rng(314))
    const hit = { size: 1, name, flight }
    fly(hit, flight, 3, field.radius)
    const model = breakable(item(name), radius)
    const [, body, fragments] = model.root.children
    model.show(hit, field.radius, 205)
    const edge = () => {
      model.root.updateMatrixWorld()
      return new Box3().setFromObject(body, true).min.y
    }
    close(edge(), FLOOR, 1e-5)
    const angle = body.rotation.z
    model.impact(hit, field.radius, 0.066)
    close(edge(), FLOOR, 1e-5)
    assert.ok(model.root.scale.y < 1)
    assert.notEqual(body.rotation.z, angle)
    model.impact(hit, field.radius, 0.16)
    assert.equal(body.visible, false)
    assert.equal(fragments.visible, true)
    const part = fragments.children[0]
    const start = part.position.clone()
    model.impact(hit, field.radius, 0.26)
    assert.ok(start.distanceTo(part.position) > 5)
    model.hide()
    model.show(hit, field.radius, 205)
    assert.equal(model.root.scale.y, 1)
    assert.equal(fragments.visible, false)
  }
})

test('catching a spinning item takes the shortest turn, and dropping keeps the pose', () => {
  const game = playing()
  const first = game.items[0]
  first.angle = 2 * Math.PI - 0.18
  assert.ok(game.grab(point(first), 1))
  game.update(0.045)
  close(first.angle, -0.09)
  const { angle, turn, pitch } = first
  game.release(1)
  game.update(0)
  close(first.angle, angle)
  close(first.turn, turn)
  close(first.pitch, pitch)
})

test('alien drinks score while regular drinks always get a blech', () => {
  for (const name of ['lamp', 'soap', 'cleaner', 'oil', 'milk', 'water']) {
    const game = catchByName(name)
    const human = name === 'milk' || name === 'water'
    assert.equal(game.move(game.field.mouth, 1), human ? 'reject' : 'chew')
    assert.equal(game.count, human ? 0 : 1)
  }
})

test('a deliberate release above or beside the mouth counts once on all screens', () => {
  for (const [w, h] of devices) {
    for (const [dx, dy] of [
      [0, 110],
      [-60, 85],
      [60, 85],
      [82, 0],
    ]) {
      const game = playing(42, (w * 800) / h)
      const snack = catchOne(game, true)
      const x = game.field.mouth.x + dx
      const drop = { x, y: game.field.mouth.y + dy }
      // Approach vertically to avoid swiping through the smaller target.
      game.move({ x, y: game.field.mouth.y + 180 }, 7)
      assert.equal(game.move(drop, 7), undefined)
      advance(game, 0.15)
      assert.equal(game.drag.item, snack)
      assert.equal(game.release(7), 'chew')
      assert.equal(game.count, 1)
      assert.equal(game.drag, null)
      assert.ok(!game.items.includes(snack))
      assert.equal(game.release(7), undefined)
      advance(game, 0.8)
      assert.equal(game.count, 1)
      assert.ok(!game.impacts.some((hit) => hit.name === snack.name))
    }
  }
})

test('near releases use the final pointer position and the normal reaction for each item', () => {
  const game = playing()
  const drop = { x: game.field.mouth.x + 10, y: game.field.mouth.y + 95 }
  const food = catchOne(game, false)
  assert.equal(game.release(7, drop), 'reject')
  assert.equal(game.count, 0)
  assert.equal(game.reaction.good, false)
  assert.equal(food.rejected, true)
  advance(game, 0.65)
  assert.ok(game.impacts.some((hit) => hit.name === food.name))
  for (let i = 1; i <= game.goal; i++) {
    catchOne(game, true)
    assert.equal(game.release(7, drop), 'chew')
    assert.equal(game.count, i)
    if (i === 2) assert.equal(game.bonus, 8)
  }
  advance(game, 0.7)
  assert.equal(game.level, 1)
})

test('far releases fall normally, even when they later fall straight through the mouth', () => {
  for (const [x, dy] of [
    [0, 160],
    [115, 35],
    [0, -80],
  ]) {
    const game = playing()
    const item = catchOne(game, true)
    const drop = { x, y: game.field.mouth.y + dy }
    if (dy < 0) {
      // Bring it around the lips so this is not a direct swipe through them.
      game.move({ x: 145, y: game.field.mouth.y + 15 }, 7)
      game.move({ x: 145, y: drop.y }, 7)
    }
    game.move(drop, 7)
    advance(game, 0.1)
    assert.equal(game.release(7), undefined)
    assert.equal(game.drag, null)
    advance(game, 0.58)
    assert.equal(game.count, 0)
    assert.ok(game.impacts.some((hit) => hit.name === item.name))
  }
})

test('taps, other fingers, cancelled touches and resizes never trigger a near drop', () => {
  for (const operation of ['tap', 'cancel', 'resize']) {
    const game = playing()
    const item = catchOne(game, true)
    game.move({ x: 0, y: game.field.mouth.y + 100 }, 7)
    advance(game, 0.1)
    game.release(2)
    assert.equal(game.drag.item, item)
    if (operation === 'resize') game.resize(1000)
    else game.cancelDrag(7)
    if (operation === 'tap') {
      assert.ok(game.grab(point(item), 3))
      game.release(3)
    }
    assert.equal(game.drag, null)
    assert.equal(game.count, 0)
    assert.ok(!game.reaction)
    assert.ok(game.items.includes(item))
  }
})

test('feeding every second edible clears each stage, every third is too slow', () => {
  for (const [w, h] of devices) {
    for (let stage = 0; stage < stages.length; stage++) {
      for (const frequency of [2, 3]) {
        const game = new Game((w * 800) / h, rng(w + stage))
        game.startLevel(stage)
        let seen = 0,
          snacks = 0,
          target
        for (let f = 0; f < 50 * 60 && game.state === 'playing'; f++) {
          if (game.thrown !== seen) {
            seen = game.thrown
            const item = game.items.at(-1)
            if (
              stages[stage].snacks.includes(item.name) &&
              ++snacks % frequency === 0
            )
              target = item
          }
          if (target && !game.drag && game.time - target.born >= 0.72) {
            assert.ok(game.grab(point(target), 7))
          }
          if (game.drag && game.time - game.drag.time >= 0.34) {
            assert.equal(game.release(7, game.field.mouth), 'chew')
            target = null
          }
          game.update(1 / 60)
        }
        assert.equal(game.state, frequency === 2 ? 'cleared' : 'asleep')
        if (frequency === 2) assert.equal(game.count, game.goal)
      }
    }
  }
})

test('the home has no indefinite safe opening and holding an item does not pause hunger', () => {
  for (const hold of [true, false]) {
    const game = playing(1)
    if (hold) catchOne(game, true)
    while (game.time < 20 && game.state === 'playing') game.update(0.02)
    assert.equal(game.state, 'asleep')
    assert.ok(game.sleptAt > 7 && game.sleptAt < 16)
    assert.equal(game.energy, 0)
    assert.equal(game.drag, null)
    assert.equal(game.count, 0)
    assert.equal(game.release(7, game.field.mouth), undefined)
    game.startLevel()
    assert.equal(game.sleptAt, null)
    assert.equal(game.bonus, 0)
    assert.equal(game.energy, 1)
  }
})

test('only a missed alien snack costs extra energy on the floor or through an exit', () => {
  for (const viaDoor of [false, true]) {
    for (const name of ['phone', 'banana']) {
      const game = playing(9)
      game.nextThrow = Infinity
      const snack = game.items[0]
      snack.name = name
      const duration = snack.flight.duration
      if (viaDoor) snack.flight.exit = { ...snack.flight.source }
      const before = game.energy
      const dt = duration - game.time + 0.05
      advance(game, dt)
      assert.equal(game.items.length, 0)
      assert.equal(game.breaks, viaDoor ? 0 : 1)
      close(
        before - game.energy,
        dt / game.hunger.seconds + (name === 'phone' ? game.hunger.miss : 0),
      )
    }
  }
})

test('the second bite shields misses, expires on time and never carries into a new setting', () => {
  const game = playing(12)
  for (let i = 1; i <= 2; i++) {
    catchOne(game, true)
    const before = game.energy
    game.release(7, game.field.mouth)
    close(game.energy, Math.min(1, before + game.hunger.bite))
  }
  const energy = game.energy
  advance(game, 7.9)
  close(game.energy, energy)
  close(game.bonus, 0.1)
  game.items = []
  game.nextThrow = Infinity
  game.update(0.15)
  close(game.energy, energy - 0.05 / game.hunger.seconds)
  assert.equal(game.bonus, 0)
  game.bonus = 1
  game.startLevel(1)
  assert.equal(game.bonus, 0)
  assert.equal(game.energy, 1)
})

test('each floor hit reports its own item exactly once, even in the same frame', () => {
  const game = playing(9)
  const first = game.items[0]
  game.nextThrow = Infinity
  game.items = ['spoon', 'banana', 'key'].map((name) => ({
    ...structuredClone(first),
    name,
  }))
  const hits = []
  const report = (name) => hits.push(name)
  game.update(first.flight.duration - game.time - 0.001, report)
  assert.deepEqual(hits, [])
  game.update(0.002, report)
  assert.deepEqual(hits.sort(), ['banana', 'key', 'spoon'])
  game.update(BREAK_TIME, report)
  assert.equal(hits.length, 3)
})

test('a metal item makes no impact on a catch, a bite or an exit through a door', () => {
  for (const action of ['catch', 'eat', 'exit']) {
    const game = playing(9)
    game.nextThrow = Infinity
    const first = game.items[0]
    first.name = 'spoon'
    if (action === 'exit') first.flight.exit = { ...first.flight.source }
    else {
      assert.ok(game.grab(point(first), 1))
      if (action === 'eat') assert.equal(game.move(game.field.mouth, 1), 'chew')
    }
    const hits = []
    const report = (name) => hits.push(name)
    game.update(first.flight.duration + 0.1, report)
    assert.deepEqual(hits, [])
    if (action === 'catch') {
      game.cancelDrag(1)
      assert.deepEqual(hits, [])
      game.update(1, report)
      assert.deepEqual(hits, ['spoon'])
    }
  }
})
