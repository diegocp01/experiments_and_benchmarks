import * as T from 'three';

// A ruled surface with a real cross-section. Columns follow the direction
// around a grip, across a curved carriage or along an instrument scale.
// Both sides of a wrap keep their own UVs but share the same surface normal.
export function skin(rows,seam=false,flip=false){
  const p=[],uv=[],ix=[],m=rows[0].length;
  rows.forEach((line,j)=>line.forEach(([x,y,z,u,v],i)=>{
    p.push(x,y,z);uv.push(u??i/(m-1),v??j/(rows.length-1));
    const a=j*m+i;
    if(i&&j){
      if(flip)ix.push(a-m-1,a-1,a-m,a-1,a,a-m);
      else ix.push(a-m-1,a-m,a-1,a-1,a-m,a);
    }
  }));
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(ix);g.computeVertexNormals();
  if(seam) {
    const n=g.attributes.normal,t=new T.Vector3(),q=new T.Vector3();
    for(let a=0;a<n.count;a+=m){
      const b=a+m-1;
      t.fromBufferAttribute(n,a).add(q.fromBufferAttribute(n,b)).normalize();
      n.setXYZ(a,t.x,t.y,t.z);n.setXYZ(b,t.x,t.y,t.z);
    }
  }
  return g;
}

export function arc(profile,start,end,steps=42,project=null){
  return skin(profile.map(([x,r])=>Array.from({length:steps+1},(_,i)=>{
    const theta=start+(end-start)*i/steps;
    return [x,.193+r*Math.cos(theta),-.437+r*Math.sin(theta),...(project?project(x,theta):[])];
  })));
}

// Loft through a set of independent radiused corners. The pivot centre
// and each station of the connecting rod are specified in millimetres.
export function casting(profile,subdivisions=3) {
  const points=4*(subdivisions+1);
  return skin(profile.map(([y,x,z,w,d,r])=>Array.from({length:points+1},(_,index)=>{
    const i=index%points,k=Math.floor(i/(subdivisions+1));
    const angle=(k+(i%(subdivisions+1))/subdivisions)*Math.PI*.5;
    const dx=(k===0||k===3?1:-1)*(w*.5-r)+r*Math.cos(angle);
    const dz=(k>1?1:-1)*(d*.5-r)-r*Math.sin(angle);
    return [(x+dx)*.001,y*.001,(z+dz)*.001];
  })),true);
}

export function roller(profile,segments=48,project=null){
  return skin(profile.map(([x,r],j)=>Array.from({length:segments+1},(_,i)=>{
    const a=2*Math.PI*i/segments;
    return [x,r*Math.cos(a),r*Math.sin(a),...(project?project(x,a,j):[])];
  })),true);
}
