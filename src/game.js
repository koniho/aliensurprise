import {
  BREAK_TIME,
  FLOOR,
  SNAP_TIME,
  crossesMouth,
  fly,
  fitHomeThrow,
  homeThrow,
  launch,
  layout,
  nearMouth,
  nearest,
} from './motion.js'

import { START_X, WALK_SPEED } from './route.js'
import { householdSizes } from './catalog.js'

export const GOAL = 3
// Each setting has a base time to empty the meter. A miss and a bite
// change the meter by fractions of its capacity. The boost is in seconds.
export const stages = [
  {
    title: 'Island home',
    label: 'Home',
    goal: 9,
    hunger: { seconds: 22, miss: 0.1, bite: 0.15, boost: 8 },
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
    hunger: { seconds: 12, miss: 0.18, bite: 0.2, boost: 2 },
    snacks: ['steamer', 'plate', 'pillow', 'cable', 'soap'],
    humans: ['chicken', 'banana', 'water', 'broccoli'],
  },
  {
    title: 'Spaceship',
    label: 'Ship',
    hunger: { seconds: 10, miss: 0.18, bite: 0.2, boost: 2 },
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
    this.field = layout(this.field.width)
    this.travel = START_X
    this.openings = []
    this.state = 'title'
    this.level = this.count = this.bonus = 0
    this.sleptAt = null
    this.energy = 1
    this.drag = this.reaction = null
    this.items = []
    this.impacts = []
    this.breaks = 0
  }

  get hunger() {
    return stages[this.level].hunger
  }

  get goal() {
    return stages[this.level].goal ?? GOAL
  }

  startLevel(level = 0) {
    if (!level) this.reset()
    this.state = 'playing'
    this.level = level
    this.field = layout(this.field.width, level)
    this.travel = START_X
    this.openings = []
    this.thrown = 0
    this.lastBay = null
    this.pantry = []
    this.count = this.bonus = 0
    this.sleptAt = null
    this.energy = 1
    this.drag = this.reaction = null
    this.items = []
    this.impacts = []
    this.bag = []
    this.side = this.random() < 0.5 ? -1 : 1
    this.nextThrow = this.time
    this.toss()
  }

  // Draw without replacement so misses get fresh objects, and no object
  // has two simultaneous poses while being held, chewed or broken.
  toss() {
    const stage = stages[this.level]
    const menu = [...stage.snacks, ...stage.humans]
    const busy = (name) =>
      this.items.some((item) => item.name === name) ||
      this.impacts.some((hit) => hit.name === name) ||
      this.reaction?.name === name
    if (!this.bag.length) {
      if (this.level === 0) {
        // Keep the original five-to-four mix. Rotate through the full
        // household collection before restocking the island home.
        if (!this.pantry.length) this.pantry = [...stage.snacks]
        this.bag = [...stage.humans]
        for (let i = 0; i < 5; i++) {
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
    if (!choices.length) {
      this.nextThrow = this.time + 0.1
      return
    }
    const name = choices[Math.floor(this.random() * choices.length)]
    this.bag = this.bag.filter((n) => n !== name)
    this.thrown++
    const flight =
      this.level === 0
        ? homeThrow(
            this.field,
            this.travel,
            this.side,
            this.thrown % 4 === 0,
            this.lastBay,
            this.random,
          )
        : launch(this.field, this.level, this.side, this.random)
    if (flight.source) {
      this.lastBay = flight.source.index
      flight.source.time = this.time
      this.openings.push(flight.source)
    }
    const item = { name, size: 1, born: this.time, flight }
    fly(item, flight, 0, this.field.radius)
    this.items.push(item)
    this.lastThrow = this.time
    this.side = -this.side
    this.nextThrow =
      this.time + (1.01 - 0.13 * this.level) * (0.91 + this.random() * 0.18)
  }

  resize(width) {
    if (this.drag) this.cancelDrag(this.drag.id)
    const ratio = width / this.field.width
    this.field = layout(width, this.level)
    for (const item of this.items) {
      if (item.flight.source) {
        const age = this.time - item.born
        fitHomeThrow(item.flight, this.field, this.travel - age * WALK_SPEED)
        fly(item, item.flight, age, this.field.radius)
        continue
      }
      item.flight.x *= ratio
      item.flight.vx *= ratio
      item.flight.ax *= ratio
      item.x *= ratio
    }
    for (const hit of this.impacts) hit.x *= ratio
  }

  grab(point, id) {
    if (this.drag || this.state !== 'playing') return false
    const item = nearest(this.items, point, this.field)
    if (!item) return false
    this.drag = {
      id,
      item,
      point,
      start: point,
      moved: false,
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

  move(point, id) {
    const drag = this.drag
    if (!drag || drag.id !== id) return
    drag.moved ||=
      Math.hypot(point.x - drag.start.x, point.y - drag.start.y) > 7
    if (drag.moved && crossesMouth(drag.point, point, this.field))
      return this.feed(drag.item)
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

  release(id, point) {
    const drag = this.drag
    if (!drag || drag.id !== id) return
    // The last pointer event can be the only one to reach the mouth.
    if (point) {
      const result = this.move(point, id)
      if (result) return result
    }
    if (drag.moved && nearMouth(drag, this.field))
      return this.feed(drag.item, true)
    this.cancelDrag(id)
  }

  cancelDrag(id) {
    if (!this.drag || this.drag.id !== id) return
    const { item, side } = this.drag
    this.drag = null
    item.born = this.time
    item.size = 1
    item.flight = {
      x: item.x,
      y: item.y,
      vx: 0,
      ax: 0,
      vy: 0,
      g: 1450,
      angle: item.angle,
      turn: item.turn,
      pitch: item.pitch,
      omega: side * 1.8,
      wobble: 0,
    }
  }

  feed(item, assisted = false) {
    this.drag = null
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
      if (this.count === this.goal) this.state = 'cleared'
      else
        this.nextThrow = Math.min(
          this.nextThrow,
          Math.max(this.lastThrow + 0.69, this.time + 0.16),
        )
    } else {
      item.rejected = true
      item.size = 0.73
      item.born = this.reaction.time
      item.flight = {
        x: this.field.mouth.x,
        y: this.field.mouth.y,
        vx: Math.min(480, this.field.width * 0.66),
        ax: 0,
        vy: 200,
        g: 1760,
        angle: 0,
        omega: 8,
        wobble: 0,
      }
      fly(item, item.flight, 0, this.field.radius)
    }
    return good ? 'chew' : 'reject'
  }

  update(dt, onImpact) {
    this.time += dt
    if (this.impacts.length)
      this.impacts = this.impacts.filter(
        (hit) => this.time - hit.time < BREAK_TIME,
      )
    if (this.state !== 'playing' && this.state !== 'cleared') return
    if (this.level === 0) {
      this.travel += WALK_SPEED * dt
      this.openings = this.openings.filter((o) => this.time - o.time < 0.9)
    }
    // Charge a missed snack only when it actually becomes uncatchable.
    // Human foods, drops that get caught again and protected misses are free.
    let missed = 0
    const protectedUntil = this.time - dt + this.bonus
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i]
      if (item === this.drag?.item) {
        this.hold()
        continue
      }
      const age = this.time - item.born
      if (age < 0) continue // waiting for the spit-out animation
      const duration = fly(item, item.flight, age, this.field.radius)
      const exit = item.flight.exit
      if (exit && !exit.opened && duration - age <= 0.44) {
        exit.time = item.born + duration - 0.44
        this.openings.push(exit)
        exit.opened = true
      }
      if (age >= duration) {
        // Remove from picking immediately. The impact animation is visual only.
        this.items.splice(i, 1)
        if (
          (!this.bonus || item.born + duration > protectedUntil) &&
          stages[this.level].snacks.includes(item.name)
        )
          missed++
        if (exit) continue
        this.breaks++
        // Report each landing even when several objects hit in the same frame.
        onImpact?.(item.name)
        if (age - duration < BREAK_TIME)
          this.impacts.push({ ...item, time: item.born + duration })
      }
    }
    if (this.reaction && this.time - this.reaction.time > 0.52) {
      this.reaction = null
      if (this.state === 'cleared') {
        if (this.level === stages.length - 1) this.state = 'won'
        else this.startLevel(this.level + 1)
        return
      }
    }
    if (this.state !== 'playing') return
    // A steady drain plus the actual misses makes the level depend on
    // catching roughly half of the snacks, even with uneven spawn spacing.
    const drain = Math.max(0, dt - this.bonus) / this.hunger.seconds
    this.bonus = Math.max(0, this.bonus - dt)
    this.energy = Math.max(0, this.energy - drain - missed * this.hunger.miss)
    if (!this.energy) {
      this.drag = this.reaction = null
      this.state = 'asleep'
      this.sleptAt = this.time
      this.items = []
      return
    }
    if (this.time >= this.nextThrow) {
      // Leave the opening clear for an object disappearing into the house.
      const returning = this.items.some((item) => {
        if (!item.flight.exit || item === this.drag?.item) return false
        const left = item.born + item.flight.duration - this.time
        return left > 0.08 && left < 0.72
      })
      if (!returning) this.toss()
    }
  }
}
