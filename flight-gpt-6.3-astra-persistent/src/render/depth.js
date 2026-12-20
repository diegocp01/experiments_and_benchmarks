// All screen-space effects need metric view depth even on devices without
// clip control. Reverse-Z stores far geometry in the denser range of a
// floating-point depth buffer, leaving the GPU's early depth test intact.
export const nearClip=.014,farClip=121000;
export const viewDepth=`
float metres(float depthValue){
  #ifdef USE_REVERSED_DEPTH_BUFFER
    const float n=${nearClip.toFixed(5)};
    const float f=${farClip.toFixed(1)};
    return (n*f)/(depthValue*(f-n)+n);
  #else
    return exp2(depthValue*logFar)-1.;
  #endif
}`;

