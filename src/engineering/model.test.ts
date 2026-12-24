import assert from 'node:assert/strict'
import { test } from 'node:test'
import { exhibits } from './exhibits.ts'
import { billOfMaterials, componentMass, distance, feet, inches, scheduleMaterials, sectionProperties, solidVolume } from './model.ts'
import type { Point2, Solid, Vec3 } from './model.ts'

const byId = Object.fromEntries(exhibits.map(item => [item.id, item]))

for (const exhibit of exhibits) {
  test(`${exhibit.title} produces deterministic, internally consistent assemblies across its parameter range`, () => {
    const { min, max, step } = exhibit.parameter
    for (let value = min; value <= max; value += step) {
      const components = exhibit.generate(value)
      const ids = components.map(item => item.id)
      assert.deepEqual(exhibit.generate(value), components)
      assert.equal(new Set(ids).size, ids.length)
      assert.ok(ids.includes(exhibit.defaultSelection))
      for (const component of components) {
        assert.ok(component.assembly.length > 0)
        assert.ok(component.anchor.every(Number.isFinite))
        assert.ok(component.explode.every(Number.isFinite))
        assert.ok(component.solids.length > 0)
        assert.ok(component.solids.every(solid => solidVolume(solid) > 0))
        if (component.annotation) assert.ok(component.annotation.anchor.every(Number.isFinite))
      }
      const rows = billOfMaterials(components)
      assert.deepEqual(rows.flatMap(row => row.ids).sort(), ids.sort())
      assert.equal(rows.reduce((sum, row) => sum + row.quantity, 0), components.length)
      const total = components.reduce((sum, item) => sum + componentMass(item), 0)
      assert.ok(Math.abs(total - rows.reduce((sum, row) => sum + row.mass, 0)) < 0.000001)
      assert.ok(Math.abs(total - scheduleMaterials(components).reduce((sum, row) => sum + row.mass, 0)) < 0.000001)
    }
    assert.notDeepEqual(exhibit.generate(min), exhibit.generate(max))
  })
}

test('steel section properties and gross BOM masses agree with the modeled dimensions', () => {
  const length = 7.5
  const components = byId.steel.generate(length)
  const beam = components.find(item => item.id === 'beam')!
  const column = components.find(item => item.id === 'column')!
  const section = sectionProperties(beam.section!)
  assert.ok(Math.abs(section.area / inches(1) ** 2 - 26.5) < 1e-10)
  assert.ok(Math.abs(section.majorInertia / inches(1) ** 4 - 1358.2083333333333) < 1e-9)
  assert.ok(Math.abs(section.minorInertia / inches(1) ** 4 - 143.0520833333333) < 1e-9)
  assert.ok(Math.abs(sectionProperties(column.section!).area / inches(1) ** 2 - 57.25) < 1e-10)
  assert.ok(Math.abs(componentMass(beam) - section.area * feet(length) * 7850) < 1e-10)
  const hexArea = 3 * Math.sqrt(3) / 2 * 1.125 ** 2
  const shankArea = Math.PI * (1.125 / 2) ** 2
  const expectedCubicInches = {
    'B-01': 26.5 * 90,
    'C-01': 57.25 * 118,
    'PL-01': 14.5 * 12 * 0.75,
    'PL-02': 28 * 27 * 2,
    'W-01': 0.25 ** 2 / 2 * 10,
    'F-01': 4 * (shankArea * 1.25 + hexArea * 1.5),
    'F-02': 4 * (shankArea * 4.5 + hexArea * 1.125),
  }
  const rows = new Map(billOfMaterials(components).map(row => [row.designation, row]))
  assert.equal(rows.size, Object.keys(expectedCubicInches).length)
  assert.equal(rows.get('F-01')?.quantity, 4)
  assert.equal(rows.get('F-02')?.quantity, 4)
  for (const [mark, expected] of Object.entries(expectedCubicInches)) {
    assert.ok(Math.abs(rows.get(mark)!.mass - expected * 0.0254 ** 3 * 7850) < 1e-9, mark)
  }
})

test('the modeled shear tab meets the column and each bolt spans the beam web and tab', () => {
  const { min, max, step } = byId.steel.parameter
  const check = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-10)
  for (let length = min; length <= max; length += step) {
    const components = byId.steel.generate(length)
    const [, , beamWeb] = components.find(item => item.id === 'beam')!.solids
    const [, columnFlange] = components.find(item => item.id === 'column')!.solids
    const [plate] = components.find(item => item.id === 'shear-plate')!.solids
    assert.ok(beamWeb.kind === 'box' && columnFlange.kind === 'box' && plate.kind === 'box')
    const columnFace = columnFlange.center[0] + columnFlange.size[0] / 2
    const beamEnd = beamWeb.center[0] - beamWeb.size[0] / 2
    const plateFace = plate.center[2] + plate.size[2] / 2
    check(plate.center[0] - plate.size[0] / 2, columnFace)
    check(beamEnd - columnFace, inches(1))
    check(plate.center[2] - plate.size[2] / 2, beamWeb.size[2] / 2)
    const weld = components.find(item => item.id === 'weld')!.annotation!.weld!
    check(distance(weld.from, weld.to), inches(10))
    for (const point of [weld.from, weld.to]) {
      check(point[0], columnFace)
      check(point[2], plateFace)
    }
    assert.equal(weld.side, 'near')
    const bolts = components.filter(item => item.designation === 'F-01')
    for (const [index, { solids: [shank] }] of bolts.entries()) {
      assert.equal(shank.kind, 'cylinder')
      check(shank.from[2], -beamWeb.size[2] / 2)
      check(shank.to[2], plateFace)
      check(shank.from[0] - columnFace, inches(10.25))
      check(shank.from[1] - plate.center[1], inches((index - 1.5) * 2.75))
      assert.ok(shank.from[0] - shank.radius > beamEnd)
      assert.ok(shank.from[0] + shank.radius < plate.center[0] + plate.size[0] / 2)
    }
  }
})

