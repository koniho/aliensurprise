import {
  BREAK_TIME,
  FLOOR,
  GRAVITY,
  SNAP_TIME,
  burst,
  crossesMouth,
  flickVelocity,
  fly,
  layout,
  nearMouth,
  nearest,
  place,
} from './motion.js'

import { START_X, project, routes, stop } from './route.js'
import { householdSizes } from './catalog.js'

// After the last bite, sprint back through the wreckage.
export const CHEW_TIME = 0.52
export const CLEAR_TIME = 3
const TOUR = 2600
const MESS_LIMIT = 260
const { min, max, sin, PI } = Math
const smooth = (t) => {
  t = min(1, max(0, t))
  return t * t * (3 - 2 * t)
}
export const GOAL = 3
// Each setting has a base time to empty the meter. A miss and a bite
// change the meter by fractions of its capacity. The boost is in seconds.
// Each setting also limits how many items fly at once on narrow and wide
// screens, spaces them by `gap` seconds, and widens the mouth
// for flicks.
// Home is for the youngest players: misses are free and the meter is slow.
export const stages = [
  {
    title: 'Island home',
    label: 'Home',
    goal: 9,
    hunger: { seconds: 60, miss: 0, bite: 0.35, boost: 5 },
    crowd: [4, 4],
    gap: 0.25,
    catch: 1.5,
    snacks: [
      'phone',
      'spoon',
      'hanger',
      'pillow',
      'lamp',
      ...Object.keys(householdSizes),
    ],
    humans: ['banana', 'broccoli', 'milk', 'chicken'],
  },
  {
    title: 'Beach resort',
    label: 'Resort',
    hunger: { seconds: 18, miss: 0.05, bite: 0.25, boost: 2 },
    crowd: [4, 6],
    gap: 0.25,
    catch: 1.3,
    snacks: ['steamer', 'plate', 'pillow', 'cable', 'soap'],
    humans: ['chicken', 'banana', 'water', 'broccoli'],
  },
  {
    title: 'Spaceship',
    label: 'Ship',
    hunger: { seconds: 12, miss: 0.07, bite: 0.2, boost: 2 },
    crowd: [4, 6],
    gap: 0.4,
    catch: 1.1,
    snacks: ['bulb', 'hanger', 'steamer', 'oil', 'cleaner'],
    humans: ['milk', 'broccoli', 'chicken', 'water'],
  },
]

export class Game {
  constructor(width, random = Math.random) {
    this.field = layout(width)
    this.random = random
    this.time = 0
    this.reset()
  }

  reset() {
    this.state = 'title'
    this.level = 0
    this.begin()
  }

  begin() {
    this.field = layout(this.field.width)
    this.travel = START_X
    this.stride = 0
    this.facing = 1
    this.count = this.bonus = 0
    this.sleptAt = this.clearedAt = null
    this.energy = 1
    this.drag = this.reaction = null
    this.items = []
    this.impacts = []
    this.breaks = 0
    this.thrown = 0
    this.lastThrow = -Infinity
    this.bag = []
    this.pantry = []
    // Everything that breaks stays broken until the stage starts again.
    this.mess = []
    this.damage = {}
    this.blow = this.target = null
    this.tourFrom = START_X
  }

  get hunger() {
    return stages[this.level].hunger
  }

  get goal() {
    return stages[this.level].goal ?? GOAL
  }

  get smashed() {
    return Object.keys(this.damage).length
  }

  startLevel(level = 0) {
    this.state = 'playing'
    this.level = level
    this.begin()
    this.side = this.random() < 0.5 ? -1 : 1
    this.leap = { time: this.time, x: this.travel, hop: 0 }
    let n = 0
    while (!this.aim(n)) n++
  }

  // Pick the moment the container scrolls into arm's reach. Uneven offsets
  // group the blows into quick one-two punches between longer leaps.
  aim(n, late = false) {
    const { width, hero } = this.field
    const { speed } = routes[this.level]
    const target = stop(this.level, n)
    const { zoom } = project(target.container, 0, 0)
    const reach =
      min(90, width * 0.14) +
      (n % 2 ? -1 : 1) * min(30, width * 0.08) +
      min(70, width * 0.08) * sin(n * 0.7)
    const wait = (target.worldX - reach / zoom - this.travel) / speed
    if (wait < 0.2 && !late) return false
    target.at = this.time + max(0.12, wait)
    const camera = this.travel + speed * (target.at - this.time)
    const point = project(target.container, target.worldX, camera)
    const limit = max(0, width / 2 - 125 * hero)
    target.x = camera + max(-limit, min(limit, point.x - 105 * hero))
    target.hop = max(0, min(110, (point.y - 330) * 0.75))
    this.target = target
    return true
  }

