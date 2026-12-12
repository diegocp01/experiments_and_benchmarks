#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#include "controls.h"
#include "resolution.h"
#include <thread>
#include <mutex>
#include <condition_variable>
#include <memory>

// AppKit owns input and presentation. All scene pixels come from Scene::render.
struct ViewState{
    std::mutex lock;
    std::condition_variable wait;
    std::atomic<int> revision{0};
    int w=0,h=0;
    Camera camera{Orbit::start,Orbit::center,33};
    Scene scene;
    bool closing=false;
    std::thread worker;
    ~ViewState(){
        {std::lock_guard g(lock);closing=true;revision++;}
        wait.notify_one();
        if(worker.joinable())worker.join();
    }
};
static void disposeImage(void*,const void* bytes,size_t){ delete[] (const uint32_t*)bytes; }

@interface MountainView : NSView {
    std::unique_ptr<ViewState> state;
    Orbit orbit;
    NSPoint lastMouse;
    double lastTick;
}
-(void)start;
-(void)refresh;
@end

@implementation MountainView
-(BOOL)acceptsFirstResponder{return YES;}
-(BOOL)acceptsFirstMouse:(NSEvent*)e{return YES;}
-(BOOL)isOpaque{return YES;}
-(void)start{
    self.wantsLayer=YES;
    self.layer.backgroundColor=NSColor.blackColor.CGColor;
    state=std::make_unique<ViewState>();
    state->scene.init();
    ViewState* work=state.get();
    __weak MountainView* weakView=self;
    state->worker=std::thread([work,weakView](){
        int seen=0;
        PreviewBudget budget;
        std::vector<V> history;
        for(;;){
            std::unique_lock lk(work->lock);
            work->wait.wait(lk,[&]{return work->closing||work->revision!=seen;});
            if(work->closing)break;
            seen=work->revision;
            Camera cam=work->camera;
            int width=work->w,height=work->h;
            lk.unlock();
            for(int i=-2;i<10;++i){
                bool preview=i==-2;
                // An immediate interactive pass, then a sharp direct-light pass.
                // Refine the indirect light at rest. New input preempts all refinement.
                int w=preview?budget.width(width,height):std::min({width,2200,int(1490.0*width/height)});
                int h=std::max(1,int((double)w*height/width+.5));
                auto data=std::make_unique<uint32_t[]>(w*h);
                if(i>=0)history.resize(w*h);
                double begin=seconds();
                work->scene.render(cam,w,h,data.get(),i<0?0:2,i<0?0:i,
                    preview?nullptr:&work->revision,seen,i<0?nullptr:history.data());
                if(preview)budget.feedback((seconds()-begin)*1000,w,h);
                if(!preview&&seen!=work->revision)break;
                if(i<0||i==1||i==4||i==9){
                    CGColorSpaceRef cs=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
                    CGDataProviderRef dp=CGDataProviderCreateWithData(nullptr,data.release(),w*h*4,disposeImage);
                    CGImageRef image=CGImageCreate(w,h,8,32,w*4,cs,uint32_t(kCGBitmapByteOrder32Little)|uint32_t(kCGImageAlphaNoneSkipFirst),dp,nullptr,true,kCGRenderingIntentDefault);
                    CGDataProviderRelease(dp);
                    CGColorSpaceRelease(cs);
                    dispatch_async(dispatch_get_main_queue(),^{
                        MountainView* view=weakView;
                        if(view&&(preview||view->state->revision==seen)){
                            [CATransaction begin];
                            [CATransaction setDisableActions:YES];
                            view.layer.contents=(__bridge id)image;
                            [CATransaction commit];
                        }
                        CGImageRelease(image);
                    });
                }
                if(seen!=work->revision)break;
                if(preview){
                    std::unique_lock g(work->lock);
                    if(work->wait.wait_for(g,std::chrono::milliseconds(42),[&]{return work->revision!=seen;}))break;
                }
            }
        }
    });
    lastTick=seconds();
    NSTimer *timer=[NSTimer timerWithTimeInterval:1.0/120 repeats:YES block:^(NSTimer* timer){
        MountainView* selfView=weakView;
        if(!selfView){[timer invalidate];return;}
        double now=seconds();
        if(selfView->orbit.advance(std::min(.05,now-selfView->lastTick)))[selfView refresh];
        selfView->lastTick=now;
    }];
    [[NSRunLoop mainRunLoop] addTimer:timer forMode:NSRunLoopCommonModes];
    [self refresh];
}
-(void)refresh{
    if(!state||self.bounds.size.width<2||self.bounds.size.height<2)return;
    NSSize size=[self convertSizeToBacking:self.bounds.size];
    {
        std::lock_guard g(state->lock);
        state->camera=orbit.camera(state->scene);
        state->w=round(size.width);state->h=round(size.height);
        ++state->revision;
    }
    state->wait.notify_one();
}
-(void)setFrameSize:(NSSize)s{[super setFrameSize:s];[self refresh];}
-(void)viewDidChangeBackingProperties{[super viewDidChangeBackingProperties];[self refresh];}
-(void)mouseDown:(NSEvent*)e{
    lastMouse=e.locationInWindow;
    orbit.goal=orbit.dist;
}
-(void)mouseDragged:(NSEvent*)e{
    NSPoint p=e.locationInWindow;
    orbit.drag(p.x-lastMouse.x,lastMouse.y-p.y,self.bounds.size.height);
    lastMouse=p;
    [self refresh];
}
-(void)mouseUp:(NSEvent*)e{
    if(!NSEqualPoints(e.locationInWindow,lastMouse))[self mouseDragged:e];
}
-(void)scrollWheel:(NSEvent*)e{
    if(e.momentumPhase!=NSEventPhaseNone)return;
    NSPoint pt=[self convertPoint:e.locationInWindow fromView:nil];
    NSSize s=self.bounds.size;
    float dy=e.scrollingDeltaY*(e.hasPreciseScrollingDeltas?.0042f:.091f);
    dy=std::clamp(dy,-.32f,.32f);
    if(dy!=0)orbit.scroll(state->scene,dy,(2*pt.x-s.width)/s.height,2*pt.y/s.height-1);
}
-(void)keyDown:(NSEvent*)e{
    NSString* key=e.charactersIgnoringModifiers.lowercaseString;
    if([key isEqualToString:@"r"]){orbit=Orbit{};[NSCursor setHiddenUntilMouseMoves:YES];[self refresh];}
    else if([key isEqualToString:@"f"]){
        [NSCursor setHiddenUntilMouseMoves:YES];
        [self.window toggleFullScreen:nil];
    }
    else if(e.keyCode==53){
        if(self.window.styleMask&NSWindowStyleMaskFullScreen)[self.window toggleFullScreen:nil];
        else [self.window close];
    }else [super keyDown:e];
}
@end

