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
 p.add_init_script("""window.warms=[];window.logs=[];window.desktop={log:(e,d)=>logs.push({e,d}),locateLog:async()=>true,async warm(m){warms.push(m)},onPage(){},async ollama(op,m,lines,prev){if(op==='tags')return {installed:true};if(op==='edit')return {ru:lines.map(t=>t.draft)};window.requests.push({lines,prev});return {ru:lines.map(t=>t.startsWith('WHERE')?'Куда ты идёшь?':t.startsWith('LET')?'Пойдём, время ещё есть!':'Привет, мир!')}}};window.requests=[]""")
 p.goto(f'http://127.0.0.1:{http.server_port}/')
 p.click('#demo');p.click('#local');p.select_option('#quality','fast');p.click('#useLocal')
 p.wait_for_function('cache.size===3||paused',timeout=90000)

 assert p.evaluate('cache.size===3')
 assert p.evaluate('logs.some(l=>l.e==="pageResult"&&l.d.cues[0].en&&l.d.cues[0].ru&&l.d.translationMs>=0)')
 assert p.evaluate('logs.some(l=>l.e==="ocrUnplaced"&&l.d.rejected>=0)')
 assert p.evaluate('logs.some(l=>l.e==="ocrEnd"&&l.d.cues[0].x>=0)')
 p.click('#extra');p.click('#openJournal');p.click('#showJournal')
 p.wait_for_function("document.getElementById('journalInfo').textContent.includes('Проводнике')")
 p.uncheck('#logText')
 assert p.evaluate('''()=>{logs.length=0;logResult(0,cache.get(0),'test');return !JSON.stringify(logs).includes("Привет")&&!JSON.stringify(logs).includes("HELLO")}''')
 print('Desktop log UI OK')
 b.close()
http.shutdown()
