import * as T from 'three';
import {finish} from './operations/finish.js';
import {helicopter} from './operations/aircraft.js';
import {gulls} from './operations/gulls.js';
import {service} from './operations/service.js';

export function operations(scene,maps){
  const root=new T.Group();
  root.name='Monaco • race operations';scene.add(root);
  const clock={value:0};
  const material=finish(maps,clock);
  const aircraft=[0,1].map(i=>helicopter(root,material,i));
  const birds=gulls(root,clock);
  const ground=service(root,finish(maps,clock));
  function update({time=0,sim,camera,quality=1}){
    clock.value=time;
    for(const craft of aircraft)craft.update(time,sim);
    birds.update(camera,time);
    ground.update(camera,time,quality);
  }
  return {root,aircraft,birds,ground,update};
}
