"""Run from project root with Chromium and playwright installed. No live account is required."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading,functools,os,shutil
from playwright.sync_api import sync_playwright
http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web')))
threading.Thread(target=http.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 p=b.new_page(viewport={'width':390,'height':844})
 p.add_init_script('window.desktop={onPage(){}}')
 p.goto(f'http://127.0.0.1:{http.server_port}/')
 p.click('#demo')
 assert p.evaluate('document.body.scrollWidth <= innerWidth && c.getBoundingClientRect().width>innerWidth*.90&&desk.getBoundingClientRect().bottom<=innerHeight')
 p.evaluate("pages.title='Человек-паук'")
 assert p.evaluate("theme()==='relay'")
 p.click('#next')
 p.wait_for_selector('.turn')
 p.wait_for_selector('.turn',state='detached')
 assert p.evaluate("index===1")
 p.click('#prev')
 p.wait_for_selector('.turn',state='detached')
 p.click('#extra')
 p.select_option('#glove','none')
 p.click('#next')
 assert p.evaluate("index===1&&!document.querySelector('.turn')")
 p.click('#extra')
 p.evaluate("""()=>{let test=document.createElement('canvas');test.id='ocrtest';document.body.prepend(test);test.width=1500;test.height=1450
 let a=test.getContext('2d');a.fillStyle='#ee9998';a.fillRect(0,0,1500,1450)
 function bubble(x,y,w,h,words){a.fillStyle='#fffffa';a.lineWidth=5;a.beginPath();a.ellipse(x,y,w,h,0,0,Math.PI*2);a.fill();a.stroke();a.textAlign='center';a.fillStyle='#000';a.font='bold 27px Arial';words.forEach((s,i)=>a.fillText(s,x,y+(i-(words.length-1)/2)*34+8))}
 bubble(320,195,300,170,['GET A HIT,','PETER, WE','SURE NEED IT!']);bubble(1020,235,360,160,['THE SCORE’S','PRETTY CLOSE,','ORORO. WE STILL','HAVE A CHANCE.'])
 bubble(430,700,290,150,['WHERE ARE','YOU GOING?']);bubble(1000,1280,270,110,['LET’S GO!'])
 a.fillText('ONE',900,930)
 }""")
 report=p.evaluate("""async()=>{const ocr=await readerOCR()
 const times=[]
 for(let n=0;n<4;n++){
  let t=performance.now()
  const boxes=await readFrame(ocrtest,ocr,()=>true,()=>{})
  times.push(Math.round(performance.now()-t))
  if(n===0)times.push(boxes.map(g=>g.text))
 }
 await ocr.terminate()
 return times
 }""")
 print(report)
 b.close()
http.shutdown()
