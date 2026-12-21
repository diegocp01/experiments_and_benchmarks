// Arithmetic for recorded driving inputs. Two browsers' native transcendental
// functions can differ in their last bit. A long queue of resting contacts
// amplifies that to a different lane choice after a minute. Keep ECMAScript
// double arithmetic in the feedback paths. See tools/scalars.py for the fits.
// Only for the finite, bounded ranges used by the simulation.
const {abs,round,PI,sqrt}=Math
const half=PI*.5,quarter=PI*.25
export function sin(v){
 const k=round(v/PI),x=(v-k*3.141592651605606)-k*1.984187159361081e-9,u=x*x
 const w=1+u*(-.16666666666666666+u*(.008333333333333186+u*(-.00019841269841208676+
 u*(2.7557319211229606e-6+u*(-2.505210689056952e-8+u*(1.605894087848656e-10+
 u*(-7.643026557971632e-13+u*2.7215749422983443e-15)))))))
 return (k&1?-x:x)*w
}
export function cos(v){
 const k=round(v/PI),x=(v-k*3.141592651605606)-k*1.984187159361081e-9,u=x*x
 const w=1+u*(-.4999999999999997+u*(.04166666666666388+u*(-.001388888888877299+
 u*(2.4801587277414926e-5+u*(-2.755731639102575e-7+u*(2.0876561839933163e-9+
 u*(-1.1462901901757276e-11+u*4.608977003001797e-14)))))))
 return k&1?-w:w
}
export const tan=x=>sin(x)/cos(x)
function arc(v){
 const shifted=v>.41421356237309503,x=shifted?(v-1)/(v+1):v,u=x*x
 return (shifted?quarter:0)+x*(1+u*(-.3333333333333312+u*(.1999999999994089+
 u*(-.14285714279250133+u*(.11111110744914111+u*(-.0909089680890366+
 u*(.07692045328021849+u*(-.06662951780510122+u*(.058468780534025086+
 u*(-.05035101343899079+u*(.03796522883704306-u*.017805365491053)))))))))))
}
export function atan(v){
 const x=abs(v),a=x>1?half-arc(1/x):arc(x)
 return v<0?-a:a
}
export function atan2(y,x){
 const a=abs(y),b=abs(x)
 if(!a&&!b)return 0
 const theta=a>b?half-arc(b/a):arc(a/b)
 const w=x<0?PI-theta:theta
 return y<0?-w:w
}
export function asin(x){return atan2(x,sqrt((1-x)*(1+x)))}
const binary=new Float64Array(1024)
for(let n=0;n<binary.length;n++)binary[n]=2**(-n)
export function exp(v){
 // All uses here are decay rates, gaussian tails or passive damping.
 if(v< -708.39)return 0
 const n=round(-v*1.4426950408889634),x=(v+n*.6931471803691238)+n*1.9082149292705877e-10
 return binary[n]*(1+x*(1+x*(.5000000000000019+x*(.1666666666666668+
 x*(.04166666666648633+x*(.008333333333319464+x*(.0013888888952784725+
 x*(.00019841269890408497+x*(2.480148497989361e-5+x*(2.7557240532217283e-6+
 x*(2.763282532538488e-7+x*2.5110180394444085e-8)))))))))))
}
export const hypot=(x,y,z=0)=>sqrt(x*x+y*y+z*z)
