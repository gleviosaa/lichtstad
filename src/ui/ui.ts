import { ENIGMA_CSS } from './enigma-sheet';
import { touchMode } from '../core/touch-mode';
import { TouchControls } from './touch-controls';

import { shift } from '../game/tapes';
import { errands } from '../game/errands';
import { Directory } from './directory';
import { Conversation } from './conversation';
import { WorkPanel, WORK_CSS } from './work-panel';
import { SHEET_CSS, type Sheet } from './sheet';
import { ArrangeSheet, CatalogueSheet } from './home-sheets';
import { Phone } from './phone';
import { MenuSheet } from './menu-sheet';
import { CharacterPage, CHARACTER_CSS } from './character-page';
import { FriendsPage, friendsCard, FRIENDS_CSS, invited } from './friends-page';
import { BusSheet } from './bus-sheet';
import { WardrobeSheet } from './wardrobe-sheet';
import { HOMES } from '../game/homes';
import type { LifeSave } from '../game/life';
import { NextCard, NEXT_CSS, type NextSave } from './next-card';
import { titleText, type WorkSave } from '../game/work';
import type { WalletSave } from '../game/wallet';
import { destination,stores,type Venue } from '../game/venues';
import { STATIONS } from '../core/radio';
import { DYES, DYE_IDS, earned, type Dye } from '../game/dyes';
import { EASE, LEVEL_NAMES, setLevel, type Level } from '../game/ease';
import * as THREE from 'three';
import { KINDS, KIND_NAMES, type Kind } from '../world/weather';
import type { Game } from '../game/game';
import { PLACES, roomAt, startOf, type Place } from '../game/places';
import { Minimap, WorldMap } from './minimap';
import { GLOW_CSS, NearGlow } from './near-glow';
import { ICON } from './icons';
import { Sound } from '../core/audio';
import { byHand, en, lang, LANGS, pick, placeText, puzzleText, setLang, t, tx } from './text';
import { StoryUI, STORY_CSS } from './story-ui';
import { BoardSheet } from './board-sheet';
import type { EnigmaSave } from '../game/enigma/world';
import { TALES, type TaleSave } from '../game/tales';
import type { DaySave } from '../game/days';
import { FEASTS, type Feast, type FeastSave } from '../game/season';
import { NOTE_CSS, NoteSheet } from './note-sheet';
import { HOOP_CSS } from '../game/hoop';
import { CHAT, Talk, TALK_CSS } from './talk';
import { STEPS } from '../game/story';
import { GIFT, ITEMS } from '../game/items';
import { SETTINGS_CSS, settingsPanel, type Group } from './settings';
import { Photo, PHOTO_CSS } from './photo';
import { openReport, reporting, snapshot } from './report';
import { FEATS, type Tally } from '../game/feats';
import * as Q from '../render/quality';
import { DEEP, ID } from '../world/heightfield';

const KEY = 'lichtstad.save.1';
interface Save { enigma?: EnigmaSave; /** notes from the boards */ tales?: TaleSave; /** today's goals */ days?: DaySave; /** what the time of year brought */ season?: FeastSave; /** homes, vehicles, clothes, condition */ life?: LifeSave; /** colour of lantern and scarf, and those already announced */ dye?: Dye; dyes?: Dye[]; /** side jobs */ jobs?: Game['jobs']['tally']; /** most street lamps in one go */ lamps?: number; /** best chain of driving stunts */ stunt?: number; /** achievements: running totals and those earned */ tally?: Tally; feats?: string[]; /** car radio station, -1 off */ radio?: number; /** how hard the climbing is */ level?: Level; seen: string[]; done: string[]; lit: Record<string, number[]>; pos?: [number, number, number, number]; hours: number; quality: number; auto?: boolean; sens: number; vol: number; mus: number; story?: any; /** hidden places entered so far */ caves?: string[]; fov?: number; sway?: number; /** picture settings, see render/quality.ts */ gfx?: Partial<Q.Quality>; /** 0 everything, 1 only what matters right now, 2 nothing */ /** weather the player has fixed, or 'auto' */ sky?: string; hudMode?: number; /** the lines of the chat do not fade */ chatKeep?: boolean; text?: number; inv?: boolean; /** the purse and what has been paid into it */ wallet?: WalletSave; /** shifts, grades and the chosen title */ work?: WorkSave; /** the card with suggestions */ next?: NextSave }
const CSS = `
.cnt{position:absolute;left:0;right:0;top:24%;text-align:center;font:700 min(26vh,190px)/1 Georgia,serif;color:#ffdca6;text-shadow:0 0 40px #0009,0 2px 10px #000a;pointer-events:none;opacity:0}.cnt.go{animation:cnt 1s ease-out both}@keyframes cnt{0%{opacity:0;transform:scale(1.35)}18%{opacity:1;transform:none}70%{opacity:1}100%{opacity:0;transform:scale(.94)}}.fst p{margin:4px 0 10px;line-height:1.5}
#ui{position:fixed;inset:0;pointer-events:none;color:#f4efe4;font:15px/1.45 ui-sans-serif,-apple-system,"Segoe UI",system-ui,sans-serif;user-select:none;-webkit-user-select:none}
#ui .serif{font-family:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif}
#ui button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;pointer-events:auto}
#ui button:focus-visible{outline:2px solid #ffc46b;outline-offset:2px}
.hud{position:absolute;inset:0;transition:opacity .35s}.off{opacity:0!important;pointer-events:none!important}.off *{pointer-events:none!important}
.mm{position:absolute;right:20px;top:20px;width:232px;text-align:center;filter:drop-shadow(0 4px 14px rgba(0,0,0,.45))}.mm canvas{display:block;pointer-events:auto}.mm .pl{margin-top:4px;font-weight:600;font-size:15px;text-shadow:0 1px 5px #000,0 0 2px #000}
.qs{position:absolute;right:20px;top:294px;width:250px;padding:12px 14px;background:rgba(14,17,21,.72);border-radius:8px;transition:opacity .3s}.qs h3{margin:0 0 2px;font-size:19px;font-weight:600;color:#ffd08a}.qs p{margin:4px 0 8px;font-size:14px;color:#ddd6c7}.qs .dots{display:flex;gap:6px;align-items:center;font-size:13px;color:#cfc8b8}.dot{width:11px;height:11px;border-radius:50%;border:1.5px solid #ffc46b}.dot.on{background:#ffc46b;box-shadow:0 0 9px #ffb45a}
.pr{position:absolute;left:50%;bottom:17%;transform:translateX(-50%);padding:8px 16px;background:rgba(14,17,21,.78);border-radius:8px;white-space:nowrap;transition:opacity .2s}
kbd{display:inline-block;min-width:20px;padding:1px 7px;margin-right:8px;text-align:center;font:600 13px ui-sans-serif,system-ui;background:#f4efe4;color:#14181d;border-radius:4px;box-shadow:0 2px 0 #a59c88}
.bn{position:absolute;left:50%;top:17%;transform:translateX(-50%);text-align:center;transition:opacity .6s;text-shadow:0 2px 14px rgba(0,0,0,.75),0 0 3px rgba(0,0,0,.6)}.bn .a{font-size:15px;color:#ffd08a}.bn .b{font-size:46px;line-height:1.12}.bn .c{font-size:17px}
.hint{position:absolute;left:20px;bottom:18px;font-size:13px;color:#f4efe4;display:flex;gap:6px;flex-wrap:wrap;max-width:60vw}.hint span{padding:4px 10px 5px 5px;border-radius:7px;background:rgba(14,17,21,.62)}.hint kbd{margin-right:5px;font-size:12px}
.fade{position:absolute;inset:0;background:#0b0d10;opacity:0;transition:opacity .28s;display:grid;place-items:center;font-size:26px}
.scr{position:absolute;inset:0;pointer-events:auto;overflow:auto;transition:opacity .4s;background:linear-gradient(90deg,rgba(10,13,17,.93) 0,rgba(10,13,17,.80) 46%,rgba(10,13,17,.28) 100%)}
.scr .launch.in{padding:clamp(35px,10vh,125px) 6vw 32px;gap:18px;justify-content:center;align-items:flex-start}
.scr .launch h1{font-size:clamp(58px,10vw,138px);letter-spacing:-.055em;color:#fff4dc;text-shadow:0 5px 50px #ffa34c55}
.launch .eyebrow{letter-spacing:3px;font-size:11px;color:#ffd18f;font-weight:650}
.launch .tease{margin:0 0 3px;color:#f6dcb3;font-size:15px}
.launch .sub{line-height:1.55;margin-bottom:12px}
.launch .sources{color:#d8d1c4;font-size:11px;line-height:1.5;margin-top:3vh}
.launch details{width:100%;border-top:1px solid #ffffff24;padding-top:12px}
.launch details[open]{background:#121c24ca;padding:16px;box-sizing:border-box;border-radius:12px}
.launch summary{cursor:pointer;font-size:16px;font-weight:500;color:#fff2d6}
.launch details[open] summary{margin-bottom:14px}
#ui .launch .shift{border:1px solid #ffcf8866;font-size:16px;background:#1a2934c9}
.scr .in{box-sizing:border-box;min-height:100%;max-width:min(1240px,96vw);padding:5vh 4vw 32px;display:flex;flex-direction:column;gap:14px}.scr h1{margin:0;font-weight:500;font-size:clamp(50px,8vw,92px);line-height:1;color:#ffdca6;text-shadow:0 0 44px rgba(255,170,70,.45)}.scr h2{margin:0;font-weight:500;font-size:26px}.scr .sub{margin:0;font-size:18px;max-width:34em}
.row{display:flex;gap:12px;flex-wrap:wrap;align-items:center}#ui .big{background:#ffc46b;color:#14181d;font-weight:650;font-size:17px;padding:11px 26px;border-radius:7px}#ui .big:hover{background:#ffd493}#ui .sec{border:1px solid rgba(244,239,228,.45);padding:10px 20px;border-radius:7px}#ui .sec:hover{border-color:#ffc46b;color:#ffd08a}
.gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(232px,1fr));gap:8px}#ui .pc{display:grid;grid-template-columns:40px 1fr auto;gap:12px;align-items:center;text-align:left;padding:9px 12px;border-radius:8px;background:rgba(40,46,54,.72)}#ui .pc:hover,#ui .pc:focus-visible{background:rgba(255,196,107,.22)}.pc svg{width:26px;height:26px;padding:7px;border-radius:50%;background:#14181d;border:1.5px solid #ffc46b;fill:#ffd08a}.pc b{display:block;font-weight:600}.pc small{display:block;font-size:13px;color:#d5cdbd;line-height:1.3}.pc kbd{margin:0}
.bar{height:4px;background:rgba(244,239,228,.22);border-radius:3px;overflow:hidden;max-width:420px}.bar i{display:block;height:100%;width:0;background:#ffc46b;transition:width .25s}
.set{display:grid;grid-template-columns:170px minmax(150px,300px) auto;gap:10px 16px;align-items:center}.set input{accent-color:#ffc46b;width:100%}.seg{display:flex;gap:6px}#ui .seg button{padding:5px 13px;border-radius:6px;border:1px solid rgba(244,239,228,.35)}#ui .seg .on{background:#ffc46b;color:#14181d;border-color:#ffc46b}
.mv{display:grid;grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:6px 40px;align-items:start}.mv section>div{display:grid;grid-template-columns:150px 1fr;gap:12px;padding:7px 0;border-top:1px solid rgba(244,239,228,.13);font-size:14.5px;line-height:1.4}.mv section>div>b{font-weight:400;white-space:nowrap}.mv section>div kbd{margin-right:4px}.mv h2{margin-bottom:8px}
.keys{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:6px 18px;font-size:14px}
.wm{position:absolute;inset:0;width:100%;height:100%;pointer-events:auto}.aim .directory{display:none!important}.aim .mh{display:flex!important}.aim .mh h2{display:none}.aim .mh span{display:block!important;position:fixed;left:50%;top:14px;transform:translateX(-50%);background:rgba(16,21,26,.9);border-radius:10px;padding:9px 14px;color:#fff}.mh{position:absolute;left:0;right:0;top:0;padding:16px 24px;display:flex;justify-content:space-between;align-items:center;gap:20px;background:linear-gradient(rgba(10,13,17,.85),transparent);pointer-events:none}.mh span{font-size:14px}
.hud.in:not(.shop) .ob,.hud.in .mk{opacity:0}.hud.in .qs{top:20px}.hud.in .mm .pl{visibility:hidden}
.job{position:absolute;left:50%;top:26px;transform:translateX(-50%);padding:9px 20px;border-radius:99px;background:rgba(14,17,21,.72);font-size:17px;font-weight:600;color:#ffd9a0;font-variant-numeric:tabular-nums;white-space:pre;transition:opacity .3s}.job.off,.stu.off{opacity:0}.stu{position:absolute;left:50%;top:160px;transform:translateX(-50%);font-size:27px;font-weight:700;color:#ffd9a0;text-shadow:0 2px 8px rgba(0,0,0,.75),0 0 2px #000;font-variant-numeric:tabular-nums;white-space:pre;transition:opacity .35s}
.spd{position:absolute;right:30px;bottom:24px;width:190px;height:150px;transition:opacity .35s,transform .35s;text-shadow:0 1px 6px rgba(0,0,0,.75)}.spd.off{opacity:0;transform:translateY(14px)}.spd svg{position:absolute;inset:0;overflow:visible;filter:drop-shadow(0 1px 4px rgba(0,0,0,.55))}.spd b{position:absolute;left:0;right:0;top:52px;text-align:center;font-size:52px;line-height:1;font-weight:600;font-variant-numeric:tabular-nums}.spd i{position:absolute;left:0;right:0;top:104px;text-align:center;font-style:normal;font-size:14px;color:#e6dccb}.spd u{position:absolute;top:66px;text-decoration:none;font-size:22px;color:#6dff8a;opacity:0}.spd u.on{opacity:1}
/* immersive display: the city first; goal, map and bag come up for a moment when they have something to say */
.hud.imm .mm,.hud.imm .ob,.hud.imm .wl,.hud.imm .bag,.hud.imm .hint,.hud.imm .mk,.hud.imm .qs{opacity:0;transition:opacity .7s}.hud.imm.peek .mm,.hud.imm.peek .ob,.hud.imm.peek .wl,.hud.imm.peek .bag,.hud.imm.peek .qs:not(.off),.hud.imm.peek .mk{opacity:1}.hud.imm:not(.peek) .mm canvas{pointer-events:none}
.t1 .dg .tx,.t1 .pr{font-size:21px}.t1 .cp p{font-size:31px}.t1 .ts{font-size:19px}.t1 .ob .go{font-size:20px}.t1 .hint{font-size:15px}.t2 .dg .tx,.t2 .pr{font-size:25px}.t2 .cp p{font-size:36px}.t2 .ts{font-size:22px}.t2 .ob .go{font-size:23px}.t2 .hint{font-size:17px}
@media(max-width:760px){.mm{transform:scale(.72);transform-origin:100% 0}.qs{display:none}.set{grid-template-columns:1fr}.hint{display:none}}
@media(prefers-reduced-motion:reduce){#ui *{transition:none!important}}
`;
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '', on?: () => void) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; if (on) e.addEventListener('click', on); return e; };

