// Line width in pixels keeps the grid quiet at model scale. Blend to a
// four-stud reference every time individual studs become too small to see.
vec2 pos=vTable;
vec2 scale=max(fwidth(pos),vec2(.0001));
float distancePaper=length(pos-tableCenter);
float horizon=1.-smoothstep(.10,.74,max(scale.x,scale.y));
float gridAlpha=1.-smoothstep(80.,290.,distancePaper);
vec2 crossing=abs(fract(pos-.5)-.5)/scale;
float thin=1.-smoothstep(.04,.76,min(crossing.x,crossing.y));
vec2 band=abs(fract(pos*.25-.5)-.5)*4./scale;
float thick=1.-smoothstep(.06,.79,min(band.x,band.y));
// A wide, soft edge for the shadow. Three's filter covers only a couple of
// texels, which looks like hard sunlight beside the model.
float open=1.;
#if NUM_DIR_LIGHT_SHADOWS > 0
  vec3 spot=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
  if(all(greaterThan(spot.xy,vec2(0.)))&&all(lessThan(spot.xy,vec2(1.)))&&spot.z<1.){
    open=0.;
    vec2 arm=vec2(1.,0.);
    for(int i=0;i<36;i++){
      open+=texture2DCompare(directionalShadowMap[0],spot.xy+arm*sqrt((float(i)+.5)/36.)*.0085,spot.z);
      arm=mat2(-.73737,-.67549,.67549,-.73737)*arm;
    }
    open/=36.;
  }
#endif
float shade=mix(.6,1.,open);
vec3 base=color;
base*=1.-((.070*thin*horizon+.052*thick)*gridAlpha*gridStrength);
float edge=1.-smoothstep(0.,2.8,max(abs(pos.x),abs(pos.y))-255.);
base*=.94+.06*edge;
// Boost contact under the footprint. Each texel records one occupied stud.
vec2 k=pos/512.+.5;
float imprint=textureLod(footprint,k,1.3).r*.52+textureLod(footprint,k,3.8).r*.48;
base*=1.-imprint*.43;
base*=shade;
gl_FragColor=vec4(base,1.);
