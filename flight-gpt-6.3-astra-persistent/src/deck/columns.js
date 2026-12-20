import * as T from 'three'
import {Bench,graphite,ink,ash,silver,group,panel} from './parts.js'
import {mesh,mat} from '../util.js'
import {legends} from './glareshield.js'
import {bezel,turned} from './machining.js'

function placards(){
  const card=legends(.088,.169,552,'#171b21',({text,rect,line})=>{
    rect(0,0,.0854,.166,'#2c3034','#706f6b')
    rect(0,.067,.079,.012,'#202429','#595b58')
    text(0,.067,'LANDING',.0072,'#fff3de')
    const sections=[
      [.053,[['ENGINE START','CONT'],['SEAT BELTS','ON'],['SPEED BRAKE','ARM'],['LANDING GEAR','DN'],['FLAPS','SET'],['CABIN','READY']]],
      [-.027,[['SPEED BRAKE','DOWN'],['FLAPS','UP'],['LIGHTS','CHECK'],['TRIM','SET']]]
    ]
    for(const [origin,rows] of sections)rows.forEach(([item,value],j)=>{
      const y=origin-j*.0099
      text(-.034+item.length*.00157,y,item,.00537,'#ebe8db',500)
      text(.025,y,value,.0054,'#fff7df',600)
      line(-.035,y-.0047,.034,y-.0047,'#797e812e',.00051)
    })
    rect(0,-.013,.079,.012,'#202429','#595b58')
    text(0,-.013,'AFTER LANDING',.0067,'#fff3de')
    line(-.036,-.065,.036,-.065,'#858281',.0009)
    text(0,-.073,'LF   •   NORMAL',.0043,'#aca9a2')
  })
  const drums=legends(.069,.017,395,'#17181a',({text,rect,line})=>{
    for(const [i,ch] of [...'0284'].entries()){
      const x=(i-1.5)*.0155
      rect(x,0,.0127,.015,'#07090b','#4a4a49')
      text(x,0,ch,.0107,'#eee8d4',500)
      line(x-.005,.0062,x+.005,.0062,'#726954',.00062)
    }
  })
  const trim=['STAB TRIM','MIC'].map(label=>legends(.032,.008,178,'#22262a',({text})=>text(0,0,label,.00485,'#f2efe0')))
  return {card,drums,trim}
}

function rocker(yoke,wheel,d,plate){
  const angles=[.11,d*.21,d*-.16],pose=[d*.152,.096,.041,...angles]
  const end=wheel.frame(...pose)
  const top=end.frame(0,.0305,0,-Math.PI/2)
  end.block('coat',0x1e2024,0,0,0,.075,.061,.064,.24)
  end.block('resin',0x303437,0,.001,.03,.053,.04,.005,.139)
  end.pin('rubber',ink,0,.001,.034,.012,.009)
  end.pin('resin',0x414142,0,.001,.038,.009,.002)
  end.block('coat',0xac392b,d*.036,.006,.009,.009,.014,.022,.185)
  end.rivet(d*.016,.013,.033,.0025)
  // Split trim rocker on the left, single microphone key on the right.
  top.block('rubber',0x151719,0,0,.0001,.043,.032,.003,.095)
  bezel(top,'coat',0x595957,0,0,.001,.044,.033,.005,
    [[0,-.002],[.0013,.0008],[.0021,.0011],[.0031,0]])
  const trim=d<0
  for(const a of trim?[-.0072,.0072]:[0]){
    const w=trim?.0123:.025
    top.block('resin',0x353838,a,.003,.004,w,.014,.0067,.132,.185)
    for(let j=0;j<3;j++)top.block('coat',0x73716d,a,.0027+j*.0027,.00736+j*.00047,w-.0022,.00084,.00084)
  }
  const mount=group(yoke,...pose)
  panel(mount,0,.03238,.0093,.03,.0073,0xffffff,plate).rotation.x=-Math.PI/2
  for(let k=0;k<5;k++)wheel.pin('rubber',0x15171d,d*.164,.012+.012*k,.043,.026,.004,1,19)
}

