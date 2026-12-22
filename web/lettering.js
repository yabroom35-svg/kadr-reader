// Recognize each light speech balloon as a paragraph. Keep the original
// scanline edges so the letterer never paints a rectangle across an outline.
function locateBalloons(frame){
 const w=frame.width,h=frame.height,p=frame.getContext('2d').getImageData(0,0,w,h).data
 const mask=new Uint8Array(w*h),q=new Int32Array(w*h),objects=[]
 for(let i=0;i<mask.length;i++){
  const k=i*4,r=p[k],g=p[k+1],b=p[k+2]
  mask[i]=r>=192&&g>=190&&b>=145&&Math.abs(r-g)<42&&Math.max(r,g,b)-Math.min(r,g,b)<94
 }
 for(let i=0;i<mask.length;i++){
  if(!mask[i])continue
  let head=0,tail=1,l=w,r=0,t=h,b=0
  mask[i]=0;q[0]=i
  while(head<tail){
   const n=q[head++],x=n%w,y=(n/w)|0
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
   if(x&&mask[n-1]){mask[n-1]=0;q[tail++]=n-1}
   if(x<w-1&&mask[n+1]){mask[n+1]=0;q[tail++]=n+1}
   if(mask[n-w]){mask[n-w]=0;q[tail++]=n-w}
   if(mask[n+w]){mask[n+w]=0;q[tail++]=n+w}
  }
  const W=r-l+1,H=b-t+1
  if(W<46||H<20||W*H>w*h*.68||tail<W*H*.39||tail>W*H*.98||W/H>28||H/W>3)continue
  const left=new Int32Array(H).fill(w),right=new Int32Array(H),rgb=[0,0,0]
  for(let j=0;j<tail;j++){
   const n=q[j],row=((n/w)|0)-t,x=n%w
   left[row]=Math.min(left[row],x);right[row]=Math.max(right[row],x)
   for(let k=0;k<3;k++)rgb[k]+=p[n*4+k]
  }
  // Reject empty shapes and tiny reflections before starting a recognition job.
  let ink=0,extent=0
  for(let y=0;y<H;y++){
   for(let x=left[y]+1;x<right[y];x++){
    const i=((y+t)*w+x)*4;extent++
    if(p[i]+p[i+1]+p[i+2]<420)ink++
   }
  }
  if(ink<60||ink<extent*.005||ink>extent*.38)continue
  objects.push({l,t,W,H,left,right,ink,bg:'rgb('+rgb.map(x=>Math.round(x/tail)).join(',')+')'})
 }
 return objects.sort((a,b)=>b.ink-a.ink).slice(0,42)
}
function bubbleCrop(frame,a){
 const {l,t,W,H,left,right}=a
 const tmp=document.createElement('canvas'),g=tmp.getContext('2d')
 tmp.width=W;tmp.height=H;g.fillStyle='white';g.fillRect(0,0,W,H)
 for(let y=0;y<H;y++){
  const n=right[y]-left[y]+1
  if(n>0)g.drawImage(frame,left[y],t+y,n,1,left[y]-l,y,n,1)
 }
 const scale=Math.min(3,Math.max(1,760/W),1550/Math.max(W,H))
 const crop=document.createElement('canvas'),d=crop.getContext('2d')
 crop.width=Math.ceil(W*scale)+32;crop.height=Math.ceil(H*scale)+32
 d.fillStyle='white';d.fillRect(0,0,crop.width,crop.height)
 d.filter='grayscale(1) contrast(160%)';d.drawImage(tmp,16,16,W*scale,H*scale)
 return {crop,scale}
}
function cleanLine(t){
 t=t.replace(/\bQUR\b/g,'OUR').replace(/\b([A-Z]{4,})(BUT|MAYBE|THEY|THAT|THIS)\b/g,'$1 $2')
  .replace(/\s+([A-Z]{4,})\s+AS\s+\1\s+/g,' $1 AS ')
  .replace(/\b([A-Z]{3,})\s+f$/,'$1!').replace(/\s+_\s+/g,' ')
 t=t.replace(/\b([A-Z]+)["”]\s*([sdt])\b/gi,"$1'$2")
  .replace(/\b(DID|DO|WAS|IS|WOULD|COULD|SHOULD|HAVE|HAS)NT\b/g,"$1N'T")
  .replace(/\bCOLOSSLIS\*/gi,"Colossus's")
  .replace(/\b(GALACTUS|CHARLES|LOGAN|PETER) I!$/i,'$1!')
  .replace(/\b([A-Z]{2,})\s*\/[,!.]*$/,'$1!')
  .replace(/\b([a-z]{3,})-\s+(ing|tion|ment|ness|able|ously|porting)\b/gi,'$1$2')
  .replace(/\bX\s*[-–]\s*MEN\b/gi,'X-MEN')
 t=t.replace(/([A-Z])_+(?=[A-Z])/g,'$1 ')
  .replace(/\b1S\b/g,'IS').replace(/\b17['’]S\b/g,"IT'S")
  .replace(/\b1 (?=(?:DIDN'T|RECOGNIZE|LOSE|WISH|GUESS|HATE|SAID|SEE|REMEMBER)\b)/g,'I ')
  .replace(/\bGO 10 (?=FULL ALERT)/g,'GO TO ')
  .replace(/\bQUT OF\b/g,'OUT OF').replace(/\bIFHE\b/g,'IF HE')
  .replace(/\bBATTER UPL[.!]?$/i,'BATTER UP!')
  .replace(/\b([A-Z]{3,}) +\/$/,'$1!').replace(/\s+™[A-Z]?$/,'')
  .replace(/^(WHAT|WHY|HOW|WHERE|WHO|WHEN) (.+) 2(!|11)$/,'$1 $2?!')
 return t.replace(/\b[1l|](?=\s+(?:shall|will|am|must|can|have|was|want|think|need|leave|know|should|could|would|do|did)\b)/gi,'I').replace(/\bX\s*[-–]\s*MEN\b/gi,'X-MEN').replace(/\bTOUCH[ÉE](?=[.!?,])/gi,'Touché').replace(/[‘’']+/g,"'").replace(/\s+/g,' ').replace(/\s+([!?.,])/g,'$1').replace(/\b1(?='[mdsv])/gi,'I').trim()
}
function isEnglish(t){
 const chars=t.replace(/\s/g,'')
 return /[A-Za-z]{2}/.test(t)&&chars.length<=500&&chars.replace(/[^A-Za-z]/g,'').length>=chars.length*.56&&!/(.)\1{5}/.test(t)
}
function sentence(t){
 if(t!==t.toUpperCase())return t
 return t.toLowerCase().replace(/(^|[.!?]\s+)([^a-z]*[a-z])/g,m=>m.toUpperCase())
  .replace(/\bi\b/g,'I').replace(/\b(peter|parker|steve|scott|logan|jean|anna|mary|jane|storm|gambit|wolverine|spider-man|x-men|charles|xavier|tony|stark|new york)\b/gi,v=>v.replace(/\b\w/g,m=>m.toUpperCase()))
}
function intersects(a,b,gap=2){
 return a.x0<b.x1+gap&&a.x1+gap>b.x0&&a.y0<b.y1+gap&&a.y1+gap>b.y0
}
function joinComicLine(left,right){
 if(!left)return right
 if(!left.endsWith('-')||left.endsWith(' -'))return left+' '+right
 if(/--$|\b(?:ODD|WAIT|NO|YES|STOP|HEY|LOOK|BUT)-$/i.test(left)||/^(?:BUT|AND|MAYBE|THEY|THAT|THIS|GALACTUS)\b/i.test(right))return left+' '+right
 return left.slice(0,-1)+right
}
function groupLines(lines){
 const groups=[]
 for(const line of lines.sort((a,b)=>a.y0-b.y0||a.x0-b.x0)){
  let {text,x0,x1,y0,y1}=line,h=y1-y0
  const near=groups.slice().reverse().find(g=>y0>=g.y1-h*.18&&y0-g.y1<h*.78&&Math.abs(g.h-h)<h*.6&&
   Math.min(x1,g.x1)-Math.max(x0,g.x0)>.35*Math.min(x1-x0,g.x1-g.x0)&&g.text.length+text.length<460)
  if(near){
   near.parts.push(line)
   near.boxes.push([x0,y0,x1,y1])
   near.text=near.text.endsWith('-')&&!near.text.endsWith(' -')&&near.x1<=x1+h*3?joinComicLine(near.text,text):near.text+' '+text
   near.y1=Math.max(near.y1,y1);near.x0=Math.min(near.x0,x0);near.x1=Math.max(near.x1,x1)
   near.h=Math.max(near.h,h)
  }else groups.push({...line,h,parts:[line],boxes:[[x0,y0,x1,y1]]})
 }
 return groups
}
async function readFrame(frame,ocr,valid,progress,diagnose){
 const source=fullScan?frame:textStrips(frame),out=[]
 if(source!==frame&&(window.desktop||window.phoneLocal&&localEngine)&&localStorage.getItem('neuralSearch')==='yes'){
  try{
   const boxes=await paddleFrame(frame)
   for(const b of boxes){
    if(b.y1-b.y0>72||b.y1-b.y0<8||b.x1-b.x0<20||b.y0>frame.height*.97)continue
    const mid=(b.y0+b.y1)/2
    if(source.blocks.some(a=>a.y0<=mid&&a.y1>=mid&&intersects(a,b)))continue
    source.blocks.push(b)
    source.getContext('2d').drawImage(frame,b.x0,b.y0,b.x1-b.x0,b.y1-b.y0,b.x0,b.y0,b.x1-b.x0,b.y1-b.y0)
   }
  }catch(e){paddleBackend='резервный режим';console.warn(e)}
 }
 const balloons=locateBalloons(frame).filter(a=>source===frame||source.blocks.some(b=>{
  const x=(b.x0+b.x1)/2,y=(b.y0+b.y1)/2
  return x>=a.l&&x<=a.l+a.W&&y>=a.t&&y<=a.t+a.H
 }))
 // Both passes use the original resolution and independent segmentation modes.
 async function sparse(worker){
  if(!worker||!valid())return null
  await worker.setParameters({tessedit_pageseg_mode:'11'})
  if(source!==frame){
   await worker.setParameters({tessedit_pageseg_mode:'3'})
   const result=await worker.recognize(source)
   const lines=[]
   const words=result.data.words
   let retries=0
   await worker.setParameters({tessedit_pageseg_mode:'7'})
   for(const g of source.blocks){
    if(!valid())return null
    const l=Math.max(0,g.x0-3),t=Math.max(0,g.y0-1),w=g.x1-l+1,h=g.y1-t+1
    const row=words.filter(({bbox:b})=>(b.x0+b.x1)/2>=l&&(b.x0+b.x1)/2<l+w&&(b.y0+b.y1)/2>=t&&(b.y0+b.y1)/2<t+h).sort((a,b)=>a.bbox.x0-b.bbox.x0)
    let text=row.map(v=>v.text).join(' '),confidence=row.reduce((n,v)=>n+v.confidence,0)/Math.max(row.length,1)
    if((confidence<60||text.length<w/h*.85||row.some(v=>v.confidence<35))&&w>h*2.7&&retries<14){
     const c=document.createElement('canvas')
     c.width=w+32;c.height=h+32
     const d=c.getContext('2d')
     d.fillStyle='white';d.fillRect(0,0,c.width,c.height)
     d.drawImage(source,l,t,w,h,16,16,w,h)
     const {data:retry}=await worker.recognize(c)
     retries++
     if(retry.confidence>confidence||retry.confidence>70&&retry.text.trim().length>text.length*1.25){text=retry.text;confidence=retry.confidence}
    }
    if(text)lines.push({text:text.trim().replace(/[|\]]+$/,''),confidence,bbox:g})
   }
   return {data:{lines}}
  }
  return worker.recognize(source)
 }
 const parallel=ocr.sparse?.then(sparse).catch(()=>null)
 await ocr.setParameters({tessedit_pageseg_mode:'6'})
 for(const [i,a] of balloons.entries()){
  if(!valid())return []
  progress(i+1,balloons.length)
  const {crop,scale}=bubbleCrop(frame,a)
  const {data}=await ocr.recognize(crop)
  const lines=data.lines.map(v=>({text:cleanLine(v.text),confidence:v.confidence,
   x0:a.l+Math.floor((v.bbox.x0-16)/scale),x1:a.l+Math.ceil((v.bbox.x1-16)/scale),
   y0:a.t+Math.floor((v.bbox.y0-16)/scale),y1:a.t+Math.ceil((v.bbox.y1-16)/scale)
  })).filter(v=>v.text.length&&v.y1-v.y0>=5)
  if(!lines.length||data.confidence<45||lines.some(v=>v.confidence<18))continue
  const groups=groupLines(lines)
  if(groups.length!==1||!isEnglish(groups[0].text))continue
  const g=groups[0]
  // One cue per bubble, centered on its lettering, with safe padding.
  const pad=Math.ceil(g.h*.65),y0=Math.max(a.t,g.y0-pad),y1=Math.min(a.t+a.H,g.y1+pad)
  let x0=Math.max(a.l,g.x0-pad*2),x1=Math.min(a.l+a.W,g.x1+pad*2)
  const spans=[]
  for(let y=y0;y<y1;y++){
   const l=a.left[y-a.t],r=a.right[y-a.t]+1
   spans.push([Math.max(l,x0),Math.min(r,x1)])
  }
  const region={...g,x0,x1,y0,y1,spans,bg:a.bg}
  if(!out.some(b=>intersects(region,b)))out.push(region)
 }
 if(!valid())return []
 // Scan for captions missed by bubble detection. Only place them on plain, light paper.
 const scan=await parallel||await sparse(ocr)
 if(!scan||!valid())return []
 const {data}=scan
 // Retry only short, uncertain lines just above a confirmed balloon.
 const candidates=data.lines.filter(v=>{
  const a=v.bbox,h=a.y1-a.y0
  return v.confidence<49&&h>=7&&h<=42&&a.x1-a.x0>=2*h&&
   out.some(b=>a.y1<=b.y0+b.h*.55&&b.y0-a.y1<h*1.6&&a.x0>=b.x0-h&&a.x1<=b.x1+h)
 }).slice(0,3)
 if(candidates.length)await ocr.setParameters({tessedit_pageseg_mode:'7'})
 for(const v of candidates){
  if(!valid())return []
  const a=v.bbox,w=a.x1-a.x0,h=a.y1-a.y0
  const strip=document.createElement('canvas')
  strip.width=w*2+32;strip.height=h*2+32
  const d=strip.getContext('2d')
  d.fillStyle='white';d.fillRect(0,0,strip.width,strip.height)
  d.drawImage(frame,a.x0,a.y0,w,h,16,16,w*2,h*2)
  const {data:retry}=await ocr.recognize(strip)
  if(retry.confidence>=72&&isEnglish(cleanLine(retry.text))){
   v.text=retry.text;v.confidence=retry.confidence
  }
 }
 // Revisit faint lines before they are discarded, especially inside captions.
 if((window.desktop||window.phoneLocal&&localEngine)&&finder==='auto'&&valid()){
  const weak=data.lines.filter(({bbox:a,text,confidence})=>{
   const h=a.y1-a.y0,w=a.x1-a.x0
   if(h<9||h>52||w<2*h||w>32*h||out.some(g=>intersects(g,a,0)))return false
   return (confidence<49||!isEnglish(cleanLine(text)))&&data.lines.some(({bbox:b,confidence:c})=>
    c>=65&&Math.abs(b.y0-a.y0)<h*2.4&&Math.abs(b.y0-a.y0)>h*.6&&
    Math.min(b.x1,a.x1)-Math.max(b.x0,a.x0)>w*.45)
  }).slice(0,6)
  if(weak.length)try{
   const readings=await paddleFrame(frame,false,weak.map(({bbox:a})=>[a.x0,a.y0,a.x1,a.y1]))
   readings.forEach(({text,confidence},i)=>{
    if(confidence>=90&&isEnglish(text)&&/[a-z]{3}/i.test(text)&&text.length>=5)Object.assign(weak[i],{text,confidence})
   })
  }catch(e){console.warn('PP-OCRv5',e)}
 }
 const found=finishLines(frame,data,out)
 if((window.desktop||window.phoneLocal&&localEngine)&&finder==='auto'&&valid()){
  try{await checkComicLines(frame,found)}catch(e){console.warn('PP-OCRv5',e);paddleBackend='Tesseract'}
 }
 for(const g of found){delete g.parts;g.text=cleanLine(g.text)}
 if(diagnose&&valid()){
  const unused=data.lines.filter(v=>!found.some(g=>intersects(v.bbox,g)))
  diagnose({candidates:balloons.length,lines:data.lines.length,rejected:unused.length,
    cues:unused.slice(0,100).map((v,j)=>logCue({...v.bbox,text:cleanLine(v.text),confidence:v.confidence},j))})
 }
 return found
}
function finishLines(frame,data,out=[]){
 const loose=data.lines.map(v=>({...v.bbox,text:cleanLine(v.text),confidence:v.confidence}))
 .filter(a=>(a.confidence>=49||a.confidence>=35&&a.text.length>32)&&isEnglish(a.text)&&a.y1-a.y0>=7&&!out.some(b=>intersects(a,b)&&!(a.y1<=b.y0+b.h*.55&&a.y0<b.y0&&a.x0>=b.x0-b.h&&a.x1<=b.x1+b.h)))
 for(const item of groupLines(loose)){
  if(item.text.length<4||item.x1-item.x0<item.h*1.5)continue
  const pad=Math.max(1,Math.floor(item.h*.1))
  const x0=Math.max(0,item.x0-pad),y0=Math.max(0,item.y0-pad),x1=Math.min(frame.width,item.x1+pad),y1=Math.min(frame.height,item.y1+pad)
  const rect={...item,x0,x1,y0,y1}
  for(const g of out)if((intersects(g,rect)||(
    g.spans&&g.y0-item.y1<item.h*.8&&item.x0>=g.x0&&item.x1<=g.x1&&
    Math.abs(item.h-g.h)<g.h*.4&&!out.some(b=>b!==g&&intersects(b,rect))
  ))&&item.y1<=g.y0+g.h*.55&&item.y0<g.y0){
   g.parts.unshift(...item.parts)
   g.boxes.push(...item.boxes)
   g.text=item.text+' '+g.text
   const top=Math.max(0,item.y0-pad)
   if(g.spans)g.spans=Array.from({length:g.y0-top},()=>[x0,x1]).concat(g.spans)
   g.y0=top;g.x0=Math.min(g.x0,x0);g.x1=Math.max(g.x1,x1)
  }
  if(out.some(g=>intersects(g,rect,0)))continue
  const d=frame.getContext('2d').getImageData(x0,y0,x1-x0,y1-y0).data
  let n=0,r=0,g=0,b=0
  for(let j=0;j<d.length;j+=4)if(d[j]+2*d[j+1]+d[j+2]>430){
   n++;r+=d[j];g+=d[j+1];b+=d[j+2]
  }
  if(!n)continue
  // Use the dominant paper colour instead of averaging dark antialiasing pixels.
  const bins=new Map()
  let peak=0,rgb=[r,g,b].map(v=>Math.round(v/n))
  for(let j=0;j<d.length;j+=4){
   if(d[j]+2*d[j+1]+d[j+2]<=430)continue
   const k=(d[j]>>3)*1024+(d[j+1]>>3)*32+(d[j+2]>>3)
   const count=(bins.get(k)||0)+1
   bins.set(k,count)
   if(count>peak){peak=count;rgb=[d[j],d[j+1],d[j+2]]}
  }
  let flat=0
  for(let j=0;j<d.length;j+=4)if(Math.abs(d[j]-rgb[0])+Math.abs(d[j+1]-rgb[1])+Math.abs(d[j+2]-rgb[2])<78)flat++
  if(flat<d.length*(item.confidence>75?.072:.10)||Math.min(...rgb)<190&&item.text.split(' ').length<2)continue
  if(item.boxes.length>1){
   rect.spans=Array.from({length:y1-y0},(_,i)=>{
    const y=y0+i
    const box=item.boxes.reduce((a,b)=>Math.abs(b[1]+b[3]-2*y)<Math.abs(a[1]+a[3]-2*y)?b:a)
    return [box[0]-pad,box[2]+pad]
   })
  }
  rect.bg='rgb('+rgb.join(',')+')'
  out.push(rect)
 }
 return out.filter(g=>{
  const letters=g.text.replace(/[^a-z]/gi,'')
  return letters.length>=2&&(letters.length>=6||g.confidence>=76)&&!/^([a-z])\1+$/i.test(letters)
 }).sort((a,b)=>Math.abs(a.y0-b.y0)<15?a.x0-b.x0:a.y0-b.y0)
}
// Fit words to the actual scanline width. Baselines use measured ascenders and
// descenders, so neighbouring lines cannot touch even with accented capitals.
function letterLayout(g,context){
 const {x0,x1,y0,y1,spans}=g,H=y1-y0
 const words=(g.text===g.text.toUpperCase()?g.ru.toUpperCase():g.ru).trim().split(/\s+/)
 for(let size=Math.min(135,Math.ceil(g.h*1.54));size>=5;size--){
  context.font='bold '+size+'px Neucha'
  const m=context.measureText('ЁЙЩруф!?')
  const up=Math.ceil(m.actualBoundingBoxAscent),down=Math.ceil(m.actualBoundingBoxDescent)
  const step=Math.max(up+down+Math.ceil(size*.15),Math.ceil(size*1.17))
  const widths=words.map(w=>context.measureText(w).width),space=context.measureText(' ').width
  const maxCount=Math.min(words.length,Math.floor(H/step))
  if(widths.reduce((v,x)=>v+x,0)>maxCount*(x1-x0))continue
  for(let count=1;count<=maxCount;count++){
   const rows=[];let pos=0
   for(let j=0;j<count;j++){
    const offset=Math.floor((H-step*count)/2+j*step)
    let l=x0,r=x1
    if(spans)for(let t=offset;t<offset+step;t++){l=Math.max(l,spans[t][0]);r=Math.min(r,spans[t][1])}
    const limit=r-l-4,first=pos
    let width=0
    while(pos<words.length&&width+widths[pos]+(pos>first?space:0)<=limit){
     width+=widths[pos]+(pos>first?space:0);pos++
    }
    if(first===pos)break
    rows.push({label:words.slice(first,pos).join(' '),x:(l+r)/2,y:y0+offset+up+Math.floor((step-up-down)/2),limit})
   }
   if(rows.length===count&&pos===words.length)return {size,rows}
  }
 }
 return null
}
function drawTranslation(g,ctx=c.getContext("2d")){
 ctx.save()
 const layout=letterLayout(g,ctx)
 if(!layout){ctx.restore();return false}
 const {x0,x1,y0,y1,spans}=g
 ctx.beginPath()
 if(spans)spans.forEach(([l,r],i)=>{if(r>l)ctx.rect(l,y0+i,r-l,1)})
 else ctx.rect(x0,y0,x1-x0,y1-y0)
 ctx.clip();ctx.fillStyle=g.bg
 if(g.boxes)for(const [l,t,r,b] of g.boxes)ctx.fillRect(l-1,t-1,r-l+2,b-t+2)
 else ctx.fillRect(x0,y0,x1-x0,y1-y0)
 ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.fillStyle='#10101b'
 for(const row of layout.rows)ctx.fillText(row.label,row.x,row.y,row.limit)
 ctx.restore();return true
}

// Group neighbouring ink components on a baseline before asking Tesseract
// to interpret sparse lettering on a full illustration.
function textStrips(frame){
 const w=frame.width,h=frame.height
 if(w*h<2400000)return frame
 const p=frame.getContext('2d').getImageData(0,0,w,h).data
 const ink=new Uint8Array(w*h),queue=new Int32Array(w*h),letters=[]
 for(let i=0;i<ink.length;i++)ink[i]=p[i*4]+2*p[i*4+1]+p[i*4+2]<490
 for(let i=0;i<ink.length;i++){
  if(!ink[i])continue
  let l=w,r=0,t=h,b=0,a=0,n=1
  queue[0]=i;ink[i]=0
  while(a<n){
   const j=queue[a++],x=j%w,y=(j/w)|0
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
   if(x&&ink[j-1]){ink[j-1]=0;queue[n++]=j-1}
   if(x<w-1&&ink[j+1]){ink[j+1]=0;queue[n++]=j+1}
   if(ink[j-w]){ink[j-w]=0;queue[n++]=j-w}
   if(ink[j+w]){ink[j+w]=0;queue[n++]=j+w}
  }
  const H=b-t+1,W=r-l+1
  if(H>=8&&H<=60&&W>=2&&W<5*H&&n>=H*1.35&&n>W*H*.11)letters.push({l,r,t,b,H,y:(t+b)/2})
 }
 const rows=[]
 for(const c of letters.sort((a,b)=>a.l-b.l)){
  let found
  for(let j=rows.length-1;j>=0;j--){
   const row=rows[j]
   if(c.l-row.r<row.H*1.45&&Math.abs(c.y-row.y)<row.H*.31&&Math.abs(c.H-row.H)<row.H*.4){found=row;break}
  }
  if(!found)rows.push({...c,n:1})
  else{found.r=Math.max(found.r,c.r);found.t=Math.min(found.t,c.t);found.b=Math.max(found.b,c.b);found.n++}
 }
 const strips=rows.filter(a=>a.n>=3&&a.r-a.l>a.H*2)
 for(const a of strips){
  for(const other of rows){
   if(a.r-a.l>7*a.H||other.n>2||Math.abs(other.y-a.y)>.25*a.H||Math.abs(other.H-a.H)>.25*a.H)continue
   if(other.l>a.r&&other.l-a.r<a.H*2.15&&other.r-a.r<a.H*5)a.r=other.r
  }
 }
 if(strips.length<3||strips.length>300)return frame
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const d=canvas.getContext('2d')
 d.fillStyle='white';d.fillRect(0,0,w,h)
 for(const a of strips){
  const x=Math.max(0,a.l-3),y=Math.max(0,a.t-1),W=Math.min(w-x,a.r-x+Math.ceil(a.H*.7)),H=a.b-y+3
  d.drawImage(frame,x,y,W,H,x,y,W,H)
 }
 const pixels=d.getImageData(0,0,w,h)
 for(let j=0;j<pixels.data.length;j+=4){const a=pixels.data;const tone=Math.min(255,Math.max(0,(a[j]+2*a[j+1]+a[j+2]-220)*.65));a[j]=a[j+1]=a[j+2]=tone}
 d.putImageData(pixels,0,0)
 const merged=[]
 for(const a of strips.sort((a,b)=>a.l-b.l)){
  const prev=merged.find(g=>Math.abs((g.y0+g.y1)/2-a.y)<a.H*.36&&a.l-g.x1<a.H*(g.x1-g.x0>14*a.H?2.45:1.35))
  if(prev){
   prev.x1=Math.max(prev.x1,a.r+Math.ceil(a.H*.7));prev.y0=Math.min(prev.y0,a.t);prev.y1=Math.max(prev.y1,a.b+1)
  }else merged.push({x0:a.l,x1:a.r+Math.ceil(a.H*.7),y0:a.t,y1:a.b+1})
 }
 canvas.blocks=merged.sort((a,b)=>a.y0-b.y0)
 return canvas.blocks.length?canvas:frame
}
let paddleWorker,paddleQueue=Promise.resolve(),paddleBackend=''
function paddleFrame(frame,gpu=true,regions){
 const task=paddleQueue.then(async()=>{
  const im=await createImageBitmap(frame)
  return new Promise((resolve,reject)=>{
   const w=paddleWorker??=new Worker('ai/read.js')
   const fail=msg=>{clearTimeout(timer);w.terminate();paddleWorker=null;reject(Error(msg))}
   const timer=setTimeout(()=>fail('OCR timeout'),90000)
   w.onerror=e=>fail(e.message)
   w.onmessage=({data})=>{
    clearTimeout(timer)
    if(data.error)return fail(data.error)
    paddleBackend=data.backend
    resolve(data.boxes)
   }
   w.postMessage({im,gpu,regions},[im])
  })
 })
 paddleQueue=task.catch(()=>{})
 return task
}

async function checkComicLines(frame,found){
 const suspect=s=>/[\[\]|¢©{}]|[A-Za-z]\d|\d[A-Za-z]|\b[a-z]\b|\b[A-Z]{11,}\b|\s[/f]$/.test(s)
 const rows=found.flatMap(g=>g.parts||[]).filter(v=>v.x1-v.x0>24&&v.y1-v.y0>=7&&
  v.text.length<70&&(v.confidence<78||suspect(v.text))).sort((a,b)=>a.confidence-b.confidence).slice(0,16)
 if(!rows.length)return
 const retry=await paddleFrame(frame,false,rows.map(v=>[v.x0,v.y0,v.x1,v.y1]))
 const edited=new Set()
 retry.forEach(({text,confidence},j)=>{
  const v=rows[j],alt=cleanLine(text),old=v.text
  const letters=s=>s.toLowerCase().replace(/[^a-z]/g,'')
  if(confidence<86||!isEnglish(alt)||letters(alt).length<letters(old).length*.75||
    alt.length>old.length*1.55+3||old.includes(' ')&&!alt.includes(' ')&&alt.length>9||
    suspect(alt)&&!suspect(old)||confidence<v.confidence+5&&!suspect(old))return
  if(alt!==old&&alt.replace(/[.!?]+$/,'')!==old.replace(/[.!?]+$/,'')){v.text=alt;edited.add(v)}
 })
 for(const g of found)if(g.parts?.some(v=>edited.has(v))){
  const text=g.parts.reduce((s,v)=>joinComicLine(s,v.text),'').trim()
  if(isEnglish(text))g.text=cleanLine(text)
 }
}
