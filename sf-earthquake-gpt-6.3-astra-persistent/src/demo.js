import route from '../tests/routes/metal.json' with {type:'json'}

// The key log uses the first tick on which each chord is held. Deliver the
// same controls as the keyboard, including when a frame takes several steps.
const commands=route.keys.map(([tick,keys])=>({
  tick,label:keys.toUpperCase().split('').join(' + '),
  input:{gas:+keys.includes('w'),brake:+keys.includes('s'),
    turn:+keys.includes('a')- +keys.includes('d'),hand:keys.includes('h')}
}))
const coast={label:'',input:{gas:0,brake:0,turn:0,hand:false}}
function command(tick){
  for(let i=commands.length-1;i>=0;i--)if(tick>=commands[i].tick)return commands[i]
  return coast
}

export function createDemo(){
  let active=true
  return {
    reset(){active=true},
    takeOver(key){
      if(/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Space)$/.test(key))active=false
    },
    sample(sim,input){
      return active&&sim.mode==='drive'?command(sim.tick+1).input:input
    },
    show(sim,set,paused){
      if(!active||sim.mode!=='drive')return false
      const label=command(sim.tick).label
      set('dash',label?'DEMO    ⁄    '+label:'')
      set('cue',paused?'PAUSED':sim.time<26.5?'DEMO DRIVE':'')
      set('tips',paused?'P   Resume      ·      F   Free camera      ·      R   Retry':
        sim.time<29.5?'Press W, A, S or D to take control':'')
      return true
    }
  }
}
