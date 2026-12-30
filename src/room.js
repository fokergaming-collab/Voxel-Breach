import {sizeForMode} from './rankRules.js'
import {Relay} from './relay.js'

// PeerJS brokers the offer. The host runs the game over WebRTC or a paired socket.
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
// Only peers enforcing the same save rules can share a room.
const prefix='vbreach-310-roster3-'
export function roomCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(7)),v=>alphabet[v%32]).join('')
}
export function normalizeCode(code){
  const clean=code.toUpperCase().replace(/[\s-]/g,'')
  return clean.length===7&&[...clean].every(v=>alphabet.includes(v))?clean:''
}
const problems={
  'peer-unavailable':'Nie ma takiego pokoju. Sprawdź kod lub poproś o nowy.',
  'unavailable-id':'Kod jest zajęty. Utwórz pokój jeszcze raz.',
  'browser-incompatible':'Ta przeglądarka nie obsługuje połączeń WebRTC.',
  full:'W pokoju jest już czterech graczy.',
  limit:'Ten zapis wymaga mniejszej drużyny. Wszystkie miejsca są zajęte.',
  started:'Drużyna jest już w grze. Poczekaj na następny pokój.',
  lost:'Utracono połączenie z gospodarzem.',
  bye:'Gospodarz zamknął pokój.',
  timeout:'Połączenie trwa zbyt długo. Sprawdź sieć i spróbuj ponownie.'
}

export class Room {
  constructor(code,events,mode=null){
    this.requiredSize=sizeForMode(mode)
    this.host=!code
    this.code=code||roomCode()
    this.id=this.host?0:null
    this.members=[0]
    this.events=events
    this.links=new Map()
    this.attempts=new Set()
  }
  get canLaunch(){
    return this.host&&!this.playing&&this.members.length>=2&&
      (!this.requiredSize||this.members.length===this.requiredSize)
  }
  async open(){
    this.timeout=setTimeout(()=>this.fail('timeout'),18000)
    try{
      const {Peer}=await import('peerjs')
      if(this.closed)return
      const peer=this.peer=new Peer(this.host?prefix+this.code:crypto.randomUUID(),{
        secure:true,config:{iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]}
      })
      peer.on('error',e=>{
        if(this.closed||this.playing||e.type==='webrtc'&&this.attempts.size)return
        if(this.host&&this.ready&&e.type!=='network'&&e.type!=='server-error')return
        this.fail(e.type)
      })
      peer.on('connection',c=>{
        if(!this.host||this.closed){c.close();return}
        if(this.attempts.size>=8){c.close();return}
        this.negotiate(c,c.metadata?.relay)
      })
      peer.on('open',()=>{
        if(this.closed||this.ready)return
        if(this.host)this.roster()
        else{
          const relay=crypto.randomUUID()
          this.negotiate(peer.connect(prefix+this.code,{reliable:true,serialization:'json',metadata:{relay}}),relay)
        }
      })
    }catch{this.fail('network')}
  }
  negotiate(direct,token){
    // The host chooses the first open transport. The guest waits for the
    // host's answer on that transport, so a late ICE success can't add a ghost.
    let relay
    const fallback=setTimeout(()=>{
      if(!/^[a-f0-9-]{36}$/.test(token))return
      if(!this.host)this.events.relay?.()
      relay=new Relay(token,this.host)
      listen(relay)
    },2800)
    const deadline=setTimeout(()=>finish(),18000)
    const finish=(chosen,first)=>{
      if(!this.attempts.delete(finish))return
      clearTimeout(fallback)
      clearTimeout(deadline)
      if(chosen!==direct)direct.close()
      if(chosen!==relay)relay?.close()
      if(!chosen)return
      if(!this.host){this.bind(chosen,0,first);return}
      const id=[1,2,3].find(n=>!this.links.has(n))
      if(this.playing||!id||id>=(this.requiredSize||4)){
        chosen.send({type:'reject',reason:this.playing?'started':!id?'full':'limit'})
        setTimeout(()=>chosen.close(),500)
        return
      }
      this.bind(chosen,id)
      chosen.send({type:'accept',id})
      this.roster()
    }
    const listen=c=>{
      if(this.host)c.on('open',()=>finish(c))
      else c.on('data',m=>finish(c,m))
    }
    this.attempts.add(finish)
    listen(direct)
  }
  bind(c,id,first){
    this.links.set(id,c)
    const receive=m=>{
      if(this.closed||!m||typeof m.type!=='string'||this.links.get(id)!==c)return
      if(m.type==='bye'){this.drop(id);return}
      if(!this.host&&!this.playing){
        if(m.type==='reject'){this.fail(m.reason);return}
        if(m.type==='accept'&&[1,2,3].includes(m.id))this.id=m.id
        if(m.type==='roster'&&Array.isArray(m.members)&&m.members.includes(this.id)&&
          m.members.length<=4&&m.members.every(n=>[0,1,2,3].includes(n))){
          this.requiredSize=[2,3,4].includes(m.requiredSize)?m.requiredSize:0
          this.members=m.members
          this.connected()
          return
        }
      }
      if(this.ready)this.events.receive(id,m)
    }
    c.on('data',receive)
    const remove=()=>{if(this.links.get(id)===c)this.drop(id,true)}
    c.on('close',remove)
    c.on('error',remove)
    if(first)receive(first)
  }
  drop(id,lost=false){
    if(this.closed)return
    if(!this.host){this.fail(lost?'lost':'bye');return}
    const link=this.links.get(id)
    this.links.delete(id)
    link?.close()
    this.roster()
  }
  roster(){
    this.members=[0,...this.links.keys()].sort()
    if(this.playing){this.events.changed();return}
    this.send({type:'roster',members:this.members,requiredSize:this.requiredSize})
    this.connected()
  }
  connected(){
    clearTimeout(this.timeout)
    this.ready=true
    this.events.changed()
  }
  send(packet,to,transient=false){
    for(const [id,c] of this.links){
      if(to!=null&&to!==id||!c.open)continue
      // Let stale movement frames drop before they queue behind a slow peer.
      if(transient&&c.dataChannel?.bufferedAmount>32000)continue
      c.send(packet)
    }
  }
  fail(reason){
    if(this.closed)return
    this.close()
    this.events.error(problems[reason]||'Nie udało się połączyć z pokojem. Sprawdź dostęp do internetu.')
  }
  close(){
    if(this.closed)return
    this.closed=true
    clearTimeout(this.timeout)
    for(const cancel of this.attempts)cancel()
    this.send({type:'bye'})
    const peer=this.peer
    setTimeout(()=>{
      for(const c of this.links.values())c.close()
      peer?.destroy()
    },250)
  }
}
