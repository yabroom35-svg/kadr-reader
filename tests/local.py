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
 p.click('#demo');p.click('#local');p.select_option('#quality','fast');p.click('#useLocal')
 p.wait_for_function('cache.size===3||paused',timeout=90000)
 print(p.inner_text('#progress'),p.evaluate('requests'),flush=True)
 assert p.evaluate('cache.size===3&&requests[1].prev.length===1')
 p.click("#auto")
 p.wait_for_function("cache.size===3")
 assert p.evaluate("requests.length===3")
 assert p.evaluate("warms.length===1")
 print("cache OK")
 p.reload()
 p.click("#demo");p.click("#auto")
 p.wait_for_function("cache.size===3||paused")
 assert p.evaluate("cache.size===3&&requests.length===0")
 print("reload OK")
 assert p.evaluate("""async()=>{
  const calls=[]
  window.desktop.ollama=async(op,m,lines)=>{
   calls.push(lines)
   return {ru:calls.length===1?['Привет!', 'Go now!']:['Иди, [[N1]]!']}
  }
  const ru=await localLines([{text:'Hello!'},{text:'Go now, Peter!'}],0)
  return calls.length===2&&calls[1].length===1&&ru.join(' ')==='Привет! Иди, Питер!'
 }""")
 print("retry OK")
 assert p.evaluate("""async()=>{
  editing=true
  let received
  window.desktop.ollama=async(op,m,lines)=>{
   if(op==='chat')return {ru:['Я пропущу это, [[N1]].']}
   received=lines[0]
   return {ru:['Мне будет этого не хватать, Чарльз.']}
  }
  const ru=await localLines([{text:'1 SHALL MISS THIS, CHARLES.'}],0)
  return received.english==='I SHALL MISS THIS, CHARLES.'&&received.names[0]==='Чарльз'&&ru[0].includes('не хватать')
 }""")
 print("edit OK")
 p.reload()
 p.click("#demo")
 p.evaluate("""()=>{readFrame=()=>{throw Error('unexpected OCR')};$('pairs').value+='\\nBruce=Брюс'}""")
 p.click('#auto')
 p.wait_for_function('cache.size===3||paused')
 assert p.evaluate('cache.size===3&&requests.length===3')
 print("OCR reuse OK")
 p.reload()
 assert p.evaluate("""async()=>{
  editing=false;quality='fast';localEngine='qwen3:8b'
  const sizes=[]
  window.desktop.ollama=async(op,m,lines)=>{
   sizes.push(lines.length)
   return {ru:lines.map(t=>lines.length===9?'bad':'Это тест!')}
  }
  const result=await localLines(Array.from({length:9},()=>({text:'THIS 1S A TEST!'})),21)
  return result.length===9&&result.every(t=>t==='Это тест!')&&sizes.join()==='9,5,4'&&
    cleanLine('THIS 1S A TEST!')==='THIS IS A TEST!'&&cleanLine('DID_YOU_LEARN')==='DID YOU LEARN'&&cleanLine('CHAPTER 1')==='CHAPTER 1'
 }""")
 print('Nine invalid translations recovered in two smaller groups')
 b.close()
http.shutdown()
