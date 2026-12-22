"""Run from project root with Chromium and playwright installed. No live account is required."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading,functools,os,shutil
from playwright.sync_api import sync_playwright
http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web')))
threading.Thread(target=http.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 p=b.new_page()
 p.on('pageerror',lambda e:print(e,flush=True))
 p.add_init_script("""window.warms=[];window.desktop={async warm(m){warms.push(m)},onPage(){},async ollama(op,m,lines,prev){if(op==='tags')return {installed:true};if(op==='edit')return {ru:lines.map(t=>t.draft)};window.requests.push({lines,prev});return {ru:lines.map(t=>t.startsWith('WHERE')?'Куда ты идёшь?':t.startsWith('LET')?'Пойдём, время ещё есть!':'Привет, мир!')}}};window.requests=[]""")
 p.goto(f'http://127.0.0.1:{http.server_port}/')
 import sys
 p.set_input_files('#files',sys.argv[1])
 p.wait_for_function('pages.length===41&&!loading')
 result=p.evaluate("""async()=>{
  localEngine='qwen3-vl:4b';quality='full';editing=true
  const calls=[]
  desktop.ollama=async(op,m,lines,prev,meta)=>{
   if(op==='tags')return {installed:m==='qwen3:8b'}
   calls.push([op,m,lines.length,!!meta.image])
   if(m==='qwen3-vl:4b')return {retryable:true,reason:'length'}
   if(op==='edit')return {ru:lines.map(g=>g.draft)}
   return {ru:lines.map(s=>Array.from({length:Math.max(1,Math.ceil(s.length/13))},(_,i)=>'Слово'+i).join(' ')+(s.match(/\\[\\[N[0-9]+\\]\\]/g)||[]).join(' '))}
  }
  const frame=await renderPage(pages[1],1)
  const groups=await readFrame(frame,await readerOCR(),()=>true,()=>{})
  const ru=await localLines(groups,1)
  await localLines([{text:'What a day!'}],2)
  const switched=localEngine
  localEngine='qwen3-vl:4b'
  desktop.ollama=async op=>op==='tags'?{installed:false}:{retryable:true,reason:'length'}
  let stopped=false
  try{await guardedBatch(['Hi'],[],run,2)}catch(e){stopped=e.message.includes('Скачать модель')}
  return {stopped,switched,calls,total:groups.length,translated:ru.filter(Boolean).length}
 }""")
 print(result)
 assert result['stopped'] and result['switched']=='qwen3:8b'
 assert result['total']==9 and result['translated']==9
 assert result['calls'][:2]==[['chat','qwen3-vl:4b',8,True],['chat','qwen3:8b',8,False]]
 assert all(call[1]=='qwen3:8b' and not call[3] for call in result['calls'][1:])
 b.close()
http.shutdown()
