// Local NDJSON, with an explicit allow-list. Never serialize IPC requests or network responses.
const fs=require('node:fs'),path=require('node:path')
const fields=new Set(('version platform cpu ramGB threads gpu electron book run page pages source width height engine mode search backend stage status reason ms ocrMs translationMs layoutMs loadMs promptMs generationMs tokens inputTokens tokensSec count attempt from to recovered missed failed cues cue x y right bottom confidence lines en ru placed size rows originalChars translatedChars candidates rejected draft edited request networkMs memoryMB vramMB').split(' '))
function clean(value,depth=0){
 if(depth>4)return
 if(typeof value==='number'||typeof value==='boolean')return value
 if(typeof value==='string')return value.slice(0,1600)
  .replace(/(?:https?|file|data|blob):\S+|[a-z]:[\\/]\S+|sk-[a-z0-9_-]{8,}|[\w.+-]+@[\w.-]+\.[a-z]+/gi,'[hidden]')
  .replace(/(?:bearer|cookie|authorization|password|api[_ -]?key|token\s*[:=])\s*.*$/gi,'[hidden]')
 if(Array.isArray(value))return value.slice(0,250).map(x=>clean(x,depth+1))
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>fields.has(k)).map(([k,v])=>[k,clean(v,depth+1)]))
}
module.exports=function createJournal(folder,fallback,limit=8*1024*1024){
 let current,queue=Promise.resolve(),error=false
 const session=Date.now().toString(36)
 function append(dir,line){
  const file=path.join(dir,'Log.txt')
  if(fs.existsSync(file)){
   const info=fs.lstatSync(file)
   if(!info.isFile()||info.nlink>1)throw Error('invalid file')
   if(info.size+Buffer.byteLength(line)>limit)fs.renameSync(file,path.join(dir,'Log.previous.txt'))
  }
  fs.appendFileSync(file,line,{mode:0o600})
  current=dir
 }
 function log(event,details={}){
  try{
   if(!/^[A-Za-z.]{1,45}$/.test(event))return
   const line=JSON.stringify({time:new Date().toISOString(),session,event,...clean(details)})+'\r\n'
   queue=queue.then(()=>{
    try{append(current||folder,line)}
    catch{fs.mkdirSync(fallback,{recursive:true});append(fallback,line)}
    error=false
   }).catch(()=>{error=true})
  }catch{}
 }
 log.file=async()=>{await queue;return current&&!error?path.join(current,'Log.txt'):null}
 return log
}
