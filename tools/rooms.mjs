// Ephemeral co-presence for a small group of friends. No accounts or stored location history.
import { randomUUID } from 'node:crypto';
export function rooms(){
  const clients=new Map();
  return async(req,res,next)=>{
    if(req.url!=='/lichtstad-presence')return next();
    const send=(n,o)=>{res.writeHead(n,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o));};
    if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return send(405,{});
    if(req.headers.origin&&!['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin))return send(403,{});
    try{
      let body='';
      for await(const part of req){body+=part;if(body.length>1800)return send(413,{});}
      const {room,token,leave,name,x,y,z,yaw,speed,coat,hair,dye,eyes,scarf=0,inside,title=''}=JSON.parse(body);
      const now=Date.now();
      for(const [id,p] of clients)if(now-p.at>12000)clients.delete(id);
      if(leave){clients.delete(token);return send(200,{});}
      if(typeof room!=='string'||!/^[a-z0-9-]{4,32}$/.test(room)||typeof name!=='string'||!/^([\p{L}\p{N}_ -]){1,20}$/u.test(name)||!name.trim())return send(400,{});
      if(![x,y,z,yaw,speed].every(v=>Number.isFinite(v)&&Math.abs(v)<10000)||![coat,hair,dye,eyes].every(i=>Number.isInteger(i)&&i>=0&&i<5)||!Number.isInteger(scarf)||scarf<0||scarf>2||hair>3||typeof inside!=='string'||inside.length>80||typeof title!=='string'||!/^((barista|friet|fiets|koerier):[1-3])?$/.test(title))return send(400,{});
      const old=clients.get(token);
      const others=[...clients.values()].filter(p=>p.room===room&&p!==old);
      if(others.some(p=>p.name.toLowerCase()===name.toLowerCase()))return send(409,{});
      if(others.length>=6||(!old&&clients.size>=180))return send(429,{});
      const key=old?token:randomUUID(),id=old?.id??randomUUID();
      clients.set(key,{room,id,name,x,y,z,yaw,speed,coat,hair,dye,eyes,scarf,inside,title,at:now});
      send(200,{token:key,others:others.map(({room,at,...p})=>p)});
    }catch{send(400,{});}
  };
}
