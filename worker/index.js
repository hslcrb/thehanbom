import { WorkerEntrypoint } from 'cloudflare:workers'
import { meshApi, subject, fail, sites } from '../mesh/edge.js'
import { handlePresence } from './presence.js'
import { fenceApi } from './fence.js'
export { PresenceRoom } from './presence.js'
export { FenceWall } from './fence.js'

export class MeshDirectory extends WorkerEntrypoint {
  async highlight() {
    const wall = this.env.FENCE_WALL.getByName('campus-v1')
    const {count} = await (await wall.fetch('https://fence.internal/count')).json()
    return {id:'school', detail:'소원 담장에 걸린 리본과 자물쇠 ' + count + '개'}
  }
}

export default {
  async fetch(request, env) {
    const {pathname, origin} = new URL(request.url)
    try {
      if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
      if (pathname.startsWith('/api/mesh/')) return meshApi(request, env, 'school')
      if (pathname === '/api/presence') return handlePresence(request, env)
      if (pathname === '/api/fence') {
        // Keep public reads available even during an identity outage.
        let owner = null
        if (origin === sites.school[1]) {
          try { owner = await subject(request, env) }
          catch { if (request.method !== 'GET') return fail(503) }
        }
        return fenceApi(request, env, owner)
      }
      return fail(404)
    } catch { return fail(503) }
  }
}
