if(window.KadrBridge?.localRequest){
 let seq=0
 const pending=new Map()
 window.localReply=(id,raw)=>{pending.get(id)?.(raw);pending.delete(id)}
 const request=(op,body='')=>new Promise((resolve,reject)=>{
  const id=++seq
  pending.set(id,raw=>{
   try{if(!raw)throw Error();resolve(JSON.parse(raw))}catch{reject(Error())}
  })
  KadrBridge.localRequest(id,op,body)
 })
 window.phoneLocal={ollama:async(op,model,lines,previous,meta)=>{
  try{
   if(op==='tags')return {installed:(await request('tags')).models.some(m=>m.name===model)}
   if(!['chat','edit','repair'].includes(op))throw Error()
   const pull=false
   /* SHARED_QWEN */
  }catch{return {error:'Проверьте, запущена ли ollama serve в Termux. Если не хватает памяти, выберите Qwen3 4B.'}}
 }}
 const selector=$('localModel')
 while(selector.length>2)selector.remove(2)
 $('localPanel').querySelector('h3').textContent='Ollama на телефоне'
 const help=document.createElement('details')
 help.innerHTML='<summary>Как настроить Termux</summary><p>Установите Termux из F-Droid. В Termux выполните по очереди</p><code>pkg update<br>pkg install ollama<br>ollama serve</code><p>В новой сессии Termux (смахните от левого края → NEW SESSION) скачайте модель</p><code>ollama pull qwen3:4b</code><p>Для 8B замените 4b на 8b. Дождитесь success. Оставьте сервер запущенным и нажмите «Проверить». После перезапуска достаточно ollama serve.</p>'
 $('localPanel').querySelector('h3').after(help)
 $('finder').nextElementSibling.textContent='В режиме «Комиксы» PP-OCRv5 перепроверяет сомнительные строки. При нехватке памяти выберите быстрый поиск.'
}
