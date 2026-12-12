// The application icon is rendered by the scene itself. No source images.
#include "render.h"
#include <CoreGraphics/CoreGraphics.h>
#include <ImageIO/ImageIO.h>
#include <string>
int main(int argc,char** argv){
    if(argc!=2)return 1;
    Scene scene;
    scene.init();
    const int size=1024;
    std::vector<uint32_t> data(size*size);
    std::vector<V> history(size*size);
    Camera camera({-34,36,48},{-24.7f,50.7f,15},39);
    for(int j=0;j<8;++j)scene.render(camera,size,size,data.data(),2,j,nullptr,0,history.data());
    auto rgb=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    auto src=CGBitmapContextCreate(data.data(),size,size,8,size*4,rgb,uint32_t(kCGBitmapByteOrder32Little)|uint32_t(kCGImageAlphaNoneSkipFirst));
    auto image=CGBitmapContextCreateImage(src);
    for(int sz:{16,32,128,256,512})for(int scale:{1,2}){
        int n=sz*scale;
        auto dst=CGBitmapContextCreate(nullptr,n,n,8,n*4,rgb,kCGImageAlphaPremultipliedLast);
        CGContextScaleCTM(dst,n/1024.f,n/1024.f);
        CGRect rect=CGRectMake(96,96,832,832);
        auto path=CGPathCreateWithRoundedRect(rect,187,187,nullptr);
        CGContextSaveGState(dst);
        CGContextSetShadow(dst,CGSizeMake(0,-n*.013),n*.018);
        CGContextAddPath(dst,path);
        CGContextFillPath(dst);
        CGContextRestoreGState(dst);
        CGContextAddPath(dst,path);
        CGContextClip(dst);
        CGContextSetInterpolationQuality(dst,kCGInterpolationHigh);
        CGContextDrawImage(dst,rect,image);
        CGContextSetRGBStrokeColor(dst,1,.97,.91,.48);
        CGContextSetLineWidth(dst,5);
        CGContextAddPath(dst,path);
        CGContextStrokePath(dst);
        auto thumb=CGBitmapContextCreateImage(dst);
        std::string d=std::to_string(sz);
        auto filename=std::string(argv[1])+"/icon_"+d+"x"+d+(scale==1?"":"@2x")+".png";
        auto url=CFURLCreateFromFileSystemRepresentation(nullptr,reinterpret_cast<const UInt8*>(filename.data()),filename.size(),false);
        auto out=CGImageDestinationCreateWithURL(url,CFSTR("public.png"),1,nullptr);
        if(!out)return 2;
        CGImageDestinationAddImage(out,thumb,nullptr);
        if(!CGImageDestinationFinalize(out))return 3;
        CFRelease(out);CFRelease(url);CGImageRelease(thumb);CGPathRelease(path);CGContextRelease(dst);
    }
    CGImageRelease(image);CGContextRelease(src);CGColorSpaceRelease(rgb);
}
