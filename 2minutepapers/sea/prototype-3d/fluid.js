// Adapted from the MIT-licensed Three.js r187 MLS-MPM fluid example.
// Copyright three.js authors. See ../vendor/three-r187/LICENSE and upstream-r187.html.
import * as THREE from 'three/webgpu';
import { Fn, If, Return, instancedArray, instanceIndex, uniform, attribute, float, clamp, struct, atomicStore, int, ivec3, array, vec3, atomicAdd, Loop, atomicLoad, max, pow, mat3, vec4, cross, step } from 'three/tsl';
export const DT=1/720, CELL=24/64, GRID=[64,32,32], SPACING=.24;
export function createFluid(renderer,scene,bed,initial){
 const params={particleCount:initial.length},maxParticles=initial.length,gridSize1d=64,workgroupSize=64;
 const gridSize=new THREE.Vector3(...GRID),fixedPointMultiplier=1e5,REST_DENSITY=Math.pow(CELL/SPACING,3);
 const bedBuffer=instancedArray(bed,'vec4');
 let stiffnessUniform,restDensityUniform,dynamicViscosityUniform,dtUniform,gravityUniform,gridSizeUniform;
 let particleBuffer,cellBuffer,cellBufferFloat,clearGridKernel,p2g1Kernel,p2g2Kernel,updateGridKernel,g2pKernel;
 let mouseRayOriginUniform,mouseRayDirectionUniform,mouseForceUniform;
 const piston=uniform(.05),pistonVelocity=uniform(0);
			function setupBuffers() {

				const particleStruct = struct( {
					position: { type: 'vec3' },
					velocity: { type: 'vec3' },
					C: { type: 'mat3' },
				} );
				const particleStructSize = 20; // each vec3 occupies 4 floats and mat3 occupies 12 floats in memory because of webgpu memory alignment
				const particleArray = new Float32Array( initial.length * particleStructSize );

for(let i=0;i<initial.length;i++) { particleArray.set(initial[i],i*20); }

				particleBuffer = instancedArray( particleArray, particleStruct );

				const cellCount = gridSize.x * gridSize.y * gridSize.z;

				const cellStruct = struct( {
					x: { type: 'int', atomic: true },
					y: { type: 'int', atomic: true },
					z: { type: 'int', atomic: true },
					mass: { type: 'int', atomic: true },
				} );

				cellBuffer = instancedArray( cellCount, cellStruct );
				cellBufferFloat = instancedArray( cellCount, 'vec4' );

			}

			function setupUniforms() {

				gridSizeUniform = uniform( gridSize );
				stiffnessUniform = uniform( 4000 );
				restDensityUniform = uniform( REST_DENSITY );
				dynamicViscosityUniform = uniform( 0.025 );
				dtUniform = uniform( DT );
				gravityUniform = uniform( new THREE.Vector3( 0, - ( 7.2 / CELL ), 0 ) );
				mouseRayOriginUniform = uniform( new THREE.Vector3( 0, 0, 0 ) );
				mouseRayDirectionUniform = uniform( new THREE.Vector3( 0, 0, 0 ) );
				mouseForceUniform = uniform( new THREE.Vector3( 0, 0, 0 ) );

				// gui.add(restDensityUniform, "value", 1.0, 3, 0.1).name("restDensity");
				// it's interesting to adjust the restDensity but it might cause the simulation to become unstable

			}

			function setupComputeShaders() {

				// the MLS-MPM system uses five compute shaders:
				// 1. clearGridKernel: this clears the grid before each pass
				// 2. p2g1Kernel & 3. p2g2Kernel: These particle2grid kernels transfer the particles' energy to the grid
				// 4. updateGridKernel: updates the grid
				// 5. g2pKernel: grid2particle kernel, transfers the grid energy back to the particles
				// the implementation closely follows https://github.com/matsuoka-601/WebGPU-Ocean

				// because webgpu only supports int atomics, we use fixed point floats by multiplying/dividing the float values with a high integer constant
				const encodeFixedPoint = ( f32 ) => {

					return int( f32.mul( fixedPointMultiplier ) );
			
				};

				const decodeFixedPoint = ( i32 ) => {

					return float( i32 ).div( fixedPointMultiplier );
			
				};

				const cellCount = gridSize.x * gridSize.y * gridSize.z;
				clearGridKernel = Fn( () => {

					cellBufferFloat.element(instanceIndex).assign(vec4(0));
 atomicStore( cellBuffer.element( instanceIndex ).get( 'x' ), 0 );
					atomicStore( cellBuffer.element( instanceIndex ).get( 'y' ), 0 );
					atomicStore( cellBuffer.element( instanceIndex ).get( 'z' ), 0 );
					atomicStore( cellBuffer.element( instanceIndex ).get( 'mass' ), 0 );
			
				} )().compute( cellCount ).setName( 'clearGridKernel' );

				p2g1Kernel = Fn( () => {

					const particlePosition = particleBuffer.element( instanceIndex ).get( 'position' ).toConst( 'particlePosition' );
					const particleVelocity = particleBuffer.element( instanceIndex ).get( 'velocity' ).toConst( 'particleVelocity' );
					const C = particleBuffer.element( instanceIndex ).get( 'C' ).toConst( 'C' );

					const gridPosition = particlePosition.mul( gridSizeUniform ).toVar();
					const cellIndex = ivec3( gridPosition ).sub( 1 ).toConst( 'cellIndex' );
					const cellDiff = gridPosition.fract().sub( 0.5 ).toConst( 'cellDiff' );
					const w0 = float( 0.5 ).mul( float( 0.5 ).sub( cellDiff ) ).mul( float( 0.5 ).sub( cellDiff ) );
					const w1 = float( 0.75 ).sub( cellDiff.mul( cellDiff ) );
					const w2 = float( 0.5 ).mul( float( 0.5 ).add( cellDiff ) ).mul( float( 0.5 ).add( cellDiff ) );
					const weights = array( [ w0, w1, w2 ] ).toConst( 'weights' );

					Loop( { start: 0, end: 3, type: 'int', name: 'gx', condition: '<' }, ( { gx } ) => {

						Loop( { start: 0, end: 3, type: 'int', name: 'gy', condition: '<' }, ( { gy } ) => {

							Loop( { start: 0, end: 3, type: 'int', name: 'gz', condition: '<' }, ( { gz } ) => {

								const weight = weights.element( gx ).x.mul( weights.element( gy ).y ).mul( weights.element( gz ).z );
								const cellX = cellIndex.add( ivec3( gx, gy, gz ) ).toConst();
								const cellDist = vec3( cellX ).add( 0.5 ).sub( gridPosition ).toConst( 'cellDist' );
								const Q = C.mul( cellDist );

								const massContrib = weight; // assuming particle mass = 1.0
								const velContrib = massContrib.mul( particleVelocity.add( Q ) ).toConst( 'velContrib' );
								const cellPtr = cellX.x.mul( int( gridSize.y * gridSize.z ) ).add( cellX.y.mul( int( gridSize.z ) ) ).add( cellX.z ).toConst();
								const cell = cellBuffer.element( cellPtr );

								atomicAdd( cell.get( 'x' ), encodeFixedPoint( velContrib.x ) );
								atomicAdd( cell.get( 'y' ), encodeFixedPoint( velContrib.y ) );
								atomicAdd( cell.get( 'z' ), encodeFixedPoint( velContrib.z ) );
								atomicAdd( cell.get( 'mass' ), encodeFixedPoint( massContrib ) );
			
							} );
			
						} );
			
					} );
			
				} )().compute( params.particleCount, [ workgroupSize, 1, 1 ] ).setName( 'p2g1Kernel' );

				p2g2Kernel = Fn( () => {

					const particlePosition = particleBuffer.element( instanceIndex ).get( 'position' ).toConst( 'particlePosition' );
					const gridPosition = particlePosition.mul( gridSizeUniform ).toVar();

					const cellIndex = ivec3( gridPosition ).sub( 1 ).toConst( 'cellIndex' );
					const cellDiff = gridPosition.fract().sub( 0.5 ).toConst( 'cellDiff' );
					const w0 = float( 0.5 ).mul( float( 0.5 ).sub( cellDiff ) ).mul( float( 0.5 ).sub( cellDiff ) );
					const w1 = float( 0.75 ).sub( cellDiff.mul( cellDiff ) );
					const w2 = float( 0.5 ).mul( float( 0.5 ).add( cellDiff ) ).mul( float( 0.5 ).add( cellDiff ) );
					const weights = array( [ w0, w1, w2 ] ).toConst( 'weights' );

					const density = float( 0 ).toVar( 'density' );
					Loop( { start: 0, end: 3, type: 'int', name: 'gx', condition: '<' }, ( { gx } ) => {

						Loop( { start: 0, end: 3, type: 'int', name: 'gy', condition: '<' }, ( { gy } ) => {

							Loop( { start: 0, end: 3, type: 'int', name: 'gz', condition: '<' }, ( { gz } ) => {

								const weight = weights.element( gx ).x.mul( weights.element( gy ).y ).mul( weights.element( gz ).z );
								const cellX = cellIndex.add( ivec3( gx, gy, gz ) ).toConst();
								const cellPtr = cellX.x.mul( int( gridSize.y * gridSize.z ) ).add( cellX.y.mul( int( gridSize.z ) ) ).add( cellX.z ).toConst();
								const cell = cellBuffer.element( cellPtr );
								const mass = decodeFixedPoint( atomicLoad( cell.get( 'mass' ) ) );
								density.addAssign( mass.mul( weight ) );
			
							} );
			
						} );
			
					} );

					const volume = float( 1 ).div( max(density, 0.001) );
					const pressure = max( 0.0, pow( density.div( restDensityUniform ), 5.0 ).sub( 1 ).mul( stiffnessUniform ) ).toConst( 'pressure' );
					const stress = mat3( pressure.negate(), 0, 0, 0, pressure.negate(), 0, 0, 0, pressure.negate() ).toVar( 'stress' );
					const dudv = particleBuffer.element( instanceIndex ).get( 'C' ).toConst( 'C' );

					const strain = dudv.add( dudv.transpose() );
					stress.addAssign( strain.mul( dynamicViscosityUniform ) );
					const eq16Term0 = volume.mul( - 4 ).mul( stress ).mul( dtUniform );

					Loop( { start: 0, end: 3, type: 'int', name: 'gx', condition: '<' }, ( { gx } ) => {

						Loop( { start: 0, end: 3, type: 'int', name: 'gy', condition: '<' }, ( { gy } ) => {

							Loop( { start: 0, end: 3, type: 'int', name: 'gz', condition: '<' }, ( { gz } ) => {

								const weight = weights.element( gx ).x.mul( weights.element( gy ).y ).mul( weights.element( gz ).z );
								const cellX = cellIndex.add( ivec3( gx, gy, gz ) ).toConst();
								const cellDist = vec3( cellX ).add( 0.5 ).sub( gridPosition ).toConst( 'cellDist' );
								const momentum = eq16Term0.mul( weight ).mul( cellDist ).toConst( 'momentum' );

								const cellPtr = cellX.x.mul( int( gridSize.y * gridSize.z ) ).add( cellX.y.mul( int( gridSize.z ) ) ).add( cellX.z ).toConst();
								const cell = cellBuffer.element( cellPtr );
								atomicAdd( cell.get( 'x' ), encodeFixedPoint( momentum.x ) );
								atomicAdd( cell.get( 'y' ), encodeFixedPoint( momentum.y ) );
								atomicAdd( cell.get( 'z' ), encodeFixedPoint( momentum.z ) );
			
							} );
			
						} );
			
					} );
			
				} )().compute( params.particleCount, [ workgroupSize, 1, 1 ] ).setName( 'p2g2Kernel' );

				updateGridKernel = Fn( () => {

					const cell = cellBuffer.element( instanceIndex );
					const mass = decodeFixedPoint( atomicLoad( cell.get( 'mass' ) ) ).toConst();
					If( mass.lessThanEqual( 0 ), () => {

						Return();

					} );

					const vx = decodeFixedPoint( atomicLoad( cell.get( 'x' ) ) ).div( mass ).toVar();
					const vy = decodeFixedPoint( atomicLoad( cell.get( 'y' ) ) ).div( mass ).toVar();
					const vz = decodeFixedPoint( atomicLoad( cell.get( 'z' ) ) ).div( mass ).toVar();

					const x = int( instanceIndex ).div( int( gridSize.z * gridSize.y ) );
					const y = int( instanceIndex ).div( int( gridSize.z ) ).mod( int( gridSize.y ) );
					const z = int( instanceIndex ).mod( int( gridSize.z ) );
					If( x.lessThan( int( 1 ) ).or( x.greaterThan( int( gridSize.x ).sub( int( 2 ) ) ) ), () => {

						vx.assign( 0 );

					} );
					If( y.lessThan( int( 1 ) ).or( y.greaterThan( int( gridSize.y ).sub( int( 2 ) ) ) ), () => {

						vy.assign( 0 );

					} );
					If( z.lessThan( int( 1 ) ).or( z.greaterThan( int( gridSize.z ).sub( int( 2 ) ) ) ), () => {

						vz.assign( 0 );

					} );

					If(float(x).lessThan(piston.mul(gridSize.x).add(1)),()=>{vx.assign(pistonVelocity);});
 const solid=bedBuffer.element(x.mul(gridSize.z).add(z));
 If(float(y).div(gridSize.y).lessThan(solid.x),()=>{
  const normal=vec3(solid.y,1,solid.z).normalize();
  const velocity=vec3(vx,vy,vz).toVar();
  velocity.subAssign(normal.mul(velocity.dot(normal).min(0)));
  vx.assign(velocity.x);vy.assign(velocity.y);vz.assign(velocity.z);
 });
 cellBufferFloat.element( instanceIndex ).assign( vec4( vx, vy, vz, mass ) );
			
				} )().compute( cellCount ).setName( 'updateGridKernel' );


				const clampToRoundedBox = ( pos, box, radius ) => {

					const result = pos.sub( 0.5 ).toVar();
					const pp = step( box, result.abs() ).mul( result.add( box.negate().mul( result.sign() ) ) );
					const ppLen = pp.length().toVar();
					const dist = ppLen.sub( radius );
					If( dist.greaterThan( 0.0 ), () => {

						result.subAssign( pp.normalize().mul( dist ).mul( 1.3 ) );
			
					} );
					result.addAssign( 0.5 );
					return result;
			
				};

				g2pKernel = Fn( () => {

					const particlePosition = particleBuffer.element( instanceIndex ).get( 'position' ).toVar( 'particlePosition' );
					const gridPosition = particlePosition.mul( gridSizeUniform ).toVar();
					const particleVelocity = vec3( 0 ).toVar();

					const cellIndex = ivec3( gridPosition ).sub( 1 ).toConst( 'cellIndex' );
					const cellDiff = gridPosition.fract().sub( 0.5 ).toConst( 'cellDiff' );

					const w0 = float( 0.5 ).mul( float( 0.5 ).sub( cellDiff ) ).mul( float( 0.5 ).sub( cellDiff ) );
					const w1 = float( 0.75 ).sub( cellDiff.mul( cellDiff ) );
					const w2 = float( 0.5 ).mul( float( 0.5 ).add( cellDiff ) ).mul( float( 0.5 ).add( cellDiff ) );
					const weights = array( [ w0, w1, w2 ] ).toConst( 'weights' );

					const B = mat3( 0 ).toVar( 'B' );
					Loop( { start: 0, end: 3, type: 'int', name: 'gx', condition: '<' }, ( { gx } ) => {

						Loop( { start: 0, end: 3, type: 'int', name: 'gy', condition: '<' }, ( { gy } ) => {

							Loop( { start: 0, end: 3, type: 'int', name: 'gz', condition: '<' }, ( { gz } ) => {

								const weight = weights.element( gx ).x.mul( weights.element( gy ).y ).mul( weights.element( gz ).z );
								const cellX = cellIndex.add( ivec3( gx, gy, gz ) ).toConst();
								const cellDist = vec3( cellX ).add( 0.5 ).sub( gridPosition ).toConst( 'cellDist' );
								const cellPtr = cellX.x.mul( int( gridSize.y * gridSize.z ) ).add( cellX.y.mul( int( gridSize.z ) ) ).add( cellX.z ).toConst();

								const weightedVelocity = cellBufferFloat.element( cellPtr ).xyz.mul( weight ).toConst( 'weightedVelocity' );
								const term = mat3(
									weightedVelocity.mul( cellDist.x ),
									weightedVelocity.mul( cellDist.y ),
									weightedVelocity.mul( cellDist.z )
								);
								B.addAssign( term );
								particleVelocity.addAssign( weightedVelocity );
			
							} );
			
						} );
			
					} );

					particleBuffer.element( instanceIndex ).get( 'C' ).assign( B.mul( 4 ) );

					// gravity
					particleVelocity.addAssign( gravityUniform.mul( dtUniform ) );

					// scale from (gridSize.x, gridSize.y, gridSize.z) to (1, 1, 1)
					particleVelocity.divAssign( gridSizeUniform );

					// mouseInteraction
					const dist = cross( mouseRayDirectionUniform, particlePosition.sub( mouseRayOriginUniform ) ).length();
					const force = dist.mul( 3.00 ).oneMinus().max( 0.0 ).pow( 2 );
					particleVelocity.addAssign( mouseForceUniform.mul( force ) );

					// add velocity to position
					particlePosition.addAssign( particleVelocity.mul( dtUniform ) );

const lo=vec3(piston,1.6/gridSize.y,1.6/gridSize.z),hi=vec3(1).sub(vec3(1.6).div(gridSizeUniform));
 const bounded=clamp(particlePosition,lo,hi).toVar();
 If(bounded.x.notEqual(particlePosition.x),()=>{particleVelocity.x.assign(particlePosition.x.lessThan(lo.x).select(pistonVelocity.div(gridSize.x),0));});
 If(bounded.y.notEqual(particlePosition.y),()=>{particleVelocity.y.assign(0);});
 If(bounded.z.notEqual(particlePosition.z),()=>{particleVelocity.z.assign(0);});
 particlePosition.assign(bounded);
 const bx=int(clamp(particlePosition.x.mul(gridSize.x),0,gridSize.x-1));
 const bz=int(clamp(particlePosition.z.mul(gridSize.z),0,gridSize.z-1));
 const solid=bedBuffer.element(bx.mul(gridSize.z).add(bz)).toConst();
 If(particlePosition.y.lessThan(solid.x),()=>{
  particlePosition.y.assign(solid.x);
  const normal=vec3(solid.y,1,solid.z).normalize();
  const worldVelocity=particleVelocity.mul(vec3(24,12,12.13)).toVar();
  const into=worldVelocity.dot(normal).min(0);
  worldVelocity.subAssign(normal.mul(into));particleVelocity.assign(worldVelocity.div(vec3(24,12,12.13)));
 });

 // scale from (1, 1, 1) back to (gridSize.x, gridSize.y, gridSize.z) to
					particleVelocity.mulAssign( gridSizeUniform );

					particleBuffer.element( instanceIndex ).get( 'position' ).assign( particlePosition );
					particleBuffer.element( instanceIndex ).get( 'velocity' ).assign( particleVelocity );
			
				} )().compute( params.particleCount, [ workgroupSize, 1, 1 ] ).setName( 'g2pKernel' );

			}

 setupBuffers();setupUniforms();setupComputeShaders();
 const particleMode=uniform(0);
 const material=new THREE.MeshPhysicalNodeMaterial({color:0x218fa4,roughness:.16,metalness:.12,clearcoat:1});
 material.positionNode=Fn(()=>attribute('position').add(particleBuffer.element(instanceIndex).get('position').mul(vec3(24,12,12.13))))();
 const particles=new THREE.Mesh(new THREE.IcosahedronGeometry(.14,1),material);
 particles.count=initial.length;particles.position.set(-12,0,-6.065);particles.frustumCulled=false;scene.add(particles);
 const kernels=[clearGridKernel,p2g1Kernel,p2g2Kernel,updateGridKernel,g2pKernel];
 const resetKernel=Fn(()=>{const p=particleBuffer.element(instanceIndex);p.get('position').assign(seedBuffer.element(instanceIndex).xyz);p.get('velocity').assign(seedVelocity.element(instanceIndex).xyz);p.get('C').assign(mat3(0));})().compute(initial.length);
 const seedBuffer=instancedArray(Float32Array.from(initial.flatMap(a=>[a[0],a[1],a[2],0])),'vec4');
 const seedVelocity=instancedArray(Float32Array.from(initial.flatMap(a=>[a[4],a[5],a[6],0])),'vec4');
 const impulse=uniform(0);
 const pulseKernel=Fn(()=>{const p=particleBuffer.element(instanceIndex),x=p.get('position').x;const weight=max(float(1).sub(x.sub(.18).div(.14).pow(2)),0);p.get('velocity').x.addAssign(weight.mul(impulse));})().compute(initial.length);
 let ticks=0;
 return {particles,particleMode,particleBuffer,cellBufferFloat,gridSize,restDensity:REST_DENSITY,
 async compile(){await renderer.compileComputeAsync([...kernels,resetKernel,pulseKernel]);},
 step(n=1){for(let i=0;i<n;i++){const t=ticks*DT,omega=2*Math.PI/2.65;piston.value=.05+.04*(1-Math.cos(omega*t));pistonVelocity.value=.04*omega*Math.sin(omega*t)*gridSize.x;renderer.compute(kernels);ticks++;}},
 reset(){piston.value=.05;pistonVelocity.value=0;renderer.compute([resetKernel,clearGridKernel,p2g1Kernel,updateGridKernel]);ticks=0;},
 pulse(){impulse.value=8;renderer.compute(pulseKernel);},
 async sample(){const raw=new Float32Array(await renderer.getArrayBufferAsync(particleBuffer.value));let bad=0,maxSpeed=0,minY=1,maxY=0,penetration=0;for(let i=0;i<initial.length;i++){const k=i*20,x=raw[k],y=raw[k+1],z=raw[k+2];for(let j=0;j<20;j++)if(!Number.isFinite(raw[k+j]))bad++;minY=Math.min(minY,y);maxY=Math.max(maxY,y);maxSpeed=Math.max(maxSpeed,Math.hypot(raw[k+4],raw[k+5],raw[k+6])*CELL);const bx=Math.max(0,Math.min(63,Math.floor(x*64))),bz=Math.max(0,Math.min(31,Math.floor(z*32)));penetration=Math.max(penetration,(bed[4*(bx*32+bz)]-y)*12);}
 const columns=new Map();for(let i=0;i<initial.length;i++){const k=i*20,key=Math.floor(raw[k]*24/SPACING)+','+Math.floor(raw[k+2]*12.13/SPACING);if(!columns.has(key))columns.set(key,new Set());columns.get(key).add(Math.floor(raw[k+1]*12/SPACING));}let separatedColumns=0,maxAirGap=0;for(const ys of columns.values()){const y=[...ys].sort((a,b)=>a-b);for(let j=1;j<y.length;j++){const gap=(y[j]-y[j-1]-1)*SPACING;if(gap>=3*SPACING){separatedColumns++;maxAirGap=Math.max(maxAirGap,gap);break;}}}
 const cells=new Float32Array(await renderer.getArrayBufferAsync(cellBufferFloat.value));let gridMass=0,maxCellMass=0,negativeCells=0,interiorCount=0,densitySquared=0,densityMax=0;
 for(let i=0;i<cells.length;i+=4){gridMass+=cells[i+3];maxCellMass=Math.max(maxCellMass,cells[i+3]);if(cells[i+3]<0)negativeCells++;}
 for(let x=2;x<62;x++)for(let y=2;y<30;y++)for(let z=2;z<30;z++){const at=(a,b,c)=>cells[4*(a*1024+b*32+c)+3]/REST_DENSITY;let interior=true;for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++)if(at(x+dx,y+dy,z+dz)<.7)interior=false;if(interior){const error=at(x,y,z)-1;densitySquared+=error*error;densityMax=Math.max(densityMax,Math.abs(error));interiorCount++;}}
 let particleDensitySquared=0,particleInteriorCount=0,particleDensityMax=0;
 for(let i=0;i<initial.length;i++){const k=i*20,g=[raw[k]*64,raw[k+1]*32,raw[k+2]*32],base=g.map(v=>Math.floor(v)-1),weights=g.map(v=>{const f=v-Math.floor(v)-.5;return [.5*(.5-f)**2,.75-f*f,.5*(.5+f)**2];});let rho=0,interior=true;
 for(let x=0;x<3;x++)for(let y=0;y<3;y++)for(let z=0;z<3;z++){const mass=cells[4*((base[0]+x)*1024+(base[1]+y)*32+base[2]+z)+3];rho+=weights[0][x]*weights[1][y]*weights[2][z]*mass;if(mass<REST_DENSITY*.7)interior=false;}
 if(interior){const err=rho/REST_DENSITY-1;particleDensitySquared+=err*err;particleDensityMax=Math.max(particleDensityMax,Math.abs(err));particleInteriorCount++;}}
 // A density-field overhang requires thick liquid above and below a real air
 // gap. Sparse particle columns alone cannot certify one.
 let densityOverhangColumns=0;
 for(let x=4;x<34;x++)for(let z=4;z<28;z++){if(bed[4*(x*32+z)]*12>1.6)continue;const runs=[];let start=-1;for(let y=2;y<=30;y++){const wet=y<30&&cells[4*(x*1024+y*32+z)+3]>REST_DENSITY*.38;if(wet&&start<0)start=y;if(!wet&&start>=0){runs.push([start,y]);start=-1;}}for(let j=1;j<runs.length;j++){const a=runs[j-1],b=runs[j];if(a[1]-a[0]>=2&&b[1]-b[0]>=2&&b[0]-a[1]>=2){densityOverhangColumns++;break;}}}
  const digest=await crypto.subtle.digest('SHA-256',raw);return {threeRevision:THREE.REVISION,solver:'3D MLS-MPM',ticks,time:ticks*DT,particleCount:initial.length,particleMass:1,gridMass,relativeGridMassError:(gridMass-initial.length)/initial.length,maxCellMass,negativeCells,interiorCount,interiorGridDensityRms:Math.sqrt(densitySquared/Math.max(1,interiorCount)),interiorGridDensityMaxError:densityMax,particleInteriorCount,particleDensityRms:Math.sqrt(particleDensitySquared/Math.max(1,particleInteriorCount)),particleDensityMaxError:particleDensityMax,densityOverhangColumns,particleOccupancyGapColumns:separatedColumns,particleOccupancyMaxGap:maxAirGap,gapScope:"Sparse occupancy proxy, not a verified connected curling lip",nonfinite:bad,maxSpeed,minY:minY*12,maxY:maxY*12,maxPenetration:penetration,stateHash:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')};},
 get ticks(){return ticks;}};
}
