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
 p.wait_for_function("pages.length===41&&!loading")
 # Use the original scan and actual OCR on page seven. Other pages are queue fixtures.
 p.evaluate("""async()=>{
  const ocr=await readerOCR()
  const seven=await readFrame(await renderPage(pages[6],6),ocr,()=>true,()=>{})
  if(seven.length<5)throw Error('missing OCR')
  console.log(seven.length)
  window.runFailure=async permanent=>{
   run++;cache.clear();localCache.clear();detectedPages.clear()
   localEngine='qwen3:8b';quality='fast';editing=false
   mode=true;paused=false;index=0
   let failures=0,activePage=0
   preparePage=async(collection,i)=>({groups:i===6?seven:[{...seven[0],text:'Test page number '+i}]})
   const original=localLines
   localLines=(g,i,cb)=>{activePage=i;return original(g,i,cb)}
   desktop.ollama=async(op,m,lines)=>{
    if(activePage===6&&(permanent||!failures)){
     failures++
     return {error:'Ollama: prediction aborted, token repeat limit reached'}
    }
    const phrases=['Ничего себе! Гроза на ровном месте!', 'Мне нужен ваш дом.', 'Ради вашей же безопасности советую покинуть дом и не мешать мне.', 'Осторожнее, смертные! Я не хотел причинять вред профессору. Он скоро оправится. Галактус никому не позволит напасть на него.', 'Или встать у него на пути.', 'Это наш дом, Галактус!', 'Так его!', 'Нет, не надо!', 'Мы не сдадимся без боя!', 'Возможно, ваше величество. Но пока не попробуем, не узнаем.']
    return {ru:lines.map((s,k)=>(activePage===6?phrases[seven.findIndex(g=>protectNames(cleanLine(g.text)).text===s)]:'Страница '+activePage)+' '+(s.match(/\\[\\[N[0-9]+\\]\\]/g)||[]).join(' '))}
   }
   await pump()
   localLines=original
   return [cache.size,paused,failures,seven.length,cache.get(6)?.transcript.length,cache.get(40)?.transcript.length,document.querySelector('#progress').textContent]
  }
 }""")
 for flag in ['false','true']:
  r=p.evaluate('runFailure('+flag+')')
  print(r,flush=True)
  assert r[0]==41 and not r[1] and r[5]==1 and 0<r[2]<=6
  if flag=='true': assert r[4]==0 and 'Пропуски на стр. 7' in r[6]
  else: assert r[4]==r[3]
 b.close()
http.shutdown()
