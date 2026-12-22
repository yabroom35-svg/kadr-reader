(()=>{
 if(document.activeElement?.matches('input,textarea,select,[contenteditable]'))return ''
 let area=0,src=''
 for(const image of document.images){
  if(!image.complete||image.naturalWidth<320||image.naturalHeight<350)continue
  const r=image.getBoundingClientRect()
  const a=Math.max(0,Math.min(innerWidth,r.right)-Math.max(0,r.left))*Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top))
  if(a>area){area=a;src=image.currentSrc||image.src}
 }
 return area>12000&&src.length<4096?src:''
})()
