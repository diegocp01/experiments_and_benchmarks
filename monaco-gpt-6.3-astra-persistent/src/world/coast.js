import {hairpin} from './hairpin.js'
import {casino} from './casino.js'
import {glazedDistrict} from './glazing.js'
import {rascasse} from './rascasse.js'
import {oldTown} from './rocher.js'
import {createGarages} from './garages.js'
import {pitAccess} from './access.js'
import {createPodium} from './podium.js'
import {trackPosts} from './posts.js'
import {galleries} from './quai.js'
import {yachtClub} from './club.js'
import {albertI} from './boulevard.js'
import {operations} from './operations.js'
import {garden} from './vegetation.js'
import {raceWeekend} from './festival.js'
import {root} from './mesh.js'
import {city} from './city.js'
import {ground} from './terrain.js'
import {sea} from './water.js'
import {createFleet} from '../fleet.js'

export function coast(scene,maps,apartment){
 const g=root(scene)
 const land=ground(g,maps),town=city(g,maps)
 const square=casino(g,maps,town)
 const monte=hairpin(g,maps,town)
 const cafe=rascasse(g,maps,town)
 const rock=oldTown(g,maps,town)
 const corner=albertI(g,maps,town,apartment)
 const fleet=createFleet(g,maps,apartment.party.cast),water=sea(scene,maps,fleet.occlusionMask)
 const club=yachtClub(g,maps,town),terraces=galleries(g,maps,town)
 const crew=trackPosts(g,apartment)
 const garages=createGarages(g,maps,town,crew.staff)
 const access=pitAccess(g,maps,town,crew.staff)
 const podium=createPodium(g,town,apartment,crew.staff)
 const festival=raceWeekend(g,town,maps.bank,apartment.party.cast),trees=garden(g,town)
 crew.staff.seal()
 const raceOps=operations(g,maps)
 const windows=glazedDistrict(g,maps)
 return {root:g,windows,club,water,land,town,festival,trees,fleet,raceOps,crew,podium,update(ctx){
   podium.update(ctx,ctx.ceremony??-1)
   monte.update(ctx);square.update(ctx);windows.update(ctx);cafe.update(ctx);rock.update(ctx);garages.update(ctx);access.update(ctx);crew.update(ctx);raceOps.update(ctx);terraces.update(ctx)
   water.update(ctx.time);town.update(ctx);festival.update(ctx);trees.update(ctx);corner.update(ctx);fleet.update(ctx)
 }}
}
