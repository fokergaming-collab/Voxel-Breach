import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Fog, MathUtils } from 'three'
import { createArena } from '../src/arena.js'
import { arenaLayout } from '../src/arenaLayout.js'
import { LAST_LEVEL, isBossLevel, isEliteLevel } from '../src/campaign.js'

test('all campaign arenas have clear lanes, boss space and reachable spawns', () => {
  const random = () => MathUtils.seededRandom()
  MathUtils.seededRandom(18047)
  const plans = new Set()
  const districts = new Set()
  for (let stage = 1; stage <= LAST_LEVEL; stage++) {
    const { bounds, spawn, exit, chest, enemySpawns, obstacles, mapDetails } = arenaLayout(random, stage)
    const wide = isBossLevel(stage) || isEliteLevel(stage)
    const clearance = wide ? 3.35 : 2.7
    const gap = (x, z, o) => Math.max(Math.abs(x - o.x) - o.w / 2, Math.abs(z - o.z) - o.d / 2)
    assert.deepEqual(bounds, { minX: -33, maxX: 33, minZ: -36, maxZ: 36 })
    assert.equal(enemySpawns.length, 32)
    assert.equal(mapDetails.gates.length, 2)
    assert.equal(obstacles.filter(o => o.kind === 'pillar').length, 4)
    assert.ok(obstacles.filter(o => o.kind === 'prop').length >= 2)
    if(stage%10===1) districts.clear()
    districts.add(mapDetails.district)
    if(stage%10===0) assert.equal(districts.size,9)
    assert.equal(exit.x,chest.x)
    if(!wide && stage>1) assert.ok(Math.abs(exit.x)>=10 && Math.abs(exit.x)<=20)
    plans.add(Math.abs(mapDetails.gates[0].z))
    for (const [index, o] of obstacles.entries()) {
      assert.ok(Math.abs(o.x) + o.w / 2 + clearance <= bounds.maxX)
      assert.ok(Math.abs(o.z) + o.d / 2 + clearance <= bounds.maxZ)
      if (wide) assert.ok(Math.abs(o.x) - o.w/2 >= 9 || Math.abs(o.z-3) - o.d/2 >= 8)
      for (let j=0; j<index; j++) {
        const q = obstacles[j]
        assert.ok(Math.max(Math.abs(q.x-o.x) - (q.w+o.w)/2,
          Math.abs(q.z-o.z) - (q.d+o.d)/2) >= clearance)
      }
      for (const p of [spawn, exit, chest]) assert.ok(gap(p.x,p.z,o) >= 4)
      for (const p of enemySpawns) assert.ok(gap(p.x,p.z,o) >= 1.15)
    }
    for (const p of enemySpawns) {
      assert.ok(Math.hypot(p.x-spawn.x,p.z-spawn.z) >= 14)
      assert.ok(Math.hypot(p.x-exit.x,p.z-exit.z) >= 4)
      assert.ok(Math.hypot(p.x-chest.x,p.z-chest.z) >= 3)
    }
    // Sample every metre of each painted road, including the two gates.
    for (const { points, width } of mapDetails.roads) {
      for (let k=1; k<points.length; k++) {
        const [x,z] = points[k-1], dx = points[k][0]-x, dz = points[k][1]-z
        const n = Math.ceil(Math.hypot(dx,dz))
        for (let i=0; i<=n; i++) {
          assert.ok(obstacles.every(o => gap(x+i*dx/n,z+i*dz/n,o) >= width/2), 'stage '+stage)
        }
      }
    }
  }
  assert.equal(plans.size, 4)
})

test('the seed changes the approaches, gate positions and portal on a replay', () => {
  const layout = seed => {
    MathUtils.seededRandom(seed)
    return arenaLayout(() => MathUtils.seededRandom(),22)
  }
  const a = layout(417), b = layout(91)
  assert.deepEqual(layout(417),a)
  assert.notDeepEqual(a.mapDetails.gates,b.mapDetails.gates)
  assert.notDeepEqual(a.mapDetails.roads,b.mapDetails.roads)
  assert.notDeepEqual(a.exit,b.exit)
})

test('each ten-level chapter keeps a distinct theme, with fresh layouts and wide boss arenas', () => {
  const scene = new Scene()
  const previousFog = scene.fog = new Fog(0xffffff, 1, 200)
  const names = new Set(), palettes = new Set(), layouts = new Set()
  for (let chapter = 0; chapter < 10; chapter++) {
    let first
    for (const n of [1, 5, 10]) {
      const arena = createArena(scene, 10 * chapter + n, 936)
      first ??= arena
      assert.equal(arena.name, first.name)
      assert.deepEqual(arena.mapColors, first.mapColors)
      names.add(arena.name)
      palettes.add(JSON.stringify(arena.mapColors))
      layouts.add(JSON.stringify(arena.obstacles))
      assert.ok(arena.enemySpawns.length >= 20)
      if (n > 1) {
        assert.deepEqual(arena.enemySpawns[0], { x: 0, z: 0 })
        assert.ok(arena.obstacles.every(o => Math.abs(o.x) - o.w / 2 >= 3.3 ||
          Math.abs(o.z) - o.d / 2 >= 3.3))
      }
      arena.update(.016, 1)
      let batches = 0, interactive = 0
      scene.traverse(o => {
        if (!o.isMesh && !o.isPoints) return
        if (['Breakables','World mechanisms'].includes(o.parent.name) || o.name==='Światła schodów') interactive++
        else batches++
      })
      assert.ok(batches <= 12, 'all static scenery must share geometry batches')
      assert.ok(interactive>0 && interactive<=4, 'interactive props must be batched across the entire arena')
      arena.dispose()
      assert.equal(scene.children.length, 0)
      assert.equal(scene.fog, previousFog)
    }
  }
  assert.equal(names.size, 10)
  assert.equal(palettes.size, 10)
  assert.equal(layouts.size, 30)
})
