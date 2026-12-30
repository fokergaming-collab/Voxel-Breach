import {defineConfig} from 'vite'
import relay from './api/relay.js'
import {localRanking} from './server/localRanking.js'

function attachRelay(vite){
  const board=localRanking(process.env.VB_RANK_DB||'.cache/ranking.sqlite')
  vite.middlewares.use('/api/ranking',board.handler)
  vite.httpServer?.once('close',board.close)
  vite.httpServer?.on('upgrade',(req,socket,head)=>{
    if(req.url==='/api/relay')relay.emit('upgrade',req,socket,head)
  })
}

export default defineConfig({
  server:{fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.cache/**']}},
  plugins:[{name:'coop-relay',configureServer:attachRelay,configurePreviewServer:attachRelay}],
  build:{rollupOptions:{output:{
    manualChunks(id){
      if(id.includes('node_modules/three/'))return 'three'
    }
  }}}
})
