import * as T from 'three';
import { random } from '../math.ts';
import finishShader from '../shaders/lacquer.glsl?raw';

function microtexture() {
  const n = 128,
    r = random(611);
  const bytes = new Uint8Array(n * n * 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(256 * r());
  const tex = new T.DataTexture(bytes, n, n, T.RGFormat);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export const grain = microtexture();
export function coating(roughness: number, metalness: number, course=false) {
  const mat = new T.MeshStandardMaterial({ roughness, metalness, vertexColors: false });
  mat.customProgramCacheKey=()=>course?'round-courses':'plastic'
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.finishGrain = { value: grain };
    shader.vertexShader =
      'varying vec3 vPart;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPart = position;',
      );
    shader.fragmentShader =
      'varying vec3 vPart;\nuniform sampler2D finishGrain;\n' +
      shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + finishShader)
        // The lamps are large and soft. Spread their highlight without dulling
        // the reflections of the room.
        .replace(
          '#include <lights_fragment_begin>',
          'float sheen=material.roughness;\nmaterial.roughness=min(1.,sheen+.2);\n#include <lights_fragment_begin>\nmaterial.roughness=sheen;',
        )
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\nnormal=normalize(normal+.013*normalJitter);',
        );
    if(course)shader.fragmentShader=shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
        float h=abs(vPart.y-.60);
        float margin=max(fwidth(h),.0025);
        // Darken the hairline seam using its projected pixel coverage.
        float reveal=1.-smoothstep(.0,.034+margin,abs(h-.60));
        // The two straight edges meet at the centre of a completed circle.
        // Retain a fine division between quarters when zoomed out.
        float edge=min(abs(vPart.x+2.),abs(vPart.z+2.));
        float line=max(fwidth(edge),.0025);
        float join=1.-smoothstep(.012,.036+line,edge);
        outgoingLight*=1.-max(reveal*min(.51,.037/margin),join*min(.46,.036/line));
        #include <opaque_fragment>
      `)
  };
  return mat;
}

