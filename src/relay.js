// Same interface as the part of PeerJS DataConnection used by Room.
// The relay can reconnect when Vercel rotates the function. Replay only
// unacknowledged game events, never stale movement or world snapshots.
export class Relay {
  constructor(token,host){
    this.key=(host?'host:':'guest:')+token
    this.handlers={}
    this.pending=new Map()
    this.sent=this.received=0
    this.connect()
  }
  on(event,fn){this.handlers[event]=fn}
  connect(){
    const url=new URL('/api/relay',location.href)
    url.protocol=location.protocol==='https:'?'wss:':'ws:'
    const ws=this.dataChannel=new WebSocket(url)
    ws.onopen=()=>ws.send(this.key)
    ws.onmessage=({data})=>{
      if(this.closed)return
      if(!this.paired){
        if(data!=='paired')return this.close()
        this.paired=true
        clearTimeout(this.expiry)
        this.expiry=null
        for(const packet of this.pending.values())ws.send(packet)
        if(!this.open){
          this.open=true
          this.handlers.open?.()
        }
        return
      }
      let frame
      try{frame=JSON.parse(data)}catch{return this.close()}
      if(!Array.isArray(frame)||!Number.isSafeInteger(frame[0]))return this.close()
      const [seq,packet]=frame
      if(seq<0){this.pending.delete(-seq);return}
      if(seq){
        ws.send(JSON.stringify([-seq]))
        if(seq<=this.received)return
        if(seq!==this.received+1)return this.close()
        this.received=seq
      }
      this.handlers.data?.(packet)
    }
    ws.onclose=()=>{
      if(this.closed)return
      this.paired=false
      this.expiry??=setTimeout(()=>this.close(),12000)
      this.retry=setTimeout(()=>this.connect(),300+Math.random()*350)
    }
  }
  send(packet){
    if(!this.open)return
    const transient=packet.type==='frame'||packet.type==='move'
    const seq=transient?0:++this.sent
    const data=JSON.stringify([seq,packet])
    if(seq)this.pending.set(seq,data)
    if(this.pending.size>256)return this.close()
    if(this.paired&&this.dataChannel.readyState===WebSocket.OPEN)this.dataChannel.send(data)
  }
  close(){
    if(this.closed)return
    this.closed=true
    this.open=false
    clearTimeout(this.retry)
    clearTimeout(this.expiry)
    this.dataChannel.close()
    this.handlers.close?.()
  }
}
