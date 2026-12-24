import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'

// GLTFExporter reads generated blobs through FileReader in the browser.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend?.()
  }
}

const source = process.argv[2]
if (!source) throw new Error('Pass the directory containing the original houses.json and models/.')
const output = new URL('../public/house-sampler/', import.meta.url)
const { houses, ...sourceBatch } = JSON.parse(await readFile(join(source, 'houses.json'), 'utf8'))
const input = { ...sourceBatch, generatorAuthor: 'Andrew Gonzales', houses }
const designs = {
  'house-1': { name: 'Alloy house', facade: '#9aabb3', roof: '#293944', glazing: '#4d98a5', roofPitchDegrees: 15, roofOverhang: .38 },
  'house-2': { name: 'Slate house', facade: '#657885', roof: '#26343f', glazing: '#65aeba', roofPitchDegrees: 11, roofOverhang: .48 },
  'house-3': { name: 'Harbor house', facade: '#748e96', roof: '#293c46', glazing: '#549eaa', roofPitchDegrees: 16, roofOverhang: .46 },
  'house-4': { name: 'Mist house', facade: '#a5b5bd', roof: '#354551', glazing: '#488f9e', roofPitchDegrees: 13, roofOverhang: .36 },
}

const material = (name, color, roughness = .8) => new THREE.MeshStandardMaterial({ name, color, roughness })
const frame = material('Graphite aluminum', '#202d36')
const foundation = material('Slate concrete', '#45525c')
const accent = material('Cyan entry glass', '#62e2e5', .35)
const loader = new GLTFLoader()
const exporter = new GLTFExporter()

function addMesh(house, name, geometry, finish, position, tilt = 0) {
  const mesh = new THREE.Mesh(geometry, finish)
  mesh.name = name
  mesh.position.set(...position)
  mesh.rotation.x = tilt
  house.add(mesh)
}

function addBox(house, name, finish, position, size, tilt = 0) {
  addMesh(house, name, new THREE.BoxGeometry(...size), finish, position, tilt)
}

function rectanglesOnFacade(house, glass, settings, frameFinish) {
  const positions = glass.geometry.getAttribute('position')
  const vertices = Array.from({ length: positions.count }, (_, index) => new THREE.Vector3().fromBufferAttribute(positions, index))
  for (let storey = 0; storey < settings.floor_count; storey++) {
    const base = storey * settings.floor_height
    const storeyVertices = vertices.filter(point => point.y >= base && point.y < base + settings.floor_height)
    if (!storeyVertices.length) continue
    for (const normalAxis of ['x', 'z']) {
      const horizontalAxis = normalAxis === 'x' ? 'z' : 'x'
      const halfSpan = (normalAxis === 'x' ? settings.width : settings.depth) / 2
      for (const side of [-1, 1]) {
        // The original ground-floor windows sit farther off the wall than the upper ones.
        const outside = Math.max(...storeyVertices.map(point => point[normalAxis] * side))
        const plane = side * (halfSpan + .218)
        const face = storeyVertices.filter(point => outside - point[normalAxis] * side < .012)
        const coordinates = new Set(face.map(point => Math.round(point[horizontalAxis] * 1000) / 1000))
        const ribbons = []
        for (const coordinate of [...coordinates].sort((a, b) => a - b)) {
          const ribbon = ribbons.at(-1)
          if (!ribbon || coordinate - ribbon.at(-1) > 1.6) ribbons.push([coordinate])
          else ribbon.push(coordinate)
        }
        const sill = base + (storey === 0 ? .48 : .59)
        const head = base + 2.59
        for (const ribbon of ribbons) {
          const start = ribbon[0] - .18
          const width = ribbon.at(-1) + .18 - start
          const height = head - sill
          const center = start + width / 2
          const at = (across, y, offset = 0) => normalAxis === 'x' ? [plane + side * offset, y, across] : [across, y, plane + side * offset]
          const size = (w, h, d) => normalAxis === 'x' ? [d, h, w] : [w, h, d]
          addBox(house, 'Window surround', frame, at(center, sill + height / 2), size(width, height, .088))
          addBox(house, 'Glazing', glass.material, at(center, sill + height / 2, .046), size(width - .13, height - .13, .014))
          const panes = Math.max(1, Math.round(width / 1.55))
          for (let pane = 1; pane < panes; pane++) {
            addBox(house, 'Window mullion', frameFinish, at(start + width * pane / panes, sill + height / 2, .058), size(.045, height - .09, .028))
          }
        }
      }
    }
  }
}

