import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { trussOverhang } from '../engineering/exhibits.ts'
import { feet, materials } from '../engineering/model.ts'
import type { Component, Exhibit, Solid, Vec3 } from '../engineering/model.ts'

export type CameraAction = { type: 'reset' | 'focus'; revision: number }

interface SceneProps {
  exhibit: Exhibit
  parameter: number
  components: Component[]
  selected: string
  exploded: boolean
  isolated: boolean
  annotations: boolean
  action: CameraAction
  onSelect: (id: string) => void
}

function geometryFor(solid: Solid) {
  if (solid.kind === 'box') return new THREE.BoxGeometry()
  if (solid.kind === 'cylinder') return new THREE.CylinderGeometry(1, 1, 1, solid.sides ?? 20)
  const section = new THREE.Shape()
  if (solid.kind === 'prism') {
    section.moveTo(...solid.outline[0])
    for (const point of solid.outline.slice(1)) section.lineTo(...point)
    section.closePath()
    return new THREE.ExtrudeGeometry(section, { depth: solid.toZ - solid.fromZ, bevelEnabled: false }).translate(0, 0, solid.fromZ)
  }
  section.moveTo(0, 0)
  section.lineTo(1, 0)
  section.lineTo(0, 1)
  section.closePath()
  return new THREE.ExtrudeGeometry(section, { depth: 1, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.5, 0)
}

function transformFor(solid: Solid) {
  if (solid.kind === 'prism') return new THREE.Matrix4()
  const center = new THREE.Vector3()
  const rotation = new THREE.Quaternion()
  const scale = new THREE.Vector3()
  if (solid.kind === 'box') {
    center.fromArray(solid.center)
    scale.fromArray(solid.size)
    rotation.setFromAxisAngle(new THREE.Vector3(0, 0, 1), solid.angle ?? 0)
  } else {
    const from = new THREE.Vector3(...solid.from)
    const to = new THREE.Vector3(...solid.to)
    const direction = to.clone().sub(from)
    center.copy(from).lerp(to, 0.5)
    const width = solid.kind === 'fillet' ? solid.leg : solid.radius
    scale.set(width, direction.length(), width)
    rotation.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  }
  return new THREE.Matrix4().compose(center, rotation, scale)
}

function makeLabel(component: Component, layer: HTMLDivElement) {
  const element = document.createElement('div')
  element.className = 'model-callout'
  const text = document.createElement('span')
  text.className = 'model-callout-text'
  const id = document.createElement('b')
  id.textContent = component.designation
  text.append(id, document.createTextNode(component.annotation!.label))
  const dot = document.createElement('i')
  dot.className = 'callout-dot'
  const line = document.createElement('i')
  line.className = 'callout-line'
  const weld = document.createElement('i')
  weld.className = 'callout-weld'
  element.append(line, dot, text, weld)
  layer.append(element)
  return { component, element, text, line, weld }
}

export default function Scene(props: SceneProps) {
  const host = useRef<HTMLDivElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const axes = useRef<HTMLDivElement>(null)
  const current = useRef(props)
  const [failed, setFailed] = useState(false)
  useEffect(() => { current.current = props }, [props])

  useEffect(() => {
    if (!host.current || !labels.current || !axes.current) return
    const container = host.current
    const layer = labels.current
    const axisDirections = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)]
    const axisElements = Array.from(axes.current.querySelectorAll<HTMLSpanElement>('span'))
    const cameraRotation = new THREE.Quaternion()
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      setFailed(true)
      return
    }
    setFailed(false)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.domElement.setAttribute('aria-label', `${props.exhibit.assembly} interactive 3D model`)
    container.append(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.05, 85)
    const homePosition = new THREE.Vector3(...props.exhibit.camera)
    const homeTarget = new THREE.Vector3(...props.exhibit.target)
    camera.position.copy(homePosition)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.copy(homeTarget)
    controls.enableDamping = true
    controls.dampingFactor = 0.15
    controls.minZoom = 0.49
    controls.maxZoom = 4.5
    controls.maxPolarAngle = Math.PI * 0.93
    controls.touches.ONE = THREE.TOUCH.ROTATE
    controls.touches.TWO = THREE.TOUCH.DOLLY_PAN
    controls.update()
    scene.add(new THREE.HemisphereLight('#d3e9ff', '#3e4650', 2.1))
    const light = new THREE.DirectionalLight('#e4f1ff', 3.5)
    light.position.set(-2, 6, 5)
    scene.add(light)
    const rim = new THREE.DirectionalLight('#9fa8ac', 1.65)
    rim.position.set(4, 3, -4)
    scene.add(rim)
    const grid = new THREE.GridHelper(feet(80), 40, '#3a4b56', '#25343e')
    grid.position.y = -0.074
    grid.material.transparent = true
    grid.material.opacity = 0.43
    scene.add(grid)

    const shadowCanvas = document.createElement('canvas')
    shadowCanvas.width = shadowCanvas.height = 128
    const context = shadowCanvas.getContext('2d')!
    const gradient = context.createRadialGradient(64, 64, 3, 64, 64, 63)
    gradient.addColorStop(0, '#000a')
    gradient.addColorStop(0.48, '#0006')
    gradient.addColorStop(1, '#0000')
    context.fillStyle = gradient
    context.fillRect(0, 0, 128, 128)
    const shadowTexture = new THREE.CanvasTexture(shadowCanvas)
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.5), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }))
    shadow.rotation.x = -Math.PI / 2
    shadow.position.set(0, -0.071, 0)
    scene.add(shadow)

    const bodyMaterial = new THREE.MeshStandardMaterial({ roughness: 0.53, metalness: 0.46 })
    const entries = props.components.flatMap(component => component.solids.map(solid => ({ component, solid, transform: transformFor(solid) })))
    const batches = new Map<string, typeof entries>()
    for (const [index, entry] of entries.entries()) {
      const { solid } = entry
      const key = solid.kind === 'prism' ? `prism-${index}`
        : solid.kind === 'cylinder' ? `cylinder-${solid.sides ?? 20}` : solid.kind
      if (!batches.has(key)) batches.set(key, [])
      batches.get(key)!.push(entry)
    }
    const meshes = [...batches.values()].map(batch => {
      const geometry = geometryFor(batch[0].solid)
      const mesh = new THREE.InstancedMesh(geometry, bodyMaterial, batch.length)
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      scene.add(mesh)
      const edges = new THREE.EdgesGeometry(geometry, 19)
      return { batch, mesh, edges }
    })
    const edgeCount = meshes.reduce((total, item) => total + item.batch.length * item.edges.attributes.position.count, 0)
    const edgeGeometry = new THREE.BufferGeometry()
    const edgePositions = new THREE.BufferAttribute(new Float32Array(edgeCount * 3), 3).setUsage(THREE.DynamicDrawUsage)
    const edgeColors = new THREE.BufferAttribute(new Float32Array(edgeCount * 3), 3).setUsage(THREE.DynamicDrawUsage)
    edgeGeometry.setAttribute('position', edgePositions)
    edgeGeometry.setAttribute('color', edgeColors)
    const wire = new THREE.LineSegments(edgeGeometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.67 }))
    wire.frustumCulled = false
    scene.add(wire)

    const callouts = props.components.filter(component => component.annotation).map(component => makeLabel(component, layer))
    const point = new THREE.Vector3()
    const ray = new THREE.Raycaster()
    const mouse = new THREE.Vector2()
    const matrix = new THREE.Matrix4()
    const color = new THREE.Color()
    const edgeColor = new THREE.Color()
    const viewOffset = new THREE.Vector3()
    const nullMatrix = new THREE.Matrix4().makeScale(0, 0, 0)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let width = 1
    let height = 1
    let explode = 0
    let hovered = ''
    let sceneKey = ''
    let previousExplode = -1
    let needsRender = true
    let previousAnnotations = current.current.annotations
    let revision = current.current.action.revision
    let flight: { position: THREE.Vector3; target: THREE.Vector3; zoom: number } | undefined
    let pointerStart: [number, number] | undefined
    let usedMultiplePointers = false
    const pointers = new Set<number>()

    function onResize() {
      width = Math.max(container.clientWidth, 1)
      height = Math.max(container.clientHeight, 1)
      const ratio = width / height
      const minimumHeight = props.exhibit.id === 'steel' ? (ratio < 1.1 ? 4.05 : 3.74) : 3.5
      const minimumWidth = props.exhibit.id === 'trusses' ? feet(props.parameter + 2) + 2 * trussOverhang
        : props.exhibit.id === 'steel' ? 2.85 : 4.0
      const vertical = Math.max(minimumHeight, minimumWidth / ratio)
      camera.top = vertical / 2
      camera.bottom = -vertical / 2
      camera.left = -vertical / 2 * ratio
      camera.right = vertical / 2 * ratio
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
      needsRender = true
    }

    function visible(component: Component) {
      if (!current.current.isolated) return true
      const selectedAssembly = props.components.find(item => item.id === current.current.selected)?.assembly
      return selectedAssembly === component.assembly
    }

    function pick(event: PointerEvent) {
      const bounds = renderer.domElement.getBoundingClientRect()
      mouse.set(2 * (event.clientX - bounds.left) / width - 1, 1 - 2 * (event.clientY - bounds.top) / height)
      ray.setFromCamera(mouse, camera)
      for (const item of ray.intersectObjects(meshes.map(batch => batch.mesh), false)) {
        const matched = meshes.find(batch => batch.mesh === item.object)?.batch[item.instanceId ?? -1]?.component
        if (matched && visible(matched)) return matched.id
      }
      return ''
    }
    function pointerMove(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || pointers.size) return
      hovered = pick(event)
      renderer.domElement.style.cursor = hovered ? 'pointer' : 'grab'
    }
    function pointerDown(event: PointerEvent) {
      if (!pointers.size) {
        pointerStart = [event.clientX, event.clientY]
        usedMultiplePointers = false
      } else usedMultiplePointers = true
      pointers.add(event.pointerId)
    }
    function pointerUp(event: PointerEvent) {
      if (event.type === 'pointerup' && !usedMultiplePointers && pointerStart && Math.hypot(event.clientX - pointerStart[0], event.clientY - pointerStart[1]) < 6) {
        const id = pick(event)
        if (id) current.current.onSelect(id)
      }
      pointers.delete(event.pointerId)
      if (!pointers.size) pointerStart = undefined
    }
    function clearHover() { hovered = '' }
    function cancelFlight() { flight = undefined }
    function requestRender() { needsRender = true }

    function updateMeshes() {
      const { selected, isolated } = current.current
      const key = `${selected}:${hovered}:${isolated}`
      if (key === sceneKey && explode === previousExplode) return
      needsRender = true
      sceneKey = key
      previousExplode = explode
      let edgeIndex = 0
      for (const { mesh, batch, edges } of meshes) {
        const positions = edges.attributes.position
        for (const [index, { component, transform, solid }] of batch.entries()) {
          const show = visible(component)
          const active = component.id === selected
          const highlight = component.id === hovered
          matrix.copy(transform)
          viewOffset.fromArray(component.explode).multiplyScalar(explode)
          point.setFromMatrixPosition(transform).add(viewOffset)
          matrix.setPosition(point)
          mesh.setMatrixAt(index, show ? matrix : nullMatrix)
          const base = component.id === 'weld' ? '#bb9456' : materials[component.material].color
          const beamFlange = component.id === 'beam' && solid.kind === 'box' && solid.size[1] < 0.05
          color.set(active ? (beamFlange ? '#4b8b98' : '#299cae') : highlight ? '#73b5bf' : base)
          mesh.setColorAt(index, color)
          edgeColor.set(active ? '#65e2ee' : highlight ? '#8be4e9' : '#8a9ba5')
          if (show) {
            for (let vertex = 0; vertex < positions.count; vertex++) {
              point.fromBufferAttribute(positions, vertex).applyMatrix4(matrix)
              edgePositions.setXYZ(edgeIndex, point.x, point.y, point.z)
              edgeColors.setXYZ(edgeIndex++, edgeColor.r, edgeColor.g, edgeColor.b)
            }
          }
        }
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor!.needsUpdate = true
        mesh.computeBoundingSphere()
      }
      edgeGeometry.setDrawRange(0, edgeIndex)
      edgePositions.needsUpdate = edgeColors.needsUpdate = true
    }

    function project(anchor: Vec3, component: Component) {
      const projected = new THREE.Vector3(...anchor).add(new THREE.Vector3(...component.explode).multiplyScalar(explode)).project(camera)
      return { x: (projected.x + 1) * width / 2, y: (1 - projected.y) * height / 2 }
    }

    function updateCallouts() {
      for (const { component, element, text, line, weld } of callouts) {
        const annotation = component.annotation!
        const { x, y } = project(annotation.anchor, component)
        const selected = component.id === current.current.selected
        const show = current.current.annotations && visible(component) && (width >= 620 || selected || component.id === 'weld') && x > 12 && x < width - 12 && y > 35 && y < height - 32
        element.hidden = !show
        if (!show) continue
        element.classList.toggle('selected-callout', selected)
        element.classList.toggle('weld-callout', Boolean(annotation.weld))
        element.style.transform = `translate(${x}px, ${y}px)`
        const narrow = width < 620
        const labelWidth = text.offsetWidth + 8
        const dx = annotation.placement === 'left' ? (narrow ? -97 : -125) : annotation.placement === 'right' ? (narrow ? 28 : 71) : (narrow ? 24 : 48)
        const left = Math.max(8, Math.min(x + dx, width - labelWidth)) - x
        const offsetY = annotation.weld ? 61 : annotation.placement === 'below' ? 35 : component.id === 'shear-plate' ? 24 : -35
        const end = left < -40 ? left + 74 : left
        text.style.transform = `translate(${left}px, ${offsetY - 10}px)`
        line.style.width = `${Math.hypot(end, offsetY)}px`
        line.style.transform = `rotate(${Math.atan2(offsetY, end)}rad)`
        weld.hidden = !annotation.weld
        if (annotation.weld) {
          const from = project(annotation.weld.from, component)
          const to = project(annotation.weld.to, component)
          const angle = Math.atan2(to.y - from.y, to.x - from.x)
          const weldZ = (annotation.weld.from[2] + annotation.weld.to[2]) / 2 + component.explode[2] * explode
          const face = camera.position.z >= weldZ ? 1 : -1
          weld.style.transform = `translate(-5px, -5px) rotate(${angle}rad) scaleY(${annotation.weld.side === 'near' ? face : -face})`
        }
      }
    }

    function updateAxes() {
      cameraRotation.copy(camera.quaternion).invert()
      for (const [index, element] of axisElements.entries()) {
        point.copy(axisDirections[index]).applyQuaternion(cameraRotation)
        const length = Math.hypot(point.x, point.y)
        const angle = Math.atan2(-point.y, point.x)
        element.hidden = length < 0.2
        element.style.width = `${length * 16}px`
        element.style.transform = `rotate(${angle}rad)`
        element.firstElementChild?.setAttribute('style', `transform: rotate(${-angle}rad)`)
      }
    }

    function animate() {
      const { action, selected, exploded, annotations } = current.current
      if (action.revision !== revision) {
        revision = action.revision
        const component = props.components.find(item => item.id === selected)
        if (action.type === 'focus' && component) {
          const target = new THREE.Vector3(...component.anchor).addScaledVector(new THREE.Vector3(...component.explode), explode)
          const zoom = component.id.startsWith('screw-') ? 4.5
            : component.id.startsWith('bolt-') || component.id === 'weld' ? 3.35 : 1.7
          flight = { target, position: camera.position.clone().sub(controls.target).add(target), zoom }
        } else flight = { target: homeTarget, position: homePosition, zoom: 1 }
      }
      if (flight) {
        const speed = reducedMotion ? 1 : 0.095
        camera.position.lerp(flight.position, speed)
        controls.target.lerp(flight.target, speed)
        camera.zoom = THREE.MathUtils.lerp(camera.zoom, flight.zoom, speed)
        camera.updateProjectionMatrix()
        if (camera.position.distanceTo(flight.position) < 0.001 && Math.abs(camera.zoom - flight.zoom) < 0.001) flight = undefined
      }
      const desiredExplode = exploded ? 1 : 0
      if (explode !== desiredExplode) {
        explode = reducedMotion ? desiredExplode : THREE.MathUtils.lerp(explode, desiredExplode, 0.1)
        if (Math.abs(explode - desiredExplode) < 0.001) explode = desiredExplode
      }
      controls.update()
      updateMeshes()
      if (needsRender) {
        renderer.render(scene, camera)
        updateAxes()
      }
      if (needsRender || annotations !== previousAnnotations) updateCallouts()
      needsRender = false
      previousAnnotations = annotations
    }

    const observer = new ResizeObserver(onResize)
    observer.observe(container)
    onResize()
    controls.addEventListener('start', cancelFlight)
    controls.addEventListener('change', requestRender)
    renderer.domElement.addEventListener('pointermove', pointerMove)
    renderer.domElement.addEventListener('pointerdown', pointerDown)
    renderer.domElement.addEventListener('pointerup', pointerUp)
    renderer.domElement.addEventListener('pointercancel', pointerUp)
    renderer.domElement.addEventListener('pointerleave', clearHover)
    const visibility = new IntersectionObserver(([entry]) => {
      renderer.setAnimationLoop(entry.isIntersecting ? animate : null)
    })
    visibility.observe(container)
    return () => {
      observer.disconnect()
      visibility.disconnect()
      renderer.setAnimationLoop(null)
      controls.dispose()
      for (const { mesh, edges } of meshes) {
        mesh.dispose()
        mesh.geometry.dispose()
        edges.dispose()
      }
      bodyMaterial.dispose()
      wire.material.dispose()
      edgeGeometry.dispose()
      grid.geometry.dispose()
      grid.material.dispose()
      shadow.geometry.dispose()
      shadow.material.dispose()
      shadowTexture.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      for (const { element } of callouts) element.remove()
    }
  }, [props.components, props.exhibit, props.parameter])

  return <><div className="scene-canvas" ref={host} /><div className="scene-annotations" ref={labels} aria-hidden="true" /><div className="axis-widget" ref={axes} aria-hidden="true" hidden={failed}><span><b>X</b></span><span><b>Y</b></span><span><b>Z</b></span><i /></div>{failed && <div className="scene-fallback"><strong>3D view unavailable</strong><span>This browser could not start WebGL. Component details and materials are available in the inspector.</span></div>}</>
}
