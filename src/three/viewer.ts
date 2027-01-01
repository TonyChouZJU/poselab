import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { SpatialId as Id } from '../curriculum'
import { V, group, disposeTree, type Mark } from './geometry'
import { buildArm } from './robot'
import { calibrationScene, type Sequence } from './calibration'
import { drawLesson } from './scenes'
import { forward, origin } from '../experiments/spatial'

export const coverPose = [30, -24, 112, 0, 77, 18]
export const views = ['默认视角', '正视图', '侧视图', '俯视图']
const cameraFor = (id: Id, closure = false, rig?: Sequence['mode']) => {
  switch (id) {
    case 'fk':
      return { center: V(42, 28, 276), height: 790, eye: V(0.76, -0.64, 0.43) }
    case 'workspace':
    case 'jacobian':
    case 'ik':
    case 'constraints':
      return { center: V(id === 'constraints' ? 100 : 0, 0, 0), height: 1340, eye: V(0.14, -0.65, 1.4) }
    case 'camera':
      return { center: V(0, 360, 0), height: 840, eye: V(1, -0.5, 0.48) }
    case 'depth':
      return { center: V(0, 720, 0), height: 1310, eye: V(0.55, -1, 0.35) }
    case 'calibration':
      if (rig)
        return {
          center: V(185, 0, rig === 'fixed' ? 332 : 290),
          height: rig === 'fixed' ? 915 : 867,
          eye: V(0.52, -1, 0.48),
        }
      return closure
        ? { center: V(-30, 60, 30), height: 450, eye: V(0.55, -1, 0.72) }
        : { center: V(205, 0, 169), height: 715, eye: V(0.73, -1, 0.68) }
    case 'grasp':
      return { center: V(0, 0, 69), height: 310, eye: V(0.55, -0.8, 1.15) }
    default:
      return { center: V(0, 0, 55), height: id === 'rotation' ? 550 : 720, eye: V(0.78, -1, 0.65) }
  }
}
function floorGrid() {
  const g = new T.PlaneGeometry(10000, 10000)
  const mat = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    vertexShader: `varying vec2 pos;
    void main(){pos=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 pos;
    float grid(float size){
      vec2 uv=pos/size;
      vec2 width=fwidth(uv);
      vec2 g=abs(fract(uv-.5)-.5)/width;
      return 1.-min(min(g.x,g.y),1.);
    }
    void main(){
      float fade=1.-smoothstep(180.,1700.,length(pos));
      float l=grid(75.)*.37+grid(375.)*.25;
      gl_FragColor=vec4(.30,.405,.54,l*fade);
    }`,
  })
  return new T.Mesh(g, mat)
}

