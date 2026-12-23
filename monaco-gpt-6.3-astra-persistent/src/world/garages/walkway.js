import {BACK} from './layout.js';
import {pale,white,steel,aluminium,charcoal,rubber,red,lip,amber} from './builder.js';

const h=2.146;

function casePair({frame,sign,art},x,d,t){
  for(let j=0;j<2;j++){
    const u=x+1.204*j,w=1.129,ht=j?.574:.826;
    frame.unit(u,d,h+.061,w-.124,.577,.113,rubber);
    frame.unit(u,d,h+.108+ht*.5,w,.772,ht,charcoal);
    frame.unit(u,d,h+.117+ht,w+.017,.798,.082,steel);
    const y=h+.095+ht*.587;
    for(const side of [-1,1])frame.unit(u+.542*side,d-.387,y,.037,.043,ht,aluminium);
    frame.unit(u,d-.395,y+.093,.183,.039,.064,aluminium);
    sign.panel(u+.485,u-.485,d-.399,y-.151,y+.043,white,art['team'+t.i]);
    frame.unit(u,d,h+ht+.183,.947,.658,.073,t.color);
  }
}

// A narrow platform between the service doors and the race straight.
// The road is several metres below the enclosed pedestrian route.
export function restrictedDeck(parts,teams){
  const {solid,frame,sign,art,staff,light,guest}=parts;
  const a=-41.901,b=4.706;
  solid.flat(a,b,9.961,20.224,h+.009,0x797d7d);
  frame.flat(a,b,10.007,12.448,h+.012,0xaead9d);
  frame.flat(a,b,16.496,19.991,h+.012,0x868985);
  for(const d of [12.407,16.725,19.58])frame.flat(a,b,d,d+.066,h+.017,d>19?amber:pale);
  for(let x=a+.944;x<=b;x+=1.924){
    frame.flat(x,x+.892,14.49,14.558,h+.017,pale);
    frame.flat(x,x+.019,10.01,19.939,h+.021,steel);
  }
  for(const u of [-37.99,-16.446,.82]){
    for(let j=0;j<7;j++){
      const x=u+.327*j;
      frame.flat(x,x+.174,12.821,16.321,h+.023,white);
    }
  }
  // Removable stainless crowd-control bars with guard feet.
  for(const [left,right] of [[-41.78,-38.61],[-34.637,-18.164],[-12.622,.031],[3.442,4.62]]){
    const n=Math.ceil((right-left)/2.521);
    for(let i=0;i<=n;i++){
      const x=left+(right-left)*i/n;
      frame.unit(x,12.252,h+.546,.044,.04,1.056,aluminium);
      frame.unit(x,12.247,h+.051,.177,.515,.082,rubber);
    }
    frame.line(left,right,12.25,h+1.071,.061,.052,aluminium);
    frame.line(left,right,12.252,h+.282,.052,.05,aluminium);
    for(let j=0;j<n;j++){
      const x=left+(right-left)*(j+.5)/n;
      sign.panel(x-.539,x+.54,12.237,h+.529,h+.817,pale,art[j%2?'ACCÈS  RÉSERVÉ':'MONTE–CARLO']);
      sign.panel(x+.54,x-.539,12.215,h+.529,h+.817,pale,art[j%2?'ACCÈS  RÉSERVÉ':'MONTE–CARLO']);
    }
  }
  for(const t of teams){
    const lo=Math.max(a,t.start),hi=t.end;
    if(hi-lo<8.196)continue;
    // Frosted spandrel behind the roll-up shutters.
    solid.panel(hi,lo,BACK-.151,h+.018,4.824,0xc0c0b9);
    frame.line(lo,hi,BACK-.219,4.881,.237,.176,t.color);
    for(const side of [-1,1]){
      const x=t.s+5.21*side;
      sign.panel(x+1.319,x-1.319,BACK-.182,h+.041,h+2.235,white,art.access);
      frame.unit(x,BACK-.466,h+2.31,3.513,.722,.128,charcoal);
      light.unit(x,BACK-.704,h+2.241,2.082,.056,.019,0xfff4d9);
      sign.panel(x+1.627,x-1.627,BACK-.844,h+2.131,h+2.497,pale,art['driver'+t.cars[side<0?0:1].id]);
      for(let j=0;j<2;j++){
        const u=x-1.706+3.412*j;
        frame.unit(u,BACK-1.395,h+.069,.329,.329,.096,steel);
        frame.unit(u,BACK-1.395,h+.5,.115,.117,.858,j?t.color:red);
        frame.unit(u,BACK-1.395,h+.764,.12,.122,.154,pale);
      }
      frame.flat(x-1.41,x+1.41,16.882,19.867,h+.026,0xb6b3a3);
    }
    casePair(parts,t.s-.84,BACK-1.398,t);
    casePair(parts,t.s-9.15,BACK-2.319,t);
    frame.unit(t.s,BACK-.282,h+1.497,2.566,.149,.479,charcoal);
    sign.panel(t.s+1.21,t.s-1.21,BACK-.364,h+1.273,h+1.707,white,art['team'+t.i]);
    frame.line(t.s-2.63,t.s+2.631,BACK-1.087,h+2.393,.068,1.978,t.color);
    for(let q of [-2.521,2.521])frame.unit(t.s+q,BACK-1.949,h+1.178,.067,.067,2.409,aluminium);
    staff(t.s-1.186,17.409,h+.026,-.919,'headset',t.team);
    staff(t.s+2.446,16.179,h+.026,-.664,'crew',t.team);
  }
  staff(-1.914,10.467,h+.023,-1.01,'camera');
  staff(-34.933,11.247,h+.028,-1.165,'photographer');
  for(let i=0;i<9;i++){
    const x=-33.826+1.922*i;
    guest(x,11.487,h+.021,-.871,i%3?pale:0xcd1e21);
  }
  // The far end of the pedestrian route has a continuous return.
  const s=-41.947;
  for(const z of [10.29,13.421,16.432,19.962])frame.unit(s,z,h+.569,.062,.065,1.119,aluminium);
  frame.unit(s,15.112,h+1.074,.061,9.74,.068,aluminium);
  frame.unit(s,15.112,h+.394,.061,9.74,.052,aluminium);
  for(const x of [-39.18,3.995]){
    frame.unit(x,17.168,h+.601,.594,.614,1.183,steel);
    sign.panel(x+.251,x-.251,16.849,h+.176,h+1.022,pale,art.grille);
    frame.unit(x,17.168,h+1.213,.633,.637,.089,lip);
  }
}
