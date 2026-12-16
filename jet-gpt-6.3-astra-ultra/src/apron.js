// Airside vehicles are built with the same indexed stamp set as the terminal.
// Each moving group has a local contact patch and its own light phase.
import * as T from 'three';


export function apronTraffic(root,tools){
 const {box,rod,batch,solid,lamps,shadows,face}=tools;
 const motion=[],sets=[];
 const black=0x171a1d,dark=0x343b44,alloy=0x9c9fa1,glass=0x1e3747,white=0xd8d7cd,yellow=0xf4be3d;
 const amber=new T.Color(4.6,1.65,.091),hot=new T.Color(7.1,5.1,2.99),tail=new T.Color(2.66,.08,.03);
 function vehicle(x,z,speed,style,col,phase=0) {
    const group=new T.Group();
    group.name=style;
    root.add(group);
    const rolling=batch(solid.material,group),lights=batch(lamps.material,group);
    const patch=batch(shadows.material,group);
    sets.push(rolling,lights,patch);
    const b=(x,y,z,l,h,w,c,tilt=0)=>box(x,y,z,l,h,w,c,c?.isColor?lights:rolling,tilt);
    const tires=(x,r,width)=>{
      for(let side of [-1,1]){
        const p=(from,to,radius,col)=>rod([x,r,side*(width+from)],[x,r,side*(width+to)],radius,col,rolling,12);
        p(-.22,.019,r,black);p(.017,.033,r*.55,alloy);p(.033,.045,r*.33,dark);
      }
    };
    const shade=(x,l,w)=>{
       const plane=(x,z,l,w)=>{
         const a=l/2,c=w/2;
         face([x-a,.037,z+c],[x+a,.037,z+c],[x+a,.037,z-c],[x-a,.037,z-c],white,patch);
       };
       plane(x,0,l*.94,w*.92);plane(x+.24,.46,l*1.066,w*1.14);plane(x-.15,.01,l*.83,w*.82);
    };
    let beacon=null;
    const flasher=(a,h)=>{
       b(a,h,0,.66,.066,.72,dark);b(a,h+.1,0,.24,.15,.25,amber);beacon=[a,h+.18,0];
    };
    if(style==='Tug') {
       shade(0,3.3,1.82);
       b(0,.48,0,3.16,.36,1.72,dark);
       b(0,.72,0,3.04,.42,1.77,col);
       b(-.77,.96,0,1.39,.18,1.73,white);
       b(-.78,1.1,0,.71,.114,1.58,dark);
       b(.73,1.24,0,1.54,.84,1.68,col);
       b(.65,1.85,0,1.29,.86,1.59,glass);
       b(.65,2.28,0,1.66,.116,1.81,white);
       for(let s of [-1,1]){
         b(.02,1.84,s*.806,.115,.92,.08,col);
         b(1.29,1.84,s*.806,.082,.92,.08,col,.126);
         b(1.543,.83,s*.58,.09,.146,.26,hot);
         b(-1.55,.724,s*.64,.075,.14,.24,tail);
         b(1.27,1.68,s*.968,.13,.23,.15,dark);
       }
       b(1.51,1.085,0,.083,.3,.69,black);
       tires(1.017,.34,.916);tires(-.977,.42,.91);
       flasher(.65,2.38);
       for(let j=0;j<3;j++) {
         const dx=-3.93-j*3.99;
         shade(dx,3.05,1.78);
         b(dx+1.86,.42,0,1.33,.091,.115,dark);
         b(dx,.535,0,2.91,.213,1.71,alloy);
         tires(dx-.875,.236,.84);tires(dx+.875,.236,.84);
         const load=[0x716952,0xbbb7ab,0x606c6f][j];
         b(dx,1.15,0,2.69,1.2,1.59,load);
         b(dx,1.79,0,2.85,.087,1.69,white);
         for(let k=-1;k<=1;k++){
           b(dx+1.297*k,1.159,0,.081,1.261,1.66,alloy);
           b(dx+1.21*k,.57,0,.144,.104,1.74,yellow);
         }
         b(dx-.04,1.29,0,1.05,.283,1.6,0xeee5cd);
         for(let s of [-1,1])b(dx-1.46,.502,s*.582,.09,.11,.203,tail);
       }
    }else if(style==='Shuttle'){
       shade(0,10.62,2.5);
       b(0,.87,0,10.28,.94,2.46,col);
       b(0,1.37,0,10.31,.327,2.463,0x355d7c);
       b(-.057,2.064,0,10.22,1.118,2.439,glass);
       b(-.076,2.749,0,10.35,.28,2.5,col);
       b(-.53,2.999,0,5.18,.317,1.96,alloy);
       b(0,.482,0,10.4,.185,2.47,dark);
       tires(-3.187,.487,1.23);tires(3.25,.487,1.23);
       for(let i=0;i<8;i++)b(-4.981+1.232*i,2.068,0,.098,1.132,2.46,dark);
       for(let s of [-1,1]){
         b(5.064,2.064,s*1.19,.11,1.14,.101,col,.072);
         b(3.12,2.47,s*1.235,3.35,.047,.029,amber);
         b(5.163,.837,s*.887,.077,.179,.367,hot);
         b(-5.163,.83,s*.914,.061,.35,.164,tail);
         b(4.91,2.04,s*1.419,.123,.413,.168,dark);
       }
    }else{
       const escort=style==='Operations';
       shade(0,4.74,1.94);
       b(0,.433,0,4.595,.29,1.849,dark);
       b(0,.786,0,4.528,.459,1.884,col);
       b(-.289,1.24,0,2.727,.546,1.684,glass);
       b(-.296,1.592,0,2.421,.138,1.766,col);
       b(-2.117,1.061,0,.322,.344,1.818,col);
       b(1.611,.995,0,1.273,.188,1.873,col,-.048);
       tires(1.471,.344,.953);tires(-1.534,.344,.953);
       for(let s of [-1,1]){
          b(-1.627,1.285,s*.829,.182,.591,.081,col,.23);
          b(-.451,1.266,s*.85,.089,.574,.092,dark);
          b(1.084,1.304,s*.819,.16,.692,.082,col,.573);
          b(.941,1.14,s*.998,.216,.144,.169,dark);
          b(2.29,.842,s*.672,.099,.139,.349,hot);
          b(-2.292,.872,s*.764,.084,.242,.19,tail);
       }
       b(2.284,.734,0,.083,.289,.825,dark);
       if(escort) {
          for(let i=0;i<15;i++)b(-2.02+i*.276,i%2?.737:.912,0,.268,.166,1.895,black);
          flasher(.21,1.699);
       }
    }
    group.rotation.y=speed<0?Math.PI:0;
    motion.push({group,x,z,speed,beacon,phase});
 }
 vehicle(-34,-111.15,3.58,'Tug',0xe7a435);
 vehicle(73,-116.72,-7.46,'Operations',yellow,.714);
 vehicle(-215,-111.15,6.78,'Shuttle',white);
 vehicle(330,-116.72,-5.11,'Shuttle',0xc3c4bd,.11);
 // The road runs between the poles and the grass strip behind the spectators.
 vehicle(-212,64.3,11.7,'Car',0x783631);
 vehicle(-86,64.3,12.15,'Car',0x577087);
 vehicle(205,67.65,-10.4,'Car',0x8797a2);
 vehicle(115,67.65,-11.3,'Car',0xece9e1);
 vehicle(-153,67.65,-8.84,'Car',0x263540);

 function install(halo) {
   for(let m of motion) if(m.beacon){
      const flare=new T.Sprite(new T.SpriteMaterial({map:halo,color:0xff8d26,transparent:true,
       blending:T.AdditiveBlending,depthWrite:false}));
      flare.position.fromArray(m.beacon);flare.scale.set(3.8,3.8,1);
      m.group.add(flare);m.flare=flare;
   }
 }
 function update(t) {
   for(const {group,x,z,speed,flare,phase} of motion){
      const along=x+speed*t;
      group.position.set(along,(z>0?.05:.009)+.004*Math.sin(along*2.26),z);
      if(flare)flare.material.opacity=.08+.9*Math.pow(Math.max(0,Math.cos(t*8.74+phase)),9.);
   }
 }
 return {sets,install,update};
}
