import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type Parent = T.Object3D
export const cyan = 0x46defb,
  amber = 0xffaf58,
  red = 0xff6074,
  green = 0x4de49e,
  blue = 0x559dff
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export function group(parent: Parent, position = V()) {
  const g = new T.Group()
  g.position.copy(position)
  parent.add(g)
  return g
}
export function surface(
  parent: Parent,
  geometry: T.BufferGeometry,
  material: T.Material,
  position = V(),
) {
  const m = new T.Mesh(geometry, material)
  m.position.copy(position)
  parent.add(m)
  return m
}
export const solid = (color: number, metalness = 0.18, roughness = 0.4) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
export const flat = (color: number, opacity = 1) =>
  new T.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
    side: T.DoubleSide,
  })
export function box(
  parent: Parent,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  p: T.Vector3,
  r = 4,
) {
  return surface(parent, new RoundedBoxGeometry(x, y, z, 3, r), mat, p)
}
export function cyl(parent: Parent, mat: T.Material, r: number, h: number, z: number, rTop = r, n = 64) {
  const m = surface(parent, new T.CylinderGeometry(rTop, r, h, n), mat, V(0, 0, z))
  m.rotation.x = Math.PI / 2
  return m
}
export function ball(parent: Parent, p: T.Vector3, r: number, color: number) {
  return surface(parent, new T.SphereGeometry(r, 24, 16), flat(color), p)
}
export function tube(parent: Parent, a: T.Vector3, b: T.Vector3, r: number, material: T.Material) {
  const d = b.clone().sub(a)
  const m = surface(
    parent,
    new T.CylinderGeometry(r, r, d.length(), 12),
    material,
    a.clone().lerp(b, 0.5),
  )
  m.quaternion.setFromUnitVectors(V(0, 1), d.normalize())
  return m
}
export function line(parent: Parent, a: T.Vector3, b: T.Vector3, color: number, dash = 0, opacity = 1) {
  const opts = { color, opacity, transparent: true, depthWrite: false }
  const l = new T.Line(
    new T.BufferGeometry().setFromPoints([a, b]),
    dash
      ? new T.LineDashedMaterial({ ...opts, dashSize: dash, gapSize: dash * 0.7 })
      : new T.LineBasicMaterial(opts),
  )
  if (dash) l.computeLineDistances()
  parent.add(l)
  return l
}
export function ring(parent: Parent, r: number, z: number, color: number, width = 1.2, opacity = 1) {
  return surface(parent, new T.RingGeometry(r - width, r, 128), flat(color, opacity), V(0, 0, z))
}
export function cloud(parent: Parent, pts: number[], colors: number[], size: number) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  parent.add(new T.Points(g, new T.PointsMaterial({ vertexColors: true, size, sizeAttenuation: false })))
}
export type Mark = { at: T.Vector3; text: string; color?: number; dx?: number; dy?: number }
export function axes(
  parent: Parent,
  m: T.Matrix4,
  len: number,
  marks: Mark[],
  name = '',
  letters = true,
) {
  const g = group(parent)
  g.applyMatrix4(m)
  if (name) marks.push({ at: g.position.clone(), text: name, dx: 30, dy: 30 })
  ;[red, green, blue].forEach((c, i) => {
    const dir = V().setComponent(i, 1)
    const arrow = group(g)
    arrow.quaternion.setFromUnitVectors(V(0, 0, 1), dir)
    const mat = flat(c)
    mat.depthTest = false
    mat.transparent = true
    const shaft = cyl(arrow, mat, len * 0.014, len * 0.86, len * 0.43)
    const tip = cyl(arrow, mat, len * 0.05, len * 0.16, len * 0.92, 0)
    shaft.renderOrder = tip.renderOrder = 5
    if (letters)
      marks.push({ at: dir.multiplyScalar(len * 1.13).applyMatrix4(m), text: 'XYZ'[i], color: c })
  })
}
export function disposeTree(parent: Parent) {
  const used = new Set<T.Material>()
  parent.traverse((obj) => {
    if (obj instanceof T.Mesh || obj instanceof T.Line || obj instanceof T.Points) {
      obj.geometry.dispose()
      const mats: T.Material[] = Array.isArray(obj.material) ? obj.material : [obj.material]
      mats.forEach((mat) => used.add(mat))
    }
  })
  used.forEach((mat) => mat.dispose())
  parent.clear()
}
