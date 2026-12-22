let whole=false,zoom=100,animation=0,handImage=null,gesture=null,settling=false
const control=$('glove'),view=$('paperView'),desk=$('desk'),stage=$('stage')
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n))
try{
 control.value=localStorage.getItem('kadrGlove')||'auto'
 const saved=localStorage.getItem('kadrZoom06')
 whole=saved==='whole';zoom=clamp(Number(saved)||100,25,400)
}catch{}
function canTurn(step){
 return index+step>=0&&index+step<pages.length||Boolean(pages.note&&(window.desktop?.turn||window.KadrBridge))
}
function positionCorners(){
 const width=Math.min(view.clientWidth,stage.offsetWidth),top=Math.min(view.clientHeight,stage.offsetHeight)
 for(const el of document.querySelectorAll('.corner')){
  let step=Number(el.dataset.step)
  el.hidden=active||!canTurn(step)
  el.style.left=(step===1?(view.clientWidth+width)/2-el.offsetWidth:(view.clientWidth-width)/2)+'px'
  el.style.top=Math.max(0,top-el.offsetHeight)+'px'
 }
}
function sizePaper(){
 if($('reader').hidden||c.hidden)return
 const available=Math.max(160,innerHeight-desk.getBoundingClientRect().top-2)
 desk.style.height=available+'px'
 const width=view.clientWidth
 const px=whole?Math.min(width,(available-2)*c.width/c.height):width*zoom/100
 stage.style.width=Math.floor(px)+'px'
 $('fit').textContent=whole?'По ширине':'Целиком'
 $('percent').textContent=(whole?Math.round(px*100/width):zoom)+'%'
 $('smaller').disabled=!whole&&zoom===25;$('larger').disabled=!whole&&zoom===400
 view.classList.toggle('wide',!whole&&zoom>100)
 if(!active)c.style.touchAction=zoom>100&&!whole?'pan-x pan-y pinch-zoom':'pan-y pinch-zoom'
 $('prev').disabled=!canTurn(-1);$('next').disabled=!canTurn(1)
 positionCorners()
}
function setScale(value,x,y){
 if(c.hidden||$('reader').hidden||gesture||settling)return
 const r=stage.getBoundingClientRect(),v=view.getBoundingClientRect()
 x=x??v.left+view.clientWidth/2;y=y??v.top+view.clientHeight/2
 const fx=clamp((x-r.left)/r.width,0,1),fy=clamp((y-r.top)/r.height,0,1)
 whole=value==='whole'
 if(!whole)zoom=clamp(value,25,400)
 try{localStorage.setItem('kadrZoom06',whole?'whole':zoom)}catch{}
 sizePaper()
 const n=stage.getBoundingClientRect()
 view.scrollLeft+=n.left+fx*n.width-x
 view.scrollTop+=n.top+fy*n.height-y
 if(whole)view.scrollTo(0,0)
}
function zoomBy(direction,x,y){
 const current=whole?100*stage.clientWidth/view.clientWidth:zoom
 const steps=[25,33,50,67,75,90,100,110,125,150,175,200,225,250,300,350,400]
 const next=direction>0?steps.find(k=>k>current+.5):steps.reverse().find(k=>k<current-.5)
 setScale(next??(direction>0?400:25),x,y)
}
$('smaller').onclick=()=>zoomBy(-1);$('larger').onclick=()=>zoomBy(1)
$('percent').onclick=()=>setScale(100)
$('fit').onclick=()=>setScale(whole?100:'whole')
view.addEventListener('wheel',e=>{
 if(!e.ctrlKey&&!e.metaKey)return
 e.preventDefault();zoomBy(e.deltaY<0?1:-1,e.clientX,e.clientY)
},{passive:false})
document.addEventListener('keydown',e=>{
 if($('reader').hidden||document.querySelector('dialog[open]')||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return
 if(e.key==='Escape'&&gesture){cancelGesture();return}
 if(['+','=','-','0'].includes(e.key)){
  e.preventDefault();if(e.key==='0')setScale(100);else zoomBy(e.key==='-'?-1:1)
 }
})
window.addEventListener('resize',()=>{cancelGesture();sizePaper()})
for(const el of [$('tools'),$('progress'),$('msg'),view])new ResizeObserver(sizePaper).observe(el)
$('extra').onclick=()=>{$('more').hidden=!$('more').hidden;$('extra').setAttribute('aria-expanded',!$('more').hidden);sizePaper()}
$('logo').onclick=()=>{
 if($('reader').hidden&&pages.length){$('intro').hidden=true;$('reader').hidden=false;sizePaper()}
 else{$('reader').hidden=true;$('intro').hidden=false}
 scrollTo(0,0)
}
const styles={
 volt:['#ffce16','#fff891','#a6480e','#1648be','#5eeaff'],
 relay:['#e62c42','#ff9f67','#890d39','#22213c','#4aefdb'],
 metal:['#92acc8','#f3ffff','#465878','#8d242c','#ffb730'],
 night:['#6532ae','#c699ff','#342052','#132343','#60f7ff']
}
function theme(){
 if(control.value!=='auto')return control.value
 const title=pages.title||''
 if(/паук|пау[чк]|spider|паутина|spidey|arachn/i.test(title))return 'relay'
 if(/iron|желез|колосс|steel|metal|машин|робот/i.test(title))return 'metal'
 if(/люди.?икс|x.?men|мутант|икс.?мен|импульс/i.test(title))return 'volt'
 if(/night|ноч|веном|venom|batman|бэтмен|тьм/i.test(title))return 'night'
 return Object.keys(styles)[Array.from(title).reduce((h,v)=>(h*31+v.charCodeAt(0))>>>0,0)%4]
}
const menu=$('more'),appearance=$('appearance'),gripCanvas=$('gripPreview')
function closeTools(){menu.hidden=true;$('extra').setAttribute('aria-expanded','false')}
function compactBar(){
 const narrow=innerWidth<=790
 for(const id of ['local','zoomBar','fit']){
  if(narrow)menu.append($(id))
  else $('tools').insertBefore($(id),$('full'))
 }
 sizePaper()
}
compactBar()
addEventListener('resize',compactBar)
$('goHome').onclick=()=>{$('logo').click()}
document.addEventListener('click',e=>{
 if(e.target.closest('#extra'))return
 if(!menu.hidden&&(!menu.contains(e.target)||e.target.closest('button:not(#zoomBar button),a,label')))closeTools()
})
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeTools()})
window.readerBack=()=>{
 const modal=document.querySelector('dialog[open]')
 if(modal)modal.close()
 else if(!menu.hidden)closeTools()
 else if(document.body.classList.contains('quiet'))$('restore').click()
 else if(!$('reader').hidden)$('goHome').click()
 else return false
 return true
}
const settings={x:.08,y:.48,scale:100,mirror:false}
let previewRect
function storeLook(key,value){
 try{
  if(value===null)localStorage.removeItem(key)
  else localStorage.setItem(key,value)
  $('lookStatus').textContent='Сохранено на устройстве'
  return true
 }catch{$('lookStatus').textContent='Не удалось сохранить. Выберите картинку меньшего размера.';return false}
}
function showArt(url){
 $('coverArt').src=$('artPreview').src=url||'cover.png'
 $('jacket').classList.toggle('personal',!!url)
}
function drawHand(g,x,y,w,h){
 g.save()
 g.translate(x+(settings.mirror?w:0),y)
 if(settings.mirror)g.scale(-1,1)
 g.drawImage(handImage,0,0,w,h)
 g.restore()
}
function previewHand(){
 $('handEditor').hidden=!handImage||control.value!=='personal'
 if($('handEditor').hidden)return
 const g=gripCanvas.getContext('2d'),s=Math.min(720/handImage.width,260/handImage.height)
 const w=handImage.width*s,h=handImage.height*s,x=(760-w)/2,y=(300-h)/2
 previewRect={x,y,w,h}
 g.clearRect(0,0,760,300)
 drawHand(g,x,y,w,h)
 g.beginPath();g.arc(x+w*settings.x,y+h*settings.y,12,0,Math.PI*2)
 g.lineWidth=8;g.strokeStyle='#111';g.stroke();g.lineWidth=5;g.strokeStyle='#ffdc2b';g.stroke()
 $('handSize').value=settings.scale;$('handValue').textContent=settings.scale+'%'
}
function saveGrip(){storeLook('grip21',JSON.stringify(settings));previewHand()}
function pickGrip(e){
 if(!previewRect)return
 const rect=gripCanvas.getBoundingClientRect(),{x,y,w,h}=previewRect
 settings.x=clamp(((e.clientX-rect.left)*760/rect.width-x)/w,0,1)
 settings.y=clamp(((e.clientY-rect.top)*300/rect.height-y)/h,0,1)
 previewHand()
}
gripCanvas.onpointerdown=e=>{gripCanvas.setPointerCapture(e.pointerId);pickGrip(e)}
gripCanvas.onpointermove=e=>{if(gripCanvas.hasPointerCapture(e.pointerId))pickGrip(e)}
gripCanvas.onpointerup=saveGrip
$('handSize').oninput=e=>{settings.scale=Number(e.target.value);saveGrip()}
$('mirrorHand').onclick=()=>{settings.mirror=!settings.mirror;settings.x=1-settings.x;saveGrip()}
control.onchange=()=>{storeLook('kadrGlove',control.value);previewHand()}
function mountHand(image){
 handImage=image
 if(!control.querySelector('[value=personal]'))control.add(new Option('Моя рука','personal'))
}
$('customize').onclick=$('lookReader').onclick=()=>{
 closeTools();$('lookStatus').textContent='';previewHand();appearance.showModal()
}
$('resetArt').onclick=()=>{storeLook('art21',null);showArt(null)}
$('resetHand').onclick=()=>{
 handImage=null;control.value='auto';control.querySelector('[value=personal]')?.remove()
 storeLook('hand21',null);storeLook('grip21',null);control.onchange()
}
for(const id of ['artFile','handFile'])$(id).onchange=async e=>{
 const f=e.target.files[0];e.target.value=''
 if(!f)return
 const hand=id==='handFile'
 let im
 try{
  $('lookStatus').textContent='Подготовка изображения…'
  if(f.size>32*1024*1024)throw Error('Выберите файл до 32 МБ.')
  im=await createImageBitmap(f)
  const tmp=document.createElement('canvas'),g=tmp.getContext('2d')
  const scale=Math.min(1,(hand?1600:1280)/Math.max(im.width,im.height))
  tmp.width=Math.max(1,Math.round(im.width*scale));tmp.height=Math.max(1,Math.round(im.height*scale))
  if(!hand){g.fillStyle='#0b1328';g.fillRect(0,0,tmp.width,tmp.height)}
  g.drawImage(im,0,0,tmp.width,tmp.height)
  if(!hand){
   const url=tmp.toDataURL('image/jpeg',.89)
   if(storeLook('art21',url))showArt(url)
   return
  }
  // Ignore transparent margins, including stray near-transparent pixels.
  const W=tmp.width,H=tmp.height,p=g.getImageData(0,0,W,H).data
  let l=W,r=-1,t=H,b=-1
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(p[4*(y*W+x)+3]>24){
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
  }
  if(r<=l||b<=t)throw Error('Картинка прозрачная. Выберите другую руку.')
  const crop=document.createElement('canvas'),w=r-l+1,h=b-t+1,k=Math.min(1,840/Math.max(w,h))
  crop.width=Math.max(1,Math.round(w*k));crop.height=Math.max(1,Math.round(h*k))
  crop.getContext('2d').drawImage(tmp,l,t,w,h,0,0,crop.width,crop.height)
  let sum=0,n=0
  for(let y=t;y<=b;y++)for(let x=l;x<=l+Math.floor(.05*w);x++)if(p[4*(y*W+x)+3]>64){sum+=y-t;n++}
  if(!storeLook('hand21',crop.toDataURL('image/png')))return
  Object.assign(settings,{x:.025,y:n?sum/n/h:.5,scale:100,mirror:false})
  mountHand(crop);control.value='personal';control.onchange();saveGrip()
 }catch(err){$('lookStatus').textContent=err.name==='Error'?err.message:'Не удалось открыть картинку. Попробуйте PNG.'}
 finally{im?.close()}
}
try{
 showArt(localStorage.getItem('art21'))
 const url=localStorage.getItem('hand21'),mode=localStorage.getItem('kadrGlove')
 control.value=mode==='personal'?'auto':mode||'auto'
 if(url){
  const image=new Image()
  image.onload=()=>{
   if(localStorage.getItem('hand21')!==url)return
   mountHand(image);Object.assign(settings,JSON.parse(localStorage.getItem('grip21')||'{}'))
   if(localStorage.getItem('kadrGlove')==='personal')control.value='personal'
   previewHand()
  }
  image.src=url
 }
}catch{}
function glove(g,x,y,k,grip,style){
 g.save();g.translate(x,y);g.rotate(-.32+grip*.26);g.scale(k,k)
 if(style==='personal'&&handImage){
  const scale=Math.min(255/handImage.width,120/handImage.height)*settings.scale/100
  const w=handImage.width*scale,h=handImage.height*scale
  drawHand(g,-settings.x*w,-settings.y*h,w,h);g.restore();return
 }
 const [base,light,shadow,cuff,trim]=styles[style]||styles.volt
 const ink='#091026'
 g.lineCap='round';g.lineJoin='round'
 function shape(path,color,stroke=2.4){
  const p=new Path2D(path)
  if(color){g.fillStyle=color;g.fill(p)}
  if(stroke){g.lineWidth=stroke;g.strokeStyle=ink;g.stroke(p)}
 }
 g.shadowColor='#04092588';g.shadowBlur=6*k;g.shadowOffsetY=4*k
 shape('M43 9L61 -6 108 21 84 62 48 41Z',cuff,3)
 g.shadowColor='transparent'
 shape('M27 -10Q35 -18 48 -11L73 7 57 41Q39 41 25 31L9 18 8 0Z',base,3)
 shape('M21 11Q39 25 59 19L65 27 54 41 26 32Z',shadow,0)
 // Four articulated fingers curl in at contact with the page.
 for(let i=3;i>=0;i--){
  g.save();g.translate(34-i*1.5,-11+i*12);g.rotate((.11+i*.055)*grip-i*.12)
  const len=[42,39,33,25][i]-i*grip*1.5
  g.scale(len/42,1)
  shape('M4 -4L-10 -9Q-14 -10 -19 -8L-37 -3Q-46 1 -41 8Q-38 12 -30 10L-14 6 2 10 8 6',base)
  shape('M-40 6L-15 2 4 6 3 10 -14 7 -33 10Z',shadow,0)
  shape('M-37 0L-15 -6 -8 -5 -29 1Z',light,0)
  shape('M-21 -6L-18 -1 -18 5M-11 -7L-9 0',null,1.6)
  if(style==='metal')shape('M-36 -1L-24 -4 -21 5 -35 7Z',light,1.4)
  if(style==='relay')shape('M-13 -8L-8 6 -3 7 -6 -6Z',cuff,1)
  g.restore()
 }
 shape('M53 -9L72 1 56 43 37 37Q53 18 53 -9Z',cuff,3)
 shape('M58 -5Q58 17 42 39L49 40Q63 20 64 -3Z',trim,1.2)
 if(style==='volt')shape('M54 5L37 12 44 14 36 27 52 16 46 14Z',light,1.6)
 if(style==='night')shape('M28 -6Q53 -5 40 14Q31 20 24 9Q40 11 28 -6Z',trim,1)
 if(style==='relay')shape('M30 -7L45 2 40 16 37 4 26 2Z',trim,1.6)
 g.save();g.translate(38,14);g.rotate(.26-.48*grip)
 shape('M8 0Q5 12 -5 12L-23 7Q-37 3 -36 -4Q-34 -12 -25 -10L-11 -6 -1 -11',base,2.7)
 shape('M-33 -4Q-32 -9 -27 -8L-16 -5 -24 -4Z',light,0)
 shape('M-16 -7L-17 -1 -21 4M-13 -4L-14 1',null,1.5)
 g.restore();g.restore()
}
function navigate(step,fast=false){
 if(loading||gesture||settling||!canTurn(step))return
 const target=index+step
 if(target>=0&&target<pages.length)return show(target,false,fast)
 if(!pages.note)return
 if(pages.length>1&&step>0){document.querySelector('a.site').click();return}
 if(window.desktop?.turn)window.desktop.turn(step)
 else window.KadrBridge?.turn(step)
}
function visiblePaper(){
 const w=Math.min(view.clientWidth,c.clientWidth),h=Math.min(view.clientHeight,c.clientHeight)
 const ratio=Math.min(devicePixelRatio,1.65,2000/w,1800/h)
 const paper=document.createElement('canvas')
 paper.width=Math.max(1,Math.round(w*ratio));paper.height=Math.max(1,Math.round(h*ratio))
 const scale=c.width/c.clientWidth
 paper.getContext('2d').drawImage(c,view.scrollLeft*scale,view.scrollTop*scale,w*scale,h*scale,0,0,paper.width,paper.height)
 return {paper,w,h,ratio}
}
function clearTurns(){
 cancelAnimationFrame(animation)
 desk.querySelectorAll('.turn').forEach(el=>el.remove())
 desk.classList.remove('turning')
}
function createTurn(old,forward,manual){
 clearTurns()
 const hand=theme(),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches||hand==='none'
 if(reduce&&!manual)return
 const {w,h,ratio}=old
 const overlay=document.createElement('canvas'),g=overlay.getContext('2d')
 const W=overlay.width=old.paper.width,H=overlay.height=old.paper.height
 overlay.style.cssText='left:'+Math.max(0,(view.clientWidth-w)/2)+'px;top:0;width:'+w+'px;height:'+h+'px'
 overlay.className='turn';desk.append(overlay);desk.classList.add('turning')
 const paper=document.createElement('canvas');paper.width=W;paper.height=H
 const d=paper.getContext('2d')
 if(!forward){d.translate(W,0);d.scale(-1,1)}
 d.drawImage(old.paper,0,0)
 const gripHeight=H
 return function paint(p,tilt,slide=0,under=null){
  g.clearRect(0,0,W,H)
  if(manual){
   g.fillStyle='#101e3e';g.fillRect(0,0,W,H)
   if(under){
    const scaledHeight=W*under.height/under.width*Math.max(1,stage.clientWidth/w)
    const scaledWidth=scaledHeight*under.width/under.height
    g.drawImage(under,0,0,scaledWidth,scaledHeight)
   }else{
    g.fillStyle='#ffd936';g.textAlign='center';g.font='bold '+Math.round(20*ratio)+'px Arial'
    g.fillText(pages.note?'Com-x.life':'КАДР!',W/2,H/2)
   }
  }
  if(reduce){g.drawImage(old.paper,(forward?-1:1)*p*W,0,W,H);return}
  g.save()
  if(!forward){g.translate(W,0);g.scale(-1,1)}
  const slope=tilt,a=Math.cos(slope),b=Math.sin(slope)
  const D=(a*W+b*gripHeight)*p,px=W-a*D,py=gripHeight-b*D
  const big=3*(W+H),roll=Math.min(W*.06,55*ratio)*Math.sin(p*Math.PI)
  const toPaper=()=>{g.translate(px,py);g.rotate(slope)}
  g.save();toPaper();g.beginPath();g.rect(-big,-big,big,2*big);g.clip()
  g.rotate(-slope);g.translate(-px,-py)
  g.drawImage(paper,0,0);g.restore()
  g.save();toPaper()
  const shadow=g.createLinearGradient(0,0,roll*1.9+1,0)
  shadow.addColorStop(0,'#04061e88');shadow.addColorStop(1,'#04061e00')
  g.fillStyle=shadow;g.fillRect(0,-big,roll*1.9,2*big)
  g.beginPath();g.rect(-big,-big,big,2*big);g.clip()
  g.scale(-1,1);g.rotate(-slope);g.translate(-px,-py)
  g.fillStyle='#fbf3db';g.fillRect(0,0,W,H)
  g.globalAlpha=.12;g.drawImage(paper,0,0);g.globalAlpha=1
  g.beginPath();g.rect(0,0,W,H);g.clip();toPaper()
  const shade=g.createLinearGradient(0,0,Math.max(1,roll*4),0)
  shade.addColorStop(0,'#35394f60');shade.addColorStop(.22,'#fffffff5');shade.addColorStop(.68,'#dfcda52c');shade.addColorStop(1,'#83735933')
  g.fillStyle=shade;g.fillRect(0,-big,big,2*big)
  g.restore()
  const k=Math.min(1.03*ratio,W/365)
  if(2*D*a<W+120*k)glove(g,W-2*a*D-(hand==='personal'?0:16*k)+slide*60*k,gripHeight-2*b*D-(hand==='personal'?0:40*k),k,1-slide,hand)
  g.restore()
 }
}
function flipPage(old,forward){
 const paint=createTurn(old,forward,false)
 if(!paint)return
 const start=performance.now()
 function frame(now){
  const t=Math.min(1,(now-start)/760),v=Math.max(0,(t-.09)/.91),p=v*v*(3-2*v)
  if(t>=1){clearTurns();return}
  paint(p,.21*(1-p)*Math.min(1,old.w/old.h),Math.max(0,1-t/.09))
  animation=requestAnimationFrame(frame)
 }
 frame(start)
}
function cancelGesture(){
 const state=gesture
 gesture=null;settling=false
 if(state?.el?.hasPointerCapture(state.id))state.el.releasePointerCapture(state.id)
 clearTurns()
}
function startCorner(e){
 if(active||gesture||loading||settling||!e.isPrimary||e.button!==0)return
 const step=Number(e.currentTarget.dataset.step)
 if(!canTurn(step))return
 e.preventDefault()
 const old=visiblePaper()
 const state=gesture={el:e.currentTarget,step,x:e.clientX,y:e.clientY,id:e.pointerId,old,p:0,angle:0,drag:0,paint:createTurn(old,step>0,true)}
 state.el.setPointerCapture(e.pointerId)
 state.paint(0,0)
 const target=index+step
 if(target>=0&&target<pages.length){
  renderPage(pages[target],target).then(frame=>{
   if(gesture!==state)return
   for(const g of cache.get(target)||[])drawTranslation(g,frame.getContext('2d'))
   state.under=frame;state.paint(state.p,state.angle,0,state.under)
  }).catch(()=>{})
 }
}
function moveCorner(e){
 const s=gesture
 if(!s||s.id!==e.pointerId)return
 const {w,h}=s.old
 const dx=clamp((s.x-e.clientX)*s.step,0,w),dy=clamp(s.y-e.clientY,0,h*.8)
 s.distance=Math.max(s.distance||0,Math.hypot(e.clientX-s.x,e.clientY-s.y))
 s.drag=dx/w
 // The crease is the perpendicular bisector between the held corner and pointer.
 s.angle=Math.min(.9,Math.atan2(dy,Math.max(1,dx)))
 const a=Math.cos(s.angle),b=Math.sin(s.angle)
 s.p=(a*dx+b*dy)/(2*(a*w+b*h))
 s.paint(s.p,s.angle,0,s.under)
}
function releaseCorner(e){
 const s=gesture
 if(!s||s.id!==e.pointerId)return
 moveCorner(e)
 gesture=null;s.el.releasePointerCapture(e.pointerId)
 if(!s.distance||s.distance<5){clearTurns();navigate(s.step);return}
 const done=s.drag>=.34,start=performance.now()
 if(theme()==='none'||matchMedia('(prefers-reduced-motion: reduce)').matches){
  clearTurns();if(done)navigate(s.step,true);return
 }
 settling=true
 function finish(now){
  const t=clamp((now-start)/(done?285:185),0,1),ease=1-(1-t)**3
  s.paint(s.p+((done?1:0)-s.p)*ease,s.angle*(1-ease),0,s.under)
  if(t<1){animation=requestAnimationFrame(finish);return}
  settling=false
  const task=done?navigate(s.step,true):null
  Promise.resolve(task).finally(()=>{if(!gesture)clearTurns()})
 }
 animation=requestAnimationFrame(finish)
}
for(const el of document.querySelectorAll('.corner')){
 el.onpointerdown=startCorner;el.onpointermove=moveCorner;el.onpointerup=releaseCorner
 el.onlostpointercapture=el.onpointercancel=e=>{if(gesture?.id===e.pointerId)cancelGesture()}
 el.onclick=e=>{if(e.detail===0&&e.isTrusted)navigate(+el.dataset.step)}
}
window.addEventListener('blur',cancelGesture)
let tap=null
c.addEventListener('pointerdown',e=>{
 tap=null
 if(active||gesture||settling||loading||e.button!==0||!e.isPrimary||e.shiftKey)return
 tap={id:e.pointerId,x:e.clientX,y:e.clientY,left:view.scrollLeft,top:view.scrollTop,mouse:e.pointerType==='mouse'}
 c.setPointerCapture(e.pointerId)
})
c.addEventListener('pointermove',e=>{
 if(!tap?.mouse||tap.id!==e.pointerId||active)return
 const dx=tap.x-e.clientX,dy=tap.y-e.clientY
 if(Math.hypot(dx,dy)>5)tap.moved=true
 if(tap.moved){c.style.cursor='grabbing';view.scrollTo(tap.left+dx,tap.top+dy)}
})
c.addEventListener('pointercancel',()=>{tap=null})
c.addEventListener('pointerup',e=>{
 const s=tap;tap=null
 if(!s||e.pointerId!==s.id||active||e.shiftKey||window.visualViewport?.scale>1.05)return
 c.style.cursor='auto'
 const dx=e.clientX-s.x,dy=e.clientY-s.y
 if(!s.mouse&&Math.abs(dx)>58&&Math.abs(dx)>Math.abs(dy)*1.8&&!view.classList.contains('wide'))return navigate(dx<0?1:-1)
 if(s.moved||Math.hypot(dx,dy)>6)return
 const r=c.getBoundingClientRect(),v=view.getBoundingClientRect()
 const mid=(Math.max(r.left,v.left)+Math.min(r.right,v.left+view.clientWidth))/2
 navigate(e.clientX>=mid?1:-1)
})
function drawDemo(canvas,g,i){
 canvas.width=920;canvas.height=1120
 const ink='#090e28',accent=['#2059dd','#ad2a58','#073c69'][i]
 g.fillStyle='#fff8e2';g.fillRect(0,0,920,1120)
 g.fillStyle=ink;g.fillRect(18,18,884,1084)
 g.save();g.beginPath();g.rect(26,26,868,1068);g.clip()
 g.fillStyle=accent;g.fillRect(26,26,868,1068)
 for(let j=0;j<100;j++){
  g.fillStyle='#fdfbdf';g.fillRect((j*457)%920,(j*j*787)%1120,3+j%3,3+j%3)
 }
 g.fillStyle='#ffc631';g.beginPath();g.arc(170+280*i,690,300,0,Math.PI*2);g.fill()
 for(let x=0;x<950;x+=60){
  let y=700+Math.sin(x+i)*110
  g.fillStyle=ink;g.fillRect(x,y,62,500)
  g.fillRect(x+30,y-45,5,45)
  g.fillStyle='#36c3ff'
  for(let k=0;k<8;k++)if((k+x)%3!==2)g.fillRect(x+13,y+k*32+17,21,5)
 }
 g.translate(410+50*i,540-i*35);g.rotate(-.22+i*.15)
 g.fillStyle='#fff8c4';g.beginPath();g.moveTo(-160,-24);g.lineTo(-600,6);g.lineTo(-150,34);g.fill()
 g.lineWidth=10;g.strokeStyle=ink
 function part(d,color){let p=new Path2D(d);g.fillStyle=color;g.fill(p);g.stroke(p)}
 part('M-187 66L-108 -94 -98 -14 127 -38 248 0 116 41Z','#ff4936')
 part('M-18 -16Q72 -139 152 -20L76 -7Z','#85f3ff')
 part('M-144 38L-227 171 103 31Z','#fbca17')
 g.restore()
 const lines=[['HELLO WORLD!','CAN YOU HEAR ME?'],['WHERE ARE','YOU GOING?'],['LET’S GO!','WE STILL HAVE TIME.']][i]
 g.fillStyle='#fff';g.lineWidth=8;g.strokeStyle=ink;g.beginPath();g.ellipse(460,204,375,144,0,0,Math.PI*2);g.fill();g.stroke()
 g.font='bold 48px Arial';g.fillStyle=ink;g.textAlign='center'
 lines.forEach((l,n)=>g.fillText(l,460,191+58*n))
 g.font='italic bold 112px Arial';g.textAlign='left';g.fillStyle='#ffda29';g.fillText('0'+(i+1),59,1045)
}
