export type Vec3 = readonly [number, number, number]
export type Point2 = readonly [number, number]
export type Material = 'steel' | 'fastener' | 'aluminum' | 'polymer' | 'concrete'

export const materials: Record<Material, { label: string; density: number; color: string }> = {
  steel: { label: 'Structural steel', density: 7850, color: '#6c7883' },
  fastener: { label: 'Steel fastener', density: 7850, color: '#989c9d' },
  aluminum: { label: 'Aluminum', density: 2700, color: '#63969c' },
  polymer: { label: 'Polymer', density: 1100, color: '#9e8460' },
  concrete: { label: 'Concrete', density: 2400, color: '#424a54' },
}

export type Solid =
  | { kind: 'box'; center: Vec3; size: Vec3; angle?: number }
  | { kind: 'cylinder'; from: Vec3; to: Vec3; radius: number; sides?: number }
  | { kind: 'fillet'; from: Vec3; to: Vec3; leg: number }
  | { kind: 'prism'; outline: readonly Point2[]; fromZ: number; toZ: number }

export interface Annotation {
  label: string
  anchor: Vec3
  placement: 'left' | 'right' | 'below'
  weld?: { from: Vec3; to: Vec3; leg: number; side: 'near' | 'far' }
}

export interface Component {
  id: string
  designation: string
  name: string
  description: string
  assembly: string
  material: Material
  solids: Solid[]
  anchor: Vec3
  explode: Vec3
  annotation?: Annotation
  properties: Record<string, string>
  section?: { depth: number; width: number; flange: number; web: number; length: number }
}

export interface Parameter {
  label: string
  unit: string
  min: number
  max: number
  step: number
  initial: number
}

export interface Exhibit {
  id: string
  title: string
  category: string
  modelId: string
  assembly: string
  description: string
  assumptions: string
  parameter: Parameter
  secondaryParameter?: Parameter
  defaultSelection: string
  camera: Vec3
  target: Vec3
  generate: (value: number, secondaryValue?: number) => Component[]
}

export function distance(a: Vec3, b: Vec3) {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
}

export function solidVolume(solid: Solid) {
  if (solid.kind === 'box') return solid.size[0] * solid.size[1] * solid.size[2]
  if (solid.kind === 'fillet') return solid.leg ** 2 * distance(solid.from, solid.to) / 2
  if (solid.kind === 'prism') {
    const twiceArea = solid.outline.reduce((sum, [x, y], index) => {
      const [nextX, nextY] = solid.outline[(index + 1) % solid.outline.length]
      return sum + x * nextY - y * nextX
    }, 0)
    return Math.abs(twiceArea) * (solid.toZ - solid.fromZ) / 2
  }
  const area = solid.sides
    ? solid.sides * solid.radius ** 2 * Math.sin(2 * Math.PI / solid.sides) / 2
    : Math.PI * solid.radius ** 2
  return area * distance(solid.from, solid.to)
}

export function componentMass(component: Component) {
  return component.solids.reduce((volume, item) => volume + solidVolume(item), 0) * materials[component.material].density
}

export function sectionProperties(section: NonNullable<Component['section']>) {
  const { depth, width, flange, web } = section
  const clearWeb = depth - 2 * flange
  return {
    area: 2 * width * flange + clearWeb * web,
    majorInertia: (width * depth ** 3 - (width - web) * clearWeb ** 3) / 12,
    minorInertia: (2 * flange * width ** 3 + clearWeb * web ** 3) / 12,
  }
}

export function billOfMaterials(components: Component[]) {
  const rows = new Map<string, { designation: string; name: string; material: Material; quantity: number; mass: number; ids: string[] }>()
  for (const component of components) {
    const key = `${component.designation}/${component.material}`
    const row = rows.get(key) ?? { designation: component.designation, name: component.name, material: component.material, quantity: 0, mass: 0, ids: [] }
    row.quantity += 1
    row.mass += componentMass(component)
    row.ids.push(component.id)
    rows.set(key, row)
  }
  return [...rows.values()]
}

export function scheduleMaterials(components: Component[]) {
  return [...new Set(components.map(item => item.material))].map(material => {
    const matching = components.filter(item => item.material === material)
    return { material, quantity: matching.length, mass: matching.reduce((sum, item) => sum + componentMass(item), 0) }
  })
}

export const box = (center: Vec3, size: Vec3, angle?: number): Solid => ({ kind: 'box', center, size, angle })
export const cylinder = (from: Vec3, to: Vec3, radius: number, sides?: number): Solid => ({ kind: 'cylinder', from, to, radius, sides })
export const inches = (value: number) => value * 0.0254
export const feet = (value: number) => inches(value * 12)

function fractionalInches(metres: number, denominator: number) {
  const ticks = Math.round(metres / inches(1) * denominator)
  const whole = Math.floor(ticks / denominator)
  let numerator = ticks % denominator
  if (numerator === 0) return whole.toLocaleString('en-US')
  while (numerator % 2 === 0) {
    numerator /= 2
    denominator /= 2
  }
  return `${whole ? `${whole.toLocaleString('en-US')} ` : ''}${numerator}/${denominator}`
}

export const formatInches = (metres: number, denominator = 16) => `${fractionalInches(metres, denominator)} in`
export const formatDimensions = (...values: number[]) => `${values.map(value => fractionalInches(value, 16)).join(' × ')} in`

const massFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
const smallMassFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 })
export function formatPounds(kilos: number) {
  const pounds = kilos / 0.45359237
  return `${(pounds > 0 && pounds < 1 ? smallMassFormat : massFormat).format(pounds)} lb`
}
