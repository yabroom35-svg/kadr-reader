function readerOCR(){
 const lib=new URL('lib/',location.href).href
 const create=()=>Tesseract.createWorker('eng',1,{workerPath:lib+'worker.js',corePath:lib+'core.js',langPath:lib,cacheMethod:'none'})
 const primary=create()
 if(!window.desktop&&!(window.phoneLocal&&localEngine))return primary
 const secondary=create().catch(()=>null)
 return primary.then(worker=>{
  worker.sparse=secondary
  return worker
 })

}
let area,undo=[],custom=false
function sample(){
 const [x,y,w,h]=area, pixels=ctx.getImageData(x,y,w,h).data,colors=new Map()
 for(let i=0;i<pixels.length;i+=4){
 const key=(pixels[i]>>4)*256+(pixels[i+1]>>4)*16+(pixels[i+2]>>4)
 let a=colors.get(key)||[0,0,0,0];a[0]++;for(let j=1;j<4;j++)a[j]+=pixels[i+j-1];colors.set(key,a)
 }
 let palette=[...colors.values()].sort((a,b)=>b[0]-a[0]).map(a=>a.slice(1).map(v=>Math.round(v/a[0])))
 const bg=palette[0],ink=palette.find(a=>a.reduce((s,v,i)=>s+Math.abs(v-bg[i]),0)>360)||[0,0,0]
 const hex=a=>'#'+a.map(v=>v.toString(16).padStart(2,'0')).join('')
 $('bg').value=hex(bg);$('ink').value=hex(ink)
 $('upper').checked=true;$('family').value='Neucha';$('weight').checked=ink!==palette[0]&&[...colors.values()].filter(a=>a.slice(1).reduce((s,v,i)=>s+Math.abs(v/a[0]-bg[i]),0)>360).reduce((s,a)=>s+a[0],0)/(w*h)>.25
 $('slant').checked=false
}
$('fontFile').onchange=async e=>{
 try{let f=new FontFace('Personal',await e.target.files[0].arrayBuffer());await f.load()
 if(custom)document.fonts.delete(custom);custom=f;document.fonts.add(f)
 $('personal').disabled=false;$('family').value='Personal'}catch{alert('Проверьте файл шрифта')}
}
$('paint').onclick=async()=>{
 let t=$('ru').value.trim();if(!area||!t)return
 if($('upper').checked)t=t.toUpperCase()
 const [x,y,w,h]=area
 await document.fonts.load('20px '+$('family').value)
 let lines=[],size=Math.min(300,Math.floor(h*.9)),step
 ctx.save()
 for(;size>=5;size--){
 ctx.font=($('slant').checked?'italic ':'')+($('weight').checked?'bold ':'')+size+'px '+$('family').value
 step=size*1.12;lines=[]
 for(let row of t.split('\n')){
 let line=''
 for(let word of row.split(/\s+/)){
 let next=line?line+' '+word:word
 if(line&&ctx.measureText(next).width>w*.94){lines.push(line);line=word}else line=next
 }lines.push(line)}
 if(lines.length*step<=h&&lines.every(l=>ctx.measureText(l).width<=w*.94))break
 }
 if(size<5){ctx.restore();alert('Сократите перевод или выделите область побольше.');return}
 undo.push([ctx.getImageData(x,y,w,h),x,y]);if(undo.length>10)undo.shift()
 ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.fillStyle=$('bg').value;ctx.fillRect(x,y,w,h)
 ctx.fillStyle=$('ink').value;ctx.textAlign='center';ctx.textBaseline='middle'
 lines.forEach((l,i)=>ctx.fillText(l,x+w/2,y+h/2+(i-(lines.length-1)/2)*step))
 ctx.restore();$('panel').close();$('undo').hidden=false
}
$('undo').onclick=()=>{if(undo.length)ctx.putImageData(...undo.pop());$('undo').hidden=!undo.length}
async function getTranslator(){
 const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js')
 env.allowLocalModels=false
 env.backends.onnx.wasm.numThreads=1
 env.backends.onnx.wasm.wasmPaths='https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/'
 return pipeline('translation','Xenova/opus-mt-en-ru')
}
$('neural').onclick=async()=>{
 const q=$('phrase').value.trim(),r=$('result'),j=++job
 if(!q||q.length>500){r.textContent='Введите одну реплику до 500 символов.';return}
 $('neural').disabled=true
 r.textContent='Подготовка модели… Первая загрузка может занять несколько минут.'
 try{
  const translated=await comicTranslation(q)
  if(j!==job)return
  r.textContent='Переводим на устройстве…'
  if(!translated)throw Error()
  $('ru').value=translated
  r.textContent=area?'Проверьте нейроперевод.':translated
 }catch(e){console.error(e);if(j===job)r.textContent='Не удалось запустить модель. Проверьте соединение и свободную память или нажмите «Перевести».'}
 finally{$('neural').disabled=false}
}
async function renderPage(f,i){const c=document.createElement('canvas'),ctx=c.getContext('2d');
 if(f){let im=await createImageBitmap(f.async?await f.async('blob'):f);
 let scale=Math.min(1,3000/Math.max(im.width,im.height));c.width=im.width*scale;c.height=im.height*scale;ctx.drawImage(im,0,0,c.width,c.height);im.close()}
 else drawDemo(c,ctx,i)
return c}
let book,run=0,mode=false,paused=false,processing=false,cache=new Map(),source='',visible=true
let pristine=null
const statusLine=t=>$('progress').textContent=source+t
function reviewed(collection,i){
 const rows=collection.notes?.[collection[i]?.name]
 if(!Array.isArray(rows)||rows.length>80||!rows.length)return
 const groups=[]
 for(const row of rows){
  if(!Array.isArray(row))return
  const [text,ru,raw,bg]=row
  if(typeof text!=='string'||typeof ru!=='string'||!ru.trim()||ru.length>900||text.length>900||!Array.isArray(raw)||!raw.length||raw.length>40)return
  const boxes=[]
  for(const box of raw){
   if(!Array.isArray(box)||box.length!==4||!box.every(Number.isInteger))return
   const [l,t,r,b]=box
   if(l<0||r>813||t<0||b>1250||l>=r||t>=b)return
   boxes.push(box.map(v=>2*v))
  }
  const x0=Math.min(...boxes.map(b=>b[0])),x1=Math.max(...boxes.map(b=>b[2]))
  const y0=Math.min(...boxes.map(b=>b[1])),y1=Math.max(...boxes.map(b=>b[3]))
  const spans=Array.from({length:y1-y0},(_,j)=>{
   const y=y0+j
   const box=boxes.find(b=>b[1]<=y&&b[3]>y)
   return box?[box[0],box[2]]:[x0,x1]
  })
  groups.push({text,ru,x0,x1,y0,y1,spans,boxes,h:Math.min(36,y1-y0),bg:bg==='yellow'?'#ffec00':'#fff'})
 }
 return Object.assign(groups,{proofread:true,detected:groups.slice(),transcript:groups.slice(),missed:0})
}
function onPageReady(){
 if(book!==pages){
  if(plan&&!(plan.online&&pages.note))endPlan()
  logBook++;detectedPages.clear();book=pages;run++;mode=false;paused=false;cache.clear();source=pages.note||''
 }
 if(!cache.has(index)&&c.width===1626&&c.height===2500){
  const manual=reviewed(pages,index)
  if(manual){cache.set(index,manual);logResult(index,manual,'proofread')}
 }
 trace('view',index,{width:c.width,height:c.height,source:pages.note?'comx':pages[index]?.async?'archive':'image',status:cache.has(index)?'ready':'new'})
 $('readText').hidden=$('review').hidden=true; visible=true;$('original').hidden=true;$('ahead').hidden=true;$('auto').disabled=false
 statusLine(localEngine||'Перевод на устройстве · первая загрузка ≈130 МБ')
 if(plan||cache.has(index))displayPage()
 if(plan){$('ahead').hidden=true;translateOpened()}
 else if(mode){displayPage();pump()}
}
function displayPage(){
 const entries=cache.get(index)
 $('ahead').hidden=!mode||pages.length<2||cache.size===pages.length
 $('ahead').textContent=paused?'Продолжить':'Пауза'
 $('auto').disabled=mode&&!entries&&!paused
 $('review').hidden=$('original').hidden=!entries?.length
 $('readText').hidden=!(entries?.transcript?.length||entries?.length)
 $('original').textContent=visible?'Оригинал':'Показать перевод'
 if(pristine){ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(pristine,0,0);if(entries&&visible)for(const item of entries)drawTranslation(item)}
 updateProgress()
}
function updateProgress(){
 const n=cache.get(index)?.length,missed=cache.get(index)?.missed
 const gaps=[...cache].filter(([,v])=>v.failed).map(([i])=>i+1).sort((a,b)=>a-b)
 const notice=gaps.length?' · Пропуски на стр. '+gaps.slice(0,8).join(', ')+(gaps.length>8?'…':''):''
 statusLine((cache.get(index)?.proofread?'Вычитанный перевод · ':'')+(cache.get(index)?.cloud?'OpenAI · ':'')+(n===undefined?(paused?'Пауза':'Распознаём и переводим…'):cache.get(index)?.failed&&!n?'Перевод не получен. Нажмите «Перевести страницу»':n?'Заменено реплик: '+n:cache.get(index)?.transcript?.length?'Перевод в разделе «Текст»':'Реплик не найдено. Попробуйте выделить текст.')+(missed?' · Без замены: '+missed:'')+(pages.length>1?' · Обработано '+cache.size+' из '+pages.length+(paused?' · Пауза':''):'')+(cache.get(index)?.timing||'')+notice)
}
$('original').onclick=()=>{
 visible=!visible;undo=[];$('undo').hidden=true;displayPage()
}
$('ahead').onclick=()=>{paused=!paused;run++;$('ahead').textContent=paused?'Продолжить':'Пауза';$('auto').disabled=!paused&&!cache.has(index);updateProgress();pump()}
$('auto').onclick=()=>{
 endPlan();select(false);mode=true;paused=false;visible=true;cache.delete(index);run++;displayPage();pump()
}
let inference
function neuralText(text){
 if(!inference){
  const code=getTranslator.toString()+`
  let translator
  onmessage=async e=>{
   try{translator??=getTranslator();const t=await translator
    const [r]=await t(e.data,{max_new_tokens:160,num_beams:3,no_repeat_ngram_size:4});postMessage(r.translation_text)
   }catch(err){console.error(err);postMessage(null)}
  }`
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
  inference=new Worker(url);URL.revokeObjectURL(url)
 }
 return new Promise((resolve,reject)=>{
  inference.onmessage=e=>e.data?resolve(e.data):reject(Error('model'))
  inference.onerror=()=>reject(Error('worker'))
  inference.postMessage(text)
 })
}
let pageOCR
async function pump(){
 if(processing||!mode||paused||cache.size===pages.length)return
 processing=true
 let activePage=index
 const id=run,collection=book
 try{
  await document.fonts.load('20px Neucha')
  while(id===run&&collection===pages&&!paused&&cache.size<pages.length){
   let i=index;while(cache.has(i))i=(i+1)%pages.length
   activePage=i;trace('queue',i,{count:cache.size})
   const manual=reviewed(collection,i)
   if(manual){
    cache.set(i,manual);logResult(i,manual,'proofread')
    if(i===index&&!loading)displayPage();else updateProgress()
    continue
   }
   const pending=lookahead
   lookahead=null
   const ready=pending?.id===id&&pending.i===i?await pending.task:await preparePage(collection,i,id)
   if(id!==run)return
   if(ready.error)throw ready.error
   const {groups,key}=ready
   detectedPages.set(i,groups)
   if(ready.results&&(!ready.preparedEngine||ready.preparedEngine===localEngine)){
    const fitted=ready.results.filter(g=>letterLayout(g,ctx))
    cache.set(i,Object.assign(fitted,{detected:groups,transcript:ready.results,missed:groups.length-fitted.length,timing:' · Из кэша'}))
    logResult(i,cache.get(i),'disk')
    if(i===index&&!loading)displayPage();else updateProgress()
    if(cache.size===pages.length)$('ahead').hidden=true
    continue
   }
   const results=[]
   if(localEngine&&!lookahead&&cache.size+1<collection.length){
    let next=(i+1)%collection.length
    while(cache.has(next))next=(next+1)%collection.length
    if(!collection.notes?.[collection[next]?.name])lookahead={id,i:next,task:preparePage(collection,next,id).catch(error=>({error}))}
   }
   if(localEngine&&i===index)statusLine(localEngine+' · Перевод страницы…')
   const translatedAt=performance.now()
   const local=localEngine?await localLines(groups,i,drafts=>{
    if(id!==run||i!==index||loading||!visible||!pristine||collection!==pages)return
    ctx.clearRect(0,0,c.width,c.height)
    ctx.drawImage(pristine,0,0)
    drafts.forEach((ru,j)=>{if(ru&&sensible(groups[j].text,ru))drawTranslation({...groups[j],ru})})
    $('original').hidden=false
    statusLine('Предварительный перевод · Идёт редактура…')
   }):null
   for(const [n,group] of groups.entries()){
    if(id!==run)return
    if(!local&&i===index)statusLine('Перевод '+(results.length+1)+' / '+groups.length+' · первая загрузка модели может занять несколько минут')
    const ru=local?local[n]:await comicTranslation(group.text)
    if(id!==run)return
    if(sensible(group.text,ru)&&(/[а-яё]/i.test(ru)||local&&ru.trim()))results.push({...group,ru})
   }
   if(id!==run||collection!==pages)return
   const layoutAt=performance.now()
   const fitted=results.filter(g=>letterLayout(g,ctx))
   fitted.missed=groups.length-fitted.length;fitted.detected=groups;fitted.transcript=results
   fitted.failed=groups.length-results.length
   fitted.timing=(backupActive?' · Резерв '+localEngine:'')+(local?.recovered?' · Повторная обработка':'')+' · Поиск '+(ready.ms?(ready.ms/1000).toFixed(1)+' с':'из памяти')+' · Перевод '+((performance.now()-translatedAt)/1000).toFixed(1)+' с'+(finder==='neural'&&paddleBackend?' · '+paddleBackend:'')
   if(key&&ready.preparedEngine===localEngine&&groups.length&&results.length===groups.length)void savedPage(key,{groups,results})
   cache.set(i,fitted)
   logResult(i,fitted,'automatic',{ocrMs:Math.round(ready.ms||0),translationMs:Math.round(layoutAt-translatedAt),layoutMs:Math.round(performance.now()-layoutAt),recovered:!!local?.recovered})
   if(i===index&&!loading)displayPage();else updateProgress();if(cache.size===pages.length)$('ahead').hidden=true
  }
 }catch(e){
  trace('queueError',activePage,{reason:failureKind(e)})
  console.error(e);inference?.terminate();inference=null;pageOCR=null
  if(id===run){paused=true;$('auto').disabled=false;$('ahead').textContent='Продолжить';statusLine(e.message?.startsWith('Ollama:')?e.message:'Не удалось обработать страницу. Проверьте интернет и память, затем повторите.')}
 }finally{if(lookahead){await lookahead.task;lookahead=null}processing=false;if(mode&&!paused&&book===pages&&cache.size<pages.length)setTimeout(pump,50)}
}
const memory=new Map()
function phrases(text){
 const parts=text.match(/.+?(?:[!?]+[”"']?(?=\s|$)|[.]+[”"']?(?=\s|$)|$)/g)||[text]
 const result=[]
 for(const raw of parts){
  const last=result[result.length-1]
  if(last&&/(?:\b(?:mr|mrs|ms|prof|dr|st|sr|jr|capt|gen)|\b[A-Z])\.$/i.test(last))result[result.length-1]+=' '+raw.trim()
  else if(raw.trim())result.push(raw.trim())
 }
 return result
}
let serial=Promise.resolve()
function comicTranslation(text){
 const input=sentence(cleanLine(text))
 if(memory.has(input))return Promise.resolve(memory.get(input))
 const translate=async()=>{
  const parts=phrases(input)
  let output=[]
  for(const phrase of parts){
   let result=memory.get(phrase)
   if(!result){
    result=(await neuralText(phrase)).trim().replace(/\s+([!?.,])/g,'$1')
    if(!/[а-яё]/i.test(result))result=(await neuralText(phrase.toUpperCase())).trim()
    if(!/[а-яё]/i.test(result)||result.length>Math.max(48,phrase.length*3.5))return ''
    memory.set(phrase,result)
   }
   output.push(result)
  }
  const ru=output.join(' ')
  if(ru)memory.set(input,ru)
  return ru
 }
 const answer=serial.then(translate)
 serial=answer.catch(()=>{inference?.terminate();inference=null})
 return answer
}
function issueKey(collection=pages){
 return 'issue2:'+JSON.stringify([collection.title||'',collection.length,collection[0]?.name||''])
}
function issueData(){
 try{return JSON.parse(localStorage.getItem(issueKey()))||{}}catch{return {}}
}
function saveIssue(data){
 try{localStorage.setItem(issueKey(),JSON.stringify(data));localCache.clear();return true}
 catch{return false}
}
const fixKey=s=>'#'+cleanLine(s).toUpperCase()
$('clearFixes').onclick=()=>{
 const data=issueData()
 delete data.fixes
 $('localInfo').textContent=saveIssue(data)?'Исправления удалены. Переведите выпуск заново.':'Ошибка сохранения'
}
function openReview(i){
 const list=cache.get(index)
 if(!list||!list.length)return
 const elem=$('cue')
 elem.replaceChildren(...list.map((g,n)=>new Option((n+1)+' · '+g.text.slice(0,48),n)))
 elem.value=i
 elem.onchange=()=>{
  const g=list[+elem.value]
  $('english').value=g.text;$('russian').value=g.ru;$('reviewStatus').textContent=''
 }
 elem.onchange()
 $('proof').showModal()
}
$('review').onclick=()=>openReview(0)
$('redo').onclick=async()=>{
 const input=$('english').value.trim(),id=$('cue').value
 if(!input)return
 $('reviewStatus').textContent='Переводим…'
 try{
  const translated=localEngine?(await localLines([{text:input}],index))[0]:await comicTranslation(input)
  if(!translated)throw Error()
  if($('cue').value===id){$('russian').value=translated;$('reviewStatus').textContent='Проверьте результат'}
 }catch{$('reviewStatus').textContent='Модель недоступна. Можно ввести перевод вручную.'}
}
$('saveCue').onclick=()=>{
 const g=cache.get(index)[+$('cue').value],ru=$('russian').value.trim(),text=$('english').value.trim()
 if(!text||!ru||!letterLayout({...g,text,ru},ctx)){$('reviewStatus').textContent='Сократите реплику, чтобы она поместилась.';return}
 if($('rememberFix').checked){
  const data=issueData()
  data.fixes??={}
  data.fixes[fixKey(g.text)]=ru
  data.fixes[fixKey(text)]=ru
  if(!saveIssue(data)){$('reviewStatus').textContent='Недостаточно места. Снимите флажок запоминания.';return}
 }
 Object.assign(g,{text,ru});trace('correction',index,{cues:[logCue(g,+$('cue').value)]});memory.set(sentence(cleanLine(text)),ru)
 visible=true;displayPage();$('proof').close()
}
c.addEventListener('click',e=>{
 if(!e.shiftKey||active||!visible||$('panel').open||!cache.has(index))return
 const r=c.getBoundingClientRect(),x=(e.clientX-r.left)*c.width/r.width,y=(e.clientY-r.top)*c.height/r.height
 const n=cache.get(index).findIndex(g=>x>=g.x0&&x<g.x1&&y>=g.y0&&y<g.y1)
 if(n>=0)openReview(n)
})
async function assemble({cols,rows,w,h,tiles}){
 const paper=document.createElement('canvas');paper.width=w;paper.height=h
 const d=paper.getContext('2d')
 if(tiles.length!==cols*rows)throw Error()
 for(let i=0;i<tiles.length;i++){
  const x=i%cols,y=Math.floor(i/cols),im=await createImageBitmap(await (await fetch(tiles[i])).blob())
  const l=Math.round(x*w/cols),t=Math.round(y*h/rows)
  d.drawImage(im,l,t,Math.round((x+1)*w/cols)-l,Math.round((y+1)*h/rows)-t)
  im.close()
 }
 return new Promise(resolve=>paper.toBlob(resolve,'image/jpeg',.97))
}
window.receivePage=async payload=>{
 try{
  let list=[]
  if(payload.tiles)list.push(await assemble(payload))
  else for(const url of payload.images){
   if(!/^data:image\/(jpeg|png);base64,/.test(url))throw Error()
   list.push(await (await fetch(url)).blob())
  }
  if(!list[0])throw Error()
  list.note='Com-x.life · ';list.title=payload.title||'Com-x.life'
  const onlineTurn=Boolean(pages.note);pages=list;await show(0,onlineTurn);if(pages===list&&!c.hidden&&!plan)$('auto').click()
 }catch{msg('Не удалось собрать страницу целиком. Попробуйте открыть её ещё раз.')}
}
if(window.desktop)window.desktop.onPage(window.receivePage)
let fullScan=localStorage.getItem('fullScan')==='yes'
let finder=fullScan?'classic':localStorage.getItem('neuralSearch')==='yes'?'neural':localStorage.getItem('quickOCR')==='yes'?'quick':'auto'
$('finder').value=finder
let editing=localStorage.getItem('editPass')==='yes'
let quality=localStorage.getItem('quality')||(editing?'full':'smart')
$('quality').value=quality
let localEngine='',backupActive=false
const translatorHost=window.desktop||window.phoneLocal
if(translatorHost?.ollama){
 $('local').hidden=false
 try{localEngine=localStorage.getItem('ollamaModel')||''}catch{}
 if(localEngine)$('localModel').value=localEngine
 function explain(){
  $('qualityHint').textContent=$('localModel').value==='translategemma:4b'?'Экспериментальный перевод по одной реплике без редактуры. Сложные имена могут теряться.':{
   fast:'Один проход. Сохраняется проверка пропусков и имён.',
   smart:'Выборочная проверка смысла, имён и связанных реплик с учётом соседних фраз.',
   full:'Все реплики проходят литературную редактуру. Самый долгий режим.'
  }[$('quality').value]
 }
 explain()
 $('quality').onchange=()=>{
  if(!window.phoneLocal&&$('localModel').value!=='qwen3-vl:4b')$('localModel').value=$('quality').value==='fast'?'qwen3:4b':'qwen3:8b'
  check()
 }
 const badge=()=>$('local').textContent=localEngine||'Ollama'
 badge()
 async function check(op='tags'){
  if($('localModel').value==='translategemma:4b')$('quality').value='fast'
  explain()
  $('quality').disabled=true
  $('useLocal').disabled=$('checkLocal').disabled=$('localModel').disabled=true
  $('pullLocal').hidden=true
  $('localInfo').textContent=op==='pull'?'Загрузка модели. Не закрывайте приложение…':'Проверка…'
  try{
   const r=await translatorHost.ollama(op,$('localModel').value)
   $('localInfo').textContent=r.error||(r.installed?'Модель готова к работе.':window.phoneLocal?'В Termux выполните ollama pull '+$('localModel').value:'Ollama запущена. Скачайте модель.')
   $('useLocal').disabled=!r.installed
   $('pullLocal').hidden=!!window.phoneLocal||!!r.error||r.installed
  }finally{$('quality').disabled=$('checkLocal').disabled=$('localModel').disabled=false}
 }
 $('local').onclick=()=>{$('story').value=issueData().story||'';$('localPanel').showModal()
  if(!window.phoneLocal&&!pageOCR){
   pageOCR=readerOCR()
   pageOCR.catch(()=>{pageOCR=null})
  }
  if(!$('checkLocal').disabled)check()}
 $('checkLocal').onclick=()=>check()
 $('localModel').onchange=()=>check()
 $('pullLocal').onclick=()=>check('pull')
 function choose(value){
  const story=$('story').value.trim()
  if(story!==(issueData().story||'')&&!saveIssue({...issueData(),story})){$('localInfo').textContent='Ошибка сохранения';return}
  if(finder!==$('finder').value)detectedPages.clear()
  finder=$('finder').value;fullScan=finder==='classic'
  localStorage.setItem('quickOCR',finder==='quick'?'yes':'no')
  localStorage.setItem('fullScan',fullScan?'yes':'no')
  localStorage.setItem('neuralSearch',finder==='neural'?'yes':'no')
  quality=$('quality').value;editing=quality==='full'
  localStorage.setItem('quality',quality)
  localStorage.setItem('editPass',editing?'yes':'no')
  localEngine=value;backupActive=false;badge()
  try{localStorage.setItem('ollamaModel',value)}catch{}
  $('localPanel').close();endPlan();run++;cache.clear();memory.clear();$('auto').disabled=false;$('auto').click()
 }
 $('useLocal').onclick=()=>choose($('localModel').value)
 $('resetLocal').onclick=()=>choose('')
}
// Retry only generation failures. A disconnected server must still pause the queue.
async function switchFromVision(id,page,reason){
 for(const model of ['qwen3:8b','qwen3:4b']){
  if(id!==run)return false
  const check=await translatorHost.ollama('tags',model).catch(()=>null)
  if(id!==run)return false
  if(!check?.installed)continue
  localEngine=model
  backupActive=true
  $('localModel').value=model
  $('local').textContent=model+' · резерв'
  trace('response',page,{stage:'fallback',status:'switched',reason})
  statusLine('Qwen3-VL не завершила ответ. Повторяем через '+model+'…')
  return true
 }
 throw Error('Ollama: Qwen3-VL не завершила перевод. В Ollama выберите Qwen3 8B или 4B и нажмите «Скачать модель».')
}
async function guardedBatch(texts,context,id,page,names=[],image){
 const output=Array(texts.length).fill(null)
 let remaining=6, recovered=false
 async function part(start,end,retrying){
  if(id!==run||remaining<=0)return
  remaining--
  const op=retrying&&end-start===1?'repair':'chat'
  let reply
  try{reply=await measuredCall(page,op,texts.slice(start,end),retrying?[]:context,{image:retrying?undefined:image,attempt:6-remaining,from:start+1,to:end,nameHints:names.slice(start,end)})}
  catch(e){reply={error:String(e)}}
  if(id!==run)return
  if(localEngine==='qwen3-vl:4b'&&(reply?.retryable||/token repeat limit|prediction aborted/i.test(reply?.error||''))){
   if(!await switchFromVision(id,page,reply.reason||'incomplete'))return
   image=undefined
   remaining=6
   return part(start,end,false)
  }
  if(Array.isArray(reply?.ru)&&reply.ru.length===end-start){
   reply.ru.forEach((v,k)=>output[start+k]=v)
   return
  }
  if(!reply?.retryable&&!Array.isArray(reply?.ru)&&!/token repeat limit|prediction aborted|repetit(?:ion|ive)/i.test(reply?.error||'')){
   throw Error('Ollama: '+String(reply?.error||'нет ответа').replace(/^(Ollama:\s*)+/i,''))
  }
  recovered=true
  if(page===index)statusLine('Страница '+(page+1)+' · Повторяем перевод небольшими группами…')
  if(end-start===1){
   if(!retrying)await part(start,end,true)
   return
  }
  const middle=start+Math.ceil((end-start)/2)
  await part(start,middle,true)
  await part(middle,end,true)
 }
 await part(0,texts.length,false)
 return {output,recovered}
}
// Only complete, unambiguous captions bypass generation. Keep user terminology.
function fixedCaption(t){
 const key=t.toUpperCase().replace(/[.!?,…]+$/,'').trim()
 const known={'A MOMENT LATER':'Мгновение спустя…','A MOMENT, LATER':'Мгновение спустя…',
  'MOMENTS LATER':'Несколько мгновений спустя…','MEANWHILE':'Тем временем…',
  'LATER THAT DAY':'Позже в тот же день…','THE NEXT DAY':'На следующий день…',
  'TO BE CONTINUED':'Продолжение следует…','THE END':'Конец','BATTER UP':'К бите!',
  'IS NOTHING SACRED':'Да у вас вообще нет ничего святого?!'}
 return Object.hasOwn(known,key)?known[key]:''
}
function suspectMeaning(src,ru){
 return /\b(?:miss(?:ed|es)?|nothing|nobody|unless|pitcher|batter|get a hit|great timing|touché|lawyer|gotta|kidding|give me a hand|no way)\b/i.test(src)||
  /\b(?:not|never|no|cannot|\w+n't)\b/i.test(src)&&!/(?:^|\s)(?:не|нет|ни|никогда|никто|нельзя|без|ничего)(?=\s|$|[!?,.])/i.test(ru)||
  /[a-z][а-яё]|[а-яё][a-z]|[a-z]{3,}/i.test(ru)
}
function preservesName(name,line){
 const words=line.toLowerCase().match(/[а-яё]+/g)||[]
 return (name.toLowerCase().match(/[а-яё]+/g)||[]).every(w=>{
  if(w==='змей')return words.some(x=>/^зме(й|я|ю|ем|е)$/.test(x))
  if(w==='люди')return words.some(x=>/^люд(и|ей|ям|ьми|ях)$/.test(x))
  const stem=w.replace(/(?:ый|ий|ой|ей|ая|яя|ые|ие|[ьйаяыи])$/,'')
  return words.some(x=>x===w||stem.length>=3&&x.startsWith(stem)||/ой$/.test(w)&&x.startsWith(stem)&&stem.length>=2)
 })
}
function linkedCue(a,b){
 return !!(a&&b&&(/(?:[,—-]|\b(?:THE|A|AND|OR|TO|WITH|OF|MY|YOUR|HIS|HER))$/i.test(a)||/^\.{2,}/.test(b)))
}
async function localLines(groups,i,preview){
 const currentRun=run
 let result=[]
 let image
 const issue=issueData()
 const history=[]
 if(issue.story)history.push(issue.story)
 for(let n=Math.max(0,i-3);n<i;n++){
  const rows=cache.get(n)?.transcript||[]
  for(const g of rows.slice(n===i-1?-3:-1))history.push(cleanLine(g.text).slice(0,110)+' → '+(g.ru||'').slice(0,95))
 }
 for(let start=0;start<groups.length;){
  const chunk=[]
  let length=0
  while(start<groups.length&&length+groups[start].text.length<1450&&chunk.length<20){
   const text=cleanLine(groups[start++].text);chunk.push(text);length+=text.length
  }
  if(!chunk.length){result.push('');start++;continue}
  const offset=start-chunk.length
  const prev=offset?history.concat(groups.slice(Math.max(0,offset-2),offset).map(g=>cleanLine(g.text).slice(0,140))):history
  const masked=chunk.map(protectNames)
  const fixed=chunk.map((t,j)=>issue.fixes?.[fixKey(t)]||(masked[j].names.length?'':fixedCaption(t)))
  const batchEngine=localEngine
  const key=JSON.stringify([quality,editing,localEngine,prev,chunk,fixed,$('pairs').value,localEngine==='qwen3-vl:4b'?[logBook,i]:null])
  if(localCache.has(key)){result.push(...localCache.get(key));continue}
  if(currentRun!==run)return []
  // Keep original cue indices even when OCR noise is excluded from inference.
  const noise=t=>/^(?:[a-z]{1,2} +){5,}/i.test(t)&&t.split(/\s+/).every(w=>w.length<=3)
  const send=masked.flatMap((m,j)=>noise(chunk[j])||fixed[j]?[]:[j])
  const lines=chunk.map(()=>''),normalize=v=>typeof v==='string'?v.replace(/\[\s*\[\s*[NН]\s*(\d+)\s*\]\s*\]/gi,'[[N$1]]').trim():''
  if(send.length&&localEngine==='qwen3-vl:4b'&&!image){
   const frame=await renderPage(pages[i],i)
   if(currentRun!==run)return []
   const small=document.createElement('canvas'),scale=Math.min(1,960/Math.max(frame.width,frame.height))
   small.width=Math.round(frame.width*scale);small.height=Math.round(frame.height*scale)
   small.getContext('2d').drawImage(frame,0,0,small.width,small.height)
   image=small.toDataURL('image/jpeg',.83).split(',')[1]
  }
  const {output,recovered}=send.length?await guardedBatch(send.map(j=>masked[j].text),prev,currentRun,i,send.map(j=>masked[j].names),image):{output:[]}
  send.forEach((j,n)=>lines[j]=normalize(output[n]))
  if(currentRun!==run)return []
  if(recovered)result.recovered=true
  const prior=cache.get(i-1)?.transcript||[]
  const acceptable=(v,j)=>validLine(masked[j].text,v)&&!prior.some(g=>g.ru===v&&g.text!==chunk[j]&&chunk[j].length>15)
  const bad=send.filter(j=>!acceptable(lines[j],j))
  if(localEngine==='qwen3-vl:4b'&&bad.length&&bad.length===send.length){
   if(!await switchFromVision(currentRun,i,'validation'))return []
   return localLines(groups,i,preview)
  }
  if(bad.length&&!recovered){
   // Never repeat a failed whole page with identical parameters.
   const split=bad.length>=4&&bad.length*2>=send.length
   const size=split?Math.ceil(bad.length/2):bad.length
   for(let n=0;n<bad.length;n+=size){
    if(currentRun!==run)return []
    const part=bad.slice(n,n+size)
    const retry=await measuredCall(i,part.length===1?'repair':'chat',part.map(j=>masked[j].text),[],{stage:'validation',nameHints:part.map(j=>masked[j].names),cues:part.map(j=>start-chunk.length+j+1)}).catch(()=>null)
    if(retry?.ru?.length===part.length)part.forEach((j,k)=>lines[j]=normalize(retry.ru[k]))
   }
  }
  const translated=lines.map((line,j)=>fixed[j]||(acceptable(line,j)?masked[j].restore(line):''))
  const selected=[]
  if(localEngine!=='translategemma:4b')chunk.forEach((src,j)=>{
   const ru=translated[j]
   if(fixed[j]||noise(src)||recovered&&!ru)return
   if(editing||quality==='smart'&&(!ru||bad.includes(j)||src.length>=78||suspectMeaning(src,ru)||
    linkedCue(chunk[j-1],src)||linkedCue(src,chunk[j+1])||
    masked[j].names.length>1||masked[j].names.length&&/\b(?:with|from|for|by|to|of|tell|ask|save|find|help|about|against)\b|'s\b/i.test(src)||
    /[a-z]{3,}/i.test(ru)||ru.length<src.length*.53||ru.length>src.length*1.85||/[!?].+[!?]/.test(src)))selected.push(j)
  })
  if(selected.length){
   if(currentRun!==run)return []
   trace('draft',i,{cues:translated.map((ru,j)=>logCue({ru},start-chunk.length+j))})
   preview?.(result.concat(translated))
   const review=await measuredCall(i,'edit',selected.map(j=>({english:chunk[j],draft:translated[j],names:masked[j].names,
    before:groups[offset+j-1]?.text.slice(-100),after:groups[offset+j+1]?.text.slice(0,100)})),prev,{cues:selected.map(n=>start-chunk.length+n+1)}).catch(()=>({}))
   if(review.ru?.length===selected.length)review.ru.forEach((line,k)=>{
    const j=selected[k]
    if(!sensible(chunk[j],line)||prior.some(g=>g.ru===line&&g.text!==chunk[j]&&chunk[j].length>15)||!/[а-яё]/i.test(line)||/\[\[|[a-z]{3,} [a-z]{3,}/i.test(line))return
    if(/[a-z][а-яё]|[а-яё][a-z]/i.test(line)||!masked[j].names.every(n=>preservesName(n,line)))return
    if(translated[j]&&translated[j].length>40&&line.length<translated[j].length*.5)return
    translated[j]=line.trim()
   })
  }
  if(currentRun!==run)return []
  if(batchEngine===localEngine&&translated.every(Boolean))localCache.set(key,translated)
  result.push(...translated)
 }
 return result
}
const detectedPages=new Map(),localCache=new Map()
$('pairs').value=localStorage.getItem('heroNames')??"Charles=Чарльз\nX-Men=Люди Икс\nShi'ar=Ши’ар\nStorm=Шторм\nRogue=Шельма\nWolverine=Росомаха\nCyclops=Циклоп\nBeast=Зверь\nNightcrawler=Ночной Змей\nGambit=Гамбит\nColossus=Колосс\nCharles Xavier=Чарльз Ксавьер\nProfessor X=Профессор Икс\nXavier=Ксавьер\nKitty=Китти\nIllyana=Ильяна\nLilandra=Лиландра\nLockheed=Локхид\nOroro=Ороро\nLogan=Логан\nPeter=Питер\nJean Grey=Джин Грей\nSpider-Man=Человек-паук\nGalactus=Галактус\nAvengers=Мстители\nSebastian Shaw=Себастьян Шоу\nWolvie=Росомаха"
$('names').onclick=()=>$('dictionary').showModal()
if(!localStorage.getItem('names110')){
 const extra="\nWolvie=Росомаха\nGalactus=Галактус\nAvengers Mansion=Особняк Мстителей\nAvengers=Мстители\nIron Man=Железный человек\nCaptain America=Капитан Америка\nBatman=Бэтмен\nSuperman=Супермен\nWonder Woman=Чудо-женщина"
 const existing=new Set($('pairs').value.split('\n').map(r=>r.split('=')[0].trim().toLowerCase()))
 $('pairs').value+=extra.split('\n').filter(r=>r&&!existing.has(r.split('=')[0].toLowerCase())).map(r=>'\n'+r).join('')
}
$('applyNames').onclick=()=>{localStorage.setItem('heroNames',$('pairs').value);localStorage.setItem('names110','1');$('dictionary').close();msg('Для применения повторите перевод страницы.')}
function protectNames(input){
 const pairs=$('pairs').value.split('\n').map(t=>t.split('=').map(x=>x.trim())).filter(a=>/^[a-z '-]+$/i.test(a[0])&&a[1]).sort((a,b)=>b[0].length-a[0].length)
 const names=[]
 let text=input.replace(/\b(?:created|summoned|caused|conjured|started) (?:a |the )?storm\b/gi,m=>m.replace(/storm/i,'thunderstorm'))
 for(const [en,ru] of pairs){
  const re=new RegExp('\\b'+en+'\\b','gi')
  text=text.replace(re,()=>{names.push(ru);return '[[N'+names.length+']]'})
 }
 return {text,names,restore:s=>s.replace(/\[\s*\[\s*[NН]\s*(\d+)\s*\]\s*\]/gi,(m,i)=>names[i-1]||m)}
}
function quiet(on){
 document.body.classList.toggle('quiet',on)
 $('restore').hidden=!on
 scrollTo(0,0);sizePaper()
}
function fullscreen(){
 if(window.KadrBridge){quiet(!document.body.classList.contains('quiet'));return}
 if(document.fullscreenElement)document.exitFullscreen()
 else document.documentElement.requestFullscreen().catch(()=>quiet(true))
}
document.addEventListener('fullscreenchange',()=>quiet(!!document.fullscreenElement))
$('full').onclick=fullscreen
$('clean').onclick=()=>quiet(true)
$('restore').onclick=()=>document.fullscreenElement?document.exitFullscreen():quiet(false)
document.addEventListener('keydown',e=>{
 if($('reader').hidden||document.querySelector('dialog[open]')||e.repeat)return
 if(e.key==='F11'){e.preventDefault();fullscreen()}
 if(e.code==='KeyH')quiet(!document.body.classList.contains('quiet'))
 if(e.key==='Escape'&&!document.fullscreenElement)quiet(false)
})

let libraryDB,lookahead,unpacking
async function savedPage(key,value){
 try{
  libraryDB??=new Promise((resolve,reject)=>{
   const r=indexedDB.open('KadrTranslations',1)
   r.onupgradeneeded=()=>r.result.createObjectStore('pages')
   r.onsuccess=()=>resolve(r.result)
   r.onerror=()=>reject(r.error)
  })
  const db=await libraryDB
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('pages',value?'readwrite':'readonly'),s=tx.objectStore('pages')
   const r=key===null?s.clear():value?s.put(value,key):s.get(key)
   tx.oncomplete=()=>resolve(key===null?true:r.result)
   tx.onabort=()=>reject(tx.error)
  })
 }catch{return undefined}
}
$('forget').onclick=async()=>msg(await savedPage(null,true)?'Кэш на диске очищен.':'Не удалось очистить кэш.')
let warmModel='',warmTime=0
function warmOllama(){
 if(!localEngine||!window.desktop?.warm||warmModel===localEngine&&Date.now()-warmTime<1200000)return
 warmTime=Date.now();warmModel=localEngine
 window.desktop.warm(localEngine).catch(()=>{warmTime=0})
}
async function preparePage(collection,i,id){
 let file=collection[i],key,ocrKey
 const preparedEngine=localEngine
 if(file?.async){
  file=await (unpacking?.id===id&&unpacking.i===i?unpacking.task:null)||await file.async('blob')
 }
 try{
  const hash=file?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))).join('.'):'demo'+i
  ocrKey="ocr200:"+finder+hash
  key=JSON.stringify([201,issueKey(),JSON.stringify(issueData()),finder,quality,editing,localEngine,$('pairs').value,hash])
  if(!detectedPages.has(i)){
   const saved=await savedPage(key)
   if(saved){trace('cache',i,{stage:'translated'});return {...saved,preparedEngine}}
   const cached=await savedPage(ocrKey)
   if(cached?.length){trace('cache',i,{stage:'ocr'});return {key,groups:cached,preparedEngine}}
  }
 }catch{}
 if(id!==run)return {}
 if(detectedPages.has(i))return {key,groups:detectedPages.get(i),preparedEngine}
 const started=performance.now()
 warmOllama()
 const frame=await renderPage(file,i)
 if(id!==run)return {}
 if(collection[i+1]?.async&&!cache.has(i+1))unpacking={id,i:i+1,task:collection[i+1].async('blob').catch(()=>null)}
 pageOCR??=readerOCR()
 trace('ocrStart',i,{width:frame.width,height:frame.height})
 paddleBackend=''
 const groups=await readFrame(frame,await pageOCR,()=>id===run,(done,total)=>{
  if(i===index&&id===run)statusLine('Поиск реплик · '+done+' / '+total)
 },d=>trace('ocrUnplaced',i,d))
 trace('ocrEnd',i,{ms:Math.round(performance.now()-started),count:groups.length,backend:finder==='neural'?paddleBackend:finder==='auto'&&paddleBackend==='PP-OCRv5'?'Tesseract + PP-OCRv5':'Tesseract',cues:groups.map(logCue)})
 if(ocrKey&&groups.length&&id===run)void savedPage(ocrKey,groups)
 return {key,groups,preparedEngine,ms:performance.now()-started}
}
function sensible(src,line){
 if(typeof line!=='string'||!line.trim())return false
 const count=t=>t.replace(/[^a-zа-яё]/gi,'').length
 const n=count(src),m=count(line)
 return m>=Math.floor(n*.27)&&m<=Math.max(24,n*3)&&!/(.{6,})\1{2}/i.test(line)
}
function validLine(src,line){
 if(typeof line!=='string'||!line.trim())return false
 if(/[a-z][а-яё]|[а-яё][a-z]/i.test(line.replace(/\[\[Н(\d+)\]\]/gi,'')))return false
 const marks=t=>(t.match(/\[\[N\d+\]\]/g)||[]).sort().join()
 const plain=t=>t.replace(/\[\[N\d+\]\]/g,'')
 return sensible(src,line)&&marks(src)===marks(line)&&(!/[a-z]{2}/i.test(plain(src))||/[а-яё]/i.test(plain(line)))&&!/[a-z]{2,}\s+[a-z]{2,}/i.test(plain(line))
}

let logBook=0,requestNumber=0
if(window.desktop?.log){
 $('openJournal').hidden=false
 $('openJournal').onclick=()=>$('journalPanel').showModal()
 $('logText').checked=localStorage.getItem('logText')!=='no'
 $('logText').onchange=()=>localStorage.setItem('logText',$('logText').checked?'yes':'no')
 $('showJournal').onclick=async()=>{
  const ok=await window.desktop.locateLog().catch(()=>false)
  $('journalInfo').textContent=ok?'Файл выделен в Проводнике.':'Не удаётся записать журнал. Проверьте права на папку и место на диске.'
 }
 window.addEventListener('error',e=>trace('scriptError',index,{reason:e.error?.name||'resource',from:e.lineno,to:e.colno}))
}
function trace(event,i,info={}){
 try{window.desktop?.log?.(event,{book:logBook,run,page:i+1,pages:pages.length,engine:localEngine||'OPUS-MT',mode:quality,search:finder,...info})}catch{}
}
function logCue(g,j){
 const text=$('logText').checked
 return {cue:j+1,x:g.x0,y:g.y0,right:g.x1,bottom:g.y1,confidence:Math.round(g.confidence)||undefined,lines:g.boxes?.length,originalChars:g.text?.length,translatedChars:g.ru?.length,en:text?g.text:undefined,ru:text?g.ru:undefined}
}
function logResult(i,list,stage,extra={}){
 if(!window.desktop?.log)return
 try{
  const groups=list.detected||list,rows=list.transcript||list
  const cues=groups.map((g,j)=>{
   const row=rows.find(r=>r.x0===g.x0&&r.y0===g.y0)
   const placed=list.some(r=>r.x0===g.x0&&r.y0===g.y0)
   return {...logCue(row||g,j),placed,status:!row?'noTranslation':placed?'placed':'noFit'}
  })
  trace('pageResult',i,{stage,count:groups.length,placed:list.length,missed:list.missed,failed:list.failed,cues,...extra})
 }catch{}
}
function failureKind(error){
 const s=String(error?.message||error||'')
 if(/repeat limit|prediction aborted/i.test(s))return 'token_repeat_limit'
 if(/timeout|тайм|не ответила/i.test(s))return 'timeout_or_offline'
 if(/memory|памят/i.test(s))return 'memory'
 if(/json|формат/i.test(s))return 'invalid_format'
 if(/model|модел/i.test(s))return 'model'
 return 'other'
}
async function measuredCall(page,op,lines,previous,info={}){
 const {nameHints,image,...diagnostics}=info
 const request=++requestNumber,t=performance.now()
 trace('request',page,{request,stage:op,count:lines.length,...diagnostics})
 try{
  const reply=await translatorHost.ollama(op,localEngine,lines,previous,{request,page:page+1,nameHints,image})
  trace('response',page,{request,stage:op,ms:Math.round(performance.now()-t),status:reply?.error?'error':reply?.retryable?'incomplete':'ok',reason:reply?.error?failureKind(reply.error):reply?.reason,count:reply?.ru?.length})
  return reply
 }catch(e){trace('response',page,{request,stage:op,status:'error',reason:failureKind(e),ms:Math.round(performance.now()-t)});throw e}
}