@interface AppDelegate:NSObject<NSApplicationDelegate>
@property(strong) NSWindow* window;
@end
@implementation AppDelegate
-(void)applicationDidFinishLaunching:(NSNotification*)note{
    NSRect frame=NSScreen.mainScreen.visibleFrame;
    NSRect rect=NSMakeRect(0,0,round(frame.size.width*.91),round(frame.size.height*.88));
    if([NSUserDefaults.standardUserDefaults boolForKey:@"Compact"])rect=NSMakeRect(0,0,510,320);
    self.window=[[NSWindow alloc] initWithContentRect:rect styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskResizable|NSWindowStyleMaskClosable|NSWindowStyleMaskMiniaturizable backing:NSBackingStoreBuffered defer:NO];
    self.window.title=@"Mount Rushmore";
    self.window.releasedWhenClosed=NO;
    self.window.minSize=NSMakeSize(500,315);
    self.window.collectionBehavior=NSWindowCollectionBehaviorFullScreenPrimary;
    MountainView* view=[[MountainView alloc]initWithFrame:rect];
    self.window.contentView=view;
    [self.window center];
    [self.window makeFirstResponder:view];
    [self.window makeKeyAndOrderFront:nil];
    [NSApp activateIgnoringOtherApps:YES];
    [view start];
}
-(BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication*)app{return YES;}
@end
int main(){
    @autoreleasepool{
        NSApplication *app=[NSApplication sharedApplication];
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        AppDelegate* delegate=[AppDelegate new];
        app.delegate=delegate;
        NSMenu *menu=[NSMenu new];
        NSMenuItem* item=[NSMenuItem new];
        [menu addItem:item];
        NSMenu *main=[NSMenu new];
        [main addItemWithTitle:@"Quit Mount Rushmore" action:@selector(terminate:) keyEquivalent:@"q"];
        [menu setSubmenu:main forItem:item];
        app.mainMenu=menu;
        [app run];
    }
    return 0;
}
