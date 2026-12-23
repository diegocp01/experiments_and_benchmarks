// Turned cup, foot and lid profiles in metres. The ribbon loops and laurel
// are swept geometry, so their reflected highlights track the live camera.
import * as T from 'three'
import {batch,clearKit,tau} from '../terrace/kit.js'
import {L,sample} from '../track.js'
import {std,drawTex} from '../world/mesh.js'
const {PI,sin,cos}=Math
const metals=[0xffc467,0xdde9f7,0xe99a6b]
function inscription(i){
 return drawTex(768,160,(c,w,h)=>{
   c.fillStyle='#16202c';c.fillRect(0,0,w,h)
   c.strokeStyle='#e7b875';c.lineWidth=6;c.strokeRect(9,9,w-18,h-18)
   c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff6d7'
   c.font='bold 57px Georgia';c.fillText('G R A N D    P R I X',w*.5,55,689)
   c.font='bold 43px Georgia';c.fillText('D E   M O N A C O     •     '+['I','II','III'][i],w*.5,115,679)
 },false)
}
function routeRing(vessel,c){
 // Map the actual circuit into the enamel medallion.
 const samples=Array.from({length:128},(_,i)=>{
    const p=sample(i*L/128)
    return [(p.x-374)*.000062,(-146-p.z)*.000062]
 })
 const points=samples.map(([x,y])=>[x,y+.379,.1216])
 vessel.tube('alloy',c,points,.00278,147,5,true)
}
function award(i,materials){
 const c=metals[i],edge=0xffe8b9,stone=0x182029
 const body=batch('Grand Prix · Coupe '+(i+1),{...materials,tablet:std({map:inscription(i),metalness:.211,roughness:.317})})
 // The palm supports an 18 cm onyx foot. Flat under the ball of the
 // thumb, rounded onto a short stem above the fingertips.
 body.lathe('enamel',stone,0,0,0,[[0,0],[.068,0],[.077,.003],[.081,.011],[.081,.022],[.079,.026],[.084,.029],[.084,.066],[.08,.072],[.078,.081],[.052,.084],[0,.084]],40)
 body.lathe('alloy',c,0,0,0,[[.081,.021],[.087,.024],[.084,.029],[.084,.03]],40)
 body.lathe('alloy',c,0,0,0,[[.083,.066],[.086,.069],[.086,.072],[.081,.078],[.059,.083],[.067,.087],[.067,.091],[.045,.096],[0,.097]],40)
 body.torus('alloy',edge,0,.078,0,.079,.0022,undefined,36)
 const plaque=new T.CylinderGeometry(.08491,.08491,.036,20,1,true,-1.066,2.132)
 body.add(plaque,'tablet',0xffffff,0,.048,0)
 body.lathe('alloy',c,0,0,0,[[.052,.093],[.061,.096],[.059,.104],[.045,.109],[.028,.138],[.026,.146],[.029,.166],[.037,.181],[.035,.186],[.033,.203],[.042,.21],[.047,.213],[.053,.22],[.044,.229],[.045,.248],[.062,.263],[.08,.283],[.096,.31],[.104,.334],[.111,.373],[.113,.417],[.111,.44],[.114,.466],[.121,.479],[.125,.486],[.125,.497],[.117,.496],[.106,.474],[.104,.448],[.105,.41],[.101,.368],[.089,.336],[.076,.306],[.039,.268],[.001,.256]],60)
 for(let [y,r,t] of [[.11,.048,.0031],[.148,.027,.0052],[.179,.035,.0029],[.20,.039,.0031],[.224,.05,.005],[.234,.045,.0022],[.244,.046,.0033],[.417,.112,.0026],[.465,.114,.0044],[.495,.124,.0039]])body.torus('alloy',edge,0,y,0,r,t,undefined,44,7)
 // Raised reeds spiral out from the neck, ending in 22 chased beads.
 for(let k=0;k<22;k++){
   const a=tau*k/22
   const points=[[.043,.226,0],[.046,.247,.041],[.066,.264,.126],[.084,.285,.149],[.096,.308,.185],[.106,.338,.216]].map(([d,y,f])=>[d*sin(a+f),y,d*cos(a+f)])
   body.tube('alloy',k%2?c:edge,points,.00328,10,5)
   body.ball('alloy',c,...points.at(-1),.00565,.01121,.0051,[.142,a+.216,-.287],6)
 }
 for(let d of [-1,1]){
   const bowed=[[.09,.324],[.12,.342],[.134,.376],[.154,.41],[.18,.448],[.178,.477],[.157,.496],[.14,.492],[.123,.477],[.109,.445]]
   for(let z of [-.0078,.0078])body.tube('alloy',z>0?c:edge,bowed.map(([x,y])=>[d*x,y,z]),.00902,30,7)
   body.tube('alloy',c,[[d*.113,.433,0],[d*.133,.447,0],[d*.141,.463,0],[d*.153,.47,0],[d*.162,.46,0],[d*.157,.45,0]],.0049,22,6)
   for(let [x,y] of [[.116,.351],[.18,.461],[.122,.472]])body.ball('alloy',c,d*x,y,0,.0111,.014,.017,undefined,8)
   // A matched pair of laurel branches frames the circuit seal.
   const curve=[]
   for(let k=0;k<11;k++){
     const t=k/10,a=t*1.85+.012
     const x=d*.047*sin(a),y=.354+.049*(1-cos(a)),z=.124
     curve.push([x,y,z])
     if(k>0&&k<10)for(let f of [-1,1]){
       const x0=x+d*.005*sin(a)*f,y0=y-.005*cos(a)*f
       body.ball('alloy',edge,x0,y0,z,.0033,.0091,.0022,[.102,0,d*(a-PI*.5-.572*f)],6)
     }
   }
   body.tube('alloy',edge,curve,.0016,17,4)
 }
 body.cyl('enamel',0x152539,0,.379,.11,.047,.018,.047,[PI*.5,0,0],40)
 body.torus('alloy',edge,0,.379,.119,.047,.0033,[0,0,0],38,6)
 routeRing(body,c)
 // A narrow band of fluted silver under the lip.
 for(let k=0;k<47;k++){
   const a=k*tau/47
   body.ball('alloy',k%2?edge:c,.1114*sin(a),.441,.1114*cos(a),.0049,.0162,.0049,[0,a,-.241,'YXZ'],6)
 }
 const obj=body.finish()
 obj.scale.setScalar([1,.912,.842][i])
 return obj
}
export function awards(){
 const materials={
  alloy:std({side:T.DoubleSide,metalness:.933,roughness:.179,envMapIntensity:2.36}),
  enamel:std({metalness:.369,roughness:.134,envMapIntensity:1.092})
 }
 // The global sky probe omits the close press lamps and cream fascia.
 // Reflect both banks as broad warm strip lights in the chased metal.
 materials.alloy.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 reflected=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
     vec3 stageRay=vec3(abs(reflected.z),reflected.y,reflected.x);
     float softbox=pow(max(0.,dot(stageRay,normalize(vec3(.81,.14,-.58)))),33.);
     float trim=pow(max(0.,1.-abs(reflected.y+.22)),12.);
     outgoingLight+=vColor.rgb*vec3(1.,.958,.866)*(.139+1.98*softbox+.546*trim);
     #include <opaque_fragment>
   `)
 }
 return i=>{
   const vessel=award(i,materials)
   clearKit()
   return vessel
 }
}
