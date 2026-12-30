import * as T from 'three';
import type {Game} from '../game';
import { L_TRANS } from '../../render/globals';
import { ENIGMAS } from './list';
import type {Collection} from './collection';
import { portrait } from './wings';

export class Companion {
  private sprite?:T.Sprite;
  private key='';
  private rank=0;
  update(g:Game,album:Collection,out:boolean){
    const key=album.companion;
    const rank=key.startsWith('moon:')?Math.min(3,album.stamps[key.slice(5)]?.count??1):1;
    if(key!==this.key||this.rank!==rank){
      this.rank=rank;
      this.key=key;
      if(this.sprite){
        this.sprite.removeFromParent();this.sprite.material.map?.dispose();
        this.sprite.material.dispose();this.sprite=undefined;
      }
      if(key){
        const index=ENIGMAS.findIndex(e=>e.id===key.replace(/^moon:/,''));
        if(index<0)return;
        const map=new T.CanvasTexture(portrait(index,key.startsWith('moon:'),rank));
        map.colorSpace=T.SRGBColorSpace;
        const sprite=this.sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
        sprite.name='lamplight moth';sprite.layers.set(L_TRANS);g.scene.add(sprite);
      }
    }
    const s=this.sprite;
    if(!s)return;
    s.visible=out&&!g.fly&&!g.drive.in&&!g.trip.riding&&!g.quest.focus&&!g.rig.fp;
    if(!s.visible)return;
    const t=g.clock,a=g.player.yaw+Math.sin(t*1.7)*.4;
    s.position.copy(g.hpos);
    s.position.x+=.72*Math.cos(a);s.position.z-=.72*Math.sin(a);
    s.position.y+=1.72+.14*Math.sin(t*3)+.05*Math.cos(t*7);
    s.scale.set(.36+.16*Math.sin(19*t),.31,1);
    s.material.rotation=.28*Math.cos(4*t);
  }
}
