import { chooseOpening, POP_TIME, WALK_SPEED } from './route.js'

// World space is 800 units tall, with +Y pointing up.
export const FLOOR = 55
export const BREAK_TIME = 0.62
export const SNAP_TIME = 0.12
export function layout(width, level = 0) {
  const wide = width >= 980
  const radius = wide ? 100 : Math.min(78, width * 0.19)
  const hero = Math.min(0.81, width / 530)
  const heroX =
    level === 0
      ? -Math.min(width * 0.185, Math.max(0, (width - 474 * hero) / 2 - 6), 350)
      : 0
  const heroY = FLOOR + 198 * hero
  const mouth = {
    x: heroX,
    y: heroY - 43 * hero,
    radius: Math.max(62, 84 * hero),
  }
  return { width, wide, radius, hero, heroX, heroY, mouth }
}

// Solve an arc with the requested apex, landing point and flight time.
function arc(x, y, endX, endY, peak, duration, drift) {
  const rise = peak - y
  const g = 2 * ((Math.sqrt(rise) + Math.sqrt(peak - endY)) / duration) ** 2
  const speed = (endX - x) / duration
  return {
    x,
    y,
    vx: speed * (1 + drift),
    ax: (-2 * speed * drift) / duration,
    vy: Math.sqrt(2 * g * rise),
    g,
  }
}

function tumble(random) {
  return {
    angle: (random() - 0.5) * 1.1,
    omega: (random() < 0.5 ? -1 : 1) * (0.48 + random() * 1.06),
    wobble: random() * Math.PI * 2,
  }
}

function landing({ width, radius }, side, variation) {
  const room = Math.max(0, width / 2 - radius - 6)
  const spread = Math.max(0, Math.min(1, (width - 420) / 460))
  return {
    endX:
      -side *
      room *
      (0.93 - 0.36 * spread + (0.06 + 0.12 * spread) * variation),
    drift: 0.44 - 0.26 * spread,
  }
}

export function launch(field, level, side, random = Math.random) {
  const { width, radius, wide } = field
  const x = side * (width / 2 + radius + 8)
  const { endX, drift } = landing(field, side, random())
  const peak = (wide ? 593 : 611) - random() * 45
  const y = peak - 145 - random() * 122
  const duration = (2.28 - 0.235 * level) * (0.94 + random() * 0.12)
  return {
    ...arc(x, y, endX, FLOOR + radius, peak, duration, drift),
    ...tumble(random),
  }
}

export function homeThrow(
  field,
  travel,
  side,
  returning,
  lastBay,
  random = Math.random,
) {
  const flight = {
    duration: 2.28 * (0.94 + random() * 0.12),
    side,
    lastBay,
    source: {},
    exit: returning ? {} : null,
    offset: 0.75 + 0.16 * random(),
    landing: random(),
    height: random(),
    ...tumble(random),
  }
  fitHomeThrow(flight, field, travel)
  return flight
}

// Keep the spin and elapsed flight time on rotation. Reproject the doors
// and solve the arc again so the new floor or exit lines up precisely.
export function fitHomeThrow(flight, field, startX) {
  const { source, exit, side, lastBay, duration } = flight
  Object.assign(source, chooseOpening(startX, field.width, side, lastBay))
  if (exit)
    Object.assign(
      exit,
      chooseOpening(
        startX + duration * WALK_SPEED,
        field.width,
        side,
        source.index,
        true,
      ),
    )
  const { endX, drift } = landing(
    field,
    Math.sign(source.x) || side,
    flight.landing,
  )
  const peak = (field.wide ? 593 : 611) - flight.height * 28
  flight.lane = side * (field.width / 2 - field.radius) * flight.offset
  Object.assign(
    flight,
    arc(
      source.x,
      source.y,
      exit?.x ?? endX,
      exit?.y ?? FLOOR + field.radius,
      peak,
      duration,
      drift,
    ),
  )
}

