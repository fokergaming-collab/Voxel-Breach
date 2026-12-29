import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { createArena } from '../src/arena.js'
import { CUTS, FLIGHT_TIME, cutState, flyover } from '../src/flyover.js'
import { CHAPTERS, CHAPTER_SIZE } from '../src/campaign.js'

test('chapter cameras move continuously between covered cuts and land at the player eye', () => {
  const scene = new Scene()
  for (let i = 0; i < CHAPTERS; i++) {
    const stage = i * CHAPTER_SIZE + 1
    const arena = createArena(scene, stage, 9831)
    for (const [aspect, fov] of [[16 / 9, 94], [9 / 16, 70]]) {
      const camera = new PerspectiveCamera(fov, aspect)
      let last = 0, jumps = 0
      for (let frame = 0; frame <= Math.ceil(FLIGHT_TIME * 60); frame++) {
        const t = Math.min(FLIGHT_TIME, frame / 60)
        const previous = camera.position.clone()
        const rotation = camera.quaternion.clone()
        flyover(camera, arena, stage, t, fov)
        const p = camera.position
        assert.ok(Math.abs(p.x) < arena.bounds.maxX && Math.abs(p.z) < arena.bounds.maxZ && p.y >= 1.65)
        if (frame && (previous.distanceTo(p) > .3 || rotation.angleTo(camera.quaternion) > .05)) {
          assert.ok(last < CUTS[jumps] && t >= CUTS[jumps], 'unexpected jump at '+t+' on '+arena.theme)
          assert.equal(cutState(last).strength, 1)
          assert.equal(cutState(t).strength, 1)
          jumps++
        }
        last = t
      }
      assert.equal(jumps, CUTS.length)
      assert.equal(camera.fov, fov)
      assert.deepEqual(camera.position.toArray(), [arena.spawn.x, 1.65, arena.spawn.z])
      assert.ok(camera.getWorldDirection(new Vector3()).distanceTo(new Vector3(0, 0, -1)) < 1e-6)
      assert.equal(cutState(FLIGHT_TIME).strength, 0)
    }
    arena.dispose()
  }
})