const L2 = (p: [string, string]) => pick(p);
const LEVEL_NOTES: Record<Level, [string, string]> = { easy: ['Dar basamaklara geniş tahtalar serilir, asansörler yavaşlar, kenarlar seni tutar, ışık ipi hiç bitmez.', 'Wide boards on narrow steps, slow lifts, edges that hold you, and a rope of light that never runs out.'], normal: ['Çok dar basamaklarda tahta var. Eller kenarı kendiliğinden yakalar, iki fener arasında üç ip hakkın olur.', 'Boards on the narrowest steps. Your hands catch edges by themselves, and you get three pulls of the rope between lanterns.'], hard: ['Tahta yok, ip yok, rüzgâr sert. Montajcılar nasıl çıktıysa sen de öyle çıkarsın.', 'No boards, no rope, full wind. You climb the way the fitters did.'] };

export class UI {
  private controls?: TouchControls;
  root = document.getElementById('ui')!; private hud = h('div', 'hud off'); private mini!: Minimap; private map!: WorldMap; private place = h('div', 'pl'); private qs = h('div', 'qs off'); private pr = h('div', 'pr off'); bn = h('div', 'bn off'); private hint = h('div', 'hint'); private fade = h('div', 'fade serif'); private scr = h('div', 'scr'); private mapBox = h('div', 'off'); private bar!: HTMLElement; private step!: HTMLElement;
  private talk!:Talk;private glow!:NearGlow;private conversation!:Conversation;private work!:WorkPanel;private next!:NextCard;private purse=h('div','wl');private shown=NaN;private flash=0;
  mode: 'sheet' | 'work' | 'encounter' | 'load' | 'title' | 'play' | 'menu' | 'map' | 'focus' | 'choice' | 'scene' | 'photo' = 'load'; photo!: Photo; private tale!: StoryUI; private tQs = 0; private cave = 0; private save: Save; private bnT = 0; private queue: [string, string, string, THREE.Vector3?][] = []; busy = false; private pick: Place | null = null; private hidden = false; private tSave = 0; private tMini = 0; private lastPr = ''; private lastQs = ''; private orbit = 0;
  private snd!: Sound;
  constructor(private g: Game) { this.snd = new Sound(g);
    const st = h('style'); st.textContent = CSS + STORY_CSS + SETTINGS_CSS + PHOTO_CSS + WORK_CSS + NEXT_CSS + SHEET_CSS + CHARACTER_CSS + FRIENDS_CSS + ENIGMA_CSS + NOTE_CSS + TALK_CSS + HOOP_CSS + GLOW_CSS; document.head.append(st); const d: Save = { seen: [], done: [], lit: {}, hours: 15.2, quality: touchMode ? 0 : 2, sens: 1, vol: 0.7, mus: 0.5 }; try { this.save = { ...d, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { this.save = d; }
    setLevel(this.save.level ?? 'normal'); this.snd.station = this.save.radio ?? 0;  this.root.append(this.hud, this.mapBox, this.scr, this.fade); this.mapBox.style.cssText = 'position:absolute;inset:0;transition:opacity .25s'; this.title(); document.documentElement.lang = lang;
  }
  progress(p: number, s: string) { if (this.bar) { this.bar.style.width = Math.round(p * 100) + '%'; this.step.textContent = en(s); } }
  private state = (p: Place): 'new' | 'seen' | 'done' => (p.puzzle && this.save.done.includes(p.puzzle) ? 'done' : this.save.seen.includes(p.id) ? 'seen' : 'new');
  private cards(go: (p: Place) => void) { const g = h('div', 'gr'); PLACES.forEach((p) => { const b = h('button', 'pc', `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${ICON[p.icon]}"/></svg><span><b>${p.name}</b><small>${pick([p.tr, p.en])}</small></span>`, () => go(p)); b.dataset.place = p.id; g.append(b); }); return g; }
  private keys() {
    if(touchMode){
      const tips=[
        tx('Sol çubukla yürü, kenarına iterek koş. Ekranı kaydırarak etrafa bak.', 'Move with the stick and push to its edge to sprint. Swipe the view to turn.'),
        tx('Kullan ile konuş, dükkâna veya araca gir. Havadayken tekrar zıplayarak süzül, bir daha basınca düşersin.', 'Tap Use to talk, enter shops or get in a car. Tap Jump again in the air to glide, and once more to fall.'),
        tx('Araçta çubuğu ileri veya geri it, yanlara çekerek dön. Freni basılı tut.', 'In a car, push forward to accelerate or back to reverse. Steer sideways and hold Brake to stop.'),
        tx('Haritada iki parmakla yakınlaştır. Bulmacalarda dokun, sürükle veya ters işlem için basılı tut.', 'Pinch the map to zoom. Tap or drag puzzle controls. Hold a dial or digit for the reverse action.'),
        tx('Arkadaşlarınla buluşmak için … → Meydana git seç.', 'To meet friends, tap … and choose Meet at square.')
      ];
      return h('div','touch-help',tips.map(tip=>'<p>'+tip+'</p>').join(''));
    }
    const K: [string, string][] = [['W A S D', 'k_move'], ['Shift', 'k_run'], ['Space', 'k_jump'], ['B', 'k_bike'], ['F', 'k_bell'], ['C', 'k_roll'], ['Q', 'k_rope'], ['Q', 'k_lamp'], ['E', 'k_car'], ['E', 'k_e'], ['Enter', 'k_enter'], ['V', 'k_sign'], ['J', 'k_j'], ['O', 'k_phone'], ['I', 'k_i'], ['R', 'k_r'], ['M', 'k_m'], ['L', 'k_l'], ['[ &nbsp;]', 'k_t'], ['N', 'k_n'], ['T', 'k_goal'], ['G', 'k_give'], ['U', 'k_cave'], ['P', 'k_photo'], ['K', 'k_report'], ['Z', 'k_z'], ['H', 'k_h'], ['Tab', 'k_tab'], ['Esc', 'k_esc']]; return h('div', 'keys', K.map(([k, s]) => `<span><kbd>${k}</kbd>${t(s)}</span>`).join('') + `<small style="grid-column:1/-1;margin-top:10px;color:#cfc7b8">${t('credits')}</small>`); }
  private title() {
    const box = h('div', 'in launch'); box.append(h('div','eyebrow','EINDHOVEN  &nbsp; / &nbsp;  NL  &nbsp; + &nbsp;  51°26′ N  5°29′ E'),h('h1', 'serif', 'Lichtstad'), h('p', 'sub', t('tag'))); const ready = this.mode !== 'load'; const row = h('div', 'row');
    if (ready) { const has = !!this.save.pos; row.append(h('button', 'big', has ? t('cont') : t('play'), () => this.begin(null))); row.append(h('button','sec shift',shift()+'  ↗',()=>{this.g.input.lock();this.scr.classList.add('off');this.visit(this.g.night.next??stores[0]);}));row.append(h('button','sec shift',tx('Karakterin','Your character'),()=>this.character()));box.append(row,friendsCard(this.g,()=>this.together()),h('p','tease',tx('Altı dükkân. Altı kaset. Şehrin kayıp yayınını bul.','Six shops. Six tapes. Find the city’s lost broadcast.'))); const lv = h('div', 'row'); lv.style.marginTop = '14px'; const say = h('small', '', L2(LEVEL_NOTES[EASE.level])); say.style.cssText = 'color:#cfc7b8;font-size:14px;max-width:46ch'; const sg = h('div', 'seg'); sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', tx('Zorluk', 'Difficulty')); for (const l of ['easy', 'normal', 'hard'] as const) { const b = h('button', l === EASE.level ? 'on' : '', L2(LEVEL_NAMES[l]), () => { this.level(l); [...sg.children].forEach((e, i) => { const y = (['easy', 'normal', 'hard'] as const)[i] === l; e.classList.toggle('on', y); e.setAttribute('aria-pressed', String(y)); }); say.textContent = L2(LEVEL_NOTES[l]); }); b.setAttribute('aria-pressed', String(l === EASE.level)); sg.append(b); } lv.append(h('b', '', tx('Zorluk', 'Difficulty')), sg, say); box.append(lv,this.langBtn(()=>this.title())); } else { const l = h('div'); this.step = h('div', '', t('loading')); this.step.style.marginBottom = '8px'; const b = h('div', 'bar', '<i></i>'); this.bar = b.firstChild as HTMLElement; l.append(this.step, b); box.append(l); }
    if(ready){
      const section=(title:string,node:HTMLElement)=>{const a=h('details');a.append(h('summary','',title),node);box.append(a);};
      if(touchMode)box.append(h('small','touch-help',tx('Sol çubukla yürü, kenarına iterek koş. Ekranı kaydırarak etrafa bak. Kullan ile etkileşime geç.', 'Move with the left stick. Push to its edge to run. Swipe the view to look around and tap Use to interact.')));
      section(t('starts'),this.cards(p=>this.begin(p)));section(t('ctrl'),this.keys());
    }
    const credits=h('small','sources');credits.append('© 3DBAG · PDOK · Gemeente Eindhoven · © OpenStreetMap contributors · ODbL');
    box.append(credits);this.scr.replaceChildren(box);
  }
  private langBtn(redo: () => void) { const s = h('div', 'seg'); for (const [l, name] of LANGS) s.append(h('button', l === lang ? 'on' : '', name, () => { setLang(l); document.documentElement.lang = l; this.hints(); redo(); })); return s; }
  /** called once the world is up */
  ready() {
    if (touchMode) this.controls = new TouchControls(this.g);
    this.conversation=new Conversation(this.root,()=>{this.g.night.release();this.g.player.frozen=false;this.resume()});
    this.g.night.talk=(...args)=>{
      if(this.mode!=='play'&&this.mode!=='encounter')return;
      this.mode='encounter';this.g.input.enabled=false;this.g.input.unlock();this.g.player.frozen=true;
      this.hud.classList.add('off');this.conversation.show(...args);
    };
    const W=this.g.work;this.work=new WorkPanel(this.g,this.root);
    this.next=new NextCard(this.g,this.save.next??={},()=>this.store(),()=>this.hud.querySelector('.ob'));
    W.on.open=()=>{this.mode='work';this.g.input.enabled=false;this.g.input.unlock();this.g.player.frozen=true;this.hud.classList.add('off');this.work.open();};
    W.on.close=()=>{this.work.close();this.g.player.frozen=false;this.resume();};
    W.on.store=()=>this.store();W.on.map=()=>this.openMap('work');
    this.g.night.street.setTime=h=>this.setHours(h);
    this.g.night.close=()=>this.conversation.dismiss();
    const g = this.g, base = import.meta.env.BASE_URL; this.mini = new Minimap(g, this.state); this.mini.onPick = (p) => this.travel(p); this.map = new WorldMap(g, base, this.state); this.map.onPick = (p) => { this.closeMap(); this.travel(p); }; const mm = h('div', 'mm'); mm.append(this.mini.el, this.place); this.g.drive.on.toast = (s) => this.g.quest.on.toast?.(s); this.g.police.on.bust = (p, y) => void this.busted(p, y); this.g.trip.on.toast = (s) => this.g.quest.on.toast?.(s); this.g.trip.on.skip = (p, yaw, n, roomy) => { void this.go(p, yaw, n, 0.1, roomy); }; this.hud.append(this.jobEl, this.stuEl, this.sp.box, mm, this.purse, this.next.root, this.qs, this.pr, this.bn, this.hint); const mh = h('div', 'mh'); mh.append(h('h2', 'serif', t('map')), h('span', '', t('mapHint'))); (mh.firstChild as HTMLElement).style.cssText = 'margin:0;font-weight:500;font-size:28px'; this.directory=new Directory(g,this.map,()=>{this.closeMap();this.resume()},v=>void this.visit(v));
    this.mapBox.append(this.map.el,mh,this.directory.root); this.hints(); addEventListener('resize', this.measure);
    this.snd.wire(); { const F = this.g.feats; F.tally = this.save.tally ??= {}; F.quiet = !this.save.feats; F.got = new Set(this.save.feats ?? []); F.on.got = (f, n) => { this.save.feats = [...F.got]; this.snd.found(); this.banner(tx('Başarım', 'Achievement') + ` · ${n} / ${FEATS.length}`, L2(f.name), L2(f.how)); this.store(); }; }
    this.g.lampRun.best = this.save.lamps ?? 0; { const T = this.g.stunts; T.best = this.save.stunt ?? 0; T.on.bank = (_n, best) => { this.snd.bank(best); if (best) { this.save.stunt = T.best; this.store(); } }; T.on.miss = (x, y, z, car) => { this.snd.whoosh(); if (car) this.snd.at('honk', x, y, z); }; T.on.lost = () => this.snd.bank(false, true); } if (this.save.dye) this.g.hero.dye(DYES[this.save.dye]);
    if(localStorage.getItem('lichtstad.scarf'))g.friends.scarf(g.hero,Number(localStorage.getItem('lichtstad.scarf'))); { const J = this.g.jobs; if (this.save.jobs) J.tally = { ...J.tally, ...this.save.jobs }; J.on.say = (s) => this.g.quest.on.greet?.(s, null as any); J.on.store = () => { this.save.jobs = J.tally; this.store(); }; J.on.end = (k, a, b) => this.banner(k === 'post' ? tx('Posta turu bitti', 'Post round finished') : tx('Vardiya bitti', 'Shift finished'), a, b); } this.g.lampRun.on.end = (n, m, b) => { this.banner(tx('Fener koşusu', 'Lamp run'), tx(`${n} fener · ${m} m`, `${n} lamps · ${m} m`), b ? tx('En iyi koşun', 'Your best run') : tx(`En iyi: ${this.g.lampRun.best}`, `Best: ${this.g.lampRun.best}`)); if (b) { this.save.lamps = n; this.store(); } }; this.snd.vol = this.save.vol; this.snd.music = this.save.mus; const q = g.quest, S = g.story; g.snd = this.snd; g.traffic.honk = (p) => { if (p.distanceTo(g.hpos) < 30) this.snd.honk('car'); }; q.on = { lantern: (p, i) => { this.snd.lantern(); if (p.city) g.enigmas.lamp(p); else (this.save.lit[p.id] ??= []).includes(i) || this.save.lit[p.id].push(i); this.store(); if (!p.free) this.banner(t('lantern'), '', `${p.lanterns.filter((l) => l.lit).length} / ${p.lanterns.length}`); }, chest: (p) => { this.snd.chest(); if (p.city) { const r = g.enigmas.opened(p); this.banner(r.moon ? tx('☾ Ay kelebeği', '☾ Moon moth') : tx('Sokak parkuru bitti', 'Street course complete'), puzzleText(p)[0], (r.pay ? `€${r.pay} · ` : '') + `${g.enigmas.climbed.size} / ${g.enigmas.list.length}`); return; } if (!this.save.done.includes(p.id)) this.save.done.push(p.id); S.opened(p.id); this.store(); if (p.hidden) { this.banner(tx('Gizli yer çözüldü', 'Hidden place solved'), puzzleText(p)[0], `${q.secrets.filter((x) => x.done).length} / ${q.secrets.length} ${tx('cam negatif', 'glass plates')}`); return; } this.banner(p.bonus ? tx('Usta parkuru tamamlandı', 'Master course complete') : p.id === 'find' ? '' : t('done'), p.bonus || p.id !== 'find' ? puzzleText(p)[0] : '', p.bonus || p.id === 'find' ? '' : `${this.tale.filaments} / 12 ${t('nofilament')}`); }, turn: () => this.snd.turn(), secret: (p) => { this.snd.found(); (this.save.caves ??= []).includes(p.id) || this.save.caves.push(p.id); this.store(); this.queue.length = 0; this.bnT = Math.min(this.bnT, 0.3); this.banner(tx('Gizli bir yer buldun', 'You found a hidden place'), puzzleText(p)[0], placeText(p.place)); }, enter: (p) => this.banner(placeText(p.place), puzzleText(p)[0], p.bonus ? tx('Usta parkuru', 'Master course') : p.city ? (g.enigmas.night(p) ? tx('☾ Bu gece fenerleri yeniden sönük', '☾ Its lamps are dark again tonight') : tx('Sokak parkuru', 'Street course') + ' · ' + '★'.repeat(p.stars)) : '', true), prompt: (s) => { const k = !s || this.mode !== 'play' ? '' : s[0] === '!' ? s.slice(1) : `<kbd>E</kbd>${s}`; if (k !== this.lastPr) { this.lastPr = k; if (k) this.pr.innerHTML = k; this.pr.classList.toggle('off', !k); } } };
    S.load(this.save.story);g.night.wardrobe.restore();g.work.load(this.save.work); for (const id of this.save.done) { if (GIFT[id]) S.items.add(GIFT[id]); if (STEPS.some((s) => s.pz === id)) S.flags.add('done:' + id); } while (STEPS[S.at] && S.flags.has('done:' + STEPS[S.at].pz)) S.at++; S.perks(); /* after the flags, the side jobs and finished riddles: they decide what has been paid */ g.wallet.load(this.save.wallet); g.life.load(this.save.life); g.life.on.store = () => this.store(); g.homes.ready(); g.garage.restore(); g.cafe.on.menu = () => this.show(new MenuSheet(g)); g.trip.bus.onBoard = (i) => this.show(new BusSheet(g, i)); g.night.wardrobe.on.open = (i) => this.show(new WardrobeSheet(g, i)); g.homes.on.edit = () => this.show(new ArrangeSheet(g)); g.homes.on.buy = (id) => this.show(new CatalogueSheet(g, id)); this.tale = new StoryUI(g, { mode: '', bn: this.bn, hud: this.hud, snd: this.snd, store: () => this.store(), titles: () => this.bnT > 0.5 || this.queue.length > 0, setHours: (x) => this.setHours(x), setMode: (m) => { this.mode = m; if (m === 'play') { this.hud.classList.toggle('off', this.hidden); this.store(); } }, travel: async (id) => { this.mode = 'play'; await this.travel(PLACES.find((p) => p.id === id)!); } }); Object.defineProperty((this.tale as any).h, 'mode', { get: () => this.mode });
    for (const id of this.save.caves || []) q.found.add(id); for (const p of q.list) { if (!p.free) p.onSolved = () => { if (!p.done) this.snd.lantern(); }; if (this.save.done.includes(p.id)) q.complete(p, true); else for (const i of this.save.lit[p.id] || []) if (p.lanterns[i]) q.light(p, i, true); }
    this.talk = new Talk(g, { toast: (s) => this.tale.toast(s, 6), ding: () => this.snd.blip('you'), keep: (on) => this.chatKeep(on) }); CHAT.keep = !!this.save.chatKeep; this.glow = new NearGlow(g, (s) => this.tale.toast(s, 5)); this.root.prepend(this.glow.el); this.root.append(this.talk.root, this.talk.wheel, this.talk.card); g.company.on.game = (f, x, first) => g.tables.agreed(f, x, first); g.company.on.note = (f, m) => g.tables.hear(f, m); g.enigmas.load(this.save.enigma); g.enigmas.on.store = () => { this.save.enigma = g.enigmas.save(); this.store(); }; { const D = g.days; D.on = { store: () => { this.save.days = D.save(); this.store(); }, seen: () => this.save.seen, won: (_a, pay, all) => { this.snd.found(); this.banner(tx('Bugünün hedefleri', 'Goals of the day') + ` · ${3 - D.left} / 3`, all ? tx('Hepsi tamam', 'All three done') : tx('Bir hedef tamam', 'One goal done'), `+€${pay}`); } }; D.load(this.save.days); }
    { const E = g.season; E.load(this.save.season); E.ev = { store: () => { this.save.season = E.save(); this.store(); }, hours: (v) => this.setHours(v), banner: (a, b, c) => this.banner(a, b, c), digit: (s) => { if (this.cntEl.textContent === s) return; this.cntEl.textContent = s; this.cntEl.classList.remove('go'); void this.cntEl.offsetWidth; this.cntEl.classList.toggle('go', !!s); } }; this.hud.append(this.cntEl); }
    { const T = g.tales; T.load(this.save.tales); T.ev = { store: () => { this.save.tales = T.save(); this.store(); }, open: (t) => this.show(new NoteSheet(g, t)), won: (t) => this.banner(tx('Pano', 'Notice board') + ` · ${T.done.size} / ${TALES.length}`, tx(...t.name), tx(...t.end)) }; } g.tables.on.choose = () => this.show(new BoardSheet(g)); g.company.on.go = (p, yaw, n) => void this.go(p, yaw, n);
    this.photo = new Photo(g, this.root, () => this.resume());
    this.setHours(this.save.hours); if (this.save.sky && KINDS.includes(this.save.sky as Kind)) g.atmo.weather.set(this.save.sky as Kind, true); if (touchMode) Q.mobilePreset(); else if (!this.save.gfx) Q.usePreset((['low', 'medium', 'high'] as const)[this.save.quality] ?? 'high'); else Q.load(this.save.gfx); Q.apply(g); this.look(); if (this.save.hudMode) this.hudMode(this.save.hudMode); g.input.enabled = false; g.input.onLock = (l) => { if (l || this.mode !== 'play' || this.busy) return; if (this.talk.typing || this.talk.picking) { this.talk.shut(); this.talk.close(); } else this.menu(); }; g.canvas.addEventListener('mousedown', () => { if (this.mode === 'play') g.input.lock(); }); addEventListener('keydown', (e) => this.key(e)); addEventListener('beforeunload', () => this.store());
    this.mode = 'title'; const s = g.params.get('start'), p = this.pick || PLACES.find((q2) => q2.id === s) || null; if (p) this.begin(p); else { this.title(); if (invited()) this.together(); }
  }
  private indoors = false;
  private sized = false; private wheel = false; private seated = false; private hints() { const K = this.seated ? this.g.trip.skips ? [['C', 'k_view'], ['Enter', 'k_skipway'], ['E', this.g.trip.cab.in ? 'k_out' : 'k_off']] : [['C', 'k_view'], ['Enter', 'k_chat'], ['O', 'k_phone'], ['E', 'k_out']] : this.wheel ? [['W A S D', 'k_drive'], ['Space', 'k_hand'], ['F', 'k_horn'], ['C', 'k_view'], ['R', 'k_radio'], ['X', 'k_job'], ['E', 'k_out']] : this.indoors&&this.g.night?.current>=0 ? this.g.night.current>=6 ? [['M','k_m'],['O','k_phone'],['Esc','k_esc']] : [['M','k_m'],['J','k_j'],['Esc','k_esc']] : this.indoors ? [['J', 'k_j'], ['R', 'k_r'], ['Esc', 'k_esc']] : [['J', 'k_j'], ['B', 'k_bike'], ['M', 'k_m'], ['O', 'k_phone'], ['I', 'k_i'], ['Esc', 'k_esc']]; this.hint.innerHTML = K.map(([k, s]) => `<span><kbd>${k}</kbd>${t(s)}</span>`).join(''); this.measure(); }
  /** the key hints take one or two rows: what stands above them has to know */
  private measure = () => { const n = this.hint.offsetHeight; if (n) this.root.style.setProperty('--keys', n + 'px'); };
  private async begin(p: Place | null) { this.g.input.lock(); if (touchMode) this.g.enigmas.later(15); const first = !this.g.story.flags.has('intro') && !this.save.done.length && (!p || p.id === 'plein'); this.g.story.flags.add('intro'); if (first) { this.scr.classList.add('off'); await this.travel(PLACES[0], true); this.queue.length = 0; this.tale.intro(() => {}); return; } this.scr.classList.add('off'); const s = this.save.pos; if (p) await this.travel(p, true); else if (s) { const v = new THREE.Vector3(s[0], s[1] + 0.1, s[2]); /* saved inside a closed room: start again in front of its door */ const way = v.y < this.g.hf.at(v.x, v.z) - DEEP ? [...this.g.rooms.shops,...this.g.quest.list].find((r) => r.room?.box.containsPoint(v))?.doors.find((o) => o.inside) : null; if (way) await this.go(way.to.clone(), way.yaw + Math.PI, ''); else if (v.y < this.g.hf.at(v.x, v.z) - DEEP) await this.travel(PLACES[0], true); else await this.go(v, s[3], ''); } else await this.travel(PLACES[0], true); }
  /** fade, move, wait for the streamer, fade back */
  private async go(pos: THREE.Vector3, yaw: number, name: string, pitch = 0.1, roomy = false) {
    if (this.busy) return; this.busy = true; const g = this.g; this.queue.length = 0; this.bnT = 0; g.input.enabled = false; this.fade.textContent = name; this.fade.style.opacity = '1'; await new Promise((r) => setTimeout(r, 300)); g.fly = false; g.player.teleport(pos, yaw + Math.PI); g.rig.yaw = yaw; g.rig.pitch = pitch; g.rig.dist = 6; g.rig.snap(); g.cam.position.copy(pos).add(new THREE.Vector3(Math.sin(yaw) * 5, 2.4, Math.cos(yaw) * 5)); g.hold = pos.clone(); await g.settle(pos, 9000); if (roomy) pos = roomAt(g, pos, yaw); await new Promise((r) => setTimeout(r, 120)); g.player.teleport(pos, yaw + Math.PI); g.hold = null; g.rig.snap();
    this.mode = 'play'; g.fly = false; g.cam.fov = g.rig.fov; g.cam.updateProjectionMatrix(); this.scr.classList.add('off'); this.hud.classList.toggle('off', this.hidden); g.input.enabled = true; this.fade.style.opacity = '0'; this.busy = false; this.store();
  }
  /** the officer has a word with you; the car goes back to its owner */
  private async busted(p: THREE.Vector3, yaw: number) {
    const g = this.g, D = g.drive, car = D.rig; g.input.enabled = false; const q = p.clone(); /* the nearest pavement */ for (let i = 0; i < 500; i++) { const a = i * 2.4, r = 2.2 + i * 0.05, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, k = g.hf.id(x, z), y = g.hf.ground(x, z, p.y + 0.8); if ((k === ID.tiles || k === ID.plaza || i > 440) && Math.abs(y - p.y) < 1.2 && !g.ph.overlaps(new THREE.Vector3(x, y + 0.35, z), 0.4, 1.5)) { q.set(x, y + 0.1, z); break; } }
    await new Promise((r) => setTimeout(r, 500)); if (this.busy) { g.police.settle(); g.input.enabled = true; return; } setTimeout(() => { D.drop(); if (car) g.traffic.tow(car); g.police.settle(); }, 420); await this.go(q, yaw + Math.PI, car?.car.own !== undefined ? tx('“Burası pist değil, Fenerci.” Araban garaja çekiliyor.', '“This is not a race track, Lamplighter.” Your car is towed to the garage.') : tx('“Burası pist değil, Fenerci.” Araba sahibine dönüyor.', '“This is not a race track, Lamplighter.” The car goes back to its owner.'));
  }
  async travel(p: Place, first = false) { if (this.busy) return; const s = startOf(this.g, p); this.closeMap(); this.scr.classList.add('off'); await this.go(s.pos, s.yaw, p.name, s.pitch, true); if (!this.save.seen.includes(p.id)) this.save.seen.push(p.id); this.banner('', p.name, pick([p.tr, p.en]), true); void first; }
  setHours(v: number) { this.save.hours = ((v % 24) + 24) % 24; this.g.atmo.hours = this.save.hours; this.g.atmo.invalidate(); this.g.pipe.shadows.force = 4; }
  private level(l: Level) { this.save.level = l; setLevel(l); this.g.player?.moves.refill(); this.store(); }
  /** weather: automatic, or one kind that stays */
  private sky(v: string) { const W = this.g.atmo.weather; if (v === 'auto') W.resume(); else W.set(v as Kind); this.save.sky = v; this.store(); }
  private gfx(k: string, v: any) { Q.set(k as keyof Q.Quality, v as never); Q.apply(this.g); this.save.gfx = { ...Q.QUALITY }; this.redraw(); }
  /** the menu again, at the same place: one choice can change the others */
  private redraw() { const old = this.scr.querySelector('.sx'); if (old) old.replaceWith(settingsPanel(this.groups())); }
  private clockText() { const x = this.save.hours, m = Math.floor((x % 1) * 60); return `${String(Math.floor(x)).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
  banner(a: string, b: string, c: string, here = false) { this.queue.push([a, b, c, here ? this.g.hpos.clone() : undefined]); }
  private store() { const p = this.g.player; this.save.feats = [...this.g.feats.got]; this.g.feats.seen = PLACES.filter((q) => this.save.seen.includes(q.id)).length; if (this.mode !== 'load' && this.mode !== 'title' && this.back !== 'title' && p) { const q = this.g.work?.home ?? p.pos; this.save.pos = [q.x, q.y, q.z, this.g.rig.yaw]; } if (this.tale) { this.save.story = this.g.story.save(); this.save.wallet = this.g.wallet.save(); this.save.work = this.g.work.save(); this.save.life = this.g.life.save(); } try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch {} }
  /** diary, bag and master courses */
  private notebook(){
    const n=this.g.night,book=h('div','row');
    const open=(go:()=>void)=>{this.scr.classList.add('off');this.mode='play';go();};
    book.append(h('button','big',n.wardrobe.label(),()=>open(()=>n.wardrobe.open())));
    book.append(h('button','sec',shift()+'  '+n.count+' / 6',()=>n.count?open(()=>n.archive()):this.openStoryMap()));
    errands().forEach((a,i)=>book.append(h('button','sec',(n.flags.has('delivered:'+i)?'✓ ':n.activeIndex===i?'→ ':'')+a.title,()=>open(()=>n.offer(i)))));
    const W=this.g.work;
    if(W.title)book.prepend(h('small','',titleText(W.title)));
    book.append(h('button','sec',tx('İşler','Jobs')+'  '+W.shifts,()=>{this.scr.classList.add('off');this.openMap('work');}));
    if(W.titles().length)book.append(h('button','sec',tx('Unvan','Title')+(W.title?'  '+titleText(W.title):''),()=>open(()=>W.choose())));
    const tips=h('button','sec','',()=>{this.next.toggle();say();}),say=()=>{tips.textContent=tx('Sıradaki önerileri: ','Next-step suggestions: ')+(this.next.off?tx('kapalı','off'):tx('açık','on'));};say();book.append(tips);
    const repairs=[...n.flags].filter(s=>s.startsWith('repair:')).length;
    const art=[...n.flags].filter(s=>s.startsWith('art:')).length;
    book.append(h('small','',tx('Onarılan hat','Circuits restored')+'  '+repairs+'   ·   '+tx('Heykel','Sculptures')+'  '+art+'   ·   '+byHand(tx('Sokak lambalarına yaklaş ve E ile onar.','Approach a streetlight and press E to service it.'))));
    const list=n.observations;
    book.append(h('small','',tx('Doğa defteri','Field notes')+'  ·  '+list.length+(list.length>=5?'  ✓':' / 5')+'   '+(list.join(' · ')||tx('18 Septemberplein’de kediyi ara.','Look for the ginger cat on 18 Septemberplein.'))));
    return book;
  }
  private openStoryMap(){this.scr.classList.add('off');this.openMap();}
  private journal() { if (this.busy) return; this.mode = 'menu'; this.hud.classList.add('off'); this.g.input.enabled = false; this.g.input.unlock(); const box = h('div', 'in'), row = h('div', 'row'); row.append(h('button', 'big', t('resume'), () => this.resume())); box.append(h('h2', 'serif', tx('Günlük', 'Journal')), row,h('h2','serif',tx('Mahalleden hikâyeler','Neighbourhood stories')),this.notebook(),this.tale.journal()); this.scr.replaceChildren(box); this.scr.classList.remove('off'); this.scr.scrollTop = 0; }
  private menu(list = false) {
    if (this.busy) return; this.mode = 'menu'; this.hud.classList.add('off'); this.g.input.enabled = false; this.g.input.unlock(); this.store(); const box = h('div', 'in'); const row = h('div', 'row'); row.append(h('button', 'big', t('resume'), () => this.resume()), h('button', 'sec', t('map'), () => { this.scr.classList.add('off'); this.openMap(); }), this.who(), h('button', 'sec', tx('Hareketler ve tuşlar', 'Moves and keys'), () => this.moves()), h('button', 'sec', tx('Hata bildir', 'Report a bug'), () => this.report())); if(!this.g.rooms.inside&&!this.g.drive.in&&!this.g.trip.riding){
      const car=this.g.traffic.parkingSpot();
      if(car)row.append(h('button','sec',tx('Park yeri bul','Find a parked car'),()=>{
        this.scr.classList.add('off');this.g.input.lock();
        this.go(new THREE.Vector3(car.x,this.g.hf.at(car.x,car.z)+.12,car.z),car.yaw,tx('Park yeri','Parking'),.085);
      }));
    }
    box.append(h('h2', 'serif', t(list ? 'places' : 'paused')), row); if (list) box.append(this.cards((p) => this.travel(p)));
    else {
      box.append(friendsCard(this.g, () => this.together()), this.feasts(), settingsPanel(this.groups()), h('h2', 'serif', t('places')), this.cards((p) => this.travel(p)), h('h2', 'serif', t('ctrl')), this.keys()); let sure = false; const rs = h('button', 'sec', t('reset'), () => { if (!sure) { sure = true; rs.textContent = t('sure'); return; } localStorage.removeItem(KEY); this.mode = 'title'; this.save.pos = undefined; location.reload(); }); const r2 = h('div', 'row'); r2.append(rs); box.append(r2); }
    this.scr.replaceChildren(box); this.scr.classList.remove('off'); this.scr.scrollTop = 0;
  }
  private cntEl = h('div', 'cnt');
  /** events of the year: open on their own days, and from here on any other day */
  private feasts() {
    const box = h('div', 'fst'), E = this.g.season; box.append(h('h2', 'serif', tx('Mevsim etkinlikleri', 'Events of the year')));
    for (const f of FEASTS) {
      const d = ([m, q]: [number, number]) => new Date(2024, m - 1, q).toLocaleDateString({ tr: 'tr-TR', en: 'en-GB', nl: 'nl-NL' }[lang], { day: 'numeric', month: 'long' }), on = E.on === f, row = h('div', 'row');
      box.append(h('p', '', `<b>${tx(...f.name)}</b> · ${d(f.from)} – ${d(f.to)}<br>${tx(...f.what)}`)); row.append(h('button', 'sec', on ? tx('Oraya git', 'Go there') : tx('Şimdi dene', 'Try it now'), () => void this.feast(f))); if (on) row.append(h('button', 'sec', tx('Kaldır', 'Put it away'), () => { E.open(f, false); this.menu(); })); box.append(row);
    }
    return box;
  }
  private async feast(f: Feast) { this.g.season.open(f, true); this.scr.classList.add('off'); this.g.input.lock(); const x = f.x + 3.2, z = f.z + 12.6; await this.go(new THREE.Vector3(x, this.g.hf.at(x, z) + 0.15, z), Math.atan2(x - f.x, z - f.z), tx(...f.name), 0.02, true); }
  /** everything the lamplighter can do, by situation */
  private moves() {
    const K = (k: string) => k.split(' ').map((q) => `<kbd>${q}</kbd>`).join(''), S: [string, [string, string, string][]][] = [
      [tx('Yürürken', 'On foot'), [
        ['W A S D', 'Yürü, <kbd>Shift</kbd> ile koş', 'Walk, sprint with <kbd>Shift</kbd>'],
        ['Space', 'Zıpla', 'Jump'],
        ['Shift', 'Alçak duvara koş: elini dayar, üstünden geçersin', 'Sprint at a low wall: you put a hand on it and go over'],
        ['C', 'Yuvarlan', 'Roll'],
        ['E', 'Konuş, al, kullan, arabaya ya da trene bin, topa vur', 'Talk, take, use, get into a car or a train, kick a ball'],
        ['B F', 'Bisiklet, zil', 'Bicycle, bell'],
      ]],
      [tx('Tırmanırken', 'Climbing'), [
        ['Space', 'Havada tekrar bas: süzül. Süzülürken bas: kanadı kapat, düş (<kbd>C</kbd> de olur). Duvarın yanında: duvardan sıçra', 'Again in the air: glide. While gliding: close the wings and fall (<kbd>C</kbd> does it too). Beside a wall: jump off it'],
        ['Space', 'Kenarda asılıyken: yukarı çık. <kbd>A</kbd><kbd>D</kbd> ile kenar boyunca git', 'Hanging from an edge: pull yourself up. Move along it with <kbd>A</kbd><kbd>D</kbd>'],
        ['C', 'Kenarda dururken aşağı sark, asılıyken bırak', 'At an edge: lower yourself over it. While hanging: let go'],
        ['Q', 'Düşerken: ışık ipi seni son sağlam yere çeker', 'While falling: the rope of light pulls you back to your last safe place'],
        ['Q', 'Şehirde: ipi bir sokak lambasına at, lambadan lambaya uç', 'In the city: throw the rope at a street lamp and swing from lamp to lamp'],
        ['R', 'Son fenere dön', 'Back to the last lantern'],
      ]],
      [tx('Arabada', 'In a car'), [
        ['W A S D', 'Sür, <kbd>Space</kbd> el freni', 'Drive, <kbd>Space</kbd> is the handbrake'],
        ['E', 'İn. Hızla giderken: kapıdan atla, araba kendi başına gider', 'Get out. At speed: jump out rolling, the car goes on alone'],
        ['X', 'Posta turu veya yolcu taşıma', 'Deliver parcels or carry passengers'],
        ['C F R', 'Görüş, korna, radyo', 'View, horn, radio'],
        ['!', 'Kısa sürede birkaç kural çiğnersen polis gelir. Uzaklaş ya da gözden kaybol', 'Break a few rules in a short time and the police come. Get far away, or out of sight'],
      ]],
      [tx('Her zaman', 'Any time'), [
        ['M', 'Harita. Sağ tık: hedef bayrağı. <kbd>Z</kbd> küçük haritayı yaklaştırır', 'Map. Right click: a flag to go to. <kbd>Z</kbd> zooms the small map'],
        ['J', 'Günlük, çanta, başarımlar', 'Journal, bag, achievements'],
        ['I', 'İşler: vardiyalar, ücretler, seviyeler. Kurye turunu <kbd>X</kbd> bırakır', 'Jobs: shifts, pay, grades. <kbd>X</kbd> leaves a courier round'],
        ['Y ⌫', 'Sıradaki öneriyi göster, kapat', 'Show or close the next suggestion'],
        ['P', 'Fotoğraf modu', 'Photo mode'],
        ['H', 'Ekran yazılarını azalt veya kapat', 'Less on the screen, or nothing'],
        ['K', 'Çok düşünce sunulan kolay seviyeyi kabul et', 'Accept the easier level offered after many falls'],
      ]],
      [tx('Başkalarıyla', 'With others'), [
        ['V', 'Hareketler: selam ver, alkışla, dans et, otur, işaret et. Fareyle ya da <kbd>1</kbd><kbd>5</kbd> arası seç', 'Gestures: wave, clap, dance, sit, point. Pick with the mouse or <kbd>1</kbd> to <kbd>5</kbd>'],
        ['Enter', 'Odaya yaz. <kbd>↑</kbd><kbd>↓</kbd> hazır mesajlar', 'Write to the room. <kbd>↑</kbd><kbd>↓</kbd> for quick messages'],
        ['O', 'Telefonda Arkadaşlar: yanına git, sustur', 'Friends on the phone: go to them, mute them'],
        ['O', 'Telefonda Oyunlar: satranç ve dama masası, basket, ışık avı', 'Games on the phone: chess and draughts, basketball, the light hunt'],
        ['E', 'Oyun masasına otur, tahtaya bak. Potada topu kaldır, yeşilde bırak', 'Sit at a game table, look at the board. At a hoop raise the ball, let go in the green'],
      ]],
      [tx('Test sürümü', 'Test version'), [
        ['L', 'Yerlerin listesi: seçtiğine git', 'List of places: go to the one you pick'],
        ['T G', 'Hedefe git, gereken eşyayı al', 'Go to the goal, get the item it needs'],
        ['N U', 'Sonraki fener, sonraki gizli giriş', 'Next lantern, next hidden entrance'],
        ['[ ]', 'Saati değiştir', 'Change the time of day'],
      ]],
    ];
    const box = h('div', 'in'), row = h('div', 'row'); row.append(h('button', 'big', t('resume'), () => this.resume()), h('button', 'sec', tx('Menü', 'Menu'), () => this.menu())); box.append(h('h2', 'serif', tx('Hareketler ve tuşlar', 'Moves and keys')), row, h('div', 'mv', S.map(([n, L]) => `<section><h2 class="serif">${n}</h2>${L.map(([k, a, b]) => `<div><b>${K(k)}</b><span>${tx(a, b)}</span></div>`).join('')}</section>`).join(''))); this.scr.replaceChildren(box); this.scr.scrollTop = 0;
  }
  private resume() { this.mode = 'play'; this.hud.classList.toggle('off', this.hidden); this.scr.classList.add('off'); this.g.input.enabled = true; this.g.input.lock(); this.store(); }
  private sheet: Sheet | null = null;
  /** where a page goes back to */ private back: 'play' | 'title' | 'menu' = 'play';
  /** a window over the game: homes, shops, wardrobe, phone; a page can also be opened from the title and the menu */
  private show(s: Sheet, page?: HTMLElement) {
    if (this.busy || (this.mode !== 'play' && this.mode !== 'sheet' && !(page && (this.mode === 'title' || this.mode === 'menu')))) return; if (this.sheet) { this.sheet.shut(); this.sheet.root.remove(); this.g.rig.view = null; } if (this.mode !== 'sheet') this.back = this.mode as 'play' | 'title' | 'menu'; if (page) this.scr.classList.add('off');
    this.sheet = s; this.mode = 'sheet'; this.g.input.enabled = false; this.g.input.unlock(); this.g.player.frozen = true; this.hud.classList.add('off'); this.root.append(page ?? s.root); s.close = () => this.hide(s); s.open();
  }
  private camera() { if (this.g.quest.talking || this.g.rooms.busy) return; this.mode = 'photo'; this.hud.classList.add('off'); this.photo.open(); }
  private phone() {
    if (this.g.quest.talking || this.g.rooms.busy || this.g.drive.driving && this.g.drive.pace > 3) return;
    this.show(new Phone(this.g, { map: () => this.openMap(), jobs: () => this.openMap('work'), taxi: (p) => { const s = startOf(this.g, p); this.g.trip.cab.call({ x: p.start?.[0] ?? p.x, z: p.start?.[1] ?? p.z, name: p.name, at: s }); }, aim: () => this.aimTaxi(), camera: () => this.camera(), settings: () => this.menu(), character: () => this.character(), room: () => this.together(), home: (id) => { const h = HOMES.find((q) => q.id === id)!, x = h.x + Math.sin(h.yaw) * 3, z = h.z + Math.cos(h.yaw) * 3; this.g.trip.cab.call({ x, z, name: pick(h.n), at: { pos: new THREE.Vector3(x, this.g.hf.at(x, z) + 0.15, z), yaw: h.yaw } }); } }));
  }
  private hide(s: Sheet) { if (this.sheet !== s) return; s.shut(); s.root.remove(); this.sheet = null; this.g.rig.view = null; this.g.player.frozen = false; const back = this.back; this.back = 'play'; if (back === 'play') { this.resume(); return; } if (back === 'menu') { this.mode = 'play'; this.menu(); return; } this.mode = 'title'; this.title(); this.scr.classList.remove('off'); this.store(); }
  /** the button to the character page; not from inside a vehicle */
  private who() { const g = this.g, b = h('button', 'sec', tx('Karakterin', 'Your character'), () => this.character()); if (g.drive.in || g.trip.riding || g.scooters.riding) { b.disabled = true; b.style.opacity = '.5'; b.textContent += tx(' · önce araçtan in', ' · get out first'); } return b; }
  /** who the lamplighter is: face, body, clothes */
  character(after?: () => void) {
    const g = this.g; if (this.busy || g.quest.talking || g.rooms.busy) return;
    if (g.drive.in || g.trip.riding || g.scooters.riding) { this.tale.toast(tx('Önce araçtan in, sonra görünümünü değiştir.', 'Get out first, then change your appearance.'), 4); return; }
    if (g.player.biking) g.ride(); const p = new CharacterPage(g); this.show(p, p.page); if (after) { const c = p.close; p.close = () => { c(); after(); }; }
  }
  /** the page for playing together */
  together() {
    const g = this.g; if (this.busy || g.quest.talking || g.rooms.busy) return; const start = () => { const title = this.back === 'title'; p.close(); if (title) void this.begin(null); else if (this.mode === 'menu') this.resume(); };
    const p = new FriendsPage(g, { play: start, meet: this.mode === 'title' ? undefined : () => { p.close(); this.resume(); void this.travel(PLACES[0]); }, character: () => { p.close(); this.character(() => this.together()); } }); this.show(p, p.page);
  }
  private directory!:Directory;
  private async visit(v:Venue){
    const g=this.g,p=destination(v);
    this.closeMap();g.input.lock();g.route.pin=null;
    const yaw=Math.atan2(p.x-v.x,p.z-v.z);
    const pos=new THREE.Vector3(p.x,g.hf.at(p.x,p.z)+.15,p.z);
    await this.go(pos,yaw,v.name,.06);
  }
  private openMap(filter?:string) { this.mode = 'map'; this.g.input.enabled = false; this.g.input.unlock(); this.mapBox.classList.remove('off'); this.hud.classList.add('off'); this.map.show();this.directory.show(filter); }
  /** the next click on the map tells the taxi where to go */
  private aimTaxi() {
    this.openMap(); this.mapBox.classList.add('aim'); const say = this.mapBox.querySelector('.mh span')!; say.textContent = tx('Taksinin gideceği yere dokun', 'Pick where the taxi should take you');
    this.map.aim = (x, z, p, name) => { this.closeMap(); this.resume(); this.g.trip.cab.call(p ? { x: p.start?.[0] ?? p.x, z: p.start?.[1] ?? p.z, name: p.name, at: startOf(this.g, p) } : { x, z, name: name ?? tx('Seçtiğin yer', 'The place you picked') }); };
  }
  private closeMap() { if (this.map.open) { if (this.map.aim) { this.map.aim = null; this.mapBox.classList.remove('aim'); this.mapBox.querySelector('.mh span')!.textContent = t('mapHint'); } if(document.activeElement instanceof HTMLElement)document.activeElement.blur();this.map.open = false; this.mapBox.classList.add('off'); this.hud.classList.toggle('off', this.hidden); } }
  /** a picture of the screen as it is now, and the window to write in. From the menu: of the game behind it. */
  report() {
    const g = this.g; if (this.busy || reporting() || g.grab || g.manual || this.mode === 'load') return;
    if (this.mode === 'menu') { this.mode = 'play'; this.scr.classList.add('off'); this.hud.classList.toggle('off', this.hidden); }
    const was = this.mode, p = g.hpos, q = g.quest.active, place = g.rooms.cur ? puzzleText(g.rooms.cur)[0] : PLACES.slice().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]?.name;
    const facts = { place, at: [p.x, p.y, p.z].map((v) => Math.round(v * 10) / 10).join(', '), doing: was === 'play' ? (g.drive.in ? 'driving' : g.trip.riding ? 'riding along' : g.player.biking ? 'cycling' : 'on foot') : was, puzzle: q?.id ?? '', story: g.story.step?.pz ?? '', friends: g.friends.online ? g.friends.list.length : 'alone', solved: this.save.done.length, time: this.clockText(), sky: this.save.sky ?? 'auto', picture: Q.QUALITY.fps + ' fps limit, ' + Math.round(g.tuner.ms) + ' ms a frame' };
    g.grab = () => { const shot = snapshot(g.canvas); if (was === 'play') { this.mode = 'menu'; g.input.enabled = false; g.input.unlock(); } openReport(shot, facts, () => { if (was === 'play') this.resume(); }); };
  }
  private key(e: KeyboardEvent) {
    if (reporting() || this.g.grab) return; if (e.code === 'KeyK' && !e.metaKey && !e.ctrlKey && !e.repeat && !(this.mode === 'play' && this.fall.open > 0) && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)) { e.preventDefault(); this.report(); return; }
    if(this.mode==='sheet'&&this.sheet){if(e.metaKey||e.ctrlKey)return;const T=e.target;if(e.code==='Escape'){e.preventDefault();this.sheet.leave();}else if(!(T instanceof HTMLInputElement||T instanceof HTMLTextAreaElement))this.sheet.key(e);return;}
    if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement)return;
    if(this.mode==='encounter'){this.conversation.key(e);return;}
    if(this.mode==='work'){this.work.down(e);return;}
    if(e.target instanceof HTMLInputElement && this.mode==='map')return; const c = e.code; if (c === 'Tab' && this.mode === 'play') { e.preventDefault(); this.peekT = 6; return; } if (e.metaKey || e.ctrlKey || e.repeat || this.busy) return; if (this.mode === 'photo') { e.preventDefault(); this.photo.key(c); return; } if (this.mode === 'focus') { this.tale.panelKey(c); return; } if (this.mode === 'choice') { this.tale.choiceKey(c); return; } if (this.mode === 'scene') return; if (c === 'Escape') { if (this.mode === 'map') { this.closeMap(); this.resume(); } else if (this.mode === 'menu') this.resume(); else if (this.mode === 'play') this.menu(); return; } if (this.mode === 'title' && c === 'Enter' && document.activeElement === document.body) { this.begin(null); return; }
    if (this.mode === 'play' && this.talk.key(c)) return;
    if (c === 'Meet' && this.mode === 'play') { this.travel(PLACES[0]); return; } if (c === 'KeyM' && (this.mode === 'play' || this.mode === 'map')) { if (this.mode === 'map') { this.closeMap(); this.resume(); } else this.openMap(); return; } if (c === 'KeyJ') { if (this.mode === 'play') this.journal(); else if (this.mode === 'menu') this.resume(); return; } if (c === 'KeyL') { if (this.mode === 'play') this.menu(true); else if (this.mode === 'menu') this.resume(); return; } if (this.mode !== 'play') return;
    if (c === 'KeyI') { this.openMap('work'); return; }
    if (this.talk.reply(c)) { e.preventDefault(); return; }
    if (c === 'KeyY') { this.next.show(); return; }
    if (c === 'KeyO') { this.phone(); return; }
    if (c === 'KeyV') { this.talk.toggle(); return; }
    if (c === 'Backspace') { e.preventDefault(); this.next.dismiss(); return; }
    if (c === 'KeyX' && this.g.work.run.active) { this.g.work.run.stop(tx('Turu bıraktın.', 'You left the round.')); return; }
    if (c === 'KeyP') { this.camera(); return; }
    if (c === 'KeyK' && this.fall.open > 0) { this.fall.open = 0; this.level(EASE.level === 'hard' ? 'normal' : 'easy'); this.snd.click(); this.tale.toast(L2(LEVEL_NAMES[EASE.level]) + ': ' + L2(LEVEL_NOTES[EASE.level]), 6); return; }
    if (c === 'Enter') { if (this.tale.talking) this.tale.skip(); else if (!this.g.trip.riding || !this.g.trip.skips) { e.preventDefault(); this.talk.open(); } } else if (c === 'KeyT') { const S = this.g.story, s = S.step, p = s ? this.g.quest.list.find((q) => q.id === s.pz)! : null; const T = S.target(); if (!p) this.travel(PLACES[0]); else if (T) { const a = p.free ? p.start : p.goalAt && !(p.gate ? p.gate() : p.solved) ? p.goalAt.clone().add(new THREE.Vector3(1.6, 0, 1.6)) : p.start; a.y = Math.max(a.y, p.id === 'ride' || p.id === 'find' ? a.y : this.g.hf.at(a.x, a.z)); const q = p.id === 'find' ? new THREE.Vector3(286, this.g.hf.at(292, 36.6) + 0.2, 37.6) : a; this.go(q.clone().add(new THREE.Vector3(0, 0.2, 0)), Math.atan2(q.x - (p.free ? p.chest.p.x + p.w(0, 0, 0).x : 2 * T.x) / 2, q.z - (p.free ? p.chest.p.z + p.w(0, 0, 0).z : 2 * T.z) / 2), p.place); } } else if (c === 'KeyG') { const s = this.g.story.step; if (s?.need && !this.g.story.has(s.need)) this.g.story.give(s.need); } else if (c === 'KeyF') { if (this.g.player.driving) return; this.snd.bikeBell(); (this.g.people as any).bell?.(this.g.hpos.x, this.g.hpos.z, this.g.player.yaw); } else if (c === 'KeyX' && this.g.drive.driving) { this.g.jobs.toggle(); this.hints(); } else if (c === 'KeyR' && this.g.drive.driving) { const i = this.snd.nextStation(), s = STATIONS[i]; this.banner('', '', s ? `${s.name} ${s.mhz} · ${tx(...s.kind)}` : tx('Radyo kapalı', 'Radio off')); this.save.radio = i; this.store(); } else if (c === 'KeyR') { if (!this.g.quest.respawn()) this.banner('', '', t('nolantern')); } else if (c === 'KeyU') { const L = this.g.quest.secrets; if (L.length) { const p = L[this.cave++ % L.length], way = p.doors.find((o) => o.inside); const a = way ? way.to.clone() : p.start.clone(); const back = way ? way.yaw : 0; if (way) a.add(new THREE.Vector3(Math.sin(back) * 3, 0, Math.cos(back) * 3)); a.y = this.g.hf.at(a.x, a.z) + 0.2; this.go(a, way ? back : Math.atan2(a.x - p.chest.p.x, a.z - p.chest.p.z), ''); } } else if (c === 'KeyZ') this.mini.zoom = (this.mini.zoom + 1) % 3; else if (c === 'KeyH') { this.hudMode(((this.save.hudMode ?? 0) + 1) % 3); this.toastHud(); } else if (c === 'BracketLeft' || c === 'BracketRight') { this.setHours(this.save.hours + (c === 'BracketLeft' ? -1 : 1)); this.queue.length = 0; this.bnT = Math.min(this.bnT, 0); this.banner('', '', `${t('time')} ${this.clockText()}`); } else if (c === 'KeyN') { const P = this.g.quest.active; if (P) { const n = P.lanterns.findIndex((l) => !l.lit); const l = P.lanterns[n < 0 ? P.lanterns.length - 1 : n]; this.g.player.teleport(l.p.clone().add(new THREE.Vector3(Math.sin(l.yaw) * 0.6, 0.25, Math.cos(l.yaw) * 0.6)), l.yaw); this.g.rig.snap(); } }
  }
  private chatKeep(on: boolean) { this.save.chatKeep = CHAT.keep = on; this.store(); }
  /** 0 all of it, 1 immersive, 2 nothing at all */
  private hudMode(m: number) { this.save.hudMode = m; this.hidden = m === 2; this.hud.classList.toggle('imm', m === 1); if (this.mode === 'play') this.hud.classList.toggle('off', this.hidden); this.peekT = 4; }
  private toastHud() { if (this.save.hudMode === 2) return; this.tale.toast([tx('Tüm göstergeler', 'Full display'), tx('Sade görünüm: göstergeler yalnız gerektiğinde çıkar', 'Immersive display: shown only when it matters')][this.save.hudMode ?? 0], 2.2); }
  private peekT = 0; private lastPeek = '';
  private look() { const s = this.save, r = this.g.rig; r.fov = s.fov ?? 54; r.sway = s.sway ?? 1; this.g.input.sens = s.sens; this.g.input.invertY = !!s.inv; this.root.classList.toggle('t1', s.text === 1); this.root.classList.toggle('t2', s.text === 2); }
  /** everything the player can set, by subject; picture settings are added from render/quality.ts */
  /** the same climb has thrown the player off again and again: offer the next easier level once, never push it */
  private fall = { q: '', lit: -1, n: 0, top: 0, was: true, asked: 0, open: 0 };
  private mercy(dt: number) {
    const F = this.fall, P = this.g.player, q = this.g.quest.active; F.open -= dt; if (!q || q.free || EASE.level === 'easy') { F.n = 0; F.top = P.pos.y; return; } const lit = q.lanterns.filter((l) => l.lit).length; if (F.q !== q.id || F.lit !== lit) { F.q = q.id; F.lit = lit; F.n = 0; F.top = P.pos.y; }
    if (P.grounded || P.moves.busy) { if (F.top - P.pos.y > 3.2 && !P.biking && !P.driving) F.n++; F.top = P.pos.y; } else F.top = Math.max(F.top, P.pos.y);
    if (F.n >= 4 && F.asked < 3 && P.grounded && !this.tale.showing) { F.n = 0; F.asked++; F.open = 12; this.tale.toast(EASE.level === 'hard' ? tx('Zorlu bir yer. K: Normal seviyeye geç', 'A hard spot. K: switch to Normal') : tx('Zorlu bir yer. K: basamakları genişlet, düşünce tutun (Rahat seviye)', 'A hard spot. K: wider steps and safer edges (Relaxed level)'), 9); }
  }
  private tDye = 3; private dyes() { const J = this.g.jobs.tally; return earned({ post: J.post.n, taxi: J.taxi.n, lamps: this.g.lampRun.best, stunt: this.g.stunts.best, feats: this.g.feats.got.size, plates: this.g.story.has('moths') }); }
  private setDye(d: Dye) { localStorage.removeItem("lichtstad.scarf"); this.save.dye = d; this.g.hero.dye(DYES[d]); this.store(); }
  private groups(): Group[] {
    const s = this.save, get = (k: string) => (s as any)[k], pc = (x: number) => `${Math.round(x * 100)}%`;
    return [
      { title: ['Oyun', 'Game'], get: (k) => (k === 'needs' ? !this.g.life.off : k === 'dye' ? this.save.dye ?? 'amber' : EASE.level), set: (k, v) => { if (k === 'needs') { this.g.life.off = !v; this.store(); } else if (k === 'dye') this.setDye(v); else this.level(v); this.redraw(); }, list: [{ key: 'level', label: ['Zorluk', 'Difficulty'], kind: 'choice', options: (['easy', 'normal', 'hard'] as const).map((l) => ({ value: l, label: LEVEL_NAMES[l] })), note: LEVEL_NOTES[EASE.level] }, { key: 'needs', label: ['Hâlin: tokluk, enerji, keyif', 'Condition: food, energy, mood'], kind: 'switch', note: ['Yalnızca iyi gelir: dolu göstergeler biraz hız, süzülme ve kazanç verir, boş olanlar hiçbir şey almaz.', 'Only ever helps: full gauges give a little speed, glide and pay, empty ones take nothing away.'] }, { key: 'dye', label: ['Fener ve atkı', 'Lantern and scarf'], kind: 'choice', options: this.dyes().map((d) => ({ value: d, label: DYES[d].name })), note: ((M) => (M.length ? [`Daha fazlası: ${M.map((d) => pick(DYES[d].how)).join('; ')}.`, `More: ${M.map((d) => pick(DYES[d].how)).join('; ')}.`] : ['Bütün renkler senin.', 'You have every colour.']) as [string, string])(DYE_IDS.filter((d) => !this.dyes().includes(d))) }] },
      { title: ['Kamera ve kontroller', 'Camera and controls'], get: (k) => get(k) ?? ({ fov: 54, sway: 1, inv: false } as any)[k], set: (k, v) => { (s as any)[k] = v; this.look(); }, list: [
        { key: 'sens', label: touchMode ? ['Bakış hızı', 'Look speed'] : ['Fare hızı', 'Mouse speed'], kind: 'range', min: 0.3, max: 2.5, step: 0.1, show: (x) => x.toFixed(1) }, { key: 'inv', label: ['Dikey ekseni ters çevir', 'Invert vertical look'], kind: 'switch' }, { key: 'fov', label: ['Görüş açısı', 'Field of view'], kind: 'range', min: 42, max: 72, step: 1, show: (x) => `${x}°` }, { key: 'sway', label: ['Yürüyüş hareketi', 'Walking motion'], kind: 'range', min: 0, max: 1, step: 0.1, show: pc }] },
      { title: ['Ses', 'Sound'], get: (k) => get(k), set: (k, v) => { (s as any)[k] = v; if (k === 'vol') this.snd.volume(v); else this.snd.setMusic(v); }, list: [{ key: 'vol', label: ['Ses', 'Volume'], kind: 'range', show: pc }, { key: 'mus', label: ['Müzik', 'Music'], kind: 'range', show: pc }] },
      { title: ['Ekran', 'Display'], get: (k) => (k === 'lang' ? lang : get(k) ?? 0), set: (k, v) => { if (k === 'lang') { setLang(v); document.documentElement.lang = v; this.hints(); this.menu(); } else if (k === 'hudMode') { this.hudMode(v); } else if (k === 'chatKeep') this.chatKeep(v); else { (s as any)[k] = v; this.look(); } }, list: [
        { key: 'lang', label: ['Dil', 'Language'], kind: 'choice', options: LANGS.map(([value, name]) => ({ value, label: [name, name] as [string, string] })) }, { key: 'hudMode', label: ['Göstergeler', 'On-screen display'], kind: 'choice', options: [{ value: 0, label: ['Tümü', 'Full'] }, { value: 1, label: ['Sade', 'Immersive'] }, { value: 2, label: ['Yok', 'None'] }], note: ['H tuşu da bunlar arasında geçer. Sade görünümde Tab göstergeleri kısa süre çıkarır.', 'H switches between them too. In the immersive display, Tab brings everything up for a moment.'] }, { key: 'chatKeep', label: ['Mesajlar ekranda kalsın', 'Keep messages on screen'], kind: 'switch', note: ['Odadaki son mesajlar silinip gitmez, hep görünür.', 'The latest messages of the room no longer fade, they always stay in view.'] }, { key: 'text', label: ['Yazı boyutu', 'Text size'], kind: 'choice', options: [{ value: 0, label: ['Normal', 'Normal'] }, { value: 1, label: ['Büyük', 'Large'] }, { value: 2, label: ['Çok büyük', 'Larger'] }] }] },
      { title: ['Dünya', 'World'], get: (k) => (k === 'sky' ? (this.g.atmo.weather.auto ? 'auto' : this.g.atmo.weather.kind) : s.hours), set: (k, v) => { if (k === 'sky') this.sky(v); else this.setHours(v); }, list: [{ key: 'sky', label: ['Hava', 'Weather'], kind: 'choice', options: [{ value: 'auto', label: ['Kendiliğinden', 'Automatic'] as [string, string] }, ...KINDS.map((w) => ({ value: w, label: KIND_NAMES[w] }))], note: ['Yıldız gereken bulmacalarda gökyüzü kendiliğinden açılır', 'Puzzles that need stars get a clear sky by themselves'] }, { key: 'hours', label: ['Saat', 'Time of day'], kind: 'range', min: 0, max: 23.9, step: 0.1, show: (x) => `${String(Math.floor(x)).padStart(2, '0')}:${String(Math.floor((x % 1) * 60)).padStart(2, '0')}` }] },
      { title: ['Görüntü', 'Picture'], get: (k) => (k === 'fps' ? Q.QUALITY.fps : (Q.QUALITY as any)[k]), set: (k, v) => this.gfx(k, v), list: [...Q.CONTROLS.map((c) => ({ key: c.key, label: c.label, kind: c.kind, min: c.min, max: c.max, step: c.step, options: c.options?.map((o) => ({ value: o.v, label: o.label })), note: c.hint, slow: c.kind === 'range', show: c.key === 'exposure' ? (x: number) => (x > 0 ? '+' : '') + x.toFixed(1) : pc })), { key: 'fps', label: ['Kare sınırı', 'Frame limit'] as [string, string], kind: 'choice' as const, options: [{ value: 0, label: ['Yok', 'None'] as [string, string] }, { value: 30, label: ['30', '30'] as [string, string] }, { value: 60, label: ['60', '60'] as [string, string] }] }] },
    ];
  }
  private jobEl = h('div', 'job off'); private stuEl = h('div', 'stu off'); private tNav = 0; private sp = { nav: h('div'), box: h('div', 'spd off'), n: h('b'), g: h('i'), l: h('u', '', '◀'), r: h('u', '', '▶'), arc: null as SVGPathElement | null, red: null as SVGPathElement | null };
  /** speed, gear and indicators while at the wheel */
  private dash() {
    if (this.g.trip.riding !== this.seated) { this.seated = this.g.trip.riding; this.hints(); }
    const D = this.g.drive, S = this.sp; if (D.driving !== this.wheel) { this.wheel = D.driving; S.box.classList.toggle('off', !this.wheel); this.hints(); if (!S.arc) { const P = (r: number) => `M ${95 - r * Math.sin(2.2)} ${95 - r * Math.cos(2.2)} A ${r} ${r} 0 1 1 ${95 + r * Math.sin(2.2)} ${95 - r * Math.cos(2.2)}`; S.box.innerHTML = `<svg viewBox="0 0 190 150" fill="none" stroke-linecap="round"><path d="${P(80)}" stroke="rgba(14,17,21,.62)" stroke-width="11"/><path d="${P(80)}" pathLength="100" stroke="#ffc46b" stroke-width="5" stroke-dasharray="0 200"/></svg>`; S.arc = S.box.querySelectorAll('path')[1]; S.l.style.left = '38px'; S.r.style.right = '38px'; S.nav.style.cssText = 'position:absolute;left:0;right:0;top:-30px;text-align:center;font:600 19px ui-sans-serif,system-ui;color:#ffd08a;text-shadow:0 1px 4px #000,0 0 2px #000;transition:opacity .3s'; S.box.append(S.n, S.g, S.l, S.r, S.nav); } }
    const jl = this.g.jobs.line || this.g.work.line || this.g.tales.line || this.g.trip.cab.line || this.g.hoops.statusLine || this.g.hunt.line || this.g.season.line || this.g.scooters.line; if (this.jobEl.textContent !== jl) { this.jobEl.textContent = jl; this.jobEl.classList.toggle('off', !jl); } const sl = this.g.stunts.line; if (sl) { if (this.stuEl.textContent !== sl) this.stuEl.textContent = sl; } this.stuEl.classList.toggle('off', !sl);
    if (!this.wheel || !S.arc) return; const v = Math.round(Math.abs(D.v) * 3.6); if (S.n.textContent !== `${v}`) S.n.textContent = `${v}`; const ge = `${D.v < -0.4 ? 'R' : D.hand ? 'P' : D.car?.ev ? 'D' : D.gear} · km/h`; if (S.g.textContent !== ge) S.g.textContent = ge; if ((this.tNav -= 1) < 0) { this.tNav = 12; const R = this.g.route, u = R.turn(D.yaw), park = R.foot > 0 && R.toFoot() < 25, m = (d: number) => (d < 1000 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1)} km`), s = R.line.length ? (park ? (R.job ? tx('Burada dur', 'Stop here') : tx('Buradan yürü', 'Park, then walk')) : u ? (u.side ? `${u.side < 0 ? '↰' : '↱'} ${m(u.d)}` : tx('↶ Geri dön', '↶ Turn round')) : `↑ ${m(R.left)}`) : ''; if (S.nav.textContent !== s) { S.nav.textContent = s; S.nav.style.opacity = s ? '1' : '0'; } }
    S.arc.setAttribute('stroke-dasharray', `${(D.rpm * 100).toFixed(1)} 200`); S.arc.setAttribute('stroke', D.rpm > 0.9 ? '#ff7a4a' : '#ffc46b'); const on = this.g.clock * 1.45 % 1 < 0.5; S.l.classList.toggle('on', on && D.signal < 0); S.r.classList.toggle('on', on && D.signal > 0);
  }
  update(dt: number) { this.talk?.update(dt, this.mode === 'play' && !this.busy); this.glow?.update(dt, this.mode === 'play' && !this.busy && !this.hidden && !this.tale.talking); this.controls?.update(this.mode, this.busy); this.snd.update(dt); this.dash(); this.g.calm = !this.busy && (this.mode === 'title' || this.mode === 'menu' || this.mode === 'map');
    const g = this.g; if (this.mode === 'photo') { this.photo.update(dt); return; } if (this.mode === 'title') { if (this.busy) { g.fly = false; return; } this.orbit += dt * 0.03; const a = this.orbit + 0.6; g.fly = true; g.cam.position.set(190 + Math.cos(a) * 170, 78, 70 + Math.sin(a) * 170); g.cam.lookAt(150, 22, 80); g.cam.fov = 50; g.cam.updateProjectionMatrix(); return; }
    if (this.mode === 'work') this.work.update(); if (this.mode === 'sheet') this.sheet?.update(dt);
    if (this.mode !== 'focus' && this.mode !== 'scene' && this.mode !== 'choice') this.bnT -= dt; if (this.bnT < 0.6) this.bn.classList.add('off'); /* the name of a place left behind is not shown any more */ while (this.queue[0]?.[3] && this.queue[0][3].distanceTo(g.hpos) > 140) this.queue.shift(); if (this.bnT < 0 && this.queue.length && !this.busy && !this.tale.showing) { const [a, b, c] = this.queue.shift()!; if (this.queue.length > 3) this.queue.splice(0, this.queue.length - 3); this.bn.innerHTML = `${a ? `<div class="a">${a}</div>` : ''}${b ? `<div class="b serif">${b}</div>` : ''}${c ? `<div class="c">${c}</div>` : ''}`; this.bn.classList.remove('off'); this.bnT = b ? 3.6 : 1.8; }
    this.tale?.update(dt, this.mode === 'play' && !this.busy); if (this.mode !== 'play') return; if (this.save.hudMode === 1) { const q = g.quest.active, key = `${g.story.at}|${g.story.items.size}|${q ? q.id + q.lanterns.filter((l) => l.lit).length : ''}`; if (key !== this.lastPeek) { this.lastPeek = key; this.peekT = 7; } this.peekT -= dt; this.hud.classList.toggle('peek', this.peekT > 0); } if ((this.tMini -= dt) < 0) { this.tMini = 0.05; const inn = this.g.rooms.inside; if (!this.sized && this.hint.offsetHeight) { this.sized = true; this.measure(); } if (!!inn !== this.indoors) { this.indoors = !!inn; this.hints(); this.hud.classList.toggle('in', this.indoors); } this.hud.classList.toggle('shop',this.g.night.current>=0);this.mini.el.style.visibility = inn ? 'hidden' : ''; this.g.route.update(0.05, inn ? null : this.g.story.target()); if (!inn) this.mini.draw(); } else if (!touchMode && !this.indoors && this.mini.stale) this.mini.draw();
    const P = g.hpos; let near: Place | null = null, bd = 1e9; for (const p of PLACES) { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < p.r && !g.rooms.inside && !this.save.seen.includes(p.id)) { this.save.seen.push(p.id); this.store(); this.snd.found(); this.banner(t('found'), p.name, pick([p.tr, p.en]), true); } if (d - p.r < bd) { bd = d - p.r; near = p; } } const nm = g.rooms.cur ? puzzleText(g.rooms.cur)[0] : near ? (bd < 60 ? near.name : '') : ''; if (this.place.textContent !== nm) this.place.textContent = nm;
    if ((this.tQs -= dt) < 0) { this.tQs = 0.1; const q = g.quest.active, st = q?.status?.() ?? '', me = q?.meter?.() ?? 0; const key = q ? q.id + q.lanterns.map((l) => +l.lit).join('') + q.done + lang + st + Math.round(me * 10) : ''; if (key !== this.lastQs) { this.lastQs = key; this.qs.classList.toggle('off', !q); if (q) { const [a, b] = puzzleText(q); this.qs.innerHTML = `<h3 class="serif">${a}</h3><div style="font-size:13px;color:#cfc8b8">${placeText(q.place)}${q.bonus ? ' · ' + tx('usta parkuru', 'master course') : q.hidden ? ' · ' + tx('gizli yer', 'hidden place') : q.city ? ' · ' + tx('sokak parkuru', 'street course') : ''}</div><p>${q.done ? tx('Tamamlandı.', 'Complete.') + ' ' + (q.city ? tx('Kelebeği artık sende.', 'Its moth is yours.') : pick(ITEMS[GIFT[q.id]].n) + tx(' artık sende.', ' is yours.')) : b}</p>${me > 0.01 ? this.tale.bars(me) : ''}${st && !q.done ? `<div class="dots">${st}</div>` : ''}${q.free || q.done ? '' : `<div class="dots">${q.lanterns.map((l) => `<span class="dot${l.lit ? ' on' : ''}"></span>`).join('')}<span>${q.lanterns.filter((l) => l.lit).length} / ${q.lanterns.length} ${t('lit')}</span></div>`}`; } } }
    this.mercy(dt); this.next.update(dt, this.busy || this.tale.showing || this.bnT > 0);
    { const n = g.wallet.balance; this.flash -= dt; if (n !== this.shown) { const d = n - this.shown; this.shown = n; if (d > 0) { this.flash = 2.6; this.purse.textContent = `€${n}  +${d}`; if (this.save.hudMode === 1) this.peekT = 5; } else this.flash = 0; } const up = this.flash > 0; this.purse.classList.toggle('up', up); if (!up && this.purse.textContent !== '€' + n) this.purse.textContent = '€' + n; }
    if ((this.tDye -= dt) < 0) { this.tDye = 1.5; const know = this.save.dyes ?? ['amber'], now = this.dyes(), neu = now.filter((d) => !know.includes(d)); if (neu.length) { const d = neu[0]; this.save.dyes = [...know, d]; this.setDye(d); this.banner(tx('Yeni renk', 'New colour'), L2(DYES[d].name), tx('Fenerin ve atkın için. Menü › Oyun', 'For your lantern and scarf. Menu › Game')); } }
    if ((this.tSave += dt) > 8) { this.tSave = 0; this.store(); }
  }
}
