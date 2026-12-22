"""Pass the path to a CBZ containing at least four pages as the first argument."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading,functools,shutil,json,sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 for ver in ['current']:
  root=str(__import__('pathlib').Path(__file__).resolve().parents[1]/'web')
  http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=root))
  threading.Thread(target=http.serve_forever,daemon=True).start()
  p=b.new_page()
  p.add_init_script('window.desktop={onPage(){}}')
  p.goto(f'http://127.0.0.1:{http.server_port}/')
  p.set_input_files('#files',sys.argv[1])
  p.wait_for_function('pages.length>=4&&!loading')
  p.evaluate("async()=>{window.ocrTest=await readerOCR();await ocrTest.sparse}")
  for n in range(2,min(7,p.evaluate('pages.length'))+1):
   r=p.evaluate("""async n=>{let f=await renderPage(pages[n-1],n-1),t=performance.now();const g=await readFrame(f,ocrTest,()=>true,()=>{});return [Math.round(performance.now()-t),g.map(a=>[a.x0,a.y0,a.text])]}""",n)
   print(json.dumps(r,ensure_ascii=False))
   print(ver,n,r[0],len(r[1]),flush=True)
  p.close();http.shutdown()
 b.close()
