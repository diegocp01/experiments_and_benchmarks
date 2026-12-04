// CPU demonstrations of blind spots in the packaged measurement definitions.
// These are synthetic counterexamples, not solver or WebGL executions.
const nx=512,ny=256,L=24,amp=.005,sigma=.8,h0=2,c=Math.sqrt(7.2*h0),seconds=2;
function field(center,scale){const a=new Float32Array(nx*ny*4);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let x=(i+.5)/nx*L-L/2,k=4*(j*nx+i),eta=amp*scale*Math.exp(-((x-center)**2)/(2*sigma*sigma));a[k]=h0+eta;a[k+1]=c*eta;}return a;}
function centroid(a){let total=0,moment=0;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const eta=a[4*(j*nx+i)]-h0;if(eta<amp*.005)continue;total+=eta;moment+=eta*((i+.5)/nx*L-L/2);}return moment/total;}
const initial=field(-7,1),start=centroid(initial),cases=[];
for(const amplitudeRetained of [1,.5,.1,.01]){const a=field(-7+c*seconds,amplitudeRetained),measured=(centroid(a)-start)/seconds,error=Math.abs(measured-c)/c;cases.push({amplitudeRetained,measuredSpeed:measured,relativeSpeedError:error,currentSpeedTestWouldPass:error<.02});}
console.log(JSON.stringify({kind:'synthetic measurement counterexamples, not solver output',centroidCases:cases,reflectionZeroField:{residualPeak:0,ratio:0,currentReflectionAmplitudeTestWouldPass:true},notes:['The centroid gate permits 99% amplitude loss.', 'A fully erased pulse gives a perfect residual-peak reflection proxy if mass happens to be accounted for; it does not establish transmission through the boundary.']},null,2));
