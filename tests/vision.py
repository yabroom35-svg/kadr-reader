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
 p.click('#demo')
 p.wait_for_function('!loading')
 assert p.evaluate("""async()=>{
  localEngine='qwen3-vl:4b';editing=false;quality='fast'
  let calls=0,ok=false
  desktop.ollama=async(op,m,lines,prev,meta)=>{
   calls++
   ok=meta.image.startsWith('/9j/')&&prev.includes('test scene')
   return {ru:['Доброе утро!']}
  }
  saveIssue({story:'test scene'})
  const g=[{text:'Good morning!'}]
  const a=await localLines(g,0)
  saveIssue({fixes:{[fixKey(g[0].text)]:'С добрым утром!'}})
  const b=await localLines(g,0)
  pages.title='Another'
  return ok&&calls===1&&a[0]==='Доброе утро!'&&b[0]==='С добрым утром!'&&!issueData().fixes
 }""")
 print('Vision, issue context and manual correction OK')
 b.close()
http.shutdown()