test('each facade bay adds three panel cassettes, a rail, and three carrier clips', () => {
  const three = billOfMaterials(byId.facade.generate(3))
  const four = billOfMaterials(byId.facade.generate(4))
  assert.deepEqual(four.map((row, index) => row.quantity - three[index].quantity), [3, 1, 3])
})

test('truss chord webs and flanges share each end plane, with 12-inch horizontal eaves', () => {
  const { min, max, step } = byId.trusses.parameter
  for (let span = min; span <= max; span += step) {
    const chords = byId.trusses.generate(span).filter(item => item.assembly === 'Chords')
    const halfSpan = feet(span) / 2
    const eaveX = halfSpan + inches(12)
    const heelY = inches(9)
    const pitch = 5 / 12
    const chordDrop = inches(2.5) * Math.hypot(1, pitch)
    for (const chord of chords) {
      for (const solid of chord.solids) {
        assert.equal(solid.kind, 'prism')
        const [startLow, endLow, endHigh, startHigh] = solid.outline
        if (chord.id === 'bottom') {
          for (const [x, y] of [startLow, startHigh]) {
            assert.ok(Math.abs(y - (heelY + pitch * (halfSpan - x) - chordDrop)) < 1e-10)
          }
          for (const [x, y] of [endLow, endHigh]) {
            assert.ok(Math.abs(y - (heelY + pitch * (halfSpan + x) - chordDrop)) < 1e-10)
          }
        } else {
          const [startX, endX] = chord.id === 'top-left' ? [-eaveX, 0] : [0, eaveX]
          for (const [x] of [startLow, startHigh]) assert.ok(Math.abs(x - startX) < 1e-10)
          for (const [x] of [endLow, endHigh]) assert.ok(Math.abs(x - endX) < 1e-10)
        }
      }
    }
  }
})

test('truss screws pass through both lapped channel faces at every supported span', () => {
  function containsShank(outline: readonly Point2[], [x, y]: Vec3, radius: number) {
    const crosses = outline.map(([ax, ay], index) => {
      const [bx, by] = outline[(index + 1) % outline.length]
      return ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay)
    })
    return crosses.every(value => value >= radius) || crosses.every(value => value <= -radius)
  }
  function passesThrough(solid: Solid, shank: Extract<Solid, { kind: 'cylinder' }>) {
    return solid.kind === 'prism' && shank.from[2] <= solid.fromZ && shank.to[2] >= solid.toZ
      && containsShank(solid.outline, shank.from, shank.radius)
  }

  const { min, max, step } = byId.trusses.parameter
  for (let span = min; span <= max; span += step) {
    const components = byId.trusses.generate(span)
    const chords = components.filter(item => item.assembly === 'Chords')
    const webs = components.filter(item => item.assembly === 'Web members')
    const screws = components.filter(item => item.designation === 'SC-01')
    assert.equal(chords.length, 3)
    assert.equal(webs.length, 3)
    assert.equal(screws.length, 12)
    assert.equal(components.length, 18)
    assert.equal(billOfMaterials(components).find(row => row.designation === 'SC-01')?.quantity, 12)

    for (const web of webs) {
      const webScrews = screws.filter(item => item.id.startsWith(`screw-${web.id}-`))
      assert.equal(webScrews.length, 4)
      for (const screw of webScrews) {
        const [shank] = screw.solids
        assert.ok(shank.kind === 'cylinder')
        assert.ok(passesThrough(web.solids[0], shank), `${span}: ${screw.id} misses its web`)
        assert.equal(chords.filter(chord => passesThrough(chord.solids[0], shank)).length, 1, `${span}: ${screw.id} misses its chord`)
      }
    }
  }
})

test('truss channel solids do not interpenetrate at any supported span', () => {
  function overlaps(a: Extract<Solid, { kind: 'prism' }>, b: Extract<Solid, { kind: 'prism' }>) {
    const tolerance = 1e-9
    if (Math.min(a.toZ, b.toZ) - Math.max(a.fromZ, b.fromZ) <= tolerance) return false
    // Two convex outlines overlap only if their projections overlap on every edge normal.
    return [a.outline, b.outline].every(outline => outline.every(([x, y], index) => {
      const [nextX, nextY] = outline[(index + 1) % outline.length]
      const length = Math.hypot(nextX - x, nextY - y)
      const project = ([px, py]: Point2) => ((x - nextX) * py + (nextY - y) * px) / length
      const p = a.outline.map(project)
      const q = b.outline.map(project)
      return Math.min(Math.max(...p), Math.max(...q)) - Math.max(Math.min(...p), Math.min(...q)) > tolerance
    }))
  }

  const { min, max, step } = byId.trusses.parameter
  for (let span = min; span <= max; span += step) {
    const solids = byId.trusses.generate(span).flatMap(item =>
      item.solids.filter(solid => solid.kind === 'prism').map(solid => ({ id: item.id, solid })))
    for (const [index, a] of solids.entries()) {
      for (const b of solids.slice(index + 1)) {
        assert.ok(!overlaps(a.solid, b.solid), `${span} ft: ${a.id} intersects ${b.id}`)
      }
    }
  }
})
