import * as THREE from 'three';
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const mesh = new THREE.Mesh(geo); mesh.frustumCulled = false;
const scene = new THREE.Scene(); scene.add(mesh);
export function fsMat(frag: string, uniforms: Record<string, any>, extra: any = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArray; in vec2 vUv;\n${extra.noOut ? '' : 'layout(location=0) out vec4 o;'}\n${frag}`,
    ...(extra.params || {}),
  });
}
export function blit(r: THREE.WebGLRenderer, mat: THREE.Material, target: THREE.WebGLRenderTarget | null, layer = 0, mip = 0) {
  mesh.material = mat;
  const ac = r.autoClear; r.autoClear = false;
  r.setRenderTarget(target, layer, mip);
  r.render(scene, cam);
  r.autoClear = ac;
}
export const rt = (w: number, h: number, o: any = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), {
  type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o,
});
