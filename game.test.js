import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CLEAR_TIME, Game, stages } from './src/game.js'
import { START_X, project, propHeights, routes } from './src/route.js'
import { BREAK_TIME, FLOOR, burst, flickVelocity, fly, layout } from './src/motion.js'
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
  // Stop just after the first container bursts open.
  while (!game.items.length) game.update(1 / 60)
  return game
}
function catchOne(game, good) {
  const menu = stages[game.level].snacks
  for (let i = 0; i < 400; i++) {
    const item = game.items.find(
      (s) =>
        !s.rejected &&
        s.size >= 0.8 &&
        menu.includes(s.name) === good &&
        Math.abs(s.x) < game.field.width / 2 - game.field.radius * 0.6 &&
        s.y > 320 &&
        Math.hypot(s.x - game.field.mouth.x, s.y - game.field.mouth.y) >
          game.field.mouth.radius + 20,
    )
    if (item) {
      assert.ok(game.grab(point(item), 7))
      assert.equal(game.drag.item, item)
      return item
    }
    // Waiting for the right item must not send the alien to sleep.
    game.energy = Math.max(game.energy, 0.5)
    advance(game, 0.05)
  }
  assert.fail('No available item')
}
// Stop the rampage, so the mouth stays put for tests of the hand alone.
function freeze(game) {
  game.rampage = () => {}
  game.target.at = Infinity
  return game
}

// Keep the containers bursting while the alien itself stands still.
function freezeAfter(game) {
  const { rampage } = game
  game.rampage = (dt) => {
    if (game.drag) return
    rampage.call(game, dt)
  }
  const { smash } = game
  game.smash = (report) => {
    if (game.drag) game.target.at += 0.1
    else smash.call(game, report)
  }
  return game
}

