import * as T from 'three';

export async function sweaterPattern() {
  const response=await fetch('./cabin/textiles/ellis-knit.bin');
  if(!response.ok)throw new Error('Cannot load fitted sweater');
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

// Splice the higher-resolution knit into the full, animated draw. Preserve
// all pre-existing vertex IDs: distant passengers use the same buffers with
// their original lower-density indices. The extra vertices have no face
// morphs and are weighted to the same shoulder, elbow and wrist bones.
export function fitSweater(g,meta,data){
  const [count,base,number,start,length,tailored,indices]=new Uint32Array(data,0,7);
  if(count!==meta.count||base+number>count||start+length>meta.index)
    throw new Error('Rebuild the sweater after changing the passenger mesh');
  let offset=28;
  function take(type,size) {
    const a=new type(data,offset,size);
    offset+=a.byteLength;
    return a;
  }
  const pos=take(Int16Array,tailored*3);
  const uv=take(Uint16Array,tailored*2);
  const tris=take(Uint16Array,indices);
  const norm=take(Int8Array,tailored*3);
  const shade=take(Uint8Array,tailored);
  const bones=take(Uint8Array,tailored*4);
  const weights=take(Uint8Array,tailored*4);
  const newCount=count+tailored-number;
  function extend(attribute,source=null){
    const {array,itemSize,normalized}=attribute;
    const expanded=new array.constructor(newCount*itemSize);
    expanded.set(array);
    if(source){
      expanded.set(source.subarray(0,number*itemSize),base*itemSize);
      expanded.set(source.subarray(number*itemSize),count*itemSize);
    }
    return new T.BufferAttribute(expanded,itemSize,normalized);
  }
  const values={
    position:Float32Array.from(pos,q=>q/32000),uv,normal:norm,
    color:Uint8Array.from({length:tailored*3},(_,i)=>shade[Math.floor(i/3)]),
    skinIndex:bones,skinWeight:weights
  };
  for(const [name,attr] of Object.entries(g.attributes))g.setAttribute(name,extend(attr,values[name]));
  for(const [name,attrs] of Object.entries(g.morphAttributes))g.morphAttributes[name]=attrs.map(a=>extend(a));
  const original=g.index.array,merged=new Uint32Array(original.length+indices-length);
  merged.set(original.subarray(0,start));
  for(let i=0;i<indices;i++){
    const local=tris[i];
    merged[start+i]=local<number?base+local:count+local-number;
  }
  merged.set(original.subarray(start+length),start+indices);
  g.setIndex(new T.BufferAttribute(merged,1));
  meta.count=newCount;meta.index+=indices-length;
  g.setDrawRange(0,meta.index);
}
