import {defineConfig} from 'vite'
import relay from './api/relay.js'

function attachRelay(vite){
  vite.httpServer?.on('upgrade',(req,socket,head)=>{
    if(req.url==='/api/relay')relay.emit('upgrade',req,socket,head)
  })
}

export default defineConfig({
  plugins:[{name:'coop-relay',configureServer:attachRelay,configurePreviewServer:attachRelay}],
  build:{rollupOptions:{output:{
    manualChunks(id){
      if(id.includes('node_modules/three/'))return 'three'
    }
  }}}
})