  screen({ container, worldX }) {
    return project(container, worldX, this.travel)
  }

  // Hang for a beat at the last target, then pounce on the next one.
  rampage(dt) {
    const { speed } = routes[this.level]
    const before = this.travel + this.field.heroX
    this.travel += speed * dt
    const { leap, target } = this
    const span = target.at - leap.time
    // Slower stages wait longer between blows. The leap itself stays quick.
    const hold = max(min(0.07, span * 0.25), span - 0.45)
    const u = smooth((this.time - leap.time - hold) / (span - hold))
    const x = leap.x + (target.x - leap.x) * u
    const hop =
      leap.hop + (target.hop - leap.hop) * u + 34 * sin(PI * u) * min(1, span * 2)
    // The room keeps scrolling while the alien waits. Walk along with it
    // instead of drifting out of view.
    const limit = max(0, this.field.width / 2 - 125 * this.field.hero)
    const heroX = max(-limit, min(limit, x - this.travel))
    place(this.field, heroX, hop)
    this.run(heroX + this.travel - before, dt)
  }

  run(distance, dt) {
    const steps = (PI * Math.abs(distance)) / (64 * this.field.hero)
    this.stride += min(steps, 42 * dt)
  }

  smash(onSmash) {
    const { target } = this
    const { container, n } = target
    const hits = (this.damage[container.id]?.hits ?? 0) + 1
    this.damage[container.id] = { hits, time: this.time, worldX: target.worldX }
    this.blow = { ...target, time: this.time, hits }
    this.leap = { time: this.time, x: target.x, hop: target.hop }
    // Keep a readable number of things in the air. Big furniture holds more.
    const { crowd, gap } = stages[this.level]
    const limit = crowd[this.field.width < 600 ? 0 : 1]
    const loose = () =>
      this.items.filter((i) => !i.rejected && i !== this.drag?.item).length
    const from = this.screen(target)
    if (this.time - this.lastThrow > gap && loose() < limit) {
      this.toss(from)
      if (!container.prop && loose() < limit - 1) this.toss(from)
    }
    onSmash?.(container, hits)
    this.aim(n + 1, true)
  }

  // Draw without replacement so misses get fresh objects, and no object
  // has two simultaneous poses while being held, chewed or broken.
  toss(from) {
    const stage = stages[this.level]
    const menu = [...stage.snacks, ...stage.humans]
    const busy = (name) =>
      this.items.some((item) => item.name === name) ||
      this.impacts.some((hit) => hit.name === name) ||
      this.reaction?.name === name
    if (!this.bag.length) {
      if (this.level === 0) {
        // Two alien snacks to each human food keeps the bites coming at the
        // calmer pace. Rotate through the full household collection
        // before restocking the island home.
        this.bag = [...stage.humans]
        for (let i = 0; i < 8; i++) {
          if (!this.pantry.length)
            this.pantry = stage.snacks.filter((n) => !this.bag.includes(n))
          const index = Math.floor(this.random() * this.pantry.length)
          this.bag.push(...this.pantry.splice(index, 1))
        }
      } else this.bag = menu
    }
    const choices = this.bag.filter((name) => !busy(name))
    if (!choices.length) {
      // The last item in a bag may still be in the player's hand.
      choices.push(...menu.filter((name) => !busy(name)))
    }
    if (!choices.length) return
    const name = choices[Math.floor(this.random() * choices.length)]
    this.bag = this.bag.filter((n) => n !== name)
    this.thrown++
    const flight = burst(this.field, from, this.side, this.level, this.random)
    const item = { name, size: 1, born: this.time, flight }
    fly(item, flight, 0, this.field.radius)
    this.items.push(item)
    this.lastThrow = this.time
    this.side = -this.side
  }

  resize(width) {
    if (this.drag) this.cancelDrag(this.drag.id)
    const ratio = width / this.field.width
    const { heroX, hop } = this.field
    this.field = place(layout(width), heroX * ratio, hop)
    for (const item of this.items) {
      item.flight.x *= ratio
      item.flight.vx *= ratio
      item.x *= ratio
    }
    if (this.state === 'playing') {
      this.leap = { time: this.time, x: this.travel + heroX * ratio, hop }
      this.aim(this.target.n, true)
    }
  }

  atMouth({ x, y }) {
    const { mouth } = this.field
    return Math.hypot(x - mouth.x, y - mouth.y) < mouth.radius
  }

