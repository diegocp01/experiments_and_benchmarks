import * as T from 'three';
import {rng} from '../../util.js';

// Index the actual red holding signs by runway side and 4 m station bins.
// Positions within a bin retain decimetre precision across the full field.
export function holdMap(holds){
  const bytes=new Uint8Array(4*1024*2);
  for(const {id,sign,at,offset} of holds){
    const x=2*id+(sign>0?1:0),start=Math.floor(at/4);
    for(let j=Math.max(0,start-9);j<=Math.min(1023,start+9);j++){
      const i=2*(4*j+x);
      bytes[i]=Math.round((offset-64)*10);
      bytes[i+1]=128+at-4*j;
    }
  }
  const texture=new T.DataTexture(bytes,4,1024,T.RGFormat);
  texture.name='Taxiway holding positions';
  texture.needsUpdate=true;
  return texture;
}

// The weathered base field is complemented by distinct, more recent tire
// pairs and sealed asphalt repairs. One channel per process, in metres from
// the threshold. Sampling the texture with gradients preserves coverage at
// low viewing angles and avoids a draw call for every historical landing.
export const wearWidth=76.2,wearLength=1524;
export function fieldWear(){
  const width=1024,height=3072,dx=wearWidth/width,dz=wearLength/height;
  const bytes=new Uint8Array(width*height*2);
  const random=rng(283412);
  const gauss=()=>(random()+random()+random()+random()-2)*1.73;
  function track(start,run,center,drift,bend,half,strength){
    const j0=Math.max(0,Math.ceil(start/dz)),j1=Math.min(height,Math.ceil((start+run)/dz));
    const fadeIn=.185+random()*.65;
    for(let j=j0;j<j1;j++){
      const along=j*dz-start,f=along/run;
      const lateral=center+drift*f+4*f*(1-f)*bend;
      const u=lateral/dx+width*.5;
      const weight=strength*Math.min(1,along/fadeIn)*(1-f)**1.72*(.72+.35*random());
      for(let i=Math.floor(u-half/dx);i<=u+half/dx+1;i++){
        if(i<0||i>=width)continue;
        const distance=Math.abs(i-u)*dx;
        const edge=Math.min(1,Math.max(0,(half-distance)/dx+.5));
        const tread=distance<.19*half?.77:distance<.61*half?1:.89;
        const k=2*(j*width+i);
        bytes[k]=Math.round(bytes[k]+(255-bytes[k])*edge*weight*tread);
      }
    }
  }
  for(let n=0;n<254;n++){
    const heavy=random()<.248;
    const touchdown=Math.min(1070,Math.max(97,365+gauss()*204));
    const halfTrack=(heavy?5.82:3.825)+.35*gauss();
    const path=gauss()*(n%9?2.58:4.77);
    const run=8+random()**1.61*52;
    const drift=gauss()*.179;
    const strength=.116+.731*random()**2;
    for(const sign of [-1,1]){
      const start=touchdown+random()*23;
      for(const offset of heavy?[-1.12,-.38,.38,1.12]:[-.337,.337]){
        const x=path+sign*halfTrack+offset;
        track(start,run*(.94+.12*random()),x,drift,.021,heavy?.216:.164,strength);
        if(random()<.3)track(start+run*.39,95+random()*628,x+drift*.39,
          -path*.31,drift*2,.159,.034+.056*random());
      }
    }
    if(n%3===0){
      const nose=touchdown+49+random()*21;
      for(const side of [-1,1])track(nose,run*.67,path+.21*side,drift,.07,.103,strength*.34);
    }
  }
  // Repairs follow the paving strips. Their outlines are richer in fresh
  // binder than the interior where traffic has polished the aggregate.
  for(let n=0;n<143;n++){
    const lane=Math.floor(random()*16)-8;
    const size=n%6?(.218+random()*2.15):4.54;
    const x=(lane+.5)*4.572-1.128+(4.56-size)*(random()-.5);
    const z=18+random()*(wearLength-48);
    const run=n%6?1+random()**2*9:8+random()*39;
    const intensity=.18+random()*.52;
    for(let j=Math.floor(z/dz);j<Math.min(height,(z+run)/dz);j++){
      const u=x/dx+width*.5;
      const a=Math.floor(u-size*.5/dx),b=Math.ceil(u+size*.5/dx);
      const end=Math.min(z+run-j*dz,j*dz-z);
      for(let i=Math.max(0,a);i<=Math.min(width-1,b);i++){
        const rim=(i===a||i===b||end<.256)?.296:0;
        const k=2*(j*width+i)+1;
        bytes[k]=Math.min(255,Math.round((intensity+rim)*255));
      }
    }
  }
  const texture=new T.DataTexture(bytes,width,height,T.RGFormat);
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
  texture.anisotropy=12;texture.generateMipmaps=true;texture.needsUpdate=true;
  texture.name='Touchdown rubber and pavement repairs';
  return texture;
}
