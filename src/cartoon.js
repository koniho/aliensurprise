import * as T from 'three'

// A narrow strip of discrete intensities makes the light break into inked
// shadow, midtone and highlight rather than a continuous glossy falloff.
const shades = new Uint8Array([
  30, 30, 30, 30, 30, 30, 30, 98, 98, 98, 191, 191, 191, 255, 255, 255,
])
const ramp = new T.DataTexture(shades, shades.length, 1, T.RedFormat)
ramp.minFilter = ramp.magFilter = T.NearestFilter
ramp.needsUpdate = true
const colors = new Map()
export function paint(color) {
  if (!colors.has(color))
    colors.set(color, new T.MeshToonMaterial({ color, gradientMap: ramp }))
  return colors.get(color)
}

// Inflate the back faces in camera space. A world-space stroke stays the
// same width on the alien's stretched arm as on a round ear.
export function line(width, color, behind = 0) {
  return new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: {
      ink: { value: new T.Color(color) },
      thickness: { value: width },
      behind: { value: behind },
    },
    vertexShader: `
      uniform float thickness;
      uniform float behind;
      void main(){
        vec3 n = normal;
        vec4 p = vec4(position, 1.);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          n = mat3(instanceMatrix) * n;
        #endif
        p = modelViewMatrix * p;
        p.xyz += normalize(normalMatrix * n) * thickness;
        p.z -= behind;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 ink;
      void main(){
        gl_FragColor = vec4(ink,1.);
        #include <colorspace_fragment>
      }`,
  })
}
// Flatten mesh transforms into one coordinate system, preserving the
// base colors and normals for the cel lighting and the break animation.
export function surfaceData(root) {
  root.updateMatrixWorld(true)
  const positions = [],
    normals = [],
    colors = [],
    indices = []
  const v = new T.Vector3(),
    normalMatrix = new T.Matrix3()
  root.traverse((o) => {
    if (!o.material?.isMeshToonMaterial) return
    const {
      index,
      attributes: { position, normal, color },
    } = o.geometry
    const offset = positions.length / 3
    const { r, g, b } = o.material.color
    normalMatrix.getNormalMatrix(o.matrixWorld)
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld)
      positions.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix)
      normals.push(v.x, v.y, v.z)
      if (color) colors.push(color.getX(i), color.getY(i), color.getZ(i))
      else colors.push(r, g, b)
    }
    for (let j = 0; j < (index?.count ?? position.count); j++)
      indices.push(offset + (index ? index.getX(j) : j))
  })
  return { positions, normals, colors, indices }
}

const paintSet = paint(0xffffff).clone()
paintSet.vertexColors = true
export function bake(root) {
  const { positions, normals, colors, indices } = surfaceData(root)
  const geo = new T.BufferGeometry()
  for (const [name, data] of [
    ['position', positions],
    ['normal', normals],
    ['color', colors],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(data, 3))
  geo.setIndex(indices)
  return new T.Mesh(geo, paintSet)
}

function smallDetail(mesh) {
  return (
    mesh.userData.detail ||
    (mesh.geometry.type === 'SphereGeometry' &&
      Math.max(mesh.scale.x, mesh.scale.y) < 20)
  )
}

// Combine rigid surfaces on each joint. Leave animated meshes independent
// and keep the small detail pass separate to preserve its finer ink line.
export function combineParts(root, animated = []) {
  const groups = []
  root.traverse((o) => {
    if (o.isGroup) groups.push(o)
  })
  for (const group of groups) {
    const fixed = group.children.filter(
      (o) => o.isMesh && !animated.includes(o),
    )
    for (const detail of [false, true]) {
      const parts = fixed.filter((o) => smallDetail(o) === detail)
      if (parts.length < 2) continue
      const body = bake(new T.Group().add(...parts))
      body.userData.detail = detail
      group.add(body)
    }
  }
}

const contour = line(3.5, 0x14204b)
const fine = line(1.9, 0x14204b)
const trim = line(6.6, 0xfffbde, 83)
export function outline(group, sticker = false) {
  const meshes = []
  group.traverse((m) => {
    if (m.isMesh) meshes.push(m)
  })
  for (const mesh of meshes) {
    const small = smallDetail(mesh)
    if (!sticker && small) continue
    mesh.add(new T.Mesh(mesh.geometry, small ? fine : contour))
    if (sticker) mesh.add(new T.Mesh(mesh.geometry, trim))
  }
  return group
}
