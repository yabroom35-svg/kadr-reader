// Exercise the Electron/Ollama boundary without sending pages to any server.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const source=fs.readFileSync(__dirname+'/../windows/main.js','utf8')
let handler,requests=[]
vm.runInNewContext(source.slice(source.indexOf("ipcMain.handle('ollama'")),{
 journal:()=>{},ipcMain:{handle:(name,h)=>{handler=h}},trusted:()=>true,AbortSignal,
 fetch:async(url,opts)=>{
  const body=JSON.parse(opts.body)
  requests.push(body)
  if(body.messages[1]?.content.includes('LIMIT_TEST'))return {ok:true,json:async()=>({done_reason:'length',message:{content:'{"1":"...'}})}
  const content=body.model==='translategemma:4b'?'Привет!':JSON.stringify({'2':'Мир','1':'Привет'})
  return {ok:true,json:async()=>({message:{content}})}
 }
})
;(async()=>{
 const a=await handler(null,'chat','translategemma:4b',['Hello!'],[])
 assert.equal(a.ru[0],'Привет!')
 assert(requests[0].messages[0].content.endsWith('Russian:\n\n\nHello!'))
 assert.equal(requests[0].format,undefined)
 const b=await handler(null,'chat','qwen3:8b',['Hello','World'],[])
 assert.equal(b.ru.join(' '),'Привет Мир')
 await handler(null,'chat','qwen3:8b',['[[N1]]!','Run!'],[],{nameHints:[['Шторм'],[]]})
 assert.deepEqual(JSON.parse(requests[2].messages[1].content).cast,{'1':['Шторм']})
 await handler(null,'chat','qwen3-vl:4b',['Hello'],[],{image:'/9j/test'})
 assert.equal(requests[3].messages[1].images[0],'/9j/test')
 await handler(null,'chat','qwen3:8b',['Hello'],[],{image:'/9j/test'})
 assert.equal(requests[4].messages[1].images,undefined)
 const limited=await handler(null,'chat','qwen3-vl:4b',['LIMIT_TEST'],[])
 assert.equal(limited.reason,'length')
 assert.equal(limited.retryable,true)
 console.log('Ollama payloads OK')
})()
