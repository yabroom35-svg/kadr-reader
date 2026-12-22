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
 assert p.evaluate("""async()=>{
   quality='smart';editing=false;localEngine='qwen3:8b'
   const calls=[]
   desktop.ollama=async(op,m,lines)=>{
    calls.push(op)
    if(op==='chat')return {ru:['Я привыкну к этому, [[N1]].','Пора домой.']}
    if(lines.length!==1||lines[0].after!=='Time for home.')throw Error('context')
    return {ru:['Мне будет этого не хватать, Чарльз.']}
   }
   const ru=await localLines([{text:'I shall miss this, Charles.'},{text:'Time for home.'},{text:'A MOMENT, LATER.'}],0)
   return calls.join()==='chat,edit'&&ru[0].includes('не хватать')&&ru[1]==='Пора домой.'&&ru[2]==='Мгновение спустя…'&&
    preservesName('Ночной Змей','с Ночным Змеем')&&!preservesName('Шельма','с Росомахой')&&
    protectNames('SHE CREATED A STORM').names.length===0&&protectNames('STORM!').names.length===1&&
    cleanLine('GALACTUS I!')==='GALACTUS!'&&cleanLine('THE SCORE" s')==="THE SCORE's"&&
    linkedCue('IT WAS THE','LAST ONE')&&!validLine('MOMENT','МOMENT')
 }""")
 print('Smart review, context, captions, recognition and names OK')
 b.close()
http.shutdown()
