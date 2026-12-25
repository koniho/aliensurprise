// The scenery is viewed through a perspective camera. These same dimensions
// project every container into the 800-unit playfield.
import { FLOOR } from './motion.js'

export const CAMERA_Z = 1120
export const BAY = 360
export const START_X = -80
const PROP_Z = -165

// Heights of the loose containers that stand on the floor.
export const propHeights = {
  vase: 128,
  crate: 104,
  box: 98,
  jar: 118,
  trash: 132,
  toybox: 92,
  laundry: 112,
  drawers: 146,
  barrel: 134,
  suitcase: 116,
  bookcase: 178,
  microwave: 150,
  cooler: 96,
  gift: 104,
  locker: 236,
  pod: 176,
  canister: 140,
  tiki: 196,
}

// Each bay is a real piece of the house. The y and z coordinates identify
// the center of its opening, before projection. Two loose containers stand
// on either side of it.
export const rooms = [
  { kind: 'window', y: 470, z: -516, props: ['drawers', 'vase'] },
  { kind: 'tv', y: 393, z: -323, props: ['bookcase', 'toybox'] },
  { kind: 'wardrobe', y: 435, z: -327, props: ['suitcase', 'box'] },
  { kind: 'sink', y: 501, z: -516, props: ['trash', 'jar'] },
  { kind: 'fridge', y: 439, z: -299, props: ['microwave', 'crate'] },
  { kind: 'cupboard', y: 526, z: -391, props: ['jar', 'barrel'] },
  { kind: 'window', y: 470, z: -516, props: ['gift', 'vase'] },
  { kind: 'washer', y: 343, z: -300, props: ['laundry', 'box'] },
  { kind: 'wardrobe', y: 435, z: -327, props: ['drawers', 'suitcase'] },
  { kind: 'bed', y: 470, z: -516, props: ['toybox', 'drawers'] },
  { kind: 'chest', y: 361, z: -362, props: ['barrel', 'crate'] },
  { kind: 'lanai', y: 417, z: -512, props: ['cooler', 'vase'] },
]
const outdoors = [
  { props: ['cooler', 'tiki', 'crate'] },
  { props: ['suitcase', 'barrel', 'vase'] },
  { props: ['tiki', 'cooler', 'box'] },
  { props: ['crate', 'suitcase', 'barrel'] },
]
const spaceship = [
  { props: ['canister', 'locker', 'crate'] },
  { props: ['pod', 'canister', 'locker'] },
  { props: ['crate', 'pod', 'cooler'] },
  { props: ['locker', 'canister', 'pod'] },
]

function route(bays, speed) {
  const containers = []
  bays.forEach((bay, i) => {
    const { props } = bay
    props.forEach((kind, j) => {
      const dx = props.length === 2 ? j * 240 - 120 : (j - 1) * 120
      containers.push({
        kind,
        bay: i,
        dx,
        x: i * BAY + dx,
        y: FLOOR + propHeights[kind] * 0.6,
        z: PROP_Z + (j % 2) * 22,
        prop: true,
      })
    })
    if (bay.kind)
      containers.push({ ...bay, bay: i, dx: 0, x: i * BAY, prop: false })
  })
  containers.sort((a, b) => a.x - b.x)
  containers.forEach((c, id) => (c.id = id))
  return { bays, containers, speed, period: bays.length * BAY }
}

export const routes = [
  route(rooms, 170),
  route(outdoors, 250),
  route(spaceship, 330),
]

export function project(container, worldX, cameraX) {
  const zoom = CAMERA_Z / (CAMERA_Z - container.z)
  return {
    x: (worldX - cameraX) * zoom,
    y: 400 + (container.y - 400) * zoom,
    zoom,
  }
}

// The route is a loop, so a second lap runs back through the wreckage.
export function stop(level, n) {
  const { containers, period } = routes[level]
  const container = containers[n % containers.length]
  const lap = Math.floor(n / containers.length)
  return { container, n, worldX: container.x + lap * period }
}