  // Input times are in seconds and only need to be consistent within a drag.
  grab(point, id, time = this.time) {
    if (this.drag || this.state !== 'playing') return false
    const item = nearest(this.items, point, this.field)
    if (!item) return false
    this.drag = {
      id,
      item,
      point,
      start: point,
      moved: false,
      // Something caught right at the lips can still be pulled away.
      armed: !this.atMouth(point),
      samples: [{ ...point, time }],
      time: this.time,
      side: item.x < this.field.heroX ? -1 : 1,
      offsetX: item.x - point.x,
      offsetY: item.y - point.y,
      // Unwind along the shortest arc, even after a full somersault.
      angle: Math.atan2(Math.sin(item.angle), Math.cos(item.angle)),
      turn: item.turn,
      pitch: item.pitch,
    }
    return true
  }

  move(point, id, time = this.time) {
    const drag = this.drag
    if (!drag || drag.id !== id) return
    drag.moved ||=
      Math.hypot(point.x - drag.start.x, point.y - drag.start.y) > 7
    if (drag.moved && drag.armed && crossesMouth(drag.point, point, this.field))
      return this.feed(drag.item)
    drag.armed ||= !this.atMouth(point)
    drag.samples.push({ ...point, time })
    if (drag.samples.length > 24) drag.samples.shift()
    drag.point = point
    this.hold()
  }

  hold() {
    const { point, offsetX, offsetY, time, item, angle, turn, pitch } =
      this.drag
    const t = Math.min(1, (this.time - time) / 0.09)
    const lift = t * t * (3 - 2 * t)
    const r = this.field.radius
    item.size = 1 + 0.08 * lift
    item.x = Math.max(
      -this.field.width / 2,
      Math.min(this.field.width / 2, point.x + offsetX * (1 - lift)),
    )
    item.y = Math.max(
      FLOOR + r * item.size,
      Math.min(800, point.y + offsetY * (1 - lift) + 12 * lift),
    )
    item.angle = angle * (1 - lift)
    item.turn = turn * (1 - lift)
    item.pitch = pitch * (1 - lift)
  }

  release(id, point, time = this.time) {
    const drag = this.drag
    if (!drag || drag.id !== id) return
    // The last pointer event can be the only one to reach the mouth. An up
    // event in the same place adds no movement, so it is not a sample.
    if (point && (point.x !== drag.point.x || point.y !== drag.point.y)) {
      const result = this.move(point, id, time)
      if (result) return result
    }
    const { vx, vy, speed } = flickVelocity(drag.samples, time)
    // A gentle release at the lips glides in. A flick always flies.
    if (drag.moved && speed < 320 && nearMouth(drag, this.field))
      return this.feed(drag.item, true)
    this.cancelDrag(id, vx, vy)
  }

  cancelDrag(id, vx = 0, vy = 0) {
    if (!this.drag || this.drag.id !== id) return
    const { item, side } = this.drag
    this.drag = null
    item.born = this.time
    item.size = 1
    item.flung = Math.hypot(vx, vy) > 0
    item.flight = {
      x: item.x,
      y: item.y,
      vx,
      vy,
      g: GRAVITY,
      angle: item.angle,
      turn: item.turn,
      pitch: item.pitch,
      // Faster throws spin harder, rolling in the direction of travel.
      omega: vx ? -Math.sign(vx) * (1.8 + Math.abs(vx) / 170) : side * 1.8,
      wobble: 0,
    }
  }

  feed(item, assisted = false) {
    // Something else can fall in while an item is still in the hand.
    if (this.drag?.item === item) this.drag = null
    const good = stages[this.level].snacks.includes(item.name)
    // Reserve the bite now, then play the reaction when the item arrives.
    this.reaction = {
      time: this.time + (assisted ? SNAP_TIME : 0),
      good,
      name: item.name,
      from: assisted ? { ...item } : null,
    }
    if (good) {
      this.items = this.items.filter((other) => other !== item)
      this.count++
      this.energy = Math.min(1, this.energy + this.hunger.bite)
      if (this.count === 2) this.bonus = this.hunger.boost
      if (this.count === this.goal) {
        this.state = 'cleared'
        this.clearedAt = this.time
      }
    } else {
      item.rejected = true
      item.size = 0.73
      item.born = this.reaction.time
      item.flight = {
        x: this.field.mouth.x,
        y: this.field.mouth.y,
        vx: (this.side || 1) * Math.min(480, this.field.width * 0.66),
        vy: 420,
        g: 1760,
        angle: 0,
        omega: 8,
        wobble: 0,
      }
      fly(item, item.flight, 0, this.field.radius)
    }
    return good ? 'chew' : 'reject'
  }

