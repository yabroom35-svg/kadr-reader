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
 p.add_init_script("""window.warms=[];window.desktop={async warm(m){warms.push(m)},onPage(){},async ollama(op,m,lines,prev){if(op==='tags')return {installed:true};window.requests.push({lines,prev});return {ru:lines.map(t=>t.startsWith('WHERE')?'Куда ты идёшь?':t.startsWith('LET')?'Пойдём, время ещё есть!':'Привет, мир!')}}};window.requests=[]""")
 p.goto(f'http://127.0.0.1:{http.server_port}/')
 p.click('#demo')
 p.click('#local')
 for mode,model in [('fast','qwen3:4b'),('full','qwen3:8b'),('smart','qwen3:8b')]:
  p.select_option('#quality',mode)
  assert p.input_value('#localModel')==model
 p.select_option('#localModel','translategemma:4b')
 assert p.input_value('#quality')=='fast'
 p.click('#localPanel form button')
 print(p.evaluate("""async()=>{
  const groups=[{text:'HELLO!'},{text:'I would like to tell you what happened in the mountains last night before anyone else gets here.'}]
  const logs=[]
  window.desktop.ollama=async(op,m,lines)=>{
   if(op==='edit'){logs.push(lines.length);return {ru:lines.map(x=>x.draft)}}
   return {ru:['Привет!','Хочу рассказать тебе, что случилось в горах вчера ночью, пока здесь больше никого нет.']}
  }
  localEngine='qwen3:8b'
  let previews=0
  for(const mode of ['fast','smart','full']){
   quality=mode; editing=mode==='full'
   const t=await localLines(groups,0,()=>previews++)
   if(t.length!==2||t.some(x=>!x))throw Error('missing cue')
  }
  if(logs.join(',')!=='1,2'||previews!==2)throw Error('wrong edit count '+logs)
  return {logs,previews}
 }"""))
 b.close()
http.shutdown()
