import assert from 'node:assert/strict'
import { test } from 'node:test'
import { exhibits } from './exhibits.ts'
import { billOfMaterials, componentMass, distance, feet, inches, scheduleMaterials, sectionProperties, solidVolume } from './model.ts'
import type { Point2, Solid, Vec3 } from './model.ts'

const byId = Object.fromEntries(exhibits.map(item => [item.id, item]))

for (const exhibit of exhibits) {
  test(`${exhibit.title} produces deterministic, internally consistent assemblies across its parameter range`, () => {
    const { min, max, step, initial } = exhibit.parameter
    for (const value of new Set([min, min + step, initial, max - step, max])) {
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
      assert.ok(Math.abs(total - scheduleMaterials(components).reduce((sum, row) => sum + row.mass, 0)) < 0.000001)
    }
    assert.notDeepEqual(exhibit.generate(min), exhibit.generate(max))
  })
}

test('steel gross section mass agrees with wide-flange geometry and fasteners aggregate by designation', () => {
  const length = 7.5
  const components = byId.steel.generate(length)
  const beam = components.find(item => item.id === 'beam')!
  const section = sectionProperties(beam.section!)
  assert.ok(Math.abs(section.area / inches(1) ** 2 - 26.5) < 1e-10)
  assert.ok(section.majorInertia > section.minorInertia)
  assert.ok(Math.abs(componentMass(beam) - section.area * feet(length) * 7850) < 1e-10)
  const rows = billOfMaterials(components)
  assert.equal(rows.find(row => row.designation === 'F-01')?.quantity, 4)
  assert.equal(rows.find(row => row.designation === 'F-02')?.quantity, 4)
  const weldComponent = components.find(item => item.id === 'weld')!
  const weld = weldComponent.annotation!.weld!
  assert.ok(Math.abs(distance(weld.from, weld.to) - inches(10)) < 1e-10)
  assert.equal(weld.side, 'near')
  assert.ok(Math.abs(componentMass(weldComponent) - 0.3125 * inches(1) ** 3 * 7850) < 1e-9)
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

test('truss screws pass through the nested webs and C-channel faces at every supported span', () => {
  function contains(outline: readonly Point2[], [x, y]: Vec3) {
    const crosses = outline.map(([ax, ay], index) => {
      const [bx, by] = outline[(index + 1) % outline.length]
      return (bx - ax) * (y - ay) - (by - ay) * (x - ax)
    })
    return crosses.every(value => value > 0) || crosses.every(value => value < 0)
  }
  function passesThrough(solid: Solid, shank: Extract<Solid, { kind: 'cylinder' }>) {
    return solid.kind === 'prism' && shank.from[2] <= solid.fromZ && shank.to[2] >= solid.toZ
      && contains(solid.outline, shank.from)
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
