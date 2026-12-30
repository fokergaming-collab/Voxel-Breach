import {get,put,BlobPreconditionFailedError} from '@vercel/blob'
import {rankingHandler} from '../server/ranking.js'

const path=process.env.VERCEL_ENV==='production'?'ranking/v1.json':'ranking/preview-v1.json'
const options={access:'private',contentType:'application/json',addRandomSuffix:false}

export default rankingHandler({
  async read(){
    const result=await get(path,{access:'private',useCache:false})
    if(!result)return {players:[],version:null}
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
