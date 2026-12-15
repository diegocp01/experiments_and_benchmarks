#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#include <chrono>
#include <fstream>
#include <sstream>
#include <map>
#include "camera.h"
using namespace std::chrono;
using Buffer=id<MTLBuffer>;
using Texture=id<MTLTexture>;
using Pipeline=id<MTLRenderPipelineState>;
using Kernel=id<MTLComputePipelineState>;
using State=id<MTLDepthStencilState>;
using Encoder=id<MTLRenderCommandEncoder>;
using Cmd=id<MTLCommandBuffer>;
constexpr auto hdrFormat=MTLPixelFormatRGBA16Float;
constexpr auto zFormat=MTLPixelFormatDepth32Float;
struct Chunk{int start,count;V center;float radius;};
struct Model{
 Buffer vb=nil,lb=nil,ib=nil;int nv=0,nl=0,ni=0;
 std::vector<Chunk> chunks;
};
struct Renderer{
 int W,H,S;
 id<MTLDevice> gpu;
 id<MTLCommandQueue> queue;
 id<MTLLibrary> library;
 Texture hdr,depth,sm,wide,shadow,regional,probe,probeDepth,dummy;
 Buffer pixels,identity;
 Pipeline geo,shadowPass,sky,light,glass;
 Kernel down,finish;
 State nearer,further,readOnly;
 Model hill,sign,city,road,walk,obs,actors,pane,sets[7];
 void check(id handle,NSError* e){if(!handle){NSLog(@"%@",e);exit(1);}}
 Buffer buffer(const void* v,size_t bytes){
  return bytes?[gpu newBufferWithBytes:v length:bytes options:MTLResourceStorageModeShared]:nil;
 }
 Texture texture(int w,int h,MTLPixelFormat fmt,bool compute=false){
  auto desc=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:fmt width:w height:h mipmapped:NO];
  desc.storageMode=MTLStorageModePrivate;
  desc.usage=MTLTextureUsageShaderRead|(compute?MTLTextureUsageShaderWrite:MTLTextureUsageRenderTarget);
  return [gpu newTextureWithDescriptor:desc];
 }
 Kernel kernel(NSString* name){
  NSError* e=nil;
  auto k=[gpu newComputePipelineStateWithFunction:[library newFunctionWithName:name] error:&e];check(k,e);return k;
 }
 State state(MTLCompareFunction f,bool write){
  auto d=[MTLDepthStencilDescriptor new];d.depthCompareFunction=f;d.depthWriteEnabled=write;return [gpu newDepthStencilStateWithDescriptor:d];
 }
 Pipeline pipeline(NSString* vs,NSString* fs,int plus=0){
  auto d=[MTLRenderPipelineDescriptor new];d.vertexFunction=[library newFunctionWithName:vs];
  if(fs){
   d.fragmentFunction=[library newFunctionWithName:fs];auto a=d.colorAttachments[0];a.pixelFormat=hdrFormat;
   if(plus){a.blendingEnabled=YES;a.sourceRGBBlendFactor=plus==2?MTLBlendFactorSourceAlpha:MTLBlendFactorOne;
    a.destinationRGBBlendFactor=plus==2?MTLBlendFactorOneMinusSourceAlpha:MTLBlendFactorOne;}
  }
  d.depthAttachmentPixelFormat=zFormat;NSError* e=nil;auto p=[gpu newRenderPipelineStateWithDescriptor:d error:&e];check(p,e);return p;
 }
 Renderer(int w,int h):W(w),H(h),S(W>=1920?4096:2048){
  gpu=MTLCreateSystemDefaultDevice();if(!gpu){fprintf(stderr,"Metal GPU access required. Run from Terminal on an Apple Silicon Mac.\n");exit(2);}
  queue=[gpu newCommandQueue];NSError* e=nil;
  auto code=[NSString stringWithContentsOfFile:@"light.metal" encoding:NSUTF8StringEncoding error:&e];check(code,e);
  library=[gpu newLibraryWithSource:code options:nil error:&e];check(library,e);
  geo=pipeline(@"geometry",@"surfaceFS");shadowPass=pipeline(@"geometry",nil);sky=pipeline(@"skyVS",@"skyFS");light=pipeline(@"lightVS",@"lightFS",true);glass=pipeline(@"geometry",@"glassFS",2);
  nearer=state(MTLCompareFunctionGreater,true);further=state(MTLCompareFunctionLess,true);readOnly=state(MTLCompareFunctionGreaterEqual,false);
  down=kernel(@"down");finish=kernel(@"finish");
  hdr=texture(W,H,hdrFormat);depth=texture(W,H,zFormat);sm=texture(W/4,H/4,hdrFormat,true);
  wide=texture(W/16,H/16,hdrFormat,true);shadow=texture(S,S,zFormat);
  regional=texture(S,S,zFormat);
  auto cube=[MTLTextureDescriptor textureCubeDescriptorWithPixelFormat:hdrFormat size:256 mipmapped:NO];
  cube.storageMode=MTLStorageModePrivate;cube.usage=MTLTextureUsageShaderRead|MTLTextureUsageRenderTarget;
  probe=[gpu newTextureWithDescriptor:cube];dummy=[gpu newTextureWithDescriptor:cube];
  probeDepth=texture(256,256,zFormat);
  pixels=[gpu newBufferWithLength:W*H*4 options:MTLResourceStorageModeShared];
  Instance unit={{},0xffffff,{1,1,1},0};identity=buffer(&unit,sizeof(unit));
 }
 // Static chunks have bounding spheres, allowing camera and light frusta to
 // share the same geometry while issuing only the draws that can be seen.
 void build(Model& b,Mesh& m,int group=0){
  b.nv=(int)m.v.size();b.nl=(int)m.lights.size();b.vb=buffer(m.v.data(),b.nv*sizeof(Vertex));b.lb=buffer(m.lights.data(),b.nl*sizeof(Lamp));
  if(group)for(int i=0;i<b.nv;i+=group){
   V mn(1e7,1e7,1e7),mx=-mn;
   int last=std::min(i+group,b.nv);
   for(int j=i;j<last;j++){V p=m.v[j].p;mn={fminf(mn.x,p.x),fminf(mn.y,p.y),fminf(mn.z,p.z)};mx={fmaxf(mx.x,p.x),fmaxf(mx.y,p.y),fmaxf(mx.z,p.z)};}
   b.chunks.push_back({i,last-i,(mn+mx)*.5f,len(mx-mn)*.5f+1});
  }
  m=Mesh();
 }
 void prepare(){
  Mesh m;landscape(m);build(hill,m,6144);
  fprintf(stderr,"Terrain %d triangles\n",hill.nv/3);
  mountlee::build(m);build(sign,m);
  roadStatic(m);build(road,m);hikeStatic(m);build(walk,m);griffithStatic(m);build(obs,m);
  Stand s[7];vegetation(s);suburbia(m,s[6],s[5]);build(city,m);
  fprintf(stderr,"Basin %d light sources\n",city.nl);
  for(int i=0;i<7;i++){
   auto& b=sets[i];build(b,s[i].model);
   auto& trees=s[i].trees;
   struct Group{V p;float r;std::vector<Instance> things;};
   std::map<std::pair<int,int>, Group> zones;float size=i==6?680:i==5?350:i==0?56:26;
   for(auto q:trees){
    int x=floor(q.p.x/size),z=floor(q.p.z/size);auto& g=zones[{x,z}];
    if(!g.things.size())g.p=q.p;
    g.r=std::max(g.r,len(q.p-g.p)+len(q.scale)*1.45f);g.things.push_back(q);
   }
   trees.clear();
   for(auto& x:zones){
    auto& g=x.second;b.chunks.push_back({int(trees.size()),int(g.things.size()),g.p,g.r});
    trees.insert(trees.end(),g.things.begin(),g.things.end());
   }
   b.ni=trees.size();b.ib=buffer(trees.data(),trees.size()*sizeof(Instance));
   fprintf(stderr,"Set %d, %d objects, %d faces each\n",i,b.ni,b.nv/3);
  }
 }
 void draw(Encoder e,const Model& b,const Frame& f,bool sh,float limit=1e6){
  if(b.nv==0)return;
  uint32_t mode=(sh?2:0)+(b.ni?1:0)+((&b==&actors && shot(f.solar.w)==3)?4:0);
  [e setVertexBytes:&mode length:4 atIndex:3];[e setVertexBuffer:b.vb offset:0 atIndex:1];[e setVertexBuffer:b.ni?b.ib:identity offset:0 atIndex:2];
  if(b.chunks.empty()){
   [e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:b.nv];return;
  }
  for(auto& c:b.chunks){
   V p=c.center-f.eye.xyz();float r=c.radius;
   if(len(p)>limit+r)continue;
   if(sh){
    V d=c.center-f.focus.xyz();float w=f.focus.w+r;
    if(abs(dot(f.sx.xyz(),d))>w||abs(dot(f.sy.xyz(),d))>w||abs(dot(f.solar.xyz(),d))>w*3)continue;
   }else{
    float z=dot(p,f.fwd.xyz());
    if(z< -r||abs(dot(p,f.right.xyz()))>f.fwd.w*f.right.w*z+r*1.36f||abs(dot(p,f.up.xyz()))>f.fwd.w*z+r*1.2f)continue;
   }
   if(b.ni)[e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:b.nv instanceCount:c.count baseInstance:c.start];
   else [e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:c.start vertexCount:c.count];
  }
 }
 void lights(Encoder e,const Model& b){
  if(!b.nl)return;[e setVertexBuffer:b.lb offset:0 atIndex:1];[e drawPrimitives:MTLPrimitiveTypePoint vertexStart:0 vertexCount:b.nl];
 }
 void pass(Cmd cb,Frame& f,bool sh,int face=-1,bool far=false){
  bool bounce=face>=0;
  auto d=[MTLRenderPassDescriptor renderPassDescriptor];
  d.depthAttachment.texture=sh?(far?regional:shadow):(bounce?probeDepth:depth);d.depthAttachment.clearDepth=sh?1:0;
  d.depthAttachment.loadAction=MTLLoadActionClear;d.depthAttachment.storeAction=MTLStoreActionStore;
  if(!sh){
   auto a=d.colorAttachments[0];a.texture=bounce?probe:hdr;if(bounce)a.slice=face;a.loadAction=MTLLoadActionDontCare;a.storeAction=MTLStoreActionStore;
  }
  auto e=[cb renderCommandEncoderWithDescriptor:d];[e setVertexBytes:&f length:sizeof(f) atIndex:0];
  if(!sh){
   [e setFragmentBytes:&f length:sizeof(f) atIndex:0];[e setRenderPipelineState:sky];[e setDepthStencilState:readOnly];
   [e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];[e setFragmentTexture:shadow atIndex:0];[e setFragmentTexture:regional atIndex:1];[e setFragmentTexture:bounce?dummy:probe atIndex:2];
  }
  [e setDepthStencilState:sh?further:nearer];[e setRenderPipelineState:sh?shadowPass:geo];
  int k=shot(f.solar.w);
  if(k==0||k==1||k==2||k==6)draw(e,sign,f,sh);
  if((k==3||k==4)&&!bounce)draw(e,actors,f,sh);
  if(k==4)draw(e,walk,f,sh);
  if(k==5||(!sh&&k>=2&&k!=4))draw(e,obs,f,sh);
  if(k==3||(!sh&&k>=2))draw(e,road,f,sh);
  draw(e,hill,f,sh,bounce?700:1e6);
  float limits[]={355,183,137,211,340,5650,23300};
  for(int i=0;i<7;i++){
   if((sh&&i==6)||(k<2&&i==6)||(far&&i<4)||(bounce&&i!=4))continue;
   draw(e,sets[i],f,sh,limits[i]);
  }
  if(!sh&&!bounce&&k>=2)draw(e,city,f,sh);
  if(!sh&&!bounce&&k==3){
   [e setDepthStencilState:readOnly];[e setRenderPipelineState:glass];draw(e,pane,f,false);
  }
  if(!sh&&f.solar.w>40){
   [e setDepthStencilState:readOnly];[e setRenderPipelineState:light];
   lights(e,city);lights(e,obs);lights(e,road);lights(e,sign);
  }
  [e endEncoding];
 }
 // Sample the incident radiance at the moving car with six additional views.
 // Exclude the car itself. The faces use Metal's native cube-map orientation.
 void capture(Cmd cb,Frame f){
  V X(1,0,0),Y(0,1,0),Z(0,0,1);
  V D[]={X,-X,Y,-Y,Z,-Z},R[]={-Z,Z,X,X,X,-X},U[]={Y,Y,-Z,Z,Y,Y};
  f.eye=F4(mulholland::track(mulholland::carX(f.solar.w),1.89f,1.08f));
  f.optics.x=f.optics.y=1.f/256;f.sy.w=2.f;
  for(int i=0;i<6;i++){
   f.fwd=F4(D[i],1);f.right=F4(R[i],1);f.up=F4(U[i]);pass(cb,f,false,i);
  }
 }
 void sample(float t,int j,int samples){
  Frame f=frameAt(t,W,H);int k=shot(t);Mesh anim;
  if(samples>1){
   const float offset[]={.125f,-.375f,.375f,-.125f};
   f.eye.w=2*offset[j%4]/W;f.up.w=2*offset[(j+1)%4]/H;
   f.optics.z=.69f/samples;f.optics.w=j;
  }
  if(k==3){
    roadMotion(anim,t);
    Mesh window;
    auto split=std::stable_partition(anim.v.begin(),anim.v.end(),[](const Vertex& v){return (v.c>>24)!=20;});
    window.v.assign(split,anim.v.end());anim.v.erase(split,anim.v.end());
    build(pane,window);
  }
  if(k==4)hikeMotion(anim,t);
  if(k==3||k==4)build(actors,anim);
  auto cb=[queue commandBuffer];
  if(t<44 && (j==0||k==3||k==4))pass(cb,f,true);
  if(t<44 && j==0){
    Frame distant=f;distant.focus=F4({300,245,850},3220);
    pass(cb,distant,true,-1,true);
  }
  if(k==3&&j==0)capture(cb,f);
  pass(cb,f,false);
  auto e=[cb computeCommandEncoder];
  auto dispatch=[&](int w,int h){[e dispatchThreads:MTLSizeMake(w,h,1) threadsPerThreadgroup:MTLSizeMake(16,16,1)];};
  [e setComputePipelineState:down];
  [e setTexture:hdr atIndex:0];[e setTexture:sm atIndex:1];dispatch(W/4,H/4);
  [e setTexture:sm atIndex:0];[e setTexture:wide atIndex:1];dispatch(W/16,H/16);
  [e setComputePipelineState:finish];[e setBytes:&f length:sizeof(f) atIndex:0];[e setBuffer:pixels offset:0 atIndex:1];
  [e setTexture:hdr atIndex:0];[e setTexture:depth atIndex:1];[e setTexture:sm atIndex:2];[e setTexture:wide atIndex:3];dispatch(W,H);
  [e endEncoding];[cb commit];[cb waitUntilCompleted];
  if(cb.status==MTLCommandBufferStatusError){NSLog(@"%@",cb.error);exit(3);}
 }
};
int main(int argc,char**argv){
 @autoreleasepool{
  if(argc<4){fprintf(stderr,"render WIDTH FIRST COUNT [STEP] or render WIDTH still TIMES...\n");return 1;}
  int w=atoi(argv[1]),h=w*9/16;
  Renderer r(w,h);if(getenv("CHECK_SHADER"))return 0;
  auto start=steady_clock::now();
  r.prepare();bool still=!strcmp(argv[2],"still");
  int count=still?argc-3:atoi(argv[3]);
  int samples=getenv("SAMPLES")?std::max(1,atoi(getenv("SAMPLES"))):1;
  for(int n=0;n<count;n++)@autoreleasepool{
   float t=still?atof(argv[n+3]):(atoi(argv[2])+n*(argc>4?atoi(argv[4]):1)+.5f)/24.f;
   auto begin=steady_clock::now();
   for(int s=0;s<samples;s++)@autoreleasepool{
    float tm=t+((s+.5f)/samples-.5f)*(shot(t)==1?.25f:.44f)/24;
    if(shot(tm)!=shot(t)||tm<0)tm=t;
    r.sample(tm,s,samples);
   }
   if(still){
    std::string path=std::string("previews/")+argv[n+3]+".ppm";
    auto fp=fopen(path.c_str(),"wb");fprintf(fp,"P6\n%d %d\n255\n",w,h);
    auto p=(unsigned char*)r.pixels.contents;std::vector<unsigned char> rgb(w*h*3);
    for(int i=0;i<w*h;i++)memcpy(&rgb[i*3],p+i*4,3);
    fwrite(rgb.data(),3,w*h,fp);fclose(fp);
   }else if(fwrite(r.pixels.contents,4,w*h,stdout)!=w*h)return 4;
   if(still||n%24==0||n+1==count){
    auto now=steady_clock::now();fprintf(stderr,"Frame %d/%d  t=%.3f   %.3f s/frame   elapsed %.1fs\n",n+1,count,t,duration<double>(now-begin).count(),duration<double>(now-start).count());
   }
  }
 }
 return 0;
}