function cardClip(yoke,wheel,print){
  const holder=wheel.frame(0,0,.067,-.1)
  holder.block('wrap',0x171b20,0,0,0,.108,.211,.058,.107)
  holder.block('rubber',ink,0,-.007,.028,.095,.177,.005,.041)
  bezel(holder,'coat',0x56575a,0,-.007,.03,.094,.176,.005,
    [[0,-.0038],[.0011,.0011],[.0021,.0019],[.0032,.00039]])
  const mount=group(yoke,0,0,.067,-.1)
  panel(mount,0,-.007,.03084,.087,.169,0xffffff,print.card)
  holder.block('resin',0x33373b,0,.091,.03,.081,.028,.013,.107)
  holder.pin('alloy',0x9f9e97,0,.081,.036,.0046,.078,2,20)
  holder.block('alloy',0x787771,0,.076,.034,.058,.006,.003,.098,.091)
  for(const sign of [-1,1]){
    holder.rivet(sign*.035,.083,.035,.00241)
    holder.rivet(sign*.039,-.087,.031,.00205)
    holder.block('alloy',0x827f78,sign*.033,.079,.033,.0036,.011,.003,.072)
  }
  // The flight-number reminder drums are readable from above the clip.
  const crown=holder.frame(0,.105,.007,-Math.PI/2)
  crown.block('coat',0x333436,0,0,0,.082,.025,.004,.096)
  bezel(crown,'alloy',0x797672,0,0,.002,.074,.021,.003,
    [[0,-.001],[.00075,.0006],[.0018,.0008],[.0024,.00003]])
  panel(mount,0,.10738,.007,.069,.017,0xffffff,print.drums).rotation.x=-Math.PI/2
  for(const d of [-1,1])crown.rivet(.039*d,0,.0017,.00145)
  holder.pin('rubber',0x131719,.053,.029,.024,.0104,.0074)
  holder.place(turned('thumbwheel',[[.002,.74],[.004,1,.091],[.014,.985,.095],[.015,.82],[.0152,.05]],32),
    'coat',0xbf9243,.053,.029,.026,.0093,.0093)
  holder.pin('alloy',0x756342,.053,.029,.041,.004,.0018)
  holder.block('rubber',ink,.053,.029,.042,.0049,.00088,.00063,0,0,0,.629)
}

export function columns(root,mats){
  const linkages=[],print=placards()
  for(const side of [-1,1]){
    const base=group(root,side*.54,-1.274,-.468),b=new Bench(base,mats)
    const column=group(base,0,0,0),body=new Bench(column,mats)
    const yoke=group(column,0,.796,0),wheel=new Bench(yoke,mats)
    yoke.name=side<0?'Captain yoke':'First officer yoke'
    b.pin('rubber',0x191d21,0,.019,0,.118,.072,1,36)
    b.block('alloy',ash,0,.016,0,.175,.036,.24,.12)
    b.flush()
    body.pin('resin',0x2d333f,0,.418,-.032,.058,.753,1,24,.84)
    body.pin('resin',graphite,0,.716,-.032,.066,.149,1)
    body.pin('alloy',silver,0,.745,-.032,.067,.008,1)
    body.pin('resin',0x282e36,0,.793,-.013,.072,.137,0,46)
    for(const z of [-.073,.029,.045]){
      body.pin('rubber',0x14171d,0,.793,z,.0738,.0068,0,48)
      body.pin('alloy',0x767979,0,.793,z+.0022,.074,.0014,0,48)
    }
    for(let i=-9;i<=9;i++){
      const a=i*.067
      const k=body.frame(.072*Math.sin(a),.793+.072*Math.cos(a),-.044,0,0,-a)
      k.block('coat',i===0?0xd9ccaa:0xa5a5a0,0,.0005,0,i%3?.0008:.00158,.001,i%3?.0068:.013)
    }
    wheel.block('coat',0xe3dabe,0,.071,-.025,.0026,.0024,.0125)
    body.flush()
    const path=new T.CatmullRomCurve3([[-.168,.087,.04],[-.168,.011,.047],[-.152,-.041,.042],[-.125,-.062,.025],[-.084,-.065,.018],[0,-.05,.023],[.084,-.065,.018],[.125,-.062,.025],[.152,-.041,.042],[.168,.011,.047],[.168,.087,.04]].map(p=>new T.Vector3(...p)))
    mesh(yoke,new T.TubeGeometry(path,52,.016,16,false),mat(0x1c2024,.321,.163))
    for(const d of [-1,1]){
      wheel.block('wrap',0x15171b,d*.164,.055,.043,.048,.1,.053,.24,.02,0,d*-.07)
      rocker(yoke,wheel,d,print.trim[d<0?0:1])
    }
    cardClip(yoke,wheel,print)
    wheel.flush()
    column.traverse(node=>{node.userData.skipBake=true})
    linkages.push([column,yoke])
  }
  return s=>{for(const [column,yoke] of linkages){
    column.rotation.x=.022+.136*s.stickY+.038*s.elevator
    yoke.rotation.z=-.92*s.stickX-.38*s.aileron
  }}
}
