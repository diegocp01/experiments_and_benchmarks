import {updateAddress} from './address.js';
import {local} from './files.js';
import {gallery,shelves,highlight} from './vistas.js';

// The controls sit outside the WebGL canvas. The thumbnails are offline
// renders so opening the picker never steals frames from the simulation.
export function selector(orbit,stage,params,seek){
 const get=id=>document.getElementById(id);
 const controls=get('controls'),panel=get('angles'),open=get('choose');
 const rows=get('frames'),filters=get('filters'),tour=get('tour');
 const status=get('current-view'),moment=get('moment');
 const cards=[],tabs=[];
 let filter=0,prior,pending;
 const titles=new Map(gallery.map(([id,name])=>[id,name]));
 const current=()=>cards.find(b=>b.dataset.view===orbit.selected);
 const visible=()=>cards.filter(b=>!b.hidden);
 function sync(){
  const id=orbit.selected;
  if(pending&&id!==pending)pending=null;
  if(pending&&!orbit.transitioning){
   pending=null;
   // Seeking draws a frame. Let the camera finish this frame first.
   queueMicrotask(()=>{if(orbit.selected===id)skip()});
  }
  if(prior===id)return;
  const touring=id==='tour';
  // Keep a shared URL in sync with the controls, keyboard and free orbit.
  // The initial wide shot drifts automatically. Only pin it if selected.
  if(prior!==undefined){
   updateAddress(args=>{
    args.delete('view');args.delete('tour');args.delete('action');
    if(touring)args.set('tour','');
    else if(id)args.set('view',id);
   });
  }
  prior=id;
  const cue=highlight(id);
  moment.hidden=!cue;
  if(cue){
   moment.querySelector('span').textContent=cue[0];
   moment.setAttribute('aria-label',cue[0]);
   moment.title=cue[0]+' · P';
  }
  tour.setAttribute('aria-pressed',touring);
  tour.title=touring?'Stop tour · C':'Cinematic tour · C';
  for(const b of cards)b.setAttribute('aria-pressed',b.dataset.view===id);
  status.textContent=titles.get(id)||(touring?'Cinematic tour':'Free camera');
 }
 function chooseShelf(i){
  filter=i;
  for(const [j,button] of tabs.entries())button.setAttribute('aria-pressed',i===j);
  for(const [j,b] of cards.entries())b.hidden=!!i&&gallery[j][2]!==i;
  rows.scrollTop=0;
 }
 function close(returnFocus=false){
  panel.hidden=true;
  open.setAttribute('aria-expanded','false');
  if(returnFocus)open.focus({preventScroll:true});
 }
 function toggle(keyboard=false){
  if(!panel.hidden){close(true);return}
  sync();
  const chosen=current();
  if(chosen?.hidden)chooseShelf(0);
  panel.hidden=false;open.setAttribute('aria-expanded','true');
  const view=chosen||visible()[0];
  if(keyboard)view.focus({preventScroll:true});
  if(view)view.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function change(id){
  close();
  if(id==='tour'&&orbit.director)orbit.hold();
  else orbit.aim(id,false,true);
  // Choosing the opening angle explicitly also stops its initial drift.
  if(id==='home'||prior===id)prior=null;
  sync();
  stage.focus({preventScroll:true});
 }
 for(const [id,title] of gallery){
  const b=document.createElement('button');
  b.dataset.view=id;
  const image=new Image(360,203);
  image.alt='';image.decoding='async';image.draggable=false;
  image.src=local('assets/view-'+id+'.jpg').href;
  const text=document.createElement('span');text.textContent=title;
  b.append(image,text);
  b.insertAdjacentHTML('beforeend','<svg class="check" viewBox="0 0 18 18" aria-hidden="true"><path stroke-width="1.8" d="m5 9 2.6 2.6L13.1 6"/></svg>');
  b.addEventListener('click',()=>change(id));
  cards.push(b);rows.append(b);
 }
 for(const [i,label] of shelves.entries()){
  const b=document.createElement('button');
  b.textContent=label;b.setAttribute('aria-controls','frames');
  b.addEventListener('click',()=>chooseShelf(i));
  tabs.push(b);filters.append(b);
 }
 chooseShelf(0);
 function skip(){
  const cue=highlight(orbit.selected);
  if(!cue)return;
  close();
  if(orbit.transitioning){
   pending=orbit.selected;
   status.textContent=cue[0]+' on arrival';
   stage.focus({preventScroll:true});
   return;
  }
  seek(cue[1]);
  updateAddress(args=>args.set('action','1'));
  status.textContent=cue[0];
  stage.focus({preventScroll:true});
 }
 moment.addEventListener('click',skip);
 open.addEventListener('click',e=>toggle(e.detail===0));
 tour.addEventListener('click',()=>change('tour'));
 get('dismiss').addEventListener('click',()=>close(true));
 function outside(e){
  if(!panel.hidden&&!panel.contains(e.target)&&!open.contains(e.target))close();
 }
 document.addEventListener('pointerdown',outside,true);
 document.addEventListener('focusin',outside);
 window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
  const handled=()=>{e.preventDefault();e.stopImmediatePropagation()};
  if(e.code==='KeyO'){handled();if(!e.repeat)toggle(true);return}
  if(e.code==='BracketLeft'||e.code==='BracketRight'){
   handled();if(e.repeat)return;
   const k=gallery.findIndex(v=>v[0]===orbit.selected),d=e.code==='BracketLeft'?-1:1;
   change(gallery[(Math.max(k,d===1?-1:0)+d+gallery.length)%gallery.length][0]);
   return;
  }
  if(e.code==='KeyP'&&panel.hidden&&!moment.hidden){handled();if(!e.repeat)skip();return}
  if(panel.hidden)return;
  if(e.key==='Escape'){handled();close(true);return}
  if(e.code==='KeyC'){handled();if(!e.repeat)change('tour');return}
  const focus=document.activeElement;
  const v=visible();
  const toRow=()=>v.includes(current())?current():v[0];
  if(e.key==='ArrowDown'&&(tabs.includes(focus)||focus===open||focus===get('dismiss'))){
   handled();toRow().focus();return;
  }
  const tab=tabs.indexOf(focus);
  if(tab>=0&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
   handled();
   const i=(tab+(e.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length;
   chooseShelf(i);tabs[i].focus();return;
  }
  const j=v.indexOf(focus);
  if(j>=0){
   const n=Number(getComputedStyle(panel).getPropertyValue('--cols'));
   const moves={ArrowUp:j-n,ArrowDown:j+n,ArrowLeft:j-1,ArrowRight:j+1,Home:0,End:v.length-1};
   if(Object.hasOwn(moves,e.key)){
    handled();
    const k=moves[e.key];
    if(k<0&&e.key==='ArrowUp')tabs[filter].focus();
    else v[Math.min(v.length-1,Math.max(k,0))].focus();
    return;
   }
  }
  // Keep the camera still while navigating with a keyboard. Let native
  // buttons, Tab and scrolling work; suppress only stage shortcuts.
  if(e.key!=='Tab')e.stopImmediatePropagation();
 },true);
 controls.hidden=params.has('clean');
 sync();
 return sync;
}
