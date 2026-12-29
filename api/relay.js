import {createServer} from 'node:http'
import {WebSocketServer,WebSocket} from 'ws'

// Each guest shares a fresh token with the host in the PeerJS offer. Only
// unmatched sockets are indexed here. The game and roster stay on the host.
const waiting=new Map()
const server=createServer((req,res)=>res.writeHead(426).end())
const wss=new WebSocketServer({server,maxPayload:64*1024,perMessageDeflate:false,
  verifyClient:({origin,req})=>{
    try{return new URL(origin).host===req.headers.host}catch{return false}
  }
})

wss.on('connection',socket=>{
  let key,partner,bytes=0,messages=0
  let since=Date.now()
  // Sockets on different function instances retry until they meet.
  const timer=setTimeout(()=>socket.close(4000),2500)
  socket.on('error',()=>socket.terminate())
  socket.on('close',()=>{
    clearTimeout(timer)
    if(waiting.get(key)===socket)waiting.delete(key)
    partner?.close(4000)
  })
  socket.pair=other=>{
    clearTimeout(timer)
    partner=other
    socket.send('paired')
  }
  socket.on('message',(data,binary)=>{
    if(socket.readyState!==WebSocket.OPEN)return
    if(binary)return socket.close(1003)
    if(!key){
      const match=/^(host|guest):([a-f0-9-]{36})$/.exec(data.toString())
      if(!match)return socket.close(1008)
      const [,role,token]=match
      key=role+':'+token
      const otherKey=(role==='host'?'guest:':'host:')+token
      const other=waiting.get(otherKey)
      if(other?.readyState===WebSocket.OPEN){
        waiting.delete(otherKey)
        other.pair(socket)
        socket.pair(other)
      }else{
        if(waiting.has(key)||waiting.size>=256)return socket.close(4000)
        waiting.set(key,socket)
      }
      return
    }
    if(Date.now()-since>=1000){since=Date.now();bytes=messages=0}
    bytes+=data.length
    if(!partner||++messages>200||bytes>1024*1024)return socket.close(1008)
    if(partner.bufferedAmount>512*1024)return socket.close(4000)
    if(partner.readyState===WebSocket.OPEN)partner.send(data,{binary:false})
  })
})

export default server