test('items burst out of every container, rise and land clear of the mouth', () => {
  const random = rng(10)
  for (const [w, h] of devices) {
    const field = layout((w * 800) / h)
    for (let level = 0; level < routes.length; level++) {
      for (const c of routes[level].containers) {
        for (const side of [-1, 1]) {
          const from = project(c, 60, 0)
          const shot = burst(field, from, side, level, random)
          const start = { size: 1 },
            peak = { size: 1 },
            end = { size: 1 }
          const duration = fly(start, shot, 0, field.radius)
          close(start.x, from.x)
          close(start.y, from.y)
          assert.ok(duration > [2.4, 1.8, 1.4][level])
          assert.ok(duration < [3, 2.3, 1.8][level])
          fly(peak, shot, shot.vy / shot.g, field.radius)
          fly(end, shot, duration + 0.2, field.radius)
          assert.ok(peak.y > start.y + 60 && peak.y + field.radius < 801)
          assert.ok(Math.abs(end.x) + field.radius < field.width / 2)
          assert.ok(side * end.x > 0)
          close(end.y, FLOOR + field.radius)
          assert.notEqual(peak.angle, end.angle)
        }
      }
    }
  }
})
test('each stage runs faster and its items fall sooner', () => {
  let speed = 0,
    previous = Infinity
  const field = layout(370)
  for (let level = 0; level < 3; level++) {
    const shot = burst(field, { x: 0, y: 200 }, 1, level, () => 0.5)
    const duration = fly({ size: 1 }, shot, 0, field.radius)
    assert.ok(duration < previous)
    assert.ok(routes[level].speed > speed * 1.25)
    previous = duration
    speed = routes[level].speed
  }
})
test('the alien smashes more than one container a second and lands on each one', () => {
  for (const [w, h] of devices) {
    const game = new Game((w * 800) / h, rng(w))
    game.startLevel()
    const hits = []
    while (game.time < 12) {
      game.energy = 1
      const { hop, heroX } = game.field
      game.update(1 / 60, null, (container) => {
        const { x } = game.screen(game.blow)
        assert.ok(Math.abs(x) < game.field.width / 2, 'a hit is always in view')
        assert.ok(Math.abs(game.field.heroX) < game.field.width / 2)
        hits.push(container)
      })
      assert.ok(Math.abs(game.field.heroX - heroX) < 90)
      assert.ok(game.field.hop >= 0 && Math.abs(game.field.hop - hop) < 60)
      assert.equal(game.field.mouth.x, game.field.heroX)
    }
    assert.ok(hits.length > 12 * 1.2)
    hits.slice(1).forEach((c, i) => {
      const { length } = routes[0].containers
      assert.equal(c.id, (hits[i].id + 1) % length)
    })
  }
})
test('one lap wrecks everything in a stage, and it stays wrecked', () => {
  for (let level = 0; level < 3; level++) {
    const game = new Game(370, rng(5))
    game.startLevel(level)
    const { containers, period, speed } = routes[level]
    let before = 0
    while (game.time < period / speed + 1.5) {
      game.energy = 1
      game.update(1 / 60)
      assert.ok(game.smashed >= before)
      before = game.smashed
    }
    assert.equal(game.smashed, containers.length)
    assert.ok(game.mess.length > 5)
    game.startLevel(level)
    assert.equal(game.smashed, 0)
    assert.equal(game.mess.length, 0)
  }
  assert.ok(routes[0].containers.length >= 36)
  for (const kind of ['fridge', 'cupboard', 'wardrobe', 'washer', 'jar', 'drawers'])
    assert.ok(routes[0].containers.some((c) => c.kind === kind))
  for (const { containers } of routes)
    for (const c of containers) if (c.prop) assert.ok(propHeights[c.kind] > 0)
})
test('a missed throw breaks exactly once, cannot be picked up, and clears its debris', () => {
  const game = playing()
  const first = game.items[0]
  freeze(game)
  const duration = fly({ size: 1 }, first.flight, 0, game.field.radius)
  advance(game, first.born + duration - game.time - 0.001)
  assert.ok(game.items.includes(first))
  game.update(0.002)
  assert.ok(!game.items.includes(first))
  assert.equal(game.impacts[0].name, first.name)
  close(game.impacts[0].y, FLOOR + game.field.radius)
  assert.equal(game.grab(point(game.impacts[0]), 1), false)
  assert.equal(game.breaks, 1)
  assert.equal(game.count, 0)
  game.items = []
  advance(game, BREAK_TIME)
  assert.equal(game.impacts.length, 0)
  assert.equal(game.breaks, 1)
  // The pieces stay on the floor after the crash itself is over.
  assert.equal(game.mess[0].name, first.name)
  close(game.mess[0].x, first.x + game.travel)
})
test('a last-moment catch stays in hand while the other items fall and break', () => {
  const game = playing(1)
  game.swallows = () => false
  const first = game.items[0]
  const duration = fly({ size: 1 }, first.flight, 0, game.field.radius)
  advance(game, first.born + duration - game.time - 0.04)
  assert.ok(game.grab(point(first), 1))
  assert.equal(game.grab(point(first), 2), false)
  game.release(2)
  // Lift it clear of the mouth before moving across.
  game.move({ x: first.x, y: 640 }, 1)
  game.move({ x: 58, y: 640 }, 1)
  game.energy = 1
  advance(game, 5.1)
  assert.equal(game.drag.item, first)
  assert.ok(game.breaks >= 3)
  close(first.x, 58)
  assert.equal(game.items.filter((x) => x.name === first.name).length, 1)
  const good = stages[0].snacks.includes(first.name)
  assert.equal(game.release(1, game.field.mouth), good ? 'chew' : 'reject')
  assert.equal(game.count, good ? 1 : 0)
})
test('dropping an item resumes gravity and it can only be saved in midair', () => {
  const game = playing()
  const item = catchOne(freezeAfter(game), true)
  game.move({ x: 100, y: 525 }, 7)
  advance(game, 0.15)
  game.release(7)
  const dropped = item.y
  advance(game, 0.19)
  assert.ok(item.y < dropped)
  assert.ok(game.grab(point(item), 4))
  game.release(4)
  advance(game, 0.9)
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
  advance(game, 0.8)
  assert.ok(game.impacts.some((h) => h.name === food.name))
})
function catchByName(name) {
  const level = stages.findIndex(
    (stage) => stage.snacks.includes(name) || stage.humans.includes(name),
  )
  assert.ok(level >= 0)
  const game = new Game(370, rng(72))
  game.startLevel(level)
  // Only the hand feeds it here, not a lucky fall.
  game.swallows = () => false
  // Keep the alien awake while waiting for a specific menu entry.
  game.bonus = 90
  for (let i = 0; i < 1500; i++) {
    game.energy = 1
    advance(game, 0.05)
    const item = game.items.find(
      (s) =>
        s.name === name && s.size >= 0.95 && s.y > 330 && Math.abs(s.x) < 160,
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
    game.swallows = () => false
    for (let l = 0; l < stages.length; l++) {
      assert.equal(game.level, l)
      for (let i = 1; i <= game.goal; i++) {
        catchOne(game, true)
        assert.equal(game.move(game.field.mouth, 7), 'chew')
        assert.equal(game.count, i)
        if (i === 2) assert.equal(game.bonus, stages[l].hunger.boost)
      }
      assert.equal(game.state, 'cleared')
      const { travel } = game
      advance(game, CLEAR_TIME - 0.1)
      // The sprint back through the wreckage.
      assert.equal(game.facing, -1)
      assert.ok(game.travel < travel - 600)
      advance(game, 0.15)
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
  game.swallows = () => false
  advance(game, game.hunger.seconds + 6)
  assert.equal(game.state, 'asleep')
  game.startLevel()
  assert.equal(game.count, 0)
  assert.equal(game.energy, 1)
  assert.equal(game.breaks, 0)
  assert.equal(game.impacts.length, 0)
})

test('the hanger flips faster than the steamer and the pillow sways independently', () => {
  const field = layout(370)
  const shot = burst(field, { x: 0, y: 200 }, 1, 0, () => 0.5)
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
    const flight = burst(field, { x: 0, y: 200 }, -1, 0, rng(314))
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
    const part = fragments.children[0].children[0]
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
  freeze(game)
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
      const snack = catchOne(freezeAfter(game), true)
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
  const game = freezeAfter(playing())
  game.swallows = () => false
  const drop = () => ({ x: game.field.mouth.x + 10, y: game.field.mouth.y + 95 })
  const food = catchOne(game, false)
  game.move(drop(), 7)
  advance(game, 0.15)
  assert.equal(game.release(7, drop()), 'reject')
  assert.equal(game.count, 0)
  assert.equal(game.reaction.good, false)
  assert.equal(food.rejected, true)
  advance(game, 0.9)
  assert.ok(game.impacts.some((hit) => hit.name === food.name))
  for (let i = 1; i <= game.goal; i++) {
    catchOne(game, true)
    if (game.move(drop(), 7) !== 'chew') {
      advance(game, 0.15)
      assert.equal(game.release(7), 'chew')
    }
    assert.equal(game.count, i)
    if (i === 2) assert.equal(game.bonus, game.hunger.boost)
  }
  advance(game, CLEAR_TIME + 0.1)
  assert.equal(game.level, 1)
})

test('letting go of a still item drops it straight down to the floor', () => {
  const game = playing()
  const item = catchOne(freezeAfter(game), true)
  game.move({ x: 115, y: game.field.mouth.y + 190 }, 7)
  advance(game, 0.2)
  assert.equal(game.release(7), undefined)
  assert.equal(game.drag, null)
  close(item.flight.vx, 0)
  close(item.flight.vy, 0)
  advance(game, 0.75)
  assert.equal(game.count, 0)
  assert.ok(game.mess.some((hit) => hit.name === item.name))
})
test('a flick throws the item at the speed of the finger', () => {
  const game = playing()
  const item = catchOne(freezeAfter(game), true)
  game.move({ x: 0, y: 600 }, 7, 10)
  advance(game, 0.15)
  // Slow at first, then 900 to the right and 600 up per second.
  game.move({ x: 5, y: 600 }, 7, 10.2)
  for (let i = 1; i <= 5; i++)
    game.move({ x: 5 + 9 * i, y: 600 + 6 * i }, 7, 10.2 + i / 100)
  game.release(7, { x: 50, y: 630 }, 10.255)
  assert.ok(item.flight.vx > 750 && item.flight.vx < 950)
  close(item.flight.vy / item.flight.vx, 2 / 3, 1e-3)
  const { x, y } = item
  game.update(0.05)
  close(item.x, x + 0.05 * item.flight.vx)
  assert.ok(item.y > y)
})
test('an item caught at the lips can be pulled away without being eaten', () => {
  const game = freeze(playing())
  const { mouth } = game.field
  const item = game.items[0]
  game.items = [item]
  Object.assign(item, { x: mouth.x + 40, y: mouth.y, size: 1 })
  assert.ok(game.grab(point(item), 1))
  assert.equal(game.move({ x: mouth.x + 55, y: mouth.y + 20 }, 1), undefined)
  assert.equal(game.move({ x: mouth.x + 60, y: mouth.y + 260 }, 1), undefined)
  game.update(1 / 60)
  assert.equal(game.drag.item, item)
  // Bringing it back is a bite, or a blech.
  assert.ok(game.move(point(mouth), 1))
})
test('a stray item falling into the mouth leaves the held one in the hand', () => {
  const game = freeze(playing())
  const { mouth } = game.field
  const held = game.items[0]
  const stray = structuredClone(held)
  Object.assign(stray, { name: 'duck', flung: true })
  Object.assign(stray.flight, { x: mouth.x, y: mouth.y + 20, vx: 0, vy: 0, pop: false })
  game.items = [held]
  assert.ok(game.grab(point(held), 1))
  game.items.push(stray)
  game.update(1 / 60)
  assert.equal(game.count, 1)
  assert.equal(game.drag.item, held)
})
test('the flick uses only recent movement and has a top speed', () => {
  const at = (time, x) => ({ time, x, y: 0 })
  assert.equal(flickVelocity([at(0, 0), at(0.05, 200)], 0.3).speed, 0)
  assert.equal(flickVelocity([at(0, 0)], 0).speed, 0)
  close(flickVelocity([at(0, 0), at(0.05, 50)], 0.05).vx, 1000)
  assert.ok(flickVelocity([at(0, 0), at(0.01, 900)], 0.01).speed <= 2400)
})
test('any item that flies into the mouth is eaten or spat out', () => {
  for (const [name, good] of [
    ['duck', true],
    ['banana', false],
  ]) {
    for (const flung of [true, false]) {
      const game = freeze(playing())
      const { mouth } = game.field
      const item = game.items[0]
      game.items = [item]
      Object.assign(item, {
        name,
        flung,
        born: game.time,
        x: mouth.x + 170,
        y: mouth.y + 10,
        flight: { ...item.flight, x: mouth.x + 170, y: mouth.y + 10 },
      })
      // Fast enough to pass the whole mouth between two frames.
      Object.assign(item.flight, { vx: -8000, vy: 0, g: 100, pop: false })
      for (let i = 0; i < 4 && !game.reaction; i++) game.update(1 / 30)
      assert.equal(game.reaction?.good, good)
      assert.equal(game.count, good ? 1 : 0)
      assert.equal(game.items.includes(item), !good)
      advance(game, 0.2)
      assert.equal(game.count, good ? 1 : 0)
    }
  }
})

test('taps, other fingers, cancelled touches and resizes never trigger a near drop', () => {
  for (const operation of ['tap', 'cancel', 'resize']) {
    const game = playing()
    const item = catchOne(freezeAfter(game), true)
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

test('every second snack clears each stage, and only home forgives every eighth', () => {
  for (const [w, h] of devices) {
    for (let stage = 0; stage < stages.length; stage++) {
      for (const frequency of [2, 8]) {
        const game = new Game((w * 800) / h, rng(w + stage))
        game.startLevel(stage)
        const seen = new Set(),
          targets = []
        let snacks = 0
        for (let f = 0; f < 180 * 60 && game.state === 'playing'; f++) {
          for (const item of game.items) {
            if (seen.has(item)) continue
            seen.add(item)
            if (
              stages[stage].snacks.includes(item.name) &&
              ++snacks % frequency === 0
            )
              targets.push(item)
          }
          const [target] = targets
          if (target && !game.items.includes(target)) targets.shift()
          else if (target && !game.drag && game.time - target.born >= 0.45)
            game.grab(point(target), 7)
          if (game.drag && game.time - game.drag.time >= 0.35) {
            game.release(7, point(game.field.mouth))
            targets.shift()
          }
          game.update(1 / 60)
        }
        assert.equal(game.state, frequency === 2 || !stage ? 'cleared' : 'asleep')
      }
    }
  }
})

test('the home has no indefinite safe opening and holding an item does not pause hunger', () => {
  for (const hold of [true, false]) {
    const game = playing(1)
    game.swallows = () => false
    if (hold) catchOne(game, true)
    while (game.time < 90 && game.state === 'playing') game.update(0.02)
    assert.equal(game.state, 'asleep')
    assert.ok(game.sleptAt > 50 && game.sleptAt < 70)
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

test('only a missed alien snack costs extra energy, and never at home', () => {
  for (const [level, name] of [
    [0, 'phone'],
    [1, 'pillow'],
    [1, 'banana'],
  ]) {
    const game = playing(9)
    game.startLevel(level)
    while (!game.items.length) game.update(1 / 60)
    freeze(game)
    const snack = game.items[0]
    game.items = [snack]
    snack.name = name
    const duration = fly({ size: 1 }, snack.flight, 0, game.field.radius)
    const before = game.energy
    const dt = snack.born + duration - game.time + 0.05
    advance(game, dt)
    assert.equal(game.items.length, 0)
    assert.equal(game.breaks, 1)
    close(
      before - game.energy,
      dt / game.hunger.seconds + (name === 'banana' ? 0 : stages[level].hunger.miss),
    )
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
  game.swallows = () => false
  freeze(game)
  advance(game, game.hunger.boost - 0.1)
  close(game.energy, energy)
  close(game.bonus, 0.1)
  game.items = []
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
  freeze(game)
  const duration = fly({ size: 1 }, first.flight, 0, game.field.radius)
  game.swallows = () => false
  game.items = ['spoon', 'banana', 'key'].map((name) => ({
    ...structuredClone(first),
    name,
  }))
  const hits = []
  const report = (name) => hits.push(name)
  game.update(first.born + duration - game.time - 0.001, report)
  assert.deepEqual(hits, [])
  game.update(0.002, report)
  assert.deepEqual(hits.sort(), ['banana', 'key', 'spoon'])
  game.update(BREAK_TIME, report)
  assert.equal(hits.length, 3)
})

test('a metal item makes no floor sound when caught or eaten', () => {
  for (const action of ['catch', 'eat']) {
    const game = freeze(playing(9))
    const first = game.items[0]
    game.items = [first]
    first.name = 'spoon'
    assert.ok(game.grab(point(first), 1))
    if (action === 'eat') assert.equal(game.move(game.field.mouth, 1), 'chew')
    const hits = []
    const report = (name) => hits.push(name)
    game.update(2, report)
    assert.deepEqual(hits, [])
    if (action === 'catch') {
      game.cancelDrag(1)
      game.update(1.2, report)
      assert.deepEqual(hits, ['spoon'])
    }
  }
})
