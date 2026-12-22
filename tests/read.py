"""Run from project root with Chromium and playwright installed. No live account is required."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading,functools,os,shutil
from playwright.sync_api import sync_playwright
http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web')))
threading.Thread(target=http.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 p=b.new_page()
 p.goto(f'http://127.0.0.1:{http.server_port}/')
 p.click('#demo')
 p.click('#full')
 p.wait_for_function("document.fullscreenElement&&document.body.classList.contains('quiet')")
 p.keyboard.press('F11')
 p.wait_for_function("!document.fullscreenElement")
 p.keyboard.press('h')
 assert not p.is_visible('#tools')
 p.keyboard.press('h')
 print(p.evaluate("""()=>{let x=protectNames("Storm and Charles Xavier");return x.restore(x.text)}"""))
 print(p.evaluate("""async()=>{let a=document.createElement('canvas');a.width=950;a.height=420;let d=a.getContext('2d');d.fillStyle='#95c440';d.fillRect(0,0,950,420);d.fillStyle='black';d.font='italic bold 32px Arial';d.fillText('BUT APPEARANCES CAN',120,200);d.fillText('OFTEN BE DECEIVING.',120,240);return (await readFrame(a,await readerOCR(),()=>true,()=>{})).map(x=>x.text)}"""))
 b.close()
http.shutdown()