export function makeViewer(host: HTMLDivElement, overlay: SVGSVGElement, cover = false) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio * 1.25))
  host.prepend(renderer.domElement)
  const scene = new T.Scene()
  const cam = new T.PerspectiveCamera(31, 1, 2, 18000)
  cam.up.set(0, 0, 1)
  const controls = new OrbitControls(cam, renderer.domElement)
  controls.minDistance = 160
  controls.maxDistance = 5500
  controls.zoomSpeed = 0.85
  const pmrem = new T.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const env = pmrem.fromScene(room, 0, 0.1, 100, { size: 64 })
  room.dispose()
  pmrem.dispose()
  scene.environment = env.texture
  scene.environmentIntensity = 0.52
  scene.add(new T.HemisphereLight(0xe5efff, 0x7785a8, 0.73))
  function light(x: number, y: number, z: number, color: number, power: number) {
    const l = new T.DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l)
  }
  light(3, -5, 8, 0xfffcf5, 1.72)
  light(-4, 4, 3, 0xa7cbff, 1.65)
  light(4, 5, 1, 0x8befff, 0.85)
  const grid = floorGrid()
  scene.add(grid)
  if (cover) {
    controls.enableZoom = controls.enablePan = false
    const tcp = origin(forward(coverPose).tool)
    const target = group(scene, V(tcp.x, tcp.y, 0))
    const glow = new T.PointLight(0x22dfff, 30000, 370)
    glow.position.z = 140
    target.add(glow)
    const box = new T.BoxGeometry(112, 112, 112, 15, 15, 15)
    const scan = new T.Points(
      box,
      new T.PointsMaterial({
        size: 1.5,
        sizeAttenuation: false,
        color: 0x49e6ff,
        opacity: 0.84,
        transparent: true,
      }),
    )
    scan.position.z = 61
    scan.add(new T.LineSegments(new T.EdgesGeometry(box), new T.LineBasicMaterial({ color: 0x70efff })))
    target.add(scan)
    for (const r of [106, 113, 144]) {
      target.add(
        new T.Mesh(
          new T.RingGeometry(r - 2, r, 96),
          new T.MeshBasicMaterial({ color: 0x36dfff, transparent: true, opacity: 0.5 }),
        ),
      )
    }
    const beam = new T.Line(
      new T.BufferGeometry().setFromPoints([V(0, 0, 118), V(0, 0, tcp.z)]),
      new T.LineDashedMaterial({ color: 0x5beaff, dashSize: 7, gapSize: 6 }),
    )
    target.add(beam.computeLineDistances())
  }
  const model = group(scene)
  const robot = group(scene)
  const move = buildArm(robot)
  let marks: Mark[] = []
  let anchors: T.Vector3[] = []
  let rig: Sequence['mode'] | undefined
  let manualView = false,
    closure = false
  let id: Id = 'fk',
    width = 0,
    height = 0,
    request = 0
  const projected = (p: T.Vector3) => {
    const v = p.clone().project(cam)
    return [(v.x + 1) * width * 0.5, (1 - v.y) * height * 0.5, v.z]
  }
  function render() {
    request = 0
    renderer.render(scene, cam)
    const pixels = Math.min(1, width / 535, height / 425)
    const occupied: number[][] = []
    // Overlay text comes exclusively from fixed model labels.
    const captions = marks.map(({ at, text, color, dx = 0, dy = 0 }) => {
      const [x, y, depth] = projected(at)
      if (Math.abs(depth) > 1 || x < 0 || x > width || y < 0 || y > height) return ''
      const w =
        dx || dy
          ? Math.max(34, 14 + [...text].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 13 : 8), 0))
          : 14
      const pad = Math.max(24, w / 2 + 4)
      const tx = Math.max(pad, Math.min(width - pad, x + dx * pixels))
      const lower = height - (Math.abs(tx - width / 2) < 115 ? 54 : 22)
      const upper = id === 'calibration' ? 22 : tx > width - 210 || tx < 145 ? 64 : 18
      let ty = Math.max(upper, Math.min(lower, y + dy * pixels))
      const ink = color ? '#' + color.toString(16).padStart(6, '0') : '#69e3fc'
      for (const shift of [0, 27, -27, 54, -54, 81, -81]) {
        const test = ty + shift
        if (
          test >= upper &&
          test <= lower &&
          occupied.every(
            ([px, py, r]) => Math.abs(py - test) > 25 || Math.abs(px - tx) > (r + w) / 2 + 4,
          )
        ) {
          ty = test
          break
        }
      }
      occupied.push([tx, ty, w])
      return `<g fill="${ink}">${
        dx || dy
          ? `
      <path d="M${x} ${y} L${tx} ${ty}" stroke="${ink}" stroke-width="1" opacity=".65" />
      <circle cx="${x}" cy="${y}" r="2.7" stroke="#122330" stroke-width="1"/>
      <rect x="${tx - w / 2}" y="${ty - 11}" width="${w}" height="22" rx="5" fill="#10202bcc" stroke="${ink}" stroke-opacity=".45"/>`
          : ''
      }
      <text x="${tx}" y="${ty + 4.6}" text-anchor="middle">${text}</text></g>`
    })
    const compass = [0xff6272, 0x4ee59f, 0x4b99ff].map((color, i) => {
      const t = V().setComponent(i, 1).applyQuaternion(cam.quaternion.clone().invert())
      const x = 46 + 29 * t.x,
        y = height - 47 - 29 * t.y,
        ink = '#' + color.toString(16)
      return `<path d="M46 ${height - 47}L${x} ${y}" stroke="${ink}" stroke-width="2.2"/><text x="${x + t.x * 10}" y="${y - t.y * 10 + 4}" text-anchor="middle" fill="${ink}">${'XYZ'[i]}</text>`
    })
    overlay.innerHTML = captions.join('') + '<g class="gizmo">' + compass.join('') + '</g>'
  }
  function queue() {
    if (!request) request = requestAnimationFrame(render)
  }
  function fitFactor() {
    return (width < 470 ? 1.08 : 1) * Math.max(1, 1.2 / cam.aspect)
  }
  // Keep the moving arm, board outlines and predicted cameras in view.
  // Once a learner pans, rotates or zooms, leave the camera under their control.
  function fitScene() {
    if (cover || !['fk', 'calibration'].includes(id) || manualView || !anchors.length) return
    const { height: h } = cameraFor(id, closure, rig)
    const back = V(0, 0, 1).applyQuaternion(cam.quaternion)
    const inverse = cam.quaternion.clone().invert()
    const tangent = Math.tan((cam.fov * Math.PI) / 360)
    let distance = (h * fitFactor()) / (2 * tangent)
    anchors.forEach((p, i) => {
      const c = p.clone().sub(controls.target).applyQuaternion(inverse)
      const r = id === 'fk' ? [80, 82, 73, 56, 54, 52, 75][i] : 4
      distance = Math.max(
        distance,
        c.z + Math.max((Math.abs(c.y) + r) / 0.92, (Math.abs(c.x) + r) / (0.9 * cam.aspect)) / tangent,
      )
    })
    cam.position.copy(controls.target).addScaledVector(back, distance)
    cam.updateMatrixWorld()
  }
  function setView(index = 0) {
    manualView = false
    const {
      center,
      height: h,
      eye,
    } = cover
      ? { center: V(70, 40, 270), height: 753, eye: V(0.72, -0.75, 0.44) }
      : cameraFor(id, closure, rig)
    const dir = [eye, V(0, -1, 0), V(1, 0, 0), V(0, -0.00001, 1)][index]
    const distance = (h * fitFactor()) / (2 * Math.tan((cam.fov * Math.PI) / 360))
    cam.position.copy(center).addScaledVector(dir.normalize(), distance)
    controls.target.copy(center)
    controls.update()
    fitScene()
    queue()
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    const first = width === 0
    const previous = fitFactor()
    width = w
    height = h
    cam.aspect = w / h
    cam.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    if (first) setView()
    else {
      cam.position
        .sub(controls.target)
        .multiplyScalar(fitFactor() / previous)
        .add(controls.target)
      controls.update()
      fitScene()
      queue()
    }
  }
  controls.addEventListener('change', queue)
  controls.addEventListener('start', () => {
    manualView = true
  })
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  return {
    setView,
    update(
      next: Id,
      values: number[],
      showGrid: boolean,
      showAxes: boolean,
      labels: boolean,
      focus: number,
      captureMode = 2,
      sequence?: Sequence,
    ) {
      const nextClosure = !sequence && next === 'calibration' && captureMode === 3
      const changed = id !== next || nextClosure !== closure || rig !== sequence?.mode
      rig = sequence?.mode
      closure = nextClosure
      id = next
      grid.visible = showGrid
      grid.position.z = id === 'depth' || id === 'camera' ? -350 : closure ? -90 : 0
      grid.scale.setScalar(id === 'grasp' ? 0.4 : 1)
      robot.visible = id === 'fk'
      disposeTree(model)
      if (id === 'fk') {
        anchors = forward(values).frames.map(origin)
        marks = move(values, showAxes, labels, focus)
        if (!changed) fitScene()
      } else if (id === 'calibration') {
        const setup = calibrationScene(model, values, captureMode, showAxes, labels, sequence)
        marks = setup.marks
        anchors = setup.bounds
        if (!changed) fitScene()
      } else {
        marks = drawLesson(model, id, values, showAxes, labels)
      }
      if (changed) setView()
      queue()
    },
    close() {
      observer.disconnect()
      controls.dispose()
      cancelAnimationFrame(request)
      disposeTree(scene)
      env.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      renderer.forceContextLoss()
    },
  }
}
