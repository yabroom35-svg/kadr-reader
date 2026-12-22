// Reuse the Windows prompts, output schema and parsing without the Electron transport.
const fs=require('fs')
const main=fs.readFileSync('../windows/main.js','utf8')
function part(start,end){
 const a=main.indexOf(start,main.indexOf("ipcMain.handle('ollama'")),b=main.indexOf(end,a)
 if(a<0||b<=a)throw Error('Update Android Qwen adapter')
 return main.slice(a,b)
}
const shared=part('const ids=pull?', 'const r=await fetch')+
 "const data=await request('chat',JSON.stringify(payload))\n if(data.error)return {error:String(data.error).slice(0,180)}\n"+
 part('const limited=data.done_reason','}catch{return {error:op===')
const mobile=fs.readFileSync('mobile.js','utf8').replace('/* SHARED_QWEN */',()=>shared)
const style=fs.readFileSync('../web/style.js','utf8')
 .replace('let fullScan=',()=>mobile+'\nlet fullScan=')
new Function(style)
fs.writeFileSync('build/assets/style.js',style)
fs.writeFileSync('build/assets/index.html',fs.readFileSync('../web/index.html','utf8').replace('Кадр 2.1.0','Кадр 2.2.0'))