function modernize(original, sample, design) {
  const { width, depth, floor_count, floor_height, seed } = sample.settings
  const house = new THREE.Group()
  house.name = design.name
  const byFinish = suffix => original.children[0].children.find(mesh => mesh.name.endsWith(suffix))
  const walls = byFinish('Stucco_Cream')
  const core = byFinish('Warm_Light_Stone')
  const glass = byFinish('Blue_Window_Glass')
  const door = byFinish('Sea_Blue_Doors')
  const wallHeight = floor_count * floor_height
  const pitch = THREE.MathUtils.degToRad(design.roofPitchDegrees)
  const slope = Math.tan(pitch)
  const roofHalfDepth = depth / 2 + design.roofOverhang
  const roofWidth = width + design.roofOverhang * 2
  const ridge = wallHeight + .26 + slope * depth / 2
  const eave = ridge - slope * roofHalfDepth
  const roof = material('Standing seam roof', design.roof)
  const seam = material('Raised roof seam', new THREE.Color(design.roof).lerp(new THREE.Color('#95a8b2'), .18))
  walls.material = material('Smooth facade panels', design.facade)
  core.material = walls.material
  glass.material = material('Blue-green glazing', design.glazing, .28)
  glass.material.emissive.set(design.glazing)
  glass.material.emissiveIntensity = .16
  walls.name = 'Exterior walls'
  core.name = 'Masonry core'

  const positions = walls.geometry.getAttribute('position')
  for (let vertex = 0; vertex < positions.count; vertex++) {
    if (positions.getY(vertex) > wallHeight + .005) {
      positions.setY(vertex, ridge - slope * Math.abs(positions.getZ(vertex)))
    }
  }
  walls.geometry.computeVertexNormals()
  house.add(walls, core)

  addBox(house, 'Foundation slab', foundation, [0, .11, .04], [width + .56, .22, depth + .63])
  const entry = new THREE.Box3().setFromObject(door).getCenter(new THREE.Vector3())
  const front = depth / 2 + .216
  addBox(house, 'Entry landing', foundation, [entry.x, .102, front + .38], [1.83, .204, .78])
  addBox(house, 'Entry frame', frame, [entry.x, 1.31, front], [1.19, 2.32, .11])
  addBox(house, 'Entry door', roof, [entry.x, 1.29, front + .063], [1.02, 2.17, .046])
  addBox(house, 'Entry sidelight', accent, [entry.x - .31, 1.29, front + .09], [.13, 1.91, .014])
  addBox(house, 'Door pull', seam, [entry.x + .28, 1.19, front + .108], [.036, .38, .04])
  addBox(house, 'Entry canopy', frame, [entry.x, 2.57, front + .29], [1.42, .104, .7])
  rectanglesOnFacade(house, glass, sample.settings, seam)

  const profile = new THREE.Shape([
    [-roofHalfDepth, eave], [0, ridge], [roofHalfDepth, eave],
    [roofHalfDepth, eave + .14], [0, ridge + .14], [-roofHalfDepth, eave + .14],
  ].map(([z, y]) => new THREE.Vector2(z, y)))
  const geometry = new THREE.ExtrudeGeometry(profile, { depth: roofWidth, bevelEnabled: false })
  geometry.rotateY(-Math.PI / 2).translate(roofWidth / 2, 0, 0)
  addMesh(house, 'Folded roof', geometry, roof, [0, 0, 0])
  const seamLength = roofHalfDepth / Math.cos(pitch) - .04
  for (let x = -roofWidth / 2 + .23 + (seed % 5) * .032; x < roofWidth / 2 - .18; x += .49) {
    for (const side of [-1, 1]) {
      addBox(house, 'Standing seam', seam, [x, (ridge + eave) / 2 + .148, side * roofHalfDepth / 2], [.026, .035, seamLength], side * pitch)
    }
  }
  return house
}

await mkdir(new URL('models/', output), { recursive: true })
for (const sample of input.houses) {
  const design = designs[sample.id]
  const original = await readFile(join(source, sample.model))
  const { scene } = await loader.parseAsync(Uint8Array.from(original).buffer, '')
  const model = await exporter.parseAsync(modernize(scene, sample, design), { binary: true })
  const bytes = Buffer.from(model)
  await writeFile(new URL(sample.model, output), bytes)
  const { name, ...finishes } = design
  Object.assign(sample, { name, design: finishes, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') })
}
await writeFile(new URL('houses.json', output), JSON.stringify(input, null, 2) + '\n')
