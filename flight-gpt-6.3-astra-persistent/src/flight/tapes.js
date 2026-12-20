// Deterministic reference flights. Each entry is [sim seconds, key code, down].
// Fixtures replay the same keyboard commands available to a player.
export const tapes={
  "28R":[
    [26.5,"KeyS",true],
    [26.5,"ArrowDown",true],
    [28.4,"ArrowDown",false],
    [28.7,"KeyS",false],
    [38.5,"KeyG",true],
    [38.6,"KeyG",false],
    [53.1,"KeyF",true],
    [53.2,"KeyF",false],
    [65.4,"KeyW",true],
    [67,"KeyW",false],
    [88.6,"ArrowRight",true],
    [94.8,"ArrowRight",false],
    [115.9,"ArrowDown",true],
    [116,"ArrowDown",false],
    [130.8,"KeyS",true],
    [131.1,"ArrowUp",true],
    [132.4,"KeyS",false],
    [132.6,"ArrowUp",false],
    [135.3,"Space",true],
    [158,"Space",false]
  ],
  "28L":[
    [26.5,"KeyS",true],
    [26.5,"ArrowDown",true],
    [28.4,"ArrowDown",false],
    [28.7,"KeyS",false],
    [38.5,"KeyG",true],
    [38.6,"KeyG",false],
    [53.1,"KeyF",true],
    [53.2,"KeyF",false],
    [65.4,"KeyW",true],
    [67,"KeyW",false],
    [92.2,"ArrowDown",true],
    [92.3,"ArrowDown",false],
    [101.6,"ArrowRight",true],
    [107.7,"ArrowRight",false],
    [109.6,"ArrowUp",true],
    [109.7,"ArrowUp",false],
    [123.6,"ArrowUp",true],
    [123.7,"ArrowUp",false],
    [131,"KeyS",true],
    [131.3,"ArrowUp",true],
    [132.6,"KeyS",false],
    [132.6,"ArrowUp",false],
    [136.4,"Space",true],
    [159,"Space",false]
  ]
};

export function playTape(tape,ignore=[]){
  const held=new Set();
  let i=0;
  return flight=>{
    while(i<tape.length&&tape[i][0]<=flight.s.t+1e-7){
      const [,code,down]=tape[i++];
      if(ignore.includes(code))continue;
      if(down){
        held.add(code);
        if(code==='KeyG')flight.toggleGear();
        if(code==='KeyF')flight.toggleFlaps();
      }else held.delete(code);
    }
    return {
      pitch:held.has('ArrowUp')-held.has('ArrowDown'),
      bank:held.has('ArrowRight')-held.has('ArrowLeft'),
      thrust:held.has('KeyW')-held.has('KeyS'),
      brake:+held.has('Space')
    };
  };
}