  update(dt, onImpact, onSmash) {
    this.time += dt
    const mouth = { ...this.field.mouth }
    if (this.state === 'playing') {
      this.rampage(dt)
      while (this.time >= this.target.at) this.smash(onSmash)
    } else if (this.state === 'cleared') this.tour(dt)
    // Broken things belong to the floor, which scrolls under the camera.
    for (const hit of this.impacts) hit.x = hit.worldX - this.travel
    if (this.impacts.length)
      this.impacts = this.impacts.filter(
        (hit) => this.time - hit.time < BREAK_TIME,
      )
    if (this.state !== 'playing' && this.state !== 'cleared') return
    // Charge a missed snack only when it actually becomes uncatchable.
    // Human foods, drops that get caught again and protected misses are free.
    let missed = 0
    const protectedUntil = this.time - dt + this.bonus
    for (const item of [...this.items]) {
      if (item === this.drag?.item) {
        this.hold()
        // The alien can also lunge mouth first into an item in the hand.
        if (this.drag.moved && this.drag.armed && this.swallows(item, item, mouth))
          this.feed(item, true)
        continue
      }
      const age = this.time - item.born
      if (age < 0) continue // waiting for the spit-out animation
      const from = { x: item.x, y: item.y }
      const duration = fly(item, item.flight, age, this.field.radius)
      // Give the player a chance at things that have only just popped out.
      const fresh = item.flight.pop && age < 0.35
      if (!fresh && this.swallows(item, from, mouth)) {
        this.feed(item, true)
        continue
      }
      if (age >= duration) {
        // Remove from picking immediately. The impact animation is visual only.
        this.items = this.items.filter((other) => other !== item)
        if (
          (!this.bonus || item.born + duration > protectedUntil) &&
          stages[this.level].snacks.includes(item.name)
        )
          missed++
        this.breaks++
        // Report each landing even when several objects hit in the same frame.
        onImpact?.(item.name)
        const time = item.born + duration
        const worldX = item.x + this.travel
        if (age - duration < BREAK_TIME)
          this.impacts.push({ ...item, time, worldX })
        this.mess.push({ name: item.name, time, x: worldX, size: item.size })
        if (this.mess.length > MESS_LIMIT) this.mess.shift()
      }
    }
    if (this.reaction && this.time - this.reaction.time > CHEW_TIME)
      this.reaction = null
    if (this.state === 'cleared') {
      if (this.time - this.clearedAt <= CLEAR_TIME) return
      if (this.level === stages.length - 1) this.state = 'won'
      else this.startLevel(this.level + 1)
      return
    }
    // A steady drain plus the actual misses makes the level depend on
    // feeding a steady share of the snacks, even with uneven spawn spacing.
    const drain = Math.max(0, dt - this.bonus) / this.hunger.seconds
    this.bonus = Math.max(0, this.bonus - dt)
    this.energy = Math.max(0, this.energy - drain - missed * this.hunger.miss)
    if (!this.energy) {
      this.drag = this.reaction = null
      this.state = 'asleep'
      this.sleptAt = this.time
      this.items = []
      place(this.field, this.field.heroX, 0)
    }
  }

  // Compare positions relative to the mouth, since both are moving. A thrown
  // item only has to touch the lips. One that nobody aimed has to go right in.
  swallows(item, from, mouth) {
    if (this.state !== 'playing' || item.rejected) return false
    const now = this.field.mouth
    const start = { x: from.x + now.x - mouth.x, y: from.y + now.y - mouth.y }
    const aimed = item.flung || item === this.drag?.item
    return crossesMouth(
      start,
      item,
      this.field,
      now.radius *
        (item.flung ? stages[this.level].catch : aimed ? 0.8 : 0.4),
    )
  }

  tour(dt) {
    const before = this.travel + this.field.heroX
    const age = this.time - this.clearedAt - CHEW_TIME
    if (age < 0) {
      this.tourFrom = this.travel
      place(this.field, this.field.heroX, this.field.hop * Math.exp(-14 * dt))
      return
    }
    this.facing = -1
    const distance = min(TOUR, max(700, this.tourFrom - START_X))
    this.travel =
      this.tourFrom - distance * smooth(age / (CLEAR_TIME - CHEW_TIME))
    const settle = Math.exp(-6 * dt)
    place(this.field, this.field.heroX * settle, 16 * Math.abs(sin(age * 11)))
    this.run(this.travel + this.field.heroX - before, dt)
  }
}
