import * as T from 'three';

// Orthographic color and coverage from the actual ship mesh. Four small
// depth-tested projections retain the container stack, bridge and bow in
// reflected rays without rendering the entire strait a second time.
export function reflectionProfile(geometry){
  const w=512,h=128,area=w*h;
  const image=new Uint8Array(area*4*4);
  const depth=new Float32Array(area);
  const p=geometry.attributes.position.array,color=geometry.attributes.color.array;
  const order=geometry.index.array;
  for(let side=0;side<4;side++){
    depth.fill(-Infinity);
    const i=side<2?0:2,k=2-i,s=side%2?-1:1;
    for(let tri=0;tri<order.length;tri+=3){
      const a=3*order[tri],b=3*order[tri+1],c=3*order[tri+2];
      const x0=p[a+i]*2+255.5,y0=p[a+1]*2+15.5;
      const x1=p[b+i]*2+255.5,y1=p[b+1]*2+15.5;
      const x2=p[c+i]*2+255.5,y2=p[c+1]*2+15.5;
      const u=x1-x0,v=y1-y0,r=x2-x0,t=y2-y0;
      const det=u*t-v*r;
      if(Math.abs(det)<.0001)continue;
      const left=Math.ceil(Math.min(x0,x1,x2)),right=Math.floor(Math.max(x0,x1,x2));
      const top=Math.ceil(Math.min(y0,y1,y2)),bottom=Math.floor(Math.max(y0,y1,y2));
      for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){
        const m=((col-x0)*t-(row-y0)*r)/det;
        const n=((row-y0)*u-(col-x0)*v)/det;
        if(m<-.00001||n<-.00001||m+n>1.00001)continue;
        const z=s*(p[a+k]*(1.-m-n)+p[b+k]*m+p[c+k]*n);
        const pixel=row*w+col;
        if(z<depth[pixel])continue;
        depth[pixel]=z;
        const j=(side*area+pixel)*4;
        for(let channel=0;channel<3;channel++)image[j+channel]=Math.round(255*color[a+channel]);
        // The first sample of the reflected ray also needs the actual
        // depth of the tapered bow and recessed deckhouse. Reserve zero
        // for an empty texel and encode signed depth in the alpha channel.
        image[j+3]=Math.round(255*(.55+.4*z/(side<2?20:128)));
      }
    }
  }
  const texture=new T.DataTexture(image,w,h*4,T.RGBAFormat);
  texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipMapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}
