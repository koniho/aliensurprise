// Unscaled bounding radii of the island home's additional snacks.
export const householdSizes = {
  flipFlop: 48,
  ukulele: 51,
  toyCar: 50,
  clock: 47,
  duck: 47,
  cap: 47,
  headphones: 47,
  camera: 46,
  sock: 49,
  key: 50,
  book: 48,
  sunglasses: 53,
  toothbrush: 48,
  flashlight: 48,
  rocket: 50,
}

// Bounding radii of the individual models, before scaling them for play.
export const sizes = {
  ...householdSizes,
  phone: 45,
  spoon: 46,
  plate: 42,
  cable: 53,
  bulb: 45,
  lamp: 48,
  soap: 49,
  cleaner: 47,
  oil: 51,
  hanger: 54,
  pillow: 55,
  steamer: 47,
  banana: 53,
  chicken: 50,
  broccoli: 46,
  water: 44,
  milk: 44,
}

// For mixed materials, use the part that would usually hit the floor.
// Unlisted items keep the short arcade break sound.
export const impactMaterial = {
  spoon: 'metal',
  key: 'metal',
  hanger: 'metal',
  clock: 'metal',
  toyCar: 'metal',
  flashlight: 'metal',
  oil: 'metal',

  headphones: 'plastic',
  camera: 'plastic',
  sunglasses: 'plastic',
  toothbrush: 'plastic',
  rocket: 'plastic',
  duck: 'plastic',
  phone: 'plastic',
  cable: 'plastic',
  cleaner: 'plastic',
  water: 'plastic',
  milk: 'plastic',
}
