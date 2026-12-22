const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('desktop',{
 log:(event,data)=>ipcRenderer.send('journal',event,data),
 locateLog:()=>ipcRenderer.invoke('journal-location'),
 warm:model=>ipcRenderer.invoke('ollama','warm',model),
 onPage(fn){ipcRenderer.on('snapshot',(_,payload)=>fn(payload))},
 ollama:(op,model,lines,previous,meta)=>ipcRenderer.invoke("ollama",op,model,lines,previous,meta),
 turn(step){ipcRenderer.send('turn-site',step)},
 configure(key,limit){return ipcRenderer.invoke('openai-configure',key,limit)},
 translate(data){return ipcRenderer.invoke('openai-request',data)}
})
