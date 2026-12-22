importScripts('ort.webgpu.min.js')
ort.env.wasm.numThreads=1
ort.env.wasm.wasmPaths=new URL('./',location.href).href
let detect,backend='CPU'
async function init(gpu){
 const load=(name,ep)=>ort.InferenceSession.create(new URL(name+'.onnx',location.href).href,{executionProviders:ep})
 if(gpu&&navigator.gpu){
  try{
   const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'})
   if(adapter&&!adapter.isFallbackAdapter){
    detect=await load('det',['webgpu','wasm'])
    backend='WebGPU'
   }
  }catch{}
 }
 detect??=await load('det',['wasm'])

}
async function run(session,array,dims){
 const result=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',array,dims)})
 return result[session.outputNames[0]]
}
function pixels(im,x,y,w,h,W,H){
 const ctx=new OffscreenCanvas(W,H).getContext('2d')
 ctx.drawImage(im,x,y,w,h,0,0,W,H)
 return ctx.getImageData(0,0,W,H).data
}
async function find(im){
 const scale=Math.min(1,1280/Math.max(im.width,im.height))
 const W=Math.max(32,32*Math.round(im.width*scale/32)),H=Math.max(32,32*Math.round(im.height*scale/32))
 const p=pixels(im,0,0,im.width,im.height,W,H),N=W*H,a=new Float32Array(N*3)
 for(let c=0;c<3;c++){
  const mean=[.485,.456,.406][c],std=[.229,.224,.225][c]
  for(let i=0;i<N;i++)a[c*N+i]=(p[4*i+2-c]/255-mean)/std
 }
 const m=(await run(detect,a,[1,3,H,W])).data
 const q=new Int32Array(N),boxes=[]
 for(let i=0;i<N;i++){
  if(m[i]<.3)continue
  let head=0,n=1,l=W,r=0,t=H,b=0,score=m[i]
  q[0]=i;m[i]=0
  function push(j){if(m[j]>=.3){score+=m[j];q[n++]=j;m[j]=0}}
  while(head<n){
   const j=q[head++],x=j%W,y=Math.floor(j/W)
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
   if(x)push(j-1)
   if(x+1<W)push(j+1)
   push(j-W);push(j+W)
  }
  let h=b-t+1,w=r-l+1
  if(score/n<.53||h<3||w<h||n<10)continue
  const pad=.69*w*h/(w+h)
  const x0=Math.max(0,Math.floor((l-pad)*im.width/W)),x1=Math.min(im.width,Math.ceil((r+1+pad)*im.width/W))
  const y0=Math.max(0,Math.floor((t-pad*.72)*im.height/H)),y1=Math.min(im.height,Math.ceil((b+1+pad*.72)*im.height/H))
  boxes.push({x0,y0,x1,y1,width:Math.min(2048,Math.ceil(48*(x1-x0)/(y1-y0)))})
 }
 return boxes.sort((a,b)=>a.width-b.width).slice(0,200)
}
onmessage=async({data:{im,gpu}})=>{
 try{
  if(!detect)await init(gpu)
  postMessage({boxes:await find(im),backend})
 }catch(e){postMessage({error:String(e)})}
 finally{im.close()}
}
