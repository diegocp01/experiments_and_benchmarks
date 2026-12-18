// Reuse original vertex indices for the smaller portrait. The positions,
// all eleven muscle targets and their normal deltas therefore still match.
// Eyelid edges and lips keep smaller cells than broad areas of the skull.
export function faceIndices(data,source,distant=false){
 const n=data.length/9;
 const cells=new Map(),map=new Uint16Array(n);
 const cluster=new Int32Array(n),closest=new Float32Array(n);
 let next=0;
 for(let i=0;i<n;i++){
  const j=i*9,x=data[j],y=data[j+1],z=data[j+2],zone=data[j+8];
  if(zone===44){cluster[i]=-1;continue}
  const eye=Math.abs(Math.abs(x)-.034)<.023&&Math.abs(y-.121)<.018;
  const lip=Math.abs(x)<.036&&Math.abs(y-.06)<.012;
  const scale=distant?
   (zone===43?.0069:zone===42?.0092:z>.041&&eye?.0059:z>.052&&lip?.0066:z>.013?.0137:.0214):
   (zone===43?.0048:zone===42?.0046:z>.041&&eye?.0038:z>.052&&lip?.0045:z>.013?.0077:.0132);
  const u=x/scale,v=y/scale,w=z/scale;
  const a=Math.round(u),b=Math.round(v),c=Math.round(w);
  const d=(a-u)**2+(b-v)**2+(c-w)**2;
  const key=(scale*1e6+zone)*2097152+(a+64)*16384+(b+64)*128+c+64;
  let k=cells.get(key);
  if(k===undefined){
   cells.set(key,k=next++);closest[k]=d;map[k]=i;
  }else if(d<closest[k]){closest[k]=d;map[k]=i}
  cluster[i]=k;
 }
 const result=[];
 for(let i=0;i<source.length;i+=3){
  const a=source[i],b=source[i+1],c=source[i+2];
  if(cluster[a]<0){
   if(Math.floor(i/18)%(distant?11:5)===0)result.push(a,b,c);
   continue;
  }
  const A=map[cluster[a]],B=map[cluster[b]],D=map[cluster[c]];
  if(A!==B&&B!==D&&D!==A)result.push(A,B,D);
 }
 return new Uint16Array(result);
}

// The medium silhouette still uses the original hairstyle. At that
// distance individual flyaways are subpixel. Resample the wider ribbons
// along their curved centre lines and keep the solid scalp between them.
export function compactGroom(indices,start,end,ribbons){
 const ids=[];
 let from=start;
 for(let {first,vertex,n,width,seed} of ribbons){
  for(let i=from;i<first;i++)ids.push(indices[i]);
  if(width>.00367||width>.00135&&seed%3===0||seed%13===0){
   const step=n>=30?5:n>=8?3:2;
   for(let i=0;i<n;i+=step){
    const a=vertex+2*i,b=vertex+2*Math.min(n,i+step);
    ids.push(a,a+1,b+1,a,b+1,b);
   }
  }
  from=first+n*6;
 }
 for(let i=from;i<end;i++)ids.push(indices[i]);
 return ids;
}


// Coordinates are local to each animated joint. Test the posed boxes only
// after the inexpensive per-person sphere succeeds. In a tight lens, the
// shoulder of a diner can be on screen while their entire face is behind
// the lens. A single radius for the body cannot reject those faces.
export function fitting(geometry){
 const {position,joint}=geometry.attributes,parts=Array(16);
 for(let i=0;i<position.count;i++){
  const id=joint.array[2*i];
  const p=parts[id]??(parts[id]=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]);
  for(let k=0;k<3;k++){
   const a=position.array[3*i+k];
   p[k]=Math.min(p[k],a);
   p[k+3]=Math.max(p[k+3],a);
  }
 }
 const result=[];
 for(let id=0;id<parts.length;id++){
  const p=parts[id];
  if(!p)continue;
  // Room for wind in the cloak, pennants, hair and the moving hem.
  const pad=id===13?.48:id===14?.242:id===2?.074:.017;
  const depths=id===1&&p[1]<-.065;
  result.push([id*12,(p[0]+p[3])*.5,(p[1]+p[4])*.5,(p[2]+p[5])*.5,
   .5*(p[3]-p[0])+pad+(depths?.292:0),.5*(p[4]-p[1])+pad+(depths?.235:0),
   .5*(p[5]-p[2])+pad+(depths?.89:0)]);
 }
 return result;
}
export const portraitBox=[24,0,.111,.03,.147,.213,.182];
export function onFilm(part,b,o,planes,reflect){
 const i=o+part[0],x=part[1],y=part[2],z=part[3];
 const a=x*b[i]+y*b[i+1]+z*b[i+2]+b[i+3];
 const c=x*b[i+4]+y*b[i+5]+z*b[i+6]+b[i+7];
 const d=x*b[i+8]+y*b[i+9]+z*b[i+10]+b[i+11];
 let top=true,water=reflect;
 for(let j=0;j<6;j++){
  const p=planes[j],n=p.normal,u=n.x,v=n.y,w=n.z;
  // Sum the projected box axes, including any IK stretch on the forearm.
  const r=part[4]*Math.abs(b[i]*u+b[i+4]*v+b[i+8]*w)
    +part[5]*Math.abs(b[i+1]*u+b[i+5]*v+b[i+9]*w)
    +part[6]*Math.abs(b[i+2]*u+b[i+6]*v+b[i+10]*w);
  const margin=u*a+w*d+p.constant;
  if(margin+v*c+r<0)top=false;
  if(water){
   const rw=part[4]*Math.abs(b[i]*u-b[i+4]*v+b[i+8]*w)
     +part[5]*Math.abs(b[i+1]*u-b[i+5]*v+b[i+9]*w)
     +part[6]*Math.abs(b[i+2]*u-b[i+6]*v+b[i+10]*w);
   if(margin-v*c+rw<0)water=false;
  }
  if(!top&&!water)return false;
 }
 return true;
}
export function bodyVisible(bounds,bones,offset,planes,reflect){
 for(let i=0;i<bounds.length;i++)if(onFilm(bounds[i],bones,offset,planes,reflect))return true;
 return false;
}