const rollRates = {
  pillow: 0.34,
  hanger: 1.62,
  steamer: 0.57,
  sock: 0.65,
  key: 1.75,
  toothbrush: 1.48,
  duck: 0.55,
  ukulele: 1.25,
  toyCar: 0.68,
  sunglasses: 0.8,
}

// The exact contact time is used even when the last frame crosses the floor.
export function fly(item, flight, time, radius) {
  const height = flight.y - FLOOR - radius * item.size
  const { vy, g } = flight
  const duration =
    flight.duration ??
    (height < 0 ? 0 : (vy + Math.sqrt(vy * vy + 2 * g * height)) / g)
  const t = Math.min(time, duration)
  item.x = flight.x + t * (flight.vx + (flight.ax * t) / 2)
  item.y = flight.y + t * (vy - (g * t) / 2)
  if (flight.source) {
    // Opposite sides at mid-flight leave room to pick the next item.
    const phase = t / duration
    const u = 4 * phase * (1 - phase)
    item.x += (flight.lane - item.x) * u
    // Follow the moving opening while crossing from the back wall into play.
    const left = duration - t
    const arriving = t < POP_TIME
    const door = arriving ? flight.source : flight.exit
    item.size = 1
    if (door && (arriving || left < POP_TIME)) {
      const blend = Math.max(
        0,
        Math.min(
          1,
          (arriving ? t - 0.085 : left) /
            (arriving ? POP_TIME - 0.085 : POP_TIME),
        ),
      )
      item.size = blend * blend * (3 - 2 * blend)
      const anchor = door.x + (arriving ? -t : left) * WALK_SPEED * door.zoom
      item.x = anchor + (item.x - anchor) * item.size
      item.y = door.y + (item.y - door.y) * item.size
    }
  }
  // Light things rock in the air. A hanger rolls end over end while a
  // bulky steamer stays more upright. Preserve the throw's spin direction.
  const sway = flight.wobble + 3.7 * t
  const spin = flight.omega * t
  const soft = item.name === 'pillow'
  const roll = rollRates[item.name] ?? 1
  item.angle = flight.angle + roll * spin
  if (soft) item.angle += 0.32 * (Math.sin(sway) - Math.sin(flight.wobble))
  item.turn = (soft ? 0.53 : 0.38) * Math.sin(sway)
  item.pitch =
    (item.name === 'steamer' ? 0.13 : 0.21) * Math.cos(flight.wobble + 4.6 * t)
  if (flight.turn !== undefined && t < 0.12) {
    // A dropped item starts from its pose in the hand.
    const blend = t / 0.12
    item.turn = flight.turn + blend * (item.turn - flight.turn)
    item.pitch = flight.pitch + blend * (item.pitch - flight.pitch)
  }
  return duration
}

export function nearest(items, point, field) {
  let best
  let min = Infinity
  for (const item of items) {
    const radius = field.radius * item.size
    if (
      item.rejected ||
      item.size < 0.35 ||
      Math.abs(item.x) >= field.width / 2 + radius
    )
      continue
    const d = Math.hypot(point.x - item.x, point.y - item.y)
    if (d < min && d <= Math.max(42, radius * 1.13)) {
      best = item
      min = d
    }
  }
  return best
}

// A fast swipe can move all the way through the mouth in one input event.
export function crossesMouth(from, to, field) {
  const { mouth } = field
  const dx = to.x - from.x,
    dy = to.y - from.y
  const t = Math.min(
    1,
    Math.max(
      0,
      ((mouth.x - from.x) * dx + (mouth.y - from.y) * dy) /
        (dx * dx + dy * dy || 1),
    ),
  )
  return (
    Math.hypot(from.x + t * dx - mouth.x, from.y + t * dy - mouth.y) <
    mouth.radius
  )
}

// On release, shift a larger circle up so its bottom stays at the lower lip.
// Accept the finger or the held object, which can sit just above the finger.
export function nearMouth({ point, item }, { mouth }) {
  const r = mouth.radius
  const inside = ({ x, y }) =>
    Math.hypot(x - mouth.x, y - mouth.y - r / 2) <= 1.5 * r
  return point.y >= mouth.y - r && (inside(point) || inside(item))
}
