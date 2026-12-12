    // Swept reliefs follow Catmull-Rom guides in head space. The long axis
    // of each cross section is guided by the surface beneath it.
    static V spline(std::initializer_list<V> path,float t){
        float k=t*(path.size()-1);
        int i=std::min(int(k),int(path.size())-2);
        float u=k-i;
        auto p=path.begin()+i;
        V a=i?p[-1]:p[0],b=p[0],c=p[1],d=p+2==path.end()?p[1]:p[2];
        return b+(c-a+(a*2-b*5+c*4-d+(b*3-a-c*3+d)*u)*u)*(.5f*u);
    }
    void sweep(Model& m,std::initializer_list<V> path,float rx,float rz,float ends=.22f,
               float ripple=0,V tint=stone*1.10f,V normal={0,0,1},int steps=32)const{
        m.grid(steps,int(path.size())*9,tint,Carving,[&](float u,float t){
            V center=spline(path,t);
            V dir=norm(spline(path,clamp01(t+.001f))-spline(path,clamp01(t-.001f)));
            V lat=norm(cross(dir,normal)),front=cross(lat,dir);
            float a=u*2*kPi;
            float r=(ends+(1-ends)*sqrtf(std::max(0.f,sinf(kPi*t))))*smooth(0,.045f,t)*smooth(1,.955f,t);
            r*=1+ripple*(.42f*sinf(4*a+t*3)+.25f*sinf(7*a-4*t)+.17f*sinf(12*a+t*3)+.51f*value(center*1.4f+V(sinf(a),cosf(a),.5f)));
            return place(center+(lat*(rx*cosf(a))+front*(rz*sinf(a)))*r);
        },true,true);
    }
    void ear(Model& m,float side)const{
        m.grid(62,29,marble*.94f,Carving,[&](float u,float v){
            float a=2*kPi*u;
            float ex=cosf(a)*v,ey=sinf(a)*v;
            float w=1.18f+.21f*ey;
            float ridge=.5f*bell((v-.79f)/.135f)+.28f*bell((v-.47f)/.126f);
            float concha=.45f*gauss(ex+.13f,ey+.19f,.33f,.4f);
            float x=6.28f+pick(0,-.18f,.38f,.04f)+w*ex+.34f*ey;
            float z=-5.76f-.61f*ex+ridge-concha-1.57f*smooth(.84f,1,v);
            if(id==3)x+=.1f;
            return place({side*x,ey*2.1f-1.16f,z});
        },true,true);
    }
    void hair(Model& m)const{
        // A single undercut cap followed by the large individual masses.
        m.grid(260,90,stone*1.085f,Cut,[&](float u,float t){
            float a=(u-.5f)*2*kPi;
            float side=fabsf(a);
            float part=pick(6.95f,6.42f,5.95f,6.41f)+.54f*sinf(3*a+.4f)+.26f*sinf(9*a+.2f);
            float low=part-2.24f*smooth(.42f,1.03f,side)-4.66f*smooth(.86f,1.31f,side)
                    -pick(6.5f,8.f,3.6f,4.4f)*smooth(1.26f,1.84f,side);
            float y=mix(low,10.3f,1-sq(1-t));
            V p=sample(a,y);
            float turn=a+.235f*t+.118f*sinf(t*5+a*2);
            float wave=.31f*sinf(turn*14)+.18f*sinf(turn*29+sin(t*7))+.11f*sinf(53*turn-t*3);
            wave*=smooth(.70f,.19f,t);
            float volume=pick(.84f,1.19f,.51f,1.21f)+wave*.52f+.31f*fbm(p*.76f,3);
            volume+=pick(.41f,.3f,.1f,.82f)*bell((a+.38f)/.54f);
            float r=(volume*smooth(0,.093f,t)-.38f*smooth(.101f,0,t))*smooth(1,.64f,t);
            V away=norm(V(sinf(a),.18f+smooth(5,10,y)*1.85f,cosf(a)));
            p+=away*r;
            p.y+=smooth(.4f,1,t)*pick(.86f,1.f,.52f,1.19f);
            p.y+=smooth(.12f,.73f,t)*fbm(p*.51f,3)*.33f;
            return place(p);
        },true,true);
        auto lock=[&](std::initializer_list<V> guide,float diameter,float depth,float amount=.24f){
            sweep(m,guide,diameter,depth,.27f,amount,stone*1.09f,{0,0,1},38);
        };
        switch(id){
        case 0:
            lock({{5.2,5.8,-3.9},{3.2,7.4,-2.08},{.8,7.41,-1.19},{-2.3,7.28,-1.55},{-4.7,6.02,-2.37},{-6.3,4.36,-4.68}},1.19f,1.19f,.42f);
            lock({{4.4,7.13,-4.1},{1.62,8.54,-2.13},{-1.6,8.9,-2.19},{-4.63,7.63,-3.55},{-6.26,6.2,-5.3}},1.21f,1.21f);
            for(int i=0;i<2;i++){
                float s=i?1:-1;
                lock({{s*4.1f,6.5,-2.8},{s*5.67f,5.19,-2.77},{s*6.24f,3.3,-3.88},{s*6.77f,2.3,-5.1},{s*6.72f,.75,-6.33}},1.23f,1.23f);
                lock({{s*5.42f,3.78,-3.9},{s*5.8f,1.8,-3.48},{s*6.41f,.9,-4.39},{s*6.18f,-.57,-4.43},{s*5.84f,-1.7,-5.33}},.76f,.92f);
                lock({{s*6.32f,2,-7.99},{s*7.39f,.17,-7.76},{s*7.61f,-2.24,-8.12},{s*6.51f,-4.24,-7.34},{s*6.34f,-6.33,-7.2}},1.48f,1.41f);
                lock({{s*6.27f,-2.84,-7.89},{s*6.4f,-4.13,-6.64},{s*5.27f,-5.79,-5.58},{s*5.25f,-7.34,-6.21},{s*6.95f,-9.55,-8.2}},1.19f,1.31f);
            }
            break;
        case 1:
            lock({{6,4,-4.4},{4.58,6.57,-2.7},{3.16,7.43,-1.67},{.71,7,-.86},{-.73,6.59,-.5},{-2.61,6.71,-1.69},{-4.97,6.44,-3.38}},1.14f,1.01f,.34f);
            lock({{-5.85,5.02,-3.3},{-4.44,7.38,-2.2},{-2.33,8.14,-2.15},{.81,8.32,-1.92},{3.92,8.6,-3.6}},1.35f,1.17f,.39f);
            for(float s:{-1.f,1.f}){
                lock({{s*3.17f,7.91,-3.06},{s*5.69f,6.41,-2.89},{s*6.41f,4.83,-3.34},{s*5.91f,3.3,-3.61},{s*6.24f,1.61,-4.22},{s*5.67f,-.3,-4.13}},1.30f,1.45f,.39f);
                for(int j=0;j<3;j++){
                    float x=(6.26f+.46f*j)*s,k=-5.05f-1.43f*j,y=-1.1f*j;
                    lock({{x,4,k-1.3f},{x+.6f*s,2.1f+y,k},{x+.15f*s,y,k-.33f},{x+.61f*s,y-2.1f,k},{x-.12f*s,y-4.15f,k-.35f},{x-.71f*s,y-5.71f,k+.44f},{x-.39f*s,y-7.33f,k-1.56f},{x-s,y-9.9f,k-3.1f}},1.15f,1.35f,.43f);
                }
            }
            break;
        case 2:
            for(int j=0;j<10;j++){
                float x=j*1.18f-5.46f,y=5.93f+.34f*cosf(x*1.63f)-.041f*x*x,z=-.37f-.106f*x*x;
                float s=j<3?-1:1;
                lock({{x,y+.3f,z-.45f},{x+.15f*s,y+.93f,z+.17f},{x+1.25f*s,y+2.17f,z-.34f},{x*.875f+s,y+3.88f,z-3.26f}},1.36f,.66f+.31f*sinf(j*1.38f),.44f);
            }
            break;
        default:
            lock({{5.1,6,-3.7},{3.62,6.35,-1.6},{2.73,6.14,-1.29},{.92,6.65,-.53},{-1.38,7.55,-.51},{-3.23,7.48,-1.43},{-5.62,6.48,-3.59}},1.45f,1.09f,.3f);
            lock({{4.29,7.47,-3.65},{1.61,8.64,-2.24},{-.72,9.16,-1.72},{-2.34,9.32,-2.06},{-4.86,8.6,-3.52},{-6.26,6.44,-5.1}},1.46f,1.43f,.34f);
            lock({{.52,10,-4.5},{-1.4,10.65,-3.74},{-3.67,10.29,-4.36},{-6.14,8.81,-6.42}},1.38f,1.69f,.25f);
            for(float s:{-1.f,1.f}){
                lock({{s*3.36f,7.45,-3.25},{s*5.45f,6.52,-2.58},{s*5.69f,5.3,-3.19},{s*6.36f,4.01,-3.4},{s*6.26f,2.09,-4.22},{s*5.84f,.03,-4.71}},1.31f,1.23f,.36f);
                lock({{s*6.13f,4.69,-5.72},{s*6.95f,2.79,-5.02},{s*6.58f,.85,-6.13},{s*7.13f,-1.94,-7.75},{s*5.9f,-4.4,-7.95}},1.17f,1.55f,.42f);
            }
        }
    }
    void teddy(Model& m)const{
        for(float side:{-1.f,1.f}){
            // Recessed pince-nez. The rims have stone backing up to the orbital plane.
            m.grid(100,14,marble*.98f,Carving,[&](float u,float v){
                float a=2*kPi*u;
                float fillet=1-.25f*sq(2*v-1);
                float x=side*(2.88f+(2.03f+.254f*(v-.5f))*cosf(a));
                float y=.32f+(1.59f+.254f*(v-.5f))*sinf(a)+.036f*x;
                float z=1.29f-.109f*x*x+.148f*sinf(a);
                float depth=front(x,y).z;
                return place({x,y,mix(depth-.17f,std::max(z,depth+.086f),fillet*smooth(0,.32f,v)*smooth(1,.68f,v))});
            },true,true);
            sweep(m,{{side*4.73f,.75f,-1.30f},{side*5.31f,.84f,-1.96f},{side*6.04f,.83f,-3.82f},{side*6.44f,.56f,-5.22f}},.16f,.24f,.72f,0,marble);
            // Two joined lobes with long diagonal gouges following the hair.
            m.grid(98,52,stone*.98f,Cut,[&](float u,float v){
                float q=2*v-1;
                float x=3.73f*u-.128f-.43f*q;
                float cy=-4.12f-1.27f*powf(u,2.42f)+.086f*cosf(u*9);
                float r=(1.27f+.12f*cosf(7*u))*(1-.34f*powf(u,4));
                float y=cy+q*r;
                float z=.68f+1.67f*sqrtf(std::max(.0f,1-sq(q)))-1.11f*sq(u);
                z-=.34f*bell(u/.11f)+.92f*smooth(.8f,1,u)+.31f*smooth(.72f,1,fabsf(q));
                z+=.043f*signpow(sinf(71*u+1.29f*q+2*sinf(u*13)+sinf(5*q+7*u)),.55f)+.029f*cosf(u*154+q*1.66f)+.096f*value(V(19*u,q*1.21f,side));
                return place({x*side,y,z});
            });
        }
        sweep(m,{{-1.18,.8,.97},{-.84,1.1,1.29},{0,1.42,1.58},{.84,1.14,1.28},{1.18,.85,.97}},.15f,.26f,.91f,0,marble);
    }
    void beard(Model& m)const{
        // Chin curtain, with no moustache. Varies in depth down to the split tip.
        m.grid(207,83,stone*1.04f,Cut,[&](float u,float v){
            float t=(u-.5f)*2,a=t*1.73f;
            float side=fabsf(t);
            float top=-6.02f+1.55f*smooth(.12f,.41f,side)+3.89f*smooth(.33f,.76f,side)+2.39f*smooth(.66f,1.f,side);
            float bottom=-10.42f+5.83f*sq(t)+.2f*sinf(18*t)+.14f*sinf(29*t);
            float y=mix(bottom,top,v);
            float x=(5.84f+.34f*v+.39f*sinf(3.14f*v))*sinf(a);
            float z=.87f-7.18f*(1-cosf(a))+.39f*bell(t/.32f);
            float curl=33*t+2.1f*v+.99f*sinf(14*t-5*v);
            z+=.201f*sinf(curl)+.143f*cosf(1.91f*curl+3*v)+.064f*cosf(4.12f*curl)+.16f*fbm(V(x,y*.51f,z)*2.71f,3);
            z+=.46f*bell((v-.54f)/.33f)-1.96f*smooth(.71f,1,v)-4.4f*smooth(.31f,0,v)-.44f*bell((t+.016f)/.069f);
            return place({x,y,z});
        });
        for(float s:{-1.f,1.f}){
            sweep(m,{{s*5.81f,1.74,-4.09},{s*5.87f,-.57,-3.84},{s*5.53f,-2,-3.4},{s*5.21f,-3.66,-2.82},{s*4.17f,-5.53,-1.42},{s*3.39f,-6.3,-.76},{s*2.27f,-7.77,-.88}},.79f,1.27f,.31f,.43f);
        }
    }
    void base(Model& m)const{
        m.grid(144,106,stone*1.04f,Cut,[&](float u,float v){
            float a=u*2*kPi,y=-45+40.6f*v;
            float rise=smooth(-7,-19,y);
            float r=5.f+rise*3.42f+4.32f*smooth(-14,-37,y);
            float x=r*signpow(sinf(a),.73f);
            float z=-9.64f+(r+1.1f)*signpow(cosf(a),.59f);
            z-=rise*pick(.6f,2.01f,2.f,1.96f);
            r+=smooth(-9,-20,y)*2.32f;
            float rough=blockNoise(V(x,y,z)+f.pos)*smooth(-8,-23,y);
            float cut=pick(1.44f,.63f,-.38f,-.79f)*rise;
            z+=cut*std::max(0.f,cosf(a))+1.42f*rough;
            x+=.74f*rough;
            if(y < -20)z+=(-20-y)*.16f;
            return place({x,y,z});
        },true,true);
        if(id==0){
            // High turned-up coat, a folded stock and broad, unfinished lapels.
            for(float s:{-1.f,1.f}){
                m.grid(82,64,marble*.92f,Cut,[&](float u,float v){
                    float edge=smooth(0,.07f,u)*smooth(1,.84f,u);
                    float x=(2.33f+u*6.7f-1.29f*(1-v))*s;
                    float y=-22+v*(11.53f+4.44f*sinf(u*1.79f)+.42f*s);
                    float z=2.33f-6.35f*u*u-2.18f*v+1.36f*bell((u-.34f)/.35f);
                    z-=3.61f*(1-edge)+3.9f*smooth(.958f,1,v);
                    z+=.43f*blockNoise({x,y,z})*smooth(-12,-23,y);
                    return place({x,y,z});
                });
                m.grid(74,74,stone*1.11f,Cut,[&](float u,float v){
                    float x=s*(1.71f+9.13f*u+4.06f*(1-v));
                    float y=-34+v*(20.15f+3.91f*sinf(3*u)+2.6f*u);
                    float z=5.49f-9.21f*u*u-2.62f*v-.61f*u+2.16f*bell((u-.29f)/.23f);
                    z-=5.3f*(smooth(.89f,1,v)+smooth(.091f,0,u));
                    z+=1.14f*blockNoise({x,y,z})*smooth(-12,-24,y);
                    return place({x,y,z});
                });
            }
            m.grid(106,74,marble*.94f,Cut,[&](float u,float v){
                float x=(u-.5f)*11.34f,y=-22+v*11.84f+.22f*x;
                float z=3.66f-.104f*x*x-3.43f*v;
                z+=.23f*sinf(2.41f*y-.61f*x+.17f*x*x)+.17f*cosf(1.72f*y-.31f*x);
                z-=3.57f*smooth(.866f,1,v)+3.85f*smooth(.13f,0,v);
                return place({x,y,z});
            });
        }
    }
    void finish(Model& m)const{
        base(m); ear(m,-1);ear(m,1);hair(m);
        if(id==2)teddy(m);
        if(id==3)beard(m);
    }
