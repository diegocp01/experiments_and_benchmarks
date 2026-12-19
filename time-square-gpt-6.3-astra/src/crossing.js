// The camera can look through the gaps alongside the two curved displays.
// These details share the avenue's draw calls and wet pavement reflections.
export function crossing({side,front,z0,sill,solid,glass,neon,glow,litQuad}) {
  const east=side<0
  const center=east?-19.6:-21.95
  const curb=center-2.9, back=front+3.0
  const bronze=0x554438, steel=0x454961, frame=0x131523
  const accent=east?0xffaa6a:0xb2e4ff

  // A raised curb, expansion joints and bands of reflected shop light.
  for (const edge of [-1,1]) {
    const z=center+edge*2.9
    solid.box(side*52,-.46,z+edge*1.74,76,.545,3.48,frame,0x252738)
    solid.box(side*52,-.035,z+edge*.09,76,.154,.18,0x1b1a27,0x626381)
    for(let j=0;j<16;j++){
      const x=side*(14+j*1.76+.88)
      solid.box(x,.085,z+edge*1.71,1.746,.006,3.1,frame,j%3===0?0x343447:0x303144)
      solid.box(x,.12,z+edge*.09,1.746,.004,.17,frame,j%2?0x5b596d:0x50556a)
      if(edge<0) {
        const a=x-.85,b=x+.85
        glow.quad([a,.097,z],[b,.097,z],[b,.097,z-3],[a,.097,z-3],frame,j%2?accent:0xffcd98)
      }
    }
  }

  // Lobby entrances recessed under a projecting canopy, then progressively
  // narrower bays. The north and south elevations have different setbacks.
  const lobby=[0,634,848,882,1017]
  const retail=east?[0,926,896,1188,1017]:[1,1213,872,1529,1016]
  const upper=east?[4,6,756,465,1015]:[1,19,804,347,1019]
  for(let k=0;k<3;k++){
    const x=side*(14.73+(k+.5)*7.44)
    const a=x+3.72,b=x-3.72
    const z=z0-.035
    litQuad(k===0?upper:k===1?lobby:retail,[a,0,z],[b,0,z],[b,sill,z],[a,sill,z],0,1,0xd4d2d3)
    solid.box(x,sill-.21,z-.18,7.46,.21,.82,frame,steel)
    neon.box(x,sill-.2,z-.61,7.46,.04,.046,accent)
    solid.box(x,.03,z-.07,7.46,.28,.13,frame,steel)
    for(let i=0;i<4;i++) {
      solid.box(x+side*(1.86*i-3.69),.07,z-.045,i===0?.21:.081,sill-.27,.142,frame,steel)
      neon.box(x+side*(1.86*i-2.79),sill-.26,z-.39,.156,.062,.15,0xffefbf)
    }
  }
  for(let j=0;j<5;j++){
    const x=side*(29.6+j*16)
    const z=back-(j%2)*.64
    const tint=j===0?0xd3c9ba:0x827f8d
    const bays=j===0?2:3
    for(let k=0;k<bays;k++){
      const a=x-8+16*k/bays,b=x-8+16*(k+1)/bays
      litQuad((k+j)%2?lobby:retail,[a,.05,z],[b,.05,z],[b,3.93,z],[a,3.93,z],0,1,tint)
    }
    solid.box(x,3.84,z+.18,16,.35,1.39,frame,steel)
    neon.box(x,3.83,z+.89,16,.056,.05,accent)
    const h=j===0?26.7:22.5
    glass[(j+1)%3].face(x,4.1,z-.24,16,h,0,0x858496,0xcdd7ff,.41*j,.2,.41*j+.4,.2+h/45.5)
    solid.box(x,4.11,z-.45,16,.24,1.35,frame,steel)
    solid.box(x,h+4,z-.42,16,.32,1.37,frame,steel)
    for(let k=-8;k<=8;k+=2) {
      solid.box(x+k,.08,z+.08,.14,3.77,.23,frame,k%4?steel:bronze)
      if(k%4===0) solid.box(x+k,4.1,z-.25,.28,h,.64,frame,steel)
      if(k===8||j>1) continue
      neon.box(x+k+1,3.78,z+.48,.52,.06,.18,0xffedce)
      glow.face(x+k+1,3.01,z+.55,1.62,1.46,0,0xffcd93)
    }
    if(j>0) glass[j%3].face(x,0,center+4.8,16,25,Math.PI,0x726666,0xbcbada,0,.42,.4,.97)
  }
  // Ticket-window transoms, brass fittings, and marquee bulbs follow the
  // curved storefront. All radii are measured from the display's center.
  function arc(u,radius,y) {
    const a=-side*.87+1.6*(u-.5)
    return [side*22.6+radius*Math.sin(a),y,front-6+radius*Math.cos(a)]
  }
  for(let j=0;j<48;j++){
    const a=j/48,b=(j+1)/48
    function band(y,height,radius,color,top=color,batch=solid) {
      batch.quad(arc(a,radius,y),arc(b,radius,y),arc(b,radius,y+height),arc(a,radius,y+height),color,top)
    }
    band(.015,.23,9.15,frame,bronze)
    band(3.97,.16,9.24,0x18121d,steel)
    const canopy=east?2.9:2.33
    solid.quad(arc(a,9.04,canopy),arc(b,9.04,canopy),arc(b,9.69,canopy),arc(a,9.69,canopy),frame)
    solid.quad(arc(a,9.69,canopy+.1),arc(b,9.69,canopy+.1),arc(b,9.04,canopy+.1),arc(a,9.04,canopy+.1),bronze)
    band(canopy,.108,9.69,frame,bronze)
    band(canopy+.086,.023,9.71,0xffce80,0xffefbe,neon)
    const [x,y,z]=arc((a+b)/2,9.63,canopy-.064)
    neon.box(x,y,z,.072,.068,.072,0xffe6a6)
    // A stepped, double row of incandescent bulbs above the box office.
    if(!east){
      const border=3.95-Math.max(0,Math.abs(j-23.5)-12)*.052
      for(const dy of [0,-.1]){
        const [px,py,pz]=arc((a+b)/2,9.22,border+dy)
        neon.box(px,py,pz,.056,.053,.056,0xffde8c)
        if(j%3===1 && dy===0) glow.face(px,py-.36,pz+.09,.69,.66,-.87+1.6*a,0xffb950)
      }
      if(j%3===0) glow.face(x,y-.43,z+.08,.86,.77,-.87+1.6*a,0xffbf64)
    }
    if(j%4===2){
      const [x,,z]=arc(a,9.18,0)
      solid.box(x,.1,z,.076,canopy-.1,.079,steel,frame)
      neon.box(x,.82,z,.079,.48,.084,0xceb692)
    }
  }

  // A staggered row of lamps along the far curb behind the turning traffic.
  for(let j=0;j<4;j++){
    const x=side*((east?18.56:18.3)+12.8*j),z=curb-.48
    const y=j%2?6.18:5.54
    solid.box(x,.08,z,.33,.21,.33,frame,steel)
    solid.box(x,.28,z,.236,.82,.236,0x232638,frame)
    solid.box(x,1.1,z,.149,y-1.12,.149,frame,0x4d546d)
    solid.box(x,y-.09,z+.59,.11,.095,1.32,steel)
    for(let i=0;i<4;i++)solid.box(x,y-.39+i*.072,z+.115+i*.091,.094,.12,.15,steel)
    for(const h of [1.02,1.13,y-.21])solid.box(x,h,z,.206,.073,.206,frame,steel)
    solid.box(x,y-.17,z+1.35,.57,.153,.42,frame,steel)
    neon.box(x,y-.195,z+1.35,.51,.043,.364,0xffefda)
    glow.face(x,y-1.6,z+1.53,3.4,2.6,-side*.68,0xffdbb0)
    glow.face(x,y-.68,z+1.55,1.2,1,-side*.68,0xfff7de)
    if(j===0){
      for(const offset of [-1.62,1.62,3.24]){
        const px=x+side*offset
        solid.box(px,.08,z,.17,.9,.17,frame,steel)
        neon.box(px,.84,z,.18,.051,.18,0xcbd4e4)
      }
    }
  }

  // Carry the side streets to a vanishing point through the night mist.
  // The two offset rows let the sightline recede beyond the nearest tower.
  const facing=-side*Math.PI/2
  for (let k=0;k<3;k++) {
    const dx=side*(k===1?145:111+8*k)
    const z=center+(k-1)*19
    const height=44+13*((k+Number(east))%3)
    glass[k].face(dx,-2,z,21,height,facing,0x766c77,0xbbc3ee,.16*k,0,.16*k+.54,height/45)
  }
  for (const edge of [-1,1]) {
    const x=side*(74+edge*4),z=center+edge*1.83
    const signal=0xff3322
    solid.box(x,.08,center+edge*3.3,.17,5.17,.17,frame,steel)
    solid.box(x,5.11,center+edge*2.49,.17,.14,1.87,steel)
    solid.box(x,3.79,z,.45,1.38,.49,0x432419,0x816844)
    solid.box(x-side*.23,3.85,z,.066,1.23,.43,frame)
    neon.face(x-side*.28,4.68,z,.24,.25,facing,signal)
    glow.face(x-side*.3,3.78,z,2.09,2.09,facing,signal)
    glow.quad([x-6,.021,z+.53],[x+6,.021,z+.53],[x+6,.021,z-.53],[x-6,.021,z-.53],0xa81e15)
  }
}
