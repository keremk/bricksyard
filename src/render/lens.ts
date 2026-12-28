import * as T from 'three';
import type { LightLevel } from '../project/format.ts'
import { exposure } from './light.ts'
import fragmentShader from '../shaders/lens.glsl?raw';
import contactShader from '../shaders/contact.glsl?raw';


// A rotated subpixel pattern. Every sample has a partner across the pixel centre.
const jitter = [
  [1, -3],
  [-1, 3],
  [5, 1],
  [-5, -1],
  [7, -5],
  [-7, 5],
  [3, 7],
  [-3, -7],
];
export const stillSamples = jitter.length;

export interface Spots {
  places: T.Vector4[];
  colors: T.Vector3[];
}
export function lens(
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  lamps: Spots,
) {
  const hdr = !!renderer.extensions.get('EXT_color_buffer_float');
  const storage=hdr ? T.HalfFloatType : T.UnsignedByteType;
  // Touchscreens also need smooth stud edges during a turn. Only request a
  // sample count the device can supply for both the colour and depth buffers.
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const supported = (format: number): Int32Array =>
    gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) ?? new Int32Array();
  const colorSamples = supported(hdr ? gl.RGBA16F : gl.RGBA8);
  const depthSamples = supported(gl.DEPTH_COMPONENT24);
  const samples = colorSamples.find(n => n <= 4 && depthSamples.includes(n)) ?? 0;
  const rt = new T.WebGLRenderTarget(1, 1, {
    type: storage,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples,
    generateMipmaps: false,
    minFilter: T.LinearFilter,
  });
  const shade = new T.WebGLRenderTarget(1, 1, { type:storage, depthBuffer:false });

  const screen = new T.Scene(),
    eye = new T.Camera();
  const uniforms = {
    frameIndex: { value: 0 },
    worldFromCamera: { value: camera.matrixWorld },
    spots: {value:lamps.places},
    spotColors: {value:lamps.colors},
    image: { value: rt.texture },
    depthMap: { value: rt.depthTexture },
    shadowing: { value: shade.texture },
    clipZ: { value: new T.Vector2(camera.near, camera.far) },
    pixel: { value: new T.Vector2(1, 1) },
    viewRay: { value: new T.Vector4() },
    focus: { value: 23 },
    strength: { value: 1 },
    lightLevel: { value: 1 },
    exposure: { value: 1.04 },
    projection: { value: 1 },
  };
  const spots = { SPOTS: lamps.places.length };
  const filter = new T.ShaderMaterial({
    uniforms,
    defines: { ...spots },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader,
    depthTest: false,
    depthWrite: false,
  });
  const contact = new T.ShaderMaterial({
    uniforms: {
      depthMap: uniforms.depthMap,
      projection: uniforms.projection,
      clipZ: uniforms.clipZ,
    },
    vertexShader: filter.vertexShader,
    fragmentShader: contactShader,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), filter);
  quad.frustumCulled = false;
  screen.add(quad);
  // Grow on demand for stills and wide orbits. Blend in linear HDR so small
  // bright reflections survive until the final display tone mapping.
  const accumulation = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false });
  // During an orbit the still accumulator is idle. Alternate it with one
  // history texture to keep fine stud edges stable in motion.
  const history = accumulation.clone();
  let front = history,
    back = accumulation;
  const lastView = new T.Matrix4(),
    lastProjection = new T.Matrix4();
  let lastScene: T.Scene | undefined;
  let lastDusk = false;
  const orbitUniforms = {
    ...uniforms,
    previousFrame: { value: null as T.Texture | null },
    lastClip: { value: new T.Matrix4() },
    blend: { value: 0 },
  };
  const orbit = new T.ShaderMaterial({
    uniforms: orbitUniforms,
    vertexShader: filter.vertexShader,
    fragmentShader,
    defines: { ORBIT: 1, ...spots },
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const sample = new T.ShaderMaterial({
    uniforms,
    vertexShader: filter.vertexShader,
    fragmentShader,
    defines: { STILL_SAMPLE: 1, ...spots },
    depthTest: false,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
  });
  const display = new T.ShaderMaterial({
    uniforms: { photo: { value: accumulation.texture } },
    vertexShader: filter.vertexShader,
    fragmentShader: `varying vec2 vUv;
    uniform sampler2D photo;
    void main(){
      gl_FragColor=vec4(texture2D(photo,vUv).rgb,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    depthTest: false,
    depthWrite: false,
  });
  return (
    scene: T.Scene,
    focus: number,
    strength: number,
    light: LightLevel,
    index: number,
    invalidateHistory = false,
  ) => {
    const activeCamera=camera
    const dusk=light==='dusk'
    uniforms.clipZ.value.set(camera.near, camera.far);
    // Keep the same pixel grid through a drag and the final still. Resizing
    // the render targets mid-gesture loses fine detail on high-density screens.
    const w=Math.max(2,renderer.domElement.width),
      h=Math.max(2,renderer.domElement.height);
    // Only lamp glow and miniature focus sample lower resolutions. Skip the
    // image pyramid on every normal daylight frame, even at full resolution.
    const needMipmaps = dusk || strength > 0;
    if (rt.texture.generateMipmaps !== needMipmaps) {
      rt.dispose();
      rt.texture.generateMipmaps = needMipmaps;
      rt.texture.minFilter = needMipmaps ? T.LinearMipmapLinearFilter : T.LinearFilter;
    }
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    uniforms.pixel.value.set(1 / w, 1 / h);
    uniforms.focus.value = focus;
    uniforms.strength.value = strength;
    uniforms.lightLevel.value = dusk ? 0.39 : 1;
    uniforms.exposure.value=exposure(light)
    uniforms.projection.value = h * camera.projectionMatrix.elements[5] * 0.5;
    const refine = hdr && index >= 0;
    const proj = activeCamera.projectionMatrix.elements;
    const x = proj[8],
      y = proj[9];
    uniforms.frameIndex.value = refine ? index : 0;
    if (refine) {
      proj[8] += jitter[index][0] / (8 * w);
      proj[9] += jitter[index][1] / (8 * h);
    }
    // UV of the camera axis and span at unit depth. Use the actual projection
    // for this frame, including the home page's offset and any subpixel jitter.
    uniforms.viewRay.value.set((1 - proj[8]) * .5, (1 - proj[9]) * .5, 2 / proj[0], 2 / proj[5]);
    renderer.setRenderTarget(rt);
    renderer.render(scene, activeCamera);
    proj[8] = x;
    proj[9] = y;
    const sw = Math.ceil(w / 2),
      sh = Math.ceil(h / 2);
    if (shade.width !== sw || shade.height !== sh) shade.setSize(sw, sh);
    renderer.setRenderTarget(shade);
    quad.material = contact;
    renderer.render(screen, eye);
    const moving = activeCamera.matrixWorldInverse.elements.some(
      (v, i) => Math.abs(v - lastView.elements[i]) > 1e-7,
    );
    const inspecting = focus < 40;
    const temporal = hdr && !refine && moving;
    if (temporal) {
      const current =
        !invalidateHistory &&
        lastScene === scene &&
        lastDusk === dusk &&
        front.width === w &&
        front.height === h;
      // Preserve facial details up close. Large repeating patterns at table
      // scale need more filtering.
      orbitUniforms.blend.value = current ? (inspecting ? 0.61 : 0.68) : 0;
      orbitUniforms.lastClip.value
        .multiplyMatrices(lastProjection, lastView)
        .multiply(activeCamera.matrixWorld);
      orbitUniforms.previousFrame.value = current ? front.texture : null;
      if (back.width !== w || back.height !== h) back.setSize(w, h);
      renderer.setRenderTarget(back);
      quad.material = orbit;
      renderer.render(screen, eye);
      display.uniforms.photo.value = back.texture;
      const previous = front;
      front = back;
      back = previous;
    }
    lastScene = temporal ? scene : undefined;
    lastDusk = dusk;
    lastView.copy(activeCamera.matrixWorldInverse);
    lastProjection.copy(activeCamera.projectionMatrix);
    if (refine) {
      if (accumulation.width !== w || accumulation.height !== h) accumulation.setSize(w, h);
      renderer.setRenderTarget(accumulation);
      renderer.autoClear = index === 0;
      quad.material = sample;
      renderer.render(screen, eye);
      renderer.autoClear = true;
      display.uniforms.photo.value = accumulation.texture;
    }
    renderer.setRenderTarget(null);
    // Leave the full-resolution drag frame on screen until the complete
    // still is ready. Individual offset samples would make the model wobble.
    if (refine && index < stillSamples - 1) return true;
    quad.material = refine || temporal ? display : filter;
    renderer.render(screen, eye);
    return refine;
  };
}
