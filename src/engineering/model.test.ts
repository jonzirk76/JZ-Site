import assert from 'node:assert/strict'
import { test } from 'node:test'
import { exhibits } from './exhibits.ts'
import { billOfMaterials, componentMass, distance, feet, inches, scheduleMaterials, sectionProperties, solidVolume } from './model.ts'
import type { Component, Point2, Solid } from './model.ts'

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

function* trussConfigurations() {
  const truss = byId.trusses
  const { min, max, step } = truss.parameter
  const pitchRange = truss.secondaryParameter!
  for (let span = min; span <= max; span += step) {
    for (let pitch = pitchRange.min; pitch <= pitchRange.max; pitch += pitchRange.step) {
      yield { span, pitch, parts: truss.generate(span, pitch) }
    }
  }
}

const midpoint = ([ax, ay]: Point2, [bx, by]: Point2): Point2 => [(ax + bx) / 2, (ay + by) / 2]
function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`)
}

type Prism = Extract<Solid, { kind: 'prism' }>
type Cylinder = Extract<Solid, { kind: 'cylinder' }>

function edgeOffset([ax, ay]: Point2, [bx, by]: Point2, [x, y]: Point2) {
  return ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay)
}

function hasClearance(outline: readonly Point2[], point: Point2, radius: number) {
  const offsets = outline.map((start, index) => edgeOffset(start, outline[(index + 1) % outline.length], point))
  return offsets.every(value => value >= radius - 1e-9) || offsets.every(value => value <= 1e-9 - radius)
}

function containsShank(solid: Prism, shank: Cylinder) {
  const [x, y] = shank.from
  return shank.from[2] <= solid.fromZ && shank.to[2] >= solid.toZ && hasClearance(solid.outline, [x, y], shank.radius)
}

function assertSeated(channel: Solid[], piece: Solid, end: 'start' | 'end', label: string) {
  const [front, spine, rear] = channel
  assert.ok(front.kind === 'prism' && spine.kind === 'prism' && rear.kind === 'prism' && piece.kind === 'prism')
  assert.ok(piece.fromZ >= rear.toZ && piece.toZ <= front.fromZ)
  const indices = end === 'start' ? [0, 3] : [1, 2]
  for (const index of indices) {
    const point: Point2 = piece.outline[index]
    assert.ok(hasClearance(front.outline, point, 0), `${label}: end falls beyond the flange`)
    assert.ok(edgeOffset(spine.outline[0], spine.outline[1], point) < 0, `${label}: end crosses the channel back`)
  }
}

test('truss channels have square end cuts and only the top chords project past the heels', () => {
  for (const { span, pitch, parts } of trussConfigurations()) {
    const halfSpan = feet(span) / 2
    const chords = parts.filter(part => part.assembly === 'Chords')
    const webs = parts.filter(part => part.assembly === 'Web members')
    assert.equal(chords.length, 3)
    for (const chord of chords) {
      const [face, spine, rear] = chord.solids
      assert.equal(chord.solids.length, 3)
      assert.ok(face.kind === 'prism' && spine.kind === 'prism' && rear.kind === 'prism')
      assert.deepEqual(face.outline, rear.outline)
      near(face.fromZ - rear.toZ, inches(1.5 + 1 / 16))
      near(spine.fromZ, rear.toZ)
      near(spine.toZ, face.fromZ)
      const [a, b, c, d] = face.outline
      const [backStart, , , backOuter] = spine.outline
      const flangeWidth = edgeOffset(a, b, d)
      near(flangeWidth, inches(1.5))
      near(edgeOffset(a, b, backOuter), flangeWidth)
      near(edgeOffset(a, b, backStart), flangeWidth - inches(5 / 64))
      assert.equal(Math.sign(backOuter[1] - a[1]), chord.id === 'bottom' ? -1 : 1)
      const [start, end] = [midpoint(a, d), midpoint(b, c)]
      const axis = [end[0] - start[0], end[1] - start[1]]
      const projection = ([x, y]: Point2) => ((x - start[0]) * axis[0] + (y - start[1]) * axis[1]) / Math.hypot(...axis)
      const length = Math.hypot(...axis)
      for (const [index, solid] of chord.solids.entries()) {
        assert.equal(solid.kind, 'prism')
        const [first, last, lastEdge, firstEdge] = solid.outline.map(projection)
        near(first, firstEdge)
        near(last, lastEdge)
        assert.ok(first >= -1e-9 && last <= length + 1e-9)
        if (index < 3) {
          near(first, 0)
          near(last, length)
        }
      }
      const reach = Math.max(Math.abs(start[0]), Math.abs(end[0]))
      near(reach, halfSpan + (chord.id === 'bottom' ? 0 : inches(12)))
      near(Math.abs(axis[1] / axis[0]), chord.id === 'bottom' ? 0 : pitch / 12)
    }

    for (const side of ['left', 'right'] as const) {
      const heel = parts.find(part => part.id === `heel-${side}`)!
      const face = heel.solids[0]
      assert.equal(face.kind, 'prism')
      const [a, b, c, d] = face.outline
      const [foot, top] = [midpoint(a, d), midpoint(b, c)]
      near(foot[0], top[0])
      near(Math.abs(foot[0]), halfSpan - inches(1.25))
      assert.ok(top[1] > foot[1])
      const diagonals = webs.filter(web => web.id === `web-${side}` || web.id.startsWith(`web-${side}-`))
      assert.equal(diagonals.length, 4)
      for (const [index, web] of diagonals.entries()) {
        const sheet = web.solids[0]
        assert.equal(sheet.kind, 'prism')
        const [a, b, c, d] = sheet.outline
        const deltaX = midpoint(b, c)[0] - midpoint(a, d)[0]
        assert.equal(Math.sign(deltaX), (side === 'right' ? 1 : -1) * (index % 2 === 0 ? 1 : -1))
      }
    }
    for (const web of webs) {
      for (const solid of web.solids) {
        assert.equal(solid.kind, 'prism')
        assert.ok(solid.outline.every(([x]) => Math.abs(x) <= halfSpan))
      }
    }
  }
})

test('hollow square tubes seat inside the chords and screws pass through each tube wall and seat', () => {
  for (const { span, pitch, parts } of trussConfigurations()) {
    const byPartId = new Map(parts.map(part => [part.id, part]))
    const chords = parts.filter(part => part.assembly === 'Chords')
    const webs = parts.filter(part => part.assembly === 'Web members')
    const peak = byPartId.get('peak-joint')!
    const socket = peak.solids.slice(6)
    const screws = billOfMaterials(parts).find(row => row.designation === 'SC-01')
    assert.equal(screws?.quantity, 48)

    for (const web of webs) {
      const [front, rear, left, right] = web.solids
      assert.equal(web.solids.length, 4)
      assert.ok(front.kind === 'prism' && rear.kind === 'prism' && left.kind === 'prism' && right.kind === 'prism')
      const [a, b, , d] = front.outline
      near(edgeOffset(a, b, d), inches(1.5))
      near(front.toZ - rear.fromZ, inches(1.5))
      assert.deepEqual(front.outline, rear.outline)
      for (const face of [front, rear]) near(face.toZ - face.fromZ, inches(1 / 16))
      for (const wall of [left, right]) {
        near(wall.fromZ, rear.toZ)
        near(wall.toZ, front.fromZ)
        near(edgeOffset(a, b, wall.outline[3]) - edgeOffset(a, b, wall.outline[0]), inches(1 / 16))
      }
      for (const joint of [0, 1]) {
        for (const index of [0, 1]) {
          const screw = byPartId.get(`screw-${web.id}-${joint}-${index}`)!
          const [shank] = screw.solids
          assert.equal(shank.kind, 'cylinder')
          assert.ok(containsShank(front, shank), `${span} ft at ${pitch}:12: ${screw.id} misses its web`)
          const isPeak = joint === 1 && web.id === 'king'
          const seats: Solid[] = isPeak ? [socket[0]] : chords.map(chord => chord.solids[0])
          const hits = seats.filter(seat => seat.kind === 'prism' && containsShank(seat, shank))
          assert.equal(hits.length, 1, `${span} ft at ${pitch}:12: ${screw.id} misses its seat`)
          assert.equal(hits[0].kind, 'prism')
          near(front.toZ, hits[0].fromZ)
          const seat = isPeak ? socket : chords.find(part => part.solids[0] === hits[0])!.solids
          for (const wall of web.solids) assertSeated(seat, wall, joint === 0 ? 'start' : 'end', screw.id)
        }
      }
    }
  }
})

test('the clamshell sleeves fit the top chords and the center socket shares a pin with the left sleeve', () => {
  for (const { pitch, parts } of trussConfigurations()) {
    const peak = parts.find(part => part.id === 'peak-joint')!
    const pin = parts.find(part => part.id === 'peak-pin')!
    assert.equal(peak.properties['Roof pitch'], `${pitch}:12`)
    assert.deepEqual(pin.anchor, peak.anchor)
    const [shank] = pin.solids
    assert.equal(shank.kind, 'cylinder')
    const left = peak.solids.slice(0, 3)
    const right = peak.solids.slice(3, 6)
    const [front, cap, rear] = peak.solids.slice(6)
    assert.ok(front.kind === 'prism' && cap.kind === 'prism' && rear.kind === 'prism')
    assert.deepEqual(front.outline, rear.outline)
    near(front.fromZ - rear.toZ, inches(1.5 + 1 / 16))
    near(cap.fromZ, rear.toZ)
    near(cap.toZ, front.fromZ)
    assert.ok(containsShank(front, shank) && containsShank(rear, shank))
    for (const [side, sleeve] of [['left', left], ['right', right]] as const) {
      const [face, spine, back] = sleeve
      assert.ok(face.kind === 'prism' && spine.kind === 'prism' && back.kind === 'prism')
      assert.deepEqual(face.outline, back.outline)
      near(spine.fromZ, back.toZ)
      near(spine.toZ, face.fromZ)
      const [a, b, c, d] = face.outline
      const [start, end] = [midpoint(a, d), midpoint(b, c)]
      const slope = (end[1] - start[1]) / (end[0] - start[0])
      near(slope, (side === 'left' ? 1 : -1) * pitch / 12)
      near(start[1] + slope * (shank.from[0] - start[0]), shank.from[1])
      if (side === 'left') {
        assert.ok(containsShank(face, shank) && containsShank(back, shank))
      } else {
        // The right sleeve flanges lap the socket cheeks in the gap between the chord ends.
        near(face.toZ, front.fromZ)
        near(back.fromZ, rear.toZ)
        const overlap: Point2 = [start[0] + (end[0] - start[0]) / 80, start[1] + (end[1] - start[1]) / 80]
        assert.ok(hasClearance(face.outline, overlap, 0) && hasClearance(front.outline, overlap, 0))
      }
      const chord: Component = parts.find(part => part.id === `top-${side}`)!
      for (const wall of sleeve) assertSeated(chord.solids, wall, 'end', `${side} sleeve`)
      const [flange] = chord.solids
      assert.equal(flange.kind, 'prism')
      for (const number of [0, 1]) {
        const screw = parts.find(part => part.id === `screw-peak-${side}-${number}`)!
        const [jointShank] = screw.solids
        assert.equal(jointShank.kind, 'cylinder')
        assert.ok(containsShank(flange, jointShank) && containsShank(face, jointShank))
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

  for (const { span, pitch, parts } of trussConfigurations()) {
    const solids = parts.flatMap(item =>
      item.solids.filter(solid => solid.kind === 'prism').map(solid => ({ id: item.id, solid })))
    for (const [index, a] of solids.entries()) {
      for (const b of solids.slice(index + 1)) {
        assert.ok(!overlaps(a.solid, b.solid), `${span} ft at ${pitch}:12: ${a.id} intersects ${b.id}`)
      }
    }
  }
})
