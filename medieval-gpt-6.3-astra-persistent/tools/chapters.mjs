// The player timeline cuts on the first output frame at or after the cue.
// Use the same frame index for the keyframe and the chapter. A few cues
// lie half a frame from a 24 fps boundary.
const chapterNames=new Map([
 ['At the gate','Gate knight'],
 ['The order','The war map'],
 ['The lower fire','The castle kitchens'],
 ['The casting arm','The catapult'],
 ['The outrider','On horseback'],
 ['From the field','Mortar battery'],
 ['Under the moat','Escape passage'],
 ['When stone gives way','The breach']
]);
export function chapters(cuts,frames,fps){
 if(!cuts.length||cuts[0][0]!==0||!Number.isInteger(fps)||fps<1)
  throw Error('A chapter list must start at frame zero and use a positive frame rate');
 return cuts.map(([start,shot],i)=>{
  const end=cuts[i+1]?.[0]??frames;
  if(!Number.isInteger(start)||!Number.isInteger(end)||end<=start||end>frames||!shot||/[\r\n]/.test(shot))
   throw Error('Invalid chapter at frame '+start);
  return {title:chapterNames.get(shot)??shot,start,end};
 });
}
export function metadata(list,fps){
 const escape=text=>text.replace(/[\\;=#]/g,'\\$&');
 return ';FFMETADATA1\n'+list.map(({title,start,end})=>
   '[CHAPTER]\nTIMEBASE=1/'+fps+'\nSTART='+start+'\nEND='+end+'\ntitle='+escape(title)+'\n'
 ).join('');
}
