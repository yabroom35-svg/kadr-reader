// Runs in the site view only. Select the page in view, never the browser controls.
(()=>{
 if(typeof window.__kadrSheet?.close==="function")window.__kadrSheet.close()
 let path=location.pathname;try{path=decodeURI(path)}catch{};const title=(document.title+' '+path).slice(0,300)
 const view=window.visualViewport
 const vw=view?.width||innerWidth,vh=view?.height||innerHeight
 const vx=view?.offsetLeft||0,vy=view?.offsetTop||0
 const items=[]
 function inspect(root,dx=0,dy=0){
  for(const el of root.querySelectorAll('img,canvas,iframe')){
   const r=el.getBoundingClientRect(),css=getComputedStyle(el)
   if(css.visibility==='hidden'||css.display==='none'||css.opacity==='0')continue
   if(el.localName==='iframe'){
    try{if(el.contentDocument)inspect(el.contentDocument,r.left+dx,r.top+dy)}catch{}
    continue
   }
   const w=el.naturalWidth||el.width,h=el.naturalHeight||el.height
   if(w<320||h<350||w/h>3.2||h/w>7||r.width<Math.min(150,vw*.4)||el.complete===false)continue
   const area=Math.max(0,Math.min(vw,r.right+dx-vx)-Math.max(0,r.left+dx-vx))*Math.max(0,Math.min(vh,r.bottom+dy-vy)-Math.max(0,r.top+dy-vy))
   items.push({el,w,h,area})
  }
 }
 inspect(document)
 const current=items.reduce((best,x)=>x.area>(best?.area||0)?x:best,null)
 if(!current||current.area<Math.min(24000,vw*vh*.08))return {title,error:true}
 const images=[]
 let bytes=0
 for(const item of items.slice(items.indexOf(current))){
  const {el,w,h}=item
  if(images.length>=8||Math.abs(w/current.w-1)>.33||Math.abs((h/w)/(current.h/current.w)-1)>.42)break
  const paper=document.createElement('canvas'),s=Math.min(1,3100/Math.max(w,h))
  paper.width=Math.round(w*s);paper.height=Math.round(h*s)
  const g=paper.getContext('2d')
  g.fillStyle='#fff';g.fillRect(0,0,paper.width,paper.height)
  try{
   g.drawImage(el,0,0,paper.width,paper.height)
   const data=paper.toDataURL('image/jpeg',.96)
   bytes+=data.length
   if(bytes>6000000&&images.length)break
   if(bytes>6000000)throw Error('use view')
   images.push(data)
  }catch{
   if(images.length)break
   // The site can display a page without exposing its pixels to JS.
   // Show the whole sheet in consecutive viewport-sized sections for native capture.
   const dpi=devicePixelRatio*(view?.scale||1)
   const cols=Math.min(3,Math.ceil(paper.width/(vw*dpi)))
   const rows=Math.min(6,Math.ceil(paper.height/(vh*dpi)))
   const box=document.createElement('div')
   box.style.cssText='all:initial!important;display:block!important;position:fixed!important;z-index:2147483647!important;overflow:hidden!important;background:white!important;left:'+vx+'px!important;top:'+vy+'px!important;width:'+vw+'px!important;height:'+vh+'px!important;touch-action:none!important'
   const layer=box.attachShadow({mode:'closed'})
   layer.append(paper)
   paper.style.cssText='position:absolute;display:block;max-width:none;max-height:none;width:'+100*cols+'%;height:'+100*rows+'%;'
   ;(document.fullscreenElement||document.documentElement).append(box)
   const move=i=>{
    if(!box.isConnected||Math.abs((view?.width||innerWidth)-vw)>2||Math.abs((view?.height||innerHeight)-vh)>2)return false
    paper.style.left=-100*(i%cols)+'%';paper.style.top=-100*Math.floor(i/cols)+'%';return true
   }
   function close(){box.remove();clearTimeout(timer);delete window.__kadrSheet}
   const timer=setTimeout(close,20000)
   window.__kadrSheet={close,move}
   move(0)
   return {title,cols,rows,w:paper.width,h:paper.height}
  }
 }
 return {title,images}
})()
