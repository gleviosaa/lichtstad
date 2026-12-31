// Temporary playtest. Only serve files in the build and the in-memory room endpoint.
import {createServer} from 'node:http';
import {createReadStream, readdirSync} from 'node:fs';
import {extname,join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline/promises';
import {randomBytes} from 'node:crypto';
import {rooms} from './rooms.mjs';

const root=fileURLToPath(new URL('../dist/',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.json':'application/json','.bin':'application/octet-stream','.webp':'image/webp','.jpg':'image/jpeg'};
const assets=new Map();
function index(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
    if(entry.name.startsWith('.'))continue;
    const file=join(dir,entry.name);
    if(entry.isDirectory())index(file);
    if(entry.isFile()&&types[extname(file)])assets.set('/'+relative(root,file),file);
  }
}
index(root);
if(!assets.has('/index.html'))throw Error('Build the game first.');
const local='127.0.0.1:5275',host='http://'+local;
const presence=rooms();
let remote='';
const server=createServer((req,res)=>{
  const reject=code=>{res.writeHead(code);res.end();};
  if(req.headers.host!==local&&(!remote||req.headers.host!==remote))return reject(403);
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Cache-Control','private, no-store');
  if(req.url==='/lichtstad-presence')return presence(req,res,()=>reject(404));
  if(!['GET','HEAD'].includes(req.method))return reject(405);
  const path=req.url.split('?')[0];
  const file=assets.get(path==='/'?'/index.html':path);
  if(!file)return reject(404);
  res.setHeader('Content-Type',types[extname(file)]);
  if(req.method==='HEAD')return res.end();
  createReadStream(file).on('error',()=>res.destroy()).pipe(res);
});
const check=process.argv[2]==='--local-check';
let email='';
if(!check){
  const prompt=createInterface({input:process.stdin,output:process.stdout});
  email=(await prompt.question("Friend's email for Cloudflare PIN access (blank cancels): ")).trim();
  prompt.close();
  if(!email)process.exit(0);
  if(!/^[a-z0-9_][a-z0-9_.+%-]*@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)){
    console.error('Enter one email address, without wildcards.');process.exit(1);
  }
}
server.on('error',e=>{console.error('Could not start the game:',e.message);process.exit(1);});
server.listen(5275,'127.0.0.1',()=>{
  console.log('Host game on this Mac only:',host);
  if(check)return;
  // Never fall back to an unrestricted tunnel if the installed CLI lacks email access.
  const tunnel=spawn('cloudflared',['tunnel','--url',host,'--allowed-mail',email],{stdio:['ignore','pipe','pipe']});
  const read=async stream=>{
    for await(const line of createInterface({input:stream})){
      const match=line.match(/https:\/\/([a-z0-9-]+\.trycloudflare\.com)\b/i);
      if(!remote&&match){
        remote=match[1].toLowerCase();
        console.log('\nSend your friend this link: https://'+remote);
        console.log('Your friend signs in with their email PIN. You use '+host);
        console.log('Play with friends → use different nicknames. Suggested room:',randomBytes(4).toString('hex'));
        console.log('Choose Join room, then Enter the game. Keep this Mac awake. Control-C ends the session.\n');
        spawn('open',[host],{stdio:'ignore'}).on('error',()=>console.log('Open the host address manually.'));
      }else if(/ERR|failed|unknown flag|flag provided but not defined/i.test(line))console.error(line);
    }
  };
  void read(tunnel.stdout);void read(tunnel.stderr);
  for(const signal of ['SIGINT','SIGTERM','SIGHUP'])process.on(signal,()=>tunnel.kill('SIGTERM'));
  tunnel.on('error',e=>console.error(e.message));
  tunnel.on('close',code=>{
    server.close();server.closeAllConnections();
    if(!remote)console.error('No link created. Check connectivity and run brew upgrade cloudflared if --allowed-mail is unavailable.');
    console.log('Remote playtest ended.');
    process.exitCode=code||0;
  });
});
