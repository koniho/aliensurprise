// World space is 800 units tall, with +Y pointing up.
export const FLOOR = 55
export const BREAK_TIME = 0.62
export const SNAP_TIME = 0.12
export const POP_TIME = 0.14
export const GRAVITY = 1450
const MAX_THROW = 2400
// Seconds in the air for each stage. The first is slow enough for a
// five-year-old to follow.
const AIR_TIME = [2.7, 2.1, 1.6]

export function layout(width) {
  const wide = width >= 980
  const radius = wide ? 92 : Math.min(74, width * 0.18)
  const hero = Math.min(0.81, width / 600)
  const field = { width, wide, radius, hero, mouth: {} }
  field.mouth.radius = Math.max(62, 84 * hero)
  return place(field, 0, 0)
}

// The alien leaps around the stage, and its mouth goes with it.
export function place(field, x, hop) {
  const { hero, mouth } = field
  field.heroX = x
  field.hop = hop
  field.heroY = FLOOR + 198 * hero + hop
  mouth.x = x
  mouth.y = field.heroY - 43 * hero
  return field
}

// Solve an arc with the requested apex, landing point and flight time.
function arc(x, y, endX, endY, peak, duration) {
  const rise = peak - y
  const g = 2 * ((Math.sqrt(rise) + Math.sqrt(peak - endY)) / duration) ** 2
  return { x, y, vx: (endX - x) / duration, vy: Math.sqrt(2 * g * rise), g }
}

function tumble(random) {
  return {
    angle: (random() - 0.5) * 1.1,
    omega: (random() < 0.5 ? -1 : 1) * (0.48 + random() * 1.06),
    wobble: random() * Math.PI * 2,
  }
}

// Items burst out of the container that was just hit and land on either
// side, clear of the alien in the middle.
export function burst(field, from, side, level = 0, random = Math.random) {
  const { width, radius } = field
  const room = Math.max(0, width / 2 - radius - 4)
  const endX = side * room * (0.99 - 0.35 * random() * Math.min(1, width / 900))
  const peak = Math.min(
    800 - radius,
    Math.max(560 + random() * 90, from.y + 70),
  )
  const duration = AIR_TIME[level] * (0.94 + random() * 0.12)
  return {
    ...arc(from.x, from.y, endX, FLOOR + radius, peak, duration),
    ...tumble(random),
    pop: true,
  }
}

// Speed of the finger over its last few samples. A pause before letting go
// leaves no recent movement, so the item simply drops.
export function flickVelocity(samples, now) {
  const recent = samples.filter(({ time }) => now - time <= 0.09)
  if (recent.length < 2) return { vx: 0, vy: 0, speed: 0 }
  const a = recent[0],
    b = recent[recent.length - 1]
  const dt = Math.max(0.012, now - a.time)
  let vx = (b.x - a.x) / dt,
    vy = (b.y - a.y) / dt
  const speed = Math.hypot(vx, vy)
  const limit = Math.min(1, MAX_THROW / (speed || 1))
  return { vx: vx * limit, vy: vy * limit, speed: speed * limit }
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
  const height = flight.y - FLOOR - radius * (flight.pop ? 1 : item.size)
  const { vy, g } = flight
  // A low box can throw things up from below their landing height.
  const rise = vy * vy + 2 * g * height
  const duration = rise < 0 ? 0 : Math.max(0, (vy + Math.sqrt(rise)) / g)
  const t = Math.min(time, duration)
  item.x = flight.x + t * flight.vx
  item.y = flight.y + t * (vy - (g * t) / 2)
  if (flight.pop) {
    const u = Math.min(1, t / POP_TIME)
    item.size = 0.4 + 0.6 * u * (2 - u)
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
export function crossesMouth(from, to, { mouth }, radius = mouth.radius) {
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
    radius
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
