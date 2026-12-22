"""Run from project root with Chromium and playwright installed. No live account is required."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading,functools,os,shutil
from playwright.sync_api import sync_playwright
http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web')))
threading.Thread(target=http.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 p=b.new_page(viewport={'width':390,'height':844})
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
 const boxes=await readFrame(ocrtest,ocr,()=>true,()=>{})
 await ocr.terminate()
 c.width=1500;c.height=1450;ctx.drawImage(ocrtest,0,0)
 await document.fonts.load('20px Neucha')
 let report=[]
 for(let i=0;i<boxes.length;i++){
  let b=boxes[i];b.ru=['Отбей, Питер! Нам очень нужен хит!','Разрыв совсем небольшой, Ороро. У нас ещё есть шанс!','Куда ты собрался?','Вперёд!'][i]
  if(!drawTranslation(b))throw Error('fit error')
  const {size,rows}=letterLayout(b,ctx)
  let bottom=b.y0
  for(const row of rows){
   const m=ctx.measureText(row.label)
   if(row.y-m.actualBoundingBoxAscent<bottom||row.y+m.actualBoundingBoxDescent>b.y1||row.limit<m.width)throw Error('overlap')
   bottom=row.y+m.actualBoundingBoxDescent
  }
  if(boxes.some(other=>b!==other&&intersects(b,other)))throw Error('collision')
  report.push([b.text,size,rows.length])
 }
 ocrtest.getContext('2d').drawImage(c,0,0)
 ocrtest.style.width='850px'
 return report
 }""")
 assert len(report)==4,report
 assert "GET A HIT" in report[0][0] and "THE SCORE" in report[1][0],report
 print("OK",report)
 b.close()
http.shutdown()
