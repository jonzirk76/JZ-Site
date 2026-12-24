import { useEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const homeDirection = new THREE.Vector3(.9, .63, 1.19).normalize()

function disposeModel(model: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  model.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return
    geometries.add(object.geometry)
    for (const material of [object.material].flat()) materials.add(material)
  })
  geometries.forEach(geometry => geometry.dispose())
  materials.forEach(material => material.dispose())
}

function createViewer(viewport: HTMLDivElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  const canvas = renderer.domElement
  canvas.tabIndex = -1
  viewport.append(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, .1, 110)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.maxPolarAngle = Math.PI * .49
  controls.minZoom = .65
  controls.maxZoom = 3.5

  scene.add(new THREE.HemisphereLight('#d3ebff', '#56616a', 1.9))
  const key = new THREE.DirectionalLight('#f0f7ff', 2.35)
  key.position.set(-8, 16, 11)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, far: 40 })
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = .035
  scene.add(key)
  const rim = new THREE.DirectionalLight('#a8c6d6', 1.25)
  rim.position.set(7, 6, -10)
  scene.add(rim)

  const grid = new THREE.GridHelper(38, 38, '#3e5664', '#2b414c')
  grid.position.y = -.06
  grid.material.transparent = true
  grid.material.opacity = .54
  scene.add(grid)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(38, 38), new THREE.ShadowMaterial({ opacity: .53 }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -.055
  ground.receiveShadow = true
  scene.add(ground)

  let model: THREE.Object3D | undefined
  const bounds = new THREE.Box3()
  const extent = new THREE.Vector3()
  let frameWidth = 10
  let frameHeight = 10
  const render = () => renderer.render(scene, camera)

  function fit() {
    const { clientWidth: width, clientHeight: height } = viewport
    if (!width || !height) return
    const aspect = width / height
    camera.top = Math.max(frameHeight, frameWidth / aspect)
    camera.bottom = -camera.top
    camera.right = camera.top * aspect
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    render()
  }

  function reset() {
    controls.target.set(0, extent.y * .52, 0)
    camera.position.copy(controls.target).addScaledVector(homeDirection, Math.max(12, extent.length()) * 1.8)
    camera.zoom = 1
    controls.update()
    camera.updateMatrixWorld()

    if (model) {
      const projected = new THREE.Vector3()
      frameWidth = 0
      frameHeight = 0
      for (const x of [bounds.min.x, bounds.max.x]) {
        for (const y of [bounds.min.y, bounds.max.y]) {
          for (const z of [bounds.min.z, bounds.max.z]) {
            projected.set(x, y, z).applyMatrix4(camera.matrixWorldInverse)
            frameWidth = Math.max(frameWidth, Math.abs(projected.x) * 1.15)
            frameHeight = Math.max(frameHeight, Math.abs(projected.y) * 1.26)
          }
        }
      }
    }
    fit()
  }

  function clear() {
    if (!model) return
    scene.remove(model)
    disposeModel(model)
    model = undefined
    canvas.tabIndex = -1
    render()
  }

  function show(next: THREE.Object3D) {
    const center = new THREE.Vector3()
    bounds.setFromObject(next).getCenter(center)
    next.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z))
    bounds.setFromObject(next).getSize(extent)
    next.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return
      object.castShadow = true
      object.receiveShadow = true
    })
    scene.add(next)
    model = next
    canvas.tabIndex = 0
    reset()
  }

  function handleKey(event: KeyboardEvent) {
    switch (event.key) {
      case 'ArrowLeft': controls.rotateLeft(.14); break
      case 'ArrowRight': controls.rotateLeft(-.14); break
      case 'ArrowUp': controls.rotateUp(.12); break
      case 'ArrowDown': controls.rotateUp(-.12); break
      case '+':
      case '=': controls.dollyIn(.85); break
      case '-': controls.dollyOut(.85); break
      default: return
    }
    event.preventDefault()
  }

  controls.addEventListener('change', render)
  canvas.addEventListener('keydown', handleKey)
  const observer = new ResizeObserver(fit)
  observer.observe(viewport)
  reset()
  return { canvas, clear, show, reset, dispose() {
    observer.disconnect()
    canvas.removeEventListener('keydown', handleKey)
    controls.removeEventListener('change', render)
    controls.dispose()
    if (model) disposeModel(model)
    grid.dispose()
    ground.geometry.dispose()
    ground.material.dispose()
    key.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  } }
}

export default function HouseScene({ url, name }: { url: string; name: string }) {
  const container = useRef<HTMLDivElement>(null)
  const viewer = useRef<ReturnType<typeof createViewer> | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [load, setLoad] = useState<{ url: string; result: 'ready' | 'failed' }>()

  useEffect(() => {
    try {
      viewer.current = createViewer(container.current!)
    } catch {
      setUnavailable(true)
      return
    }
    return () => {
      viewer.current?.dispose()
      viewer.current = null
    }
  }, [])

  useEffect(() => {
    const current = viewer.current
    if (!current) return
    const request = new AbortController()
    setLoad(undefined)
    current.canvas.setAttribute('aria-label', `${name} 3D model. Use arrow keys to orbit and plus or minus to zoom.`)

    const loadModel = async () => {
      const response = await fetch(url, { signal: request.signal })
      if (!response.ok) throw new Error('Could not load the house model.')
      const { scene } = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '')
      if (request.signal.aborted) {
        disposeModel(scene)
        return
      }
      current.show(scene)
      setLoad({ url, result: 'ready' })
    }

    loadModel().catch(() => { if (!request.signal.aborted) setLoad({ url, result: 'failed' }) })
    return () => {
      request.abort()
      if (viewer.current === current) current.clear()
    }
  }, [url, name])

  const result = load?.url === url ? load.result : undefined
  return <>
    <div className="scene-canvas house-canvas" ref={container} />
    {result === 'ready' && !unavailable
      ? <div className="view-toolbar" aria-label="3D view controls"><button type="button" onClick={() => viewer.current?.reset()}><RotateCcw size={16} aria-hidden="true" /> Reset view</button></div>
      : <div className="scene-fallback" role="status">{unavailable ? 'WebGL 2 is unavailable. You can still download the model.' : result === 'failed' ? 'This house could not load.' : `Loading ${name.toLowerCase()}…`}</div>}
  </>
}
