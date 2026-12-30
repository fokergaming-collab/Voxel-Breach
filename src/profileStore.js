// Guests and 2.9.1 profiles keep their original keys. Signed-in players use
// a private in-memory snapshot with a per-account outbox for interrupted saves.
const fields=['stats','mastery','revenge','slot1','slot2','slot3']
let active
export const accountName=()=>active?.displayName??active?.name
export const profile=()=>active
const draftKey=name=>'vb1.pending.'+name
export function guestData(){
  const data={}
  for(const field of fields){
    const value=localStorage.getItem('vb1.'+field)
    if(value!==null)data[field]=JSON.parse(value)
  }
  return data
}
export function imported(data){
  // Remove only the local values just transferred. Other tabs might have
  // changed one of them while the server was processing the request.
  try{
    for(const field of fields){
      if(data[field]&&localStorage.getItem('vb1.'+field)===JSON.stringify(data[field]))
        localStorage.removeItem('vb1.'+field)
    }
  }catch{}
}
function persist(){
  if(!active)return
  try{
    if(active.dirty)localStorage.setItem(draftKey(active.name),JSON.stringify({
      revision:active.revision,cloud:active.cloud
    }))
    else localStorage.removeItem(draftKey(active.name))
    active.storageError=false
  }catch{active.storageError=true}
}
export function activateProfile(data,useDraft=true){
  active=null
  if(!data)return
  const {name,cloud,revision}=data
  let pending
  if(useDraft){
    try{pending=JSON.parse(localStorage.getItem(draftKey(name)))}catch{}
  }
  active={name,displayName:data.displayName,cloud,revision,dirty:false,changes:0}
  if(pending?.cloud&&JSON.stringify(pending.cloud)!==JSON.stringify(cloud)){
    active.cloud=pending.cloud
    active.revision=pending.revision
    active.dirty=true
    if(revision!==pending.revision)active.conflict=data
  }else if(pending||!useDraft)persist()
}
export function synced(player,changes,revision){
  if(player!==active)return
  active.revision=revision
  active.dirty=active.changes!==changes
  persist()
}
export function retryLocal(){
  active.revision=active.conflict.revision
  active.conflict=null
  persist()
}
function update(k,value){
  const field=k.slice(4)
  if(!fields.includes(field))throw Error('Unknown save field')
  if(value===null)delete active.cloud[field]
  else active.cloud[field]=JSON.parse(value)
  active.dirty=true
  active.changes++
  persist()
}
export const gameStorage={
  getItem(k){
    if(!active)return localStorage.getItem(k)
    return JSON.stringify(active.cloud[k.slice(4)])??null
  },
  setItem(k,value){
    if(!active)return localStorage.setItem(k,value)
    update(k,value)
  },
  removeItem(k){
    if(!active)return localStorage.removeItem(k)
    update(k,null)
  }
}
