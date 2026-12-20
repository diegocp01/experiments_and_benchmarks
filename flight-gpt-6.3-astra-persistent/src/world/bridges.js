import {axis,ShapeBatch,LAMP} from './airport/geometry.js';

// Aligned with NAIP. Small access streets continue across tidal channels.
// Values are two local XZ landings, width, and crest above the bay datum.
export const crossings=[
 [-973,9880,-873,9844,12,3.9],[-743,9796,-648,9765,12,3.9],
 [-1026,10365,-920,10425,12,3.9],[-732,10263,-633,10291,12,3.9],
 [-995,10672,-914,10767,12,4.1],[-1332,10609,-1296,10686,12,3.7],
 [-1325,10863,-1301,10963,12,3.8],[-1641,10792,-1617,10542,31,5.2],
 [-2153,10421,-1941,10192,30,5.7],[-2209,10031,-2147,10142,11,3.7],
 [-3098,10191,-2914,10400,24,6.1],[-3162,10874,-3021,10835,11,4.3],
 [-2787,11196,-2620,11072,10,4.2],[-3582,9148,-3212,9100,35,5.7],
 [-3231,8051,-2902,8268,17,7.8],[-953,9378,-868,9469,22,5.8],
 [-3634,7815,-3554,7979,12,6.2],[-2008,8837,-1977,8929,19,8.1],
 [-1495,9232,-1431,8975,27,8.2],[-2801,8751,-2746,8439,24,8.4]
];

export function lagoonBridges(root,mat,heightAt){
  const b=new ShapeBatch();
  for(const [x1,z1,x2,z2,width,high] of crossings){
    const f=axis(x1,z1,x2,z2),len=Math.hypot(x1-x2,z1-z2),r=width*.5;
    const h0=Math.max(-1.63,heightAt(x1,z1)+.12),h1=Math.max(-1.63,heightAt(x2,z2)+.12);
    const rise=u=>Math.max(0,1-Math.pow((u-.5)*2,2));
    function point(x,u,dy=0){
      const v=rise(u),y=h0*(1-u)+h1*u;
      return f.p(x,y+(high-3.5-y)*v+dy,len*(u-.5));
    }
    const segments=Math.ceil(len/13);
    for(let i=1;i<=segments;i++){
      const u=(i-1)/segments,v=i/segments;
      function face(lo,hi,dy,col){
        b.quad(point(lo,v,dy),point(hi,v,dy),point(hi,u,dy),point(lo,u,dy),col);
      }
      face(-r,r,0,0x646667);
      face(-.124,.124,.041,0xdbba6f);
      for(let side of [-1,1]){
        face(side*(r-1)-.88,side*(r-1)+.88,.13,0xb6af9d);
        b.quad(point(side*r,u,-.94),point(side*r,u,.81),point(side*r,v,.81),point(side*r,v,-.94),0xb4afa9);
        if(i%2===0&&width>15)face(side*3.72-.11,side*3.72+.11,.045,0xe7e1d2);
        if(i%3===0&&i<segments){
          let p=point(side*(r-1.36),v);
          b.box(f,side*(r-1.36),p[1]+2.7,len*(v-.5),.127,5.4,.127,0x6b665f);
          b.box(f,side*(r-1.36),p[1]+5.44,len*(v-.5),.62,.21,.71,0xbe9566,LAMP);
        }
        if(i%2===0&&i<segments-1){
          let y=point(0,v)[1]-.827;
          b.box(f,side*r*.602,(y-4)*.5,len*(v-.5),1.31,y+4,1.37,0x908f89);
        }
      }
    }
  }
  b.build(root,mat,'Foster City · channels and causeways');
}
