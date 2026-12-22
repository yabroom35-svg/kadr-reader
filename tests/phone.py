"""Run from project root with Chromium and playwright installed. No live account is required."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading,functools,os,shutil
from playwright.sync_api import sync_playwright
http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web')))
threading.Thread(target=http.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 p=b.new_page(viewport={'width':412,'height':892},has_touch=True,is_mobile=True)
 p.set_default_timeout(6000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 import zipfile
 with zipfile.ZipFile('android/Kadr.apk') as apk:
  for name in ['style.js','index.html','lettering.js','cloud.js','flip.js']:
   p.route('**/'+name,lambda route,request,name=name:route.fulfill(body=apk.read('assets/'+name),content_type='text/html; charset=utf-8' if name=='index.html' else 'application/javascript; charset=utf-8'))
  assert apk.testzip() is None
  for n in ['ai/det.onnx','ai/rec.onnx','lib/eng.traineddata.gz','ai/ort-wasm-simd-threaded.jsep.wasm']:assert apk.getinfo('assets/'+n).file_size>100000
  p.add_init_script("""window.KadrBridge={localRequest(id,op,body){
    window.lastBody=body&&JSON.parse(body)
    localReply(id,window.off?null:JSON.stringify(op==='tags'?{models:[{name:'qwen3:4b'}]}:{message:{content:'{"1":"Привет!"}'}}))
  }}""")
  p.goto(f'http://127.0.0.1:{http.server_port}/index.html')
  assert not errors,errors
  p.evaluate("document.getElementById('local').click()")
  p.wait_for_function("!document.getElementById('useLocal').disabled")
  assert p.locator('#localModel option').count()==2
  for op in ['chat','edit']:
   assert p.evaluate("op=>phoneLocal.ollama(op,'qwen3:4b',['Hello!'],[],{})",op)=={'ru':['Привет!']}
   assert p.evaluate("lastBody.think===false && lastBody.format.required[0]==='1'")
  p.evaluate("window.off=true")
  p.locator('#checkLocal').click()
  p.wait_for_function("document.getElementById('localInfo').textContent.includes('Termux')")
  assert not errors,errors
  print('Android APK, mock Ollama OK')
