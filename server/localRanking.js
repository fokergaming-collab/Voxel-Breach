import {mkdirSync} from 'node:fs'
import {dirname} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {rankingHandler} from './ranking.js'

// Local Vite instances share a durable test board, isolated from production.
export function localRanking(file){
  mkdirSync(dirname(file),{recursive:true})
  const db=new DatabaseSync(file)
  db.exec(`PRAGMA busy_timeout=2000;
    CREATE TABLE IF NOT EXISTS board(id INTEGER PRIMARY KEY, version INTEGER, players TEXT);
    INSERT OR IGNORE INTO board VALUES(1,0,'[]');`)
  const read=db.prepare('SELECT players,version FROM board WHERE id=1')
  const write=db.prepare('UPDATE board SET version=version+1,players=? WHERE id=1 AND version=?')
  const handler=rankingHandler({
    read(){
      const {players,version}=read.get()
      return {players:JSON.parse(players),version}
    },
    write(version,players){return write.run(JSON.stringify(players),version).changes===1}
  })
  return {handler,close:()=>db.close()}
}
