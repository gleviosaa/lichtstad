import { DurableObject } from 'cloudflare:workers';
import { roomHub, PATH, MOST } from '../tools/room-hub.mjs';
import { reports } from './reports.mjs';

const reply=(status,data={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    // Cloudflare serves static files before invoking this handler.
    const report=await reports(request,env);
    if(report)return report;
    if(url.pathname!==PATH || url.search) return new Response('Not found',{status:404});
    const origin=request.headers.get('Origin');
    if(origin && origin!==url.origin) return reply(403);
    if(request.method==='GET' && request.headers.get('Upgrade')?.toLowerCase()==='websocket'){
      // A single, bounded lobby keeps the current join protocol. Players choose
      // their room inside the first message, never in the URL or access log.
      return env.LOBBY.get(env.LOBBY.idFromName('lichtstad')).fetch(request);
    }
    if(request.method!=='POST'||!request.headers.get('Content-Type')?.startsWith('application/json'))return reply(405);
    if(Number(request.headers.get('Content-Length'))>200)return reply(413);
    try {
      let body='';
      for await(const chunk of request.body){
        if(body.length+chunk.byteLength>200)return reply(413);
        body+=new TextDecoder().decode(chunk);
      }
      return JSON.parse(body)?.hello===true?reply(200,{rooms:2}):reply(400);
    } catch {return reply(400);}
  }
};

// Live games exchange position updates every 66 ms. The shared clock stops
// with the last departure. No chat, room keys or player profiles go to disk.
export class Lobby extends DurableObject {
  hub=roomHub(()=>crypto.randomUUID());
  connections=0;
  fetch(request){
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return reply(426);
    if(this.connections>=200||this.hub.full())return reply(503);
    const [client,server]=Object.values(new WebSocketPair());
    server.accept();
    this.connections++;
    let closed=false;
    const finish=()=>{
      if(closed)return;
      closed=true;
      this.connections--;
      line.onClose();
    };
    const line={
      seen:Date.now(),
      send(message){
        if(closed)return;
        try{server.send(message);}catch{finish();}
      },
      ping(){this.send('{"t":"ping"}');},
      close(code){
        if(closed)return;
        try{server.close(code);}finally{finish();}
      }
    };
    this.hub.talk(line);
    server.addEventListener('message',({data})=>{
      if(closed)return;
      if(typeof data!=='string')return line.close(1003);
      if(data.length>MOST||new TextEncoder().encode(data).length>MOST)return line.close(1009);
      line.seen=Date.now();
      line.onText(data);
    });
    server.addEventListener('close',finish);
    server.addEventListener('error',finish);
    return new Response(null,{status:101,webSocket:client});
  }
}
