import {tint} from '../mesh.js';
import {ENTRY,EXIT,FAST,LANE_L,LANE_R,BACK,FRONT,TEAMS,point} from './layout.js';
import {white,pale,concrete,steel,aluminium,charcoal,rubber,shadow,navy,red,lip,amber} from './builder.js';

export function pitLane(p){
  const {solid,frame,sign,art,light,lane,apron}=p;
  solid.block(ENTRY,EXIT,BACK-.11,39.848,-2.161,-.064,concrete,false);
  solid.flat(ENTRY,EXIT,BACK-.11,39.848,-.027,0x91928c);
  solid.flat(ENTRY,EXIT,BACK,FRONT,0,0xa3a39e);
  lane.flat(ENTRY,EXIT,LANE_L-.197,39.572,0,tint(white,2.644),[0,0,1.428,(EXIT-ENTRY)*.233]);
  for(const t of TEAMS){
    const {s,start:a,end:b,color,i}=t;
    apron.flat(a,b,FRONT-.086,LANE_L-.108,.002,tint(white,.923+.044*Math.sin(i*.67)));
    frame.flat(a,a+.08,FRONT,LANE_L,.006,pale);
    const x=s+(i%2?6.83:-6.83);
    for(const side of [-1,1]){
      // High-visibility alignment marks perpendicular to the box.
      const z=32.919+side*.93;
      frame.flat(s-2.606,s+2.27,z-.037,z+.037,.011,0xe9c746);
    }
    // Rubber service mat and side strip in front of the technicians.
    frame.flat(x-1.69,x+1.69,FRONT+.35,FRONT+1.484,.018,rubber);
    frame.flat(x-1.69,x+1.69,FRONT+.286,FRONT+.366,.024,color);
  }
  for(const [a,b] of [[ENTRY,TEAMS[0].start],[TEAMS.at(-1).end,EXIT]]){
    solid.flat(a,b,FRONT-.086,LANE_L-.102,.002,0x9a9994);
    for(let s=a+.62;s<b-2.56;s+=1.186){
      frame.face([s,FRONT+.18,.011],[s+1.855,LANE_L-.246,.011],[s+2.105,LANE_L-.246,.011],[s+.249,FRONT+.18,.011],0xe3e0d2);
    }
  }
  for(let d of [LANE_L,LANE_R]){
    solid.flat(ENTRY,EXIT,d-.078,d+.078,.013,white);
    solid.flat(ENTRY,EXIT,d-.187,d-.116,.014,d>37?0xeec233:pale);
  }
  // A pair of thin rubbered-in bands runs down the fast lane.
  for(let q of [-1,1])lane.flat(ENTRY,EXIT,FAST+.84*q-.17,FAST+.84*q+.17,.003,tint(white,2.057),[0,0,.127,(EXIT-ENTRY)*.233]);
  const wall=39.602;
  solid.block(ENTRY,EXIT,wall-.204,wall+.216,-.128,1.135,concrete,false);
  frame.line(ENTRY,EXIT,wall,1.163,.099,.49,white);
  frame.line(ENTRY,EXIT,wall-.219,.132,.181,.063,charcoal);
  for(let j=0;j<24;j++){
    const a=ENTRY+12*j,b=a+11.982;
    const name=['MONACO  GRAND  PRIX','A U R U M','P I S T A','A P E X','R I V I E R A','MONTE–CARLO'][Math.floor(j/3)%6];
    sign.panel(b,a,wall-.226,.201,1.067,pale,art[name]);
    sign.panel(a,b,wall+.238,-.145,1.076,pale,art[name]);
    for(let k=0;k<4;k++){
      const x=a+k*3;
      frame.unit(x,wall,1.736,.047,.065,1.224,aluminium);
    }
    frame.line(a,b,wall,2.336,.036,.032,steel);
    frame.line(a,b,wall,1.735,.021,.025,aluminium);
    // Wheel guns and brake tests are serviced behind the wall.
    if(j%3===1){
      solid.unit(b-.318,wall,1.62,.152,.13,1.151,steel);
      frame.unit(b-.316,wall,2.437,.466,.167,.424,rubber);
      light.unit(b-.326,wall-.088,2.462,.325,.034,.22,0x217c54);
    }
  }
  for(const s of [ENTRY+.62,EXIT-1.026]){
    const exiting=s>0;
    for(const d of [34.212,39.593]){
      solid.unit(s,d,1.878,.182,.182,3.765,aluminium);
      frame.unit(s,d,1.207,.369,.338,.986,white);
      sign.cross(s-.196,d-.58,d+.58,1.207,2.357,white,art[exiting?'end':'limit']);
      if(exiting){
        frame.unit(s,d,2.972,.421,.383,1.092,shadow);
        for(let j=0;j<3;j++)light.oval(point(s-.229,d,2.624+j*.337),.054,.136,.143,j===0?0x26d963:0x32191a,0,8);
      }
    }
    solid.unit(s,FAST,3.829,.339,6.084,.656,navy);
    sign.cross(s-.181,FAST-2.919,FAST+2.919,3.507,4.148,white,art[exiting?'PIT  EXIT  →':'PIT  LANE']);
    sign.cross(s+.181,FAST+2.919,FAST-2.919,3.507,4.148,white,art['MONACO  GRAND  PRIX']);
    solid.flat(s-.151,s+.148,FRONT,39.396,.013,pale);
    sign.flat(s+(exiting?-4.23:1.072),s+(exiting?-1.13:4.17),FAST-1.184,FAST+1.184,.024,white,art.limit);
  }
  // Red and blue channel markers at each end of the service area.
  for(let j=0;j<8;j++){
    const s=EXIT-2.185-j*2.13;
    frame.unit(s,34.52,.034,.38,.372,.065,steel);
    frame.post(s,34.52,.065,.867,.057,j%2?red:0x126cca);
    frame.post(s,34.52,.488,.682,.061,white);
  }
}
