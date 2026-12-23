// The scenery is viewed through a perspective camera. These same dimensions
// project the furniture openings into the 800-unit playfield.
export const CAMERA_Z = 1120
export const BAY = 360
export const WALK_SPEED = 184
export const START_X = -80
export const POP_TIME = 0.32

// Each bay is a real piece of the house. The y and z coordinates identify
// the center of its opening, before projection.
export const rooms = [
  { kind: 'window', y: 470, z: -516 },
  { kind: 'tv', y: 393, z: -323 },
  { kind: 'wardrobe', y: 435, z: -327 },
  { kind: 'sink', y: 501, z: -516 },
  { kind: 'fridge', y: 439, z: -299 },
  { kind: 'cupboard', y: 526, z: -391 },
  { kind: 'window', y: 470, z: -516 },
  { kind: 'washer', y: 343, z: -300 },
  { kind: 'wardrobe', y: 435, z: -327 },
  { kind: 'bed', y: 470, z: -516 },
  { kind: 'chest', y: 361, z: -362 },
  { kind: 'lanai', y: 417, z: -512 },
]

export function bayAt(index) {
  return rooms[((index % rooms.length) + rooms.length) % rooms.length]
}
export function opening(index, cameraX) {
  const { y, z } = bayAt(index)
  const zoom = CAMERA_Z / (CAMERA_Z - z)
  return {
    index,
    x: (index * BAY - cameraX) * zoom,
    y: 400 + (y - 400) * zoom,
    zoom,
  }
}

// Prefer alternating sides. A portrait phone sometimes has just one
// opening in view, so let that one serve another throw as it scrolls past.
export function chooseOpening(cameraX, width, side, avoid, returning = false) {
  const middle = Math.round(cameraX / BAY)
  const target = side * width * 0.31
  let best,
    score = Infinity
  const range = Math.ceil(width / BAY) + 1
  for (let index = middle - range; index <= middle + range; index++) {
    if (returning && index === avoid) continue
    const candidate = opening(index, cameraX)
    const clipped = Math.max(0, Math.abs(candidate.x) - width * 0.39)
    const cost =
      Math.abs(candidate.x - target) +
      clipped * 15 +
      (index === avoid ? Math.min(120, width * 0.22) : 0)
    if (cost < score) {
      score = cost
      best = candidate
    }
  }
  // In split screen, a doorway can be visible with its center just outside
  // the viewport. Use a point inside the visible half of the opening.
  const edge = width / 2 - WALK_SPEED * 0.18 * best.zoom
  if (Math.abs(best.x) > edge) {
    const offset = Math.min(65 * best.zoom, Math.abs(best.x) - edge)
    best.x -= Math.sign(best.x) * offset
  }
  return best
}
