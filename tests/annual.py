"""Run against your own English 41-page Annual 7 CBZ. No pages are saved."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
import shutil, sys, threading

root = Path(__file__).resolve().parents[1] / 'web'
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page()
    page.add_init_script("window.desktop={onPage(){}}")
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.set_input_files('#files', sys.argv[1])
    page.wait_for_function('pages.length===41&&!loading')
    page.evaluate("async()=>{window.testReader=await readerOCR();await testReader.sparse}")
    for number in (2,3,5,6,7):
        result = page.evaluate("""async n=>{
          const f=await renderPage(pages[n-1],n-1),t=performance.now()
          const g=await readFrame(f,testReader,()=>true,()=>{})
          return [Math.round(performance.now()-t),g.map(x=>x.text).join(' ').toUpperCase()]
        }""", number)
        checks = {2:['LILANDRA','ILLYANA'],3:["K'YTHRI"],5:['PEACE'],6:['HIS CONDITION'],7:['PRAYER','OUR HOME']}
        print(number,result[0],'ms', {term:term in result[1] for term in checks[number]})
    browser.close()
server.shutdown()
