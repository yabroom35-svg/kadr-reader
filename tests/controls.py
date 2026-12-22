"""Run from project root with Chromium and playwright installed. No live account is required."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading,functools,os,shutil
from playwright.sync_api import sync_playwright
http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web')))
threading.Thread(target=http.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 p=b.new_page(viewport={'width':1536,'height':790})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_default_timeout(12000)
 p.add_init_script("""window.calls=[];window.desktop={onPage(){},configure(_k,n){window.remaining=n;return true},async translate(data){
   calls.push(data);window.remaining--
   let lines=JSON.parse(data.input[0].content[0].text).lines.map(({id,en})=>({id,en,ru:'Это проверка перевода.'}))
   return {status:200,body:JSON.stringify({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({lines})}]}]})}
 }}""")
 p.goto(f'http://127.0.0.1:{http.server_port}/')
 p.click('#demo')
 assert p.evaluate('c.clientWidth>1490')
 p.click('#larger')
 assert p.evaluate('zoom===110&&view.scrollWidth>view.clientWidth')
 p.keyboard.press('Control+Equal')
 assert p.evaluate('zoom===125')
 p.click('#percent')
 assert p.evaluate('zoom===100')
 p.click('#fit')
 assert p.evaluate('whole&&c.clientHeight<=view.clientHeight')
 p.click('#fit')
 p.mouse.click(1300,390)
 p.wait_for_function('index===1')
 p.mouse.click(220,340)
 p.wait_for_function('index===0')
 def drag(side,fraction,expected):
  r=p.locator('.'+side).bounding_box()
  x=r['x']+(r['width']-8 if side=='forward' else 8)
  y=r['y']+r['height']-8
  p.mouse.move(x,y)
  p.mouse.down()
  p.mouse.move(x+(-1 if side=='forward' else 1)*fraction*1500,y-116,steps=8)
  assert p.evaluate("!!gesture && gesture.p>0 && !!document.querySelector('.turn')"),(r,p.evaluate('[index,!!gesture]'))
  old=p.evaluate('index')
  p.wait_for_timeout(940)
  assert p.evaluate('index')==old
  p.mouse.up()
  p.wait_for_function('!settling&&!gesture')
  assert p.evaluate('index')==expected
 drag('forward',.13,0)
 drag('forward',.58,1)
 drag('back',.6,0)
 print('zoom and mouse OK',flush=True)
 p.click('#pro')
 p.fill('#apiSecret','sk-'+'sample_for_mock_only')
 p.check('#autoApi')
 p.fill('#apiLimit','3')
 p.click('#connect')
 p.wait_for_function('cache.get(0)?.cloud===true')
 assert p.evaluate('calls.length===1&&calls[0].input[0].content.length===1&&plan.left===2')
 p.click('#next')
 p.wait_for_function('cache.get(1)?.cloud===true')
 p.click('#prev')
 p.wait_for_timeout(300)
 assert p.evaluate("calls.length===2 && plan.left===1 && document.querySelector('#apiSecret').value===''")
 p.click('#next');p.click('#next')
 p.wait_for_function('cache.get(2)?.cloud===true&&plan===null')
 assert p.evaluate('calls.length===3 && remaining===0')
 p.click('#readText')
 assert 'проверка перевода' in p.inner_text('#speech')
 p.keyboard.press('Escape')
 assert not errors,errors
 print('API simulation OK',flush=True)
 b.close()
http.shutdown()
