// Local files may replace the fragment, but some browsers reject any
// change to the query string. Keep normal URLs linkable on the server.
const onDisk=location.protocol==='file:';
export function parameters(){
 return new URLSearchParams(onDisk?location.hash.slice(1):location.search);
}
export function updateAddress(fn){
 const args=parameters();
 fn(args);
 const here=new URL(location.href);
 if(onDisk)here.hash=args.toString();
 else here.search=args.toString();
 if(here.href!==location.href)history.replaceState(history.state,'',here);
}
