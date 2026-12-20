import * as T from 'three'
import {apronX,apronZ} from './terminal.js'
const terminal=path=>path.map(([x,z])=>[apronX(x),apronZ(z)])

// Service traffic stays on controlled apron loops. The centre of each lane
// is expressed in the same survey frame as the gate stands.
export const routes=[
  terminal([[444,900],[164,900],[142,883],[141,782],[160,748],[394,748],[411,755],[399,765],[168,765],[156,782],[157,872],[172,887],[438,889],[453,892]]),
  terminal([[517,803],[518,880],[545,927],[633,927],[658,901],[659,802],[667,784],[672,800],[671,903],[637,945],[531,942],[501,917],[500,804],[509,788]]),
  terminal([[711,786],[705,897],[723,917],[808,915],[875,858],[888,793],[871,747],[841,736],[820,729],[853,721],[892,744],[908,794],[894,875],[812,935],[709,931],[690,906],[692,791],[702,774]]),
  terminal([[782,559],[875,559],[902,581],[902,672],[876,693],[779,696],[759,693],[755,705],[876,710],[922,680],[920,572],[884,543],[767,540],[759,550]]),
  terminal([[463,379],[463,145],[488,100],[530,79],[579,87],[621,138],[623,381],[638,398],[642,147],[584,66],[522,57],[472,86],[445,145],[445,389],[455,403]]),
  [[372,-1991],[306,-2031],[300,-2179],[314,-2287],[443,-2312],[557,-2301],[602,-2268],[593,-2114],[620,-2002],[605,-1985],[388,-1981]],
  [[221,-2712],[500,-2719],[519,-2692],[519,-2544],[513,-2511],[238,-2511],[218,-2540]]
]

// Arc-length samples keep each cart a fixed distance behind its tow tractor.
export function loop(points,closed=true){
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),closed,'centripetal',.5)
  curve.arcLengthDivisions=points.length*40
  const length=curve.getLength(),n=Math.ceil(length/2.3)
  const path=curve.getSpacedPoints(n).map(p=>[p.x,p.z])
  const at=(distance,out)=>{
    if(closed)distance=(distance%length+length)%length
    const k=Math.max(0,Math.min(n-.000001,distance*n/length))
    const i=Math.floor(k),d=k-i,a=path[i],b=path[i+1]
    out.x=a[0]+(b[0]-a[0])*d;out.z=a[1]+(b[1]-a[1])*d
    out.yaw=Math.atan2(b[0]-a[0],b[1]-a[1])
    return out
  }
  return {length,path,at}
}
