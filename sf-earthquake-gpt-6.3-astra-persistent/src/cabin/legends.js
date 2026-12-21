// Pictograms are etched into the top faces of buttons and backlit.
// One mask atlas keeps all switchgear in the same batch as its housing.
import * as T from 'three';
const legends=[
  'speed','lane','distance','RES','SET','voice','answer','music',
  'back','forward','vol','io','horn','AIR BAG','mode','park',
  'recirc','fan','hazard','A/C','defrost','lock','unlock','window',
  'SOS','lamp','roof','heat','memory','RANGE','HOLD','gear'
];
export function key(name,base=[0x202124,.46,.08]){
  const index=legends.indexOf(name);
  if(index<0)throw new Error('Missing pictogram '+name);
  return [base[0],base[1],base[2]||0,16+index];
}

export function inscriptionMap(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d',{alpha:false});
  c.fillStyle='#000';c.fillRect(0,0,1024,512);
  for(const [n,name] of legends.entries()){
    c.save();c.translate(64+128*(n%8),64+128*(n>>3));
    c.lineCap='round';c.lineJoin='round';
    function pen(path,w=5,col='#fff',fill=false){
      c.strokeStyle=c.fillStyle=col;c.lineWidth=w;
      const art=new Path2D(path);
      if(fill)c.fill(art);else c.stroke(art);
    }
    function ring(x,y,r,w=4,col='#fff'){
      c.strokeStyle=col;c.lineWidth=w;
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();
    }
    function text(label,y=0,sz=38,col='#fff',weight=570,width=108){
      c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';
      c.font=weight+' '+sz+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif';c.fillText(label,0,y,width);
    }
    switch(name){
      case 'speed':
        pen('M-34 17A36 36 0 1 1 34 17M0 5L24 -19M-29 2h5M-21 -17l5 5M-1 -25v4M28 2h-5');
        ring(0,5,3);break;
      case 'lane':
        pen('M-38 25l9 -49M38 25l-9 -49M-12 -12h24L18 -2v16h-36V-2ZM-16 -2h32M-16 17v4M16 17v4',4);break;
      case 'distance':
        pen('M-18 -26h36l5 11v13h-46v-13zM-22 -15h44M-17 11h34M-26 23h52M-37 35h74',4);break;
      case 'voice':
        pen('M-22 27v-16q-12 -12 -8 -28a15 15 0 0 1 28 0l6 8l-6 2v11h-10v23M12 -12q7 6 0 12M22 -22q18 16 0 32M32 -32q28 26 0 52');break;
      case 'answer':pen('M-30 -29L-18 -35L-8 -14L-16 -6Q-5 10 6 16L14 8L35 18L29 30C13 45 -45 -15 -30 -29Z',5,'#fff',true);break;
      case 'music':pen('M-18 15V-21L24 -31V6M-18 -9l42 -10',7);ring(-26,18,8,9);ring(16,10,8,9);break;
      case 'back':case 'forward':
        if(name==='back')c.scale(-1,1);
        pen('M-22 -24L17 0L-22 24Z',4,'#fff',true);pen('M23 -24V24',7);break;
      case 'vol':pen('M-30 -9h13l14 -12v42l-14 -12h-13z',3,'#fff',true);pen('M6 -11q14 11 0 22M16 -18q21 18 0 36');break;
      case 'io':
        text('START',-21,27);text('ENGINE',0,18);text('STOP',20,27);break;
      case 'horn':pen('M-33 0h13l14 -10v20l-14 -10M2 -14q17 14 0 28M18 -25q25 25 0 50',5);break;
      case 'mode':text('DRIVE',-12,22);text('MODE',12,22);break;
      case 'park':ring(0,0,28,4);text('P',1,38);pen('M-32 -23q-17 23 0 46M32 -23q17 23 0 46',4);break;
      case 'recirc':
        pen('M-43 17v-17l13 -6l11 -13h32l16 13l14 5v18h-86zM-11 5q26 -7 20 3M-4 0l-9 6l10 3',4);break;
      case 'fan':
        ring(0,0,5);
        for(let j=0;j<4;j++){pen('M4 -7C-12 -33 13 -37 19 -28Q22 -20 9 -3Z',3,'#fff',true);c.rotate(Math.PI/2);}break;
      case 'hazard':pen('M0 -32L34 26H-34Z',6,'#f11307');pen('M0 -16L20 17H-20Z',3,'#ff4731');break;
      case 'defrost':
        pen('M-39 -18Q0 -34 39 -18L26 13Q0 4 -26 13Z',4);
        for(let i=-1;i<=1;i++){c.save();c.translate(i*13,0);pen('M0 24Q4 16 0 10Q-5 1 0 -10M-5 -5L0 -10L4 -5',3);c.restore();}break;
      case 'lock':case 'unlock':
        pen('M-22 -6h44v32h-44zM-13 -6v-10a13 13 0 0 1 26 0'+(name==='lock'?'v10':''),5);
        pen('M0 5v10',6);break;
      case 'window':pen('M-29 -16h57v32h-57zM-25 0l49 -11',5);break;
      case 'lamp':
        pen('M-9 -22Q33 -19 32 17Q5 36 -9 16ZM-20 -10l-12 -5M-19 -1l-16 1M-19 9l-14 5M-13 17l-11 7',4);break;
      case 'roof':pen('M-21 -29h42v58h-42zM-19 -12h38M0 11v-19M-8 -1l8 -7l8 7',4);break;
      case 'heat':
        pen('M-22 -23q-4 18 2 40h46M-3 6q4 -6 0 -12t0 -14M7 6q4 -6 0 -12t0 -14M17 6q4 -6 0 -12t0 -14',4);break;
      case 'memory':text('M     1     2     3',1,34);break;
      case 'gear':text('P',2,52);break;
      case 'SOS':text('SOS',0,42,'#ff4c33');break;
      default:text(name,0,41);
    }
    c.restore();
  }
  const t=new T.CanvasTexture(canvas);t.anisotropy=4;return t;
}

export const inscriptionShader=`
  float cell=finishId-16.;
  vec2 uv=(vec2(mod(cell,8.),3.-floor(cell/8.))+clamp(vLocalUV,.012,.988))*vec2(.125,.25);
  vec3 letter=texture2D(cabinLegends,uv).rgb;
  vec3 ink=letter*vec3(.633,.665,.698);
  float gain=finishId==28.||finishId==29.?.09:1.;
  diffuseColor.rgb+=ink*gain*.14;
  totalEmissiveRadiance+=ink*.62*gain;
  roughnessFactor+=.21*letter.r;
`;
