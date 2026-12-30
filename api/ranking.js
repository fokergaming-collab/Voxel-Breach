import {get,put,BlobPreconditionFailedError} from '@vercel/blob'
import {rankingHandler} from '../server/ranking.js'

const prefix=process.env.VERCEL_ENV==='production'?'ranking/':'ranking/preview-'
const path=prefix+'v2.json'
const options={access:'private',contentType:'application/json',addRandomSuffix:false}

export default rankingHandler({
  async read(){
    const result=await get(path,{access:'private',useCache:false,headers:{'accept-encoding':'identity'}})
    // Seed the first account transaction from the original ranking. Leave
    // the old deployment and its unclaimed-name backup isolated from v2.
    if(!result){
      const old=await get(prefix+'v1.json',{access:'private',useCache:false})
      return {players:old?await new Response(old.stream).json():[],version:null}
    }
    if(!result.blob.etag)throw new Error('Missing ranking version')
    return {players:await new Response(result.stream).json(),version:result.blob.etag}
  },
  async write(version,players){
    try{
      await put(path,JSON.stringify(players),version?{...options,ifMatch:version}:options)
      return true
    }catch(error){
      if(error instanceof BlobPreconditionFailedError)return false
      // A concurrent first registration may have created the file.
      if(!version&&await get(path,{access:'private',useCache:false}))return false
      throw error
    }
  }
})
