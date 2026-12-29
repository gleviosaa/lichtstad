import * as THREE from 'three';
import { G, L_TRANS } from '../render/globals';
import { CARS } from '../world/cars';

// Project an underbody penumbra onto the visible pavement. Screen depth keeps it
// attached to slopes and kerbs, including in the shade of buildings.
export class Underbody {
  private m=new THREE.Matrix4();
  private camera=new THREE.Vector3();
  private readonly cap=128;
  private readonly data=new THREE.InstancedBufferAttribute(new Float32Array(this.cap*4),4);
  readonly mesh:THREE.InstancedMesh;
  constructor(){
    const geo=new THREE.BoxGeometry(1,1,1);
    geo.setAttribute('aFootprint',this.data);
    const mat=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,depthTest:false,side:THREE.BackSide,
      uniforms:{uDepthTex:G.uDepthTex,uNFv:G.uNFv,uResV:G.uResV},
      vertexShader:`
        attribute vec4 aFootprint;
        varying vec3 vWorld;
        varying float vZ;
        flat varying vec3 vBase,vSide,vLong;
        flat varying vec4 vCar;
        void main(){
          vBase=instanceMatrix[3].xyz;
          vSide=normalize(instanceMatrix[0].xyz);
          vLong=normalize(instanceMatrix[2].xyz);
          vCar=aFootprint;
          vWorld=(instanceMatrix*vec4(position,1.)).xyz;
          vec4 v=viewMatrix*vec4(vWorld,1.);
          vZ=-v.z;
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`
        uniform sampler2D uDepthTex;
        uniform vec2 uResV,uNFv;
        varying vec3 vWorld;
        varying float vZ;
        flat varying vec3 vBase,vSide,vLong;
        flat varying vec4 vCar;
        void main(){
          float d=texture2D(uDepthTex,gl_FragCoord.xy/uResV).r;
          if(d>=.99999)discard;
          float z=uNFv.x*uNFv.y/(uNFv.y-d*(uNFv.y-uNFv.x));
          vec3 q=cameraPosition+(vWorld-cameraPosition)*(z/vZ)-vBase;
          if(abs(q.y)>.39)discard;
          vec2 p=vec2(abs(dot(q,vSide)),dot(q,vLong));
          vec2 edge=abs(p)-vCar.xy+vec2(.17,.22);
          float chassis=length(max(edge,vec2(0.)))+min(max(edge.x,edge.y),0.);
          float axle=min(abs(p.y-vCar.z),abs(p.y-vCar.w));
          vec2 rubber=vec2(p.x-vCar.x+.118,axle)*vec2(1.3,1.);
          float a=.64*(1.-smoothstep(-.30,.53,chassis));
          a+=.39*(1.-smoothstep(.06,.41,length(rubber)));
          a*=1.-smoothstep(.07,.39,abs(q.y));
          a*=1.-smoothstep(29.,53.,z);
          gl_FragColor=vec4(.003,.004,.006,min(.89,a));
        }`
    });
    this.mesh=new THREE.InstancedMesh(geo,mat,this.cap);
    this.mesh.name='Underbody contact';this.mesh.frustumCulled=false;this.mesh.layers.set(L_TRANS);
    this.mesh.count=0;this.mesh.renderOrder=-2;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.data.setUsage(THREE.DynamicDrawUsage);
  }
  begin(cam:THREE.Vector3){this.camera.copy(cam);this.mesh.count=0;}
  add(kind:number,x:number,y:number,z:number,yaw:number){
    const c=CARS[kind],i=this.mesh.count;
    if(!c||i>=this.cap||(x-this.camera.x)**2+(z-this.camera.z)**2>56**2)return;
    const co=Math.cos(yaw),si=Math.sin(yaw),w=c.W+1.23,l=c.L+1.23;
    this.m.set(w*co,0,l*si,x,0,.84,0,y,-w*si,0,l*co,z,0,0,0,1);
    this.mesh.setMatrixAt(i,this.m);
    this.data.setXYZW(i,c.W*.5,c.L*.5,c.ax[0],c.ax[1]);this.mesh.count++;
  }
  end(){if(this.mesh.count){this.mesh.instanceMatrix.needsUpdate=true;this.data.needsUpdate=true;}}
}
