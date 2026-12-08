import {SwUpdate,provideServiceWorker} from '@angular/service-worker';
import {Subscription} from 'rxjs';
import {Component,ChangeDetectorRef,isDevMode} from '@angular/core';
import {ShotIcon} from './shot-icon';
import {playerLabel} from './player-names';
import {HitSound} from './hit-sound';
import {bootstrapApplication} from '@angular/platform-browser';
import {version as appVersion} from '../package.json';
import {cells,fleet,valid,randomFleet,Ship,Player,heading,bounds,positions,canPlace,inBounds,fleetValid,rotateShip,moveShip} from './engine';
import {Card,drawCard,cardTitle,cardDescription,blastCells,tripleCells,hintFor,fireCells,Mine,Hint} from './cards';
@Component({selector:'app-root',standalone:true,imports:[ShotIcon],template:`
<div class="app" [class.red]="active===1">
<header><a class="brand" href="./">SHIP<span>FIGHTER</span><small class="app-version" aria-label="Application version">{{version}}</small></a><div class="header-actions">@if(updateAvailable){<button class="sound-toggle" aria-label="Load latest version" title="Update available" (click)="loadUpdate()">↻</button>}@if(installPrompt){<button class="sound-toggle" aria-label="Install Ship Fighter" title="Install app" (click)="installApp()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/></svg></button>}<button class="sound-toggle" (click)="sound.toggle()" [attr.aria-label]="sound.enabled?'Mute sound':'Enable sound'" [attr.aria-pressed]="sound.enabled" [attr.data-audio-status]="sound.status" [title]="sound.error||(sound.enabled?'Sound on':'Sound off')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9Z"/>@if(sound.enabled){<path d="M16 8c2 2 2 6 0 8m3-11c4 4 4 10 0 14"/>}@else{<path d="m17 9 5 6m0-6-5 6"/>}</svg></button><button class="reset" aria-label="New Game" title="New Game" (click)="restart=true">↻ <span class="reset-label">New Game</span></button></div></header>
<main (pointerdown)="sound.unlock()" [class.battle]="phase!=='setup'" [attr.inert]="handoff||restart||winnerOpen?'':null">
@for(p of (phase==='setup'?[active]:[0,1]);track p){
<section class="playfield" [class.player-two]="p===1" [class.current]="p===active" [class.passive]="p!==active" [style.grid-row]="phase==='setup'?1:p===0?1:3" [attr.aria-label]="name(p)">
<div class="player-name"><bdi>{{name(p)}}</bdi>@if(phase==='finished'){<span> → <bdi>{{name(1-p)}}</bdi></span>}</div><div class="board" [class.results]="phase==='finished'" role="group" [attr.aria-label]="name(p)+(phase==='setup'?' fleet placement':' targeting grid')" (pointermove)="move($event)" (pointerup)="endDrag($event)" (pointercancel)="cancelDrag()">
@for(cell of grid;track cell){<button class="cell" [class.overlap]="phase==='setup'&&overlap(cell)" [class.ship-cell]="phase==='setup'&&occupant(cell)!==undefined" [class.hit]="phase!=='setup'&&(players[p].shots[cell]===true||mineImpacts[p]?.[cell]===true)" [class.miss]="phase!=='setup'&&(players[p].shots[cell]===false||mineImpacts[p]?.[cell]===false)" [class.target]="targetCells(p).includes(cell)" [class.secondary-target]="p===active&&card?.type==='double'&&selected2===cell" [class.hint-row]="hints[active]?.axis==='row'&&row(cell)===hints[active]!.value&&p===active" [class.hint-column]="hints[active]?.axis==='column'&&cell%10===hints[active]!.value&&p===active" [class.mined]="mineAt(p,cell)" [attr.data-mine-impact]="mineImpactAt(p,cell)?'true':null" [attr.data-mine-on-player]="mineAt(p,cell)?p:null" [class.last-shot]="lastShot?.player===p&&lastShot?.cell===cell" [class.ghost]="phase==='setup'&&ghost.includes(cell)" [class.invalid]="ghost.includes(cell)&&!ghostValid" [disabled]="phase==='finished'||(phase==='setup'?p!==active:(card?.type==='mine'?p!==1-active:p!==active))||(phase!=='setup'&&hasShot(card?.type==='mine'?active:p,cell))" [attr.aria-label]="coordinate(cell)+(phase==='finished'&&revealedShip(p,cell)?' revealed ship':'')+(phase==='setup'&&occupant(cell)!==undefined?' ship':phase!=='setup'&&players[p].shots[cell]===true?' hit':phase!=='setup'&&players[p].shots[cell]===false?' miss':'')" (pointerdown)="begin($event,cell)" (click)="choose(cell,p)">
@if(phase!=='setup'&&hasShot(p,cell)&&!(phase==='finished'&&players[p].shots[cell])){<shot-icon [kind]="(mineImpacts[p]?.[cell]??players[p].shots[cell])?'hit':'miss'"/>}@else if(card?.type==='mine'&&p===1-active&&selected===cell){<svg class="target-icon mine-target-icon" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" aria-label="Mine target"><circle cx="32" cy="36" r="17"/><path d="M32 19V8m-7 0h14M19 25l-7-7m33 7 7-7"/></svg><span class="mine-preview-count">5</span>}@else if(targetCells(p).includes(cell)){<svg class="target-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/></svg>}@if(mineAt(p,cell)){<svg class="placed-mine-icon" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" aria-label="Mine on this player's board"><circle cx="32" cy="36" r="17"/><path d="M32 19V8m-7 0h14M19 25l-7-7m33 7 7-7"/></svg><span class="mine-count"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/></svg><b>{{mines[p]!.remaining}}</b></span>}
</button>}
@if(phase!=='battle'){@for(ship of displayShips(p);track ship.id){<div class="vessel" [attr.role]="phase==='finished'?'img':null" [attr.aria-label]="ship.name+' — '+ship.size+' cells'" [class.revealed]="phase==='finished'" [class.vertical]="ship.vertical" [class.facing-left]="direction(ship)===2" [class.facing-up]="direction(ship)===3" [class.invalid-ship]="phase==='setup'&&!shipValid(ship)" [class.selected-ship]="phase==='setup'&&selectedShip===ship.id" [style.left.%]="shipBounds(ship).col*10+.5" [style.top.%]="shipBounds(ship).row*10+.5" [style.width.%]="(ship.vertical?1:ship.size)*10-1" [style.height.%]="(ship.vertical?ship.size:1)*10-1"><span></span>@if(phase==='finished'){<div class="ship-damage" [class.vertical]="ship.vertical" [style.--segments]="ship.size">@for(c of orderedShipCells(ship);track c){<i [class.damaged]="players[p].shots[c]===true" [attr.aria-label]="coordinate(c)+(players[p].shots[c]?' hit':' unhit')"></i>}</div>}</div>}}
</div>@if(phase==='battle'&&p===active){<aside class="card-slot"><div class="game-card" [class]="'game-card card-'+(card?.type??'single')"><div class="card-art" aria-hidden="true">
@if(card?.type==='single'){<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="32" cy="32" r="10"/><path d="M32 5v13m0 28v13M5 32h13m28 0h13"/></svg>}
@else if(card?.type==='block'){<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M24 7h16l12 12v26L40 57H24L12 45V19z"/><path d="M23 23l18 18m0-18L23 41"/></svg>}
@else if(card?.type==='mine'){<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="32" cy="35" r="16"/><path d="M32 19V9m-6 0h12M21 25l-6-6m28 6 6-6M32 28v14m-7-7h14"/></svg>}
@else if(card?.type==='horizontal'){<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 32h48M17 22 7 32l10 10m30-20 10 10-10 10"/><circle cx="32" cy="32" r="7"/></svg>}
@else if(card?.type==='vertical'){<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M32 8v48M22 17 32 7l10 10m-20 30 10 10 10-10"/><circle cx="32" cy="32" r="7"/></svg>}
@else if(card?.type==='double'){<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="20" cy="32" r="10"/><circle cx="44" cy="32" r="10"/><path d="M30 32h4"/></svg>}
@else{<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M9 15h46v34H9zM9 26h46M24 15v34m16-34v34"/><circle cx="44" cy="20" r="5"/></svg>}
</div><strong>{{cardTitle(card??{type:'single'})}}</strong></div></aside>}</section>}
<div class="controls">
@if(phase==='setup'){<button class="secondary" (click)="shuffle()" aria-label="Randomize fleet">⇄</button><button class="primary" [disabled]="!canConfirmFleet" (click)="ready()">Confirm fleet</button>}
@else{<button class="primary" [disabled]="!canAct||phase==='finished'||handoff" (click)="fire()">{{phase==='finished'?name(active)+' won!':card?.type==='block'?'Pass':'Confirm shot'}}</button>}
</div>
<div class="legend">@if(phase==='setup'&&!canConfirmFleet){<span class="placement-warning" role="status">Fix overlaps and keep ships inside the grid</span>}@else{<span><i class="legend-ship"></i>{{phase==='finished'?'Ships revealed':phase==='setup'?'Ship':'Uncharted'}}</span><span>@if(phase==='finished'){<i class="legend-damage"></i>}@else{<shot-icon kind="hit"/>}Hit</span><span><shot-icon kind="miss"/>Miss</span>}</div>
<span class="sr-only" aria-live="polite">{{result}}</span>@if(sound.error){<div class="audio-error" role="status">{{sound.error}}</div>}
@if(notice&&phase==='setup'){<div class="notice" role="status" (click)="notice=''">{{notice}}</div>}
</main>
@if(handoff){<div class="overlay"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="handoff-title"><form (submit)="$event.preventDefault();reveal()"><label id="handoff-title" class="name-label" for="player-name">Player {{active+1}}</label><input id="player-name" class="name-input" type="text" dir="auto" maxlength="24" autocomplete="off" [value]="nameDraft" [placeholder]="'Player '+(active+1)" (input)="nameDraft=$any($event.target).value" aria-label="Player name"><button class="primary" type="submit">{{phase==='setup'?'Place ships':'Ready to fire'}}</button></form></section></div>}
@if(restart){<div class="overlay"><section class="modal" role="alertdialog" aria-modal="true" aria-labelledby="restart-title"><h2 id="restart-title">New game?</h2><button class="primary" (click)="newGame()">Start new game</button><button class="secondary" (click)="restart=false">Cancel</button></section></div>}
@if(phase==='finished'&&winnerOpen&&!handoff){<div class="overlay"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="winner-title"><h2 id="winner-title"><bdi>{{name(active)}}</bdi> won!</h2><button class="primary" (click)="newGame()">Play again</button><button class="secondary" (click)="winnerOpen=false">View results</button></section></div>}
</div>`})
export class App {
 version=appVersion;
 playerNames=['',''];nameDraft='';
 name(index:number){return playerLabel(this.playerNames[index],index);}
 displayShips(player:number){return this.phase==='setup'?this.players[this.active].ships:this.phase==='finished'?this.players[1-player].ships:[];}
 revealedShip(player:number,cell:number){return this.phase==='finished'&&this.players[1-player].ships.some(ship=>cells(ship).includes(cell));}
 installPrompt:(Event & {prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>})|null=null;
 updateAvailable=false;
 private updateSubscription?:Subscription;
 private syncViewport=()=>{
  const height=Math.max(1,Math.floor(Math.min(window.innerHeight,window.visualViewport?.height??window.innerHeight)));
  document.documentElement.style.setProperty('--app-height',height+'px');
 };
 private onInstall=(event:Event)=>{event.preventDefault();this.installPrompt=event as NonNullable<typeof this.installPrompt>;this.cd.markForCheck();};
 private onInstalled=()=>{this.installPrompt=null;this.cd.markForCheck();};
 installApp(){const prompt=this.installPrompt;if(!prompt)return;this.installPrompt=null;void prompt.prompt().then(()=>prompt.userChoice).catch(()=>{}).finally(()=>this.cd.markForCheck());}
 loadUpdate(){window.location.reload();}
 letters='ABCDEFGHIJ'.split('');numbers=Array.from({length:10},(_,i)=>i);grid=Array.from({length:100},(_,i)=>i);
 players:Player[]=[{ships:fleet(),shots:{}},{ships:fleet(),shots:{}}];mineImpacts:(Record<number,boolean>|null)[]=[null,null];cards:Card[]=[{type:'single'},{type:'single'}];card:Card|null=null;selected2:number|null=null;mines:(Mine&{owner:number}|null)[]=[null,null];hints:(Hint|null)[]=[null,null];hintActivated=false;active=0;phase:'setup'|'battle'|'finished'='setup';handoff=true;restart=false;winnerOpen=false;selected:number|null=null;selectedShip:number|null=null;result='';notice='';ghost:number[]=[];ghostValid=true;
 lastShot:{player:number;cell:number}|null=null;
 sound=new HitSound(()=>this.cd.markForCheck());
 drag:{id:number;x:number;y:number;offset:number;moved:boolean;candidate:Ship|null}|null=null;suppress=false;
 constructor(private cd:ChangeDetectorRef,updates:SwUpdate){
 this.syncViewport();window.addEventListener('resize',this.syncViewport);window.visualViewport?.addEventListener('resize',this.syncViewport);
 window.addEventListener('beforeinstallprompt',this.onInstall);window.addEventListener('appinstalled',this.onInstalled);
 if(updates.isEnabled){this.updateSubscription=updates.versionUpdates.subscribe(event=>{if(event.type==='VERSION_READY'){this.updateAvailable=true;this.cd.markForCheck();}});void updates.checkForUpdate().catch(()=>{});}
 try{const saved=localStorage.getItem('ship-fighter-v1');if(saved){const s=JSON.parse(saved);if([1,2,3,4,5,6].includes(s.version)&&this.validSave(s)){this.players=s.players.map((p:Player)=>({...p,ships:p.ships.map(ship=>({...ship,direction:heading(ship)}))}));this.active=s.active;this.phase=s.phase;this.cards=Array.isArray(s.cards)&&s.cards.length===2?s.cards:[{type:'single'},{type:'single'}];this.card=this.phase==='battle'?this.cards[this.active]:null;this.mines=Array.isArray(s.mines)&&s.mines.length===2?s.mines:[null,null];this.mineImpacts=Array.isArray(s.mineImpacts)&&s.mineImpacts.length===2?s.mineImpacts:[null,null];this.hints=Array.isArray(s.hints)&&s.hints.length===2?s.hints:[null,null];this.hintActivated=false;if(this.card?.type==='hint'&&!this.hints[this.active])this.hints[this.active]=hintFor(this.players[1-this.active],this.players[this.active].shots);this.playerNames=[0,1].map(i=>typeof s.playerNames?.[i]==='string'?playerLabel(s.playerNames[i],i):'');this.handoff=this.phase==='setup';this.winnerOpen=this.phase==='finished';if(s.version===1&&this.phase==='battle'&&s.result){this.active=1-this.active;this.save();}}}}catch{localStorage.removeItem('ship-fighter-v1');}this.nameDraft=this.playerNames[this.active];}
 validSave(s:any){
  return [0,1].includes(s.active)&&['setup','battle','finished'].includes(s.phase)&&Array.isArray(s.players)&&s.players.length===2&&s.players.every((p:any,player:number)=>
   Array.isArray(p.ships)&&p.ships.length===5&&p.ships.every((ship:Ship,i:number)=>ship.id===i&&ship.size===[5,4,3,3,2][i]&&Number.isInteger(ship.row)&&Number.isInteger(ship.col)&&typeof ship.vertical==='boolean'&&(ship.direction===undefined||(Number.isInteger(ship.direction)&&ship.direction>=0&&ship.direction<=3&&ship.vertical===(ship.direction%2===1)))&&canPlace(ship)&&(s.phase==='setup'&&player===s.active||valid(ship,p.ships)))&&
   p.shots&&typeof p.shots==='object'&&!Array.isArray(p.shots)&&Object.entries(p.shots).every(([k,v])=>Number.isInteger(+k)&&+k>=0&&+k<100&&typeof v==='boolean'));
 }
 save(){try{localStorage.setItem('ship-fighter-v1',JSON.stringify({version:6,players:this.players,active:this.active,phase:this.phase,playerNames:this.playerNames,cards:this.cards,mines:this.mines,mineImpacts:this.mineImpacts,hints:this.hints,hintActivated:this.hintActivated}));}catch{this.notice='Browser storage is unavailable. Keep this tab open to finish the game.';}}
 coordinate(c:number){return this.letters[c%10]+(Math.floor(c/10)+1);}
 mineAt(player:number,cell:number){const mine=this.mines[player];return !!mine&&mine.cell===cell&&mine.remaining>0;}
 mineImpactAt(player:number,cell:number){return Object.hasOwn(this.mineImpacts[player]??{},cell);}
 row(c:number){return Math.floor(c/10);}
 occupant(c:number){const ships=this.players[this.active].ships;const selected=ships.find(s=>s.id===this.selectedShip&&cells(s).includes(c));return (selected??[...ships].reverse().find(s=>cells(s).includes(c)))?.id;}
 get canConfirmFleet(){return fleetValid(this.players[this.active].ships);}
 shipBounds=bounds;direction=heading;
 orderedShipCells(ship:Ship){return cells(ship).sort((a,b)=>a-b);}
 shipValid(ship:Ship){return valid(ship,this.players[this.active].ships);}
 overlap(c:number){return this.players[this.active].ships.filter(s=>cells(s).includes(c)).length>1;}
 hasShot(p:number,c:number){return Object.hasOwn(this.players[p].shots,c)||Object.hasOwn(this.mineImpacts[p]??{},c);}
 get canAct(){if(this.card?.type==='block')return true;if(this.card?.type==='double')return this.selected!==null&&this.selected2!==null;return this.selected!==null;}
 targetCells(p:number):number[]{if(this.phase!=='battle')return [];if(this.card?.type==='mine')return p===1-this.active&&this.selected!==null?[this.selected]:[];if(p!==this.active||this.selected===null)return [];if(this.card?.type==='double')return [this.selected,...(this.selected2===null?[]:[this.selected2])];if(this.card?.type==='horizontal')return tripleCells(this.selected,'row').filter(c=>!this.hasShot(this.active,c));if(this.card?.type==='vertical')return tripleCells(this.selected,'column').filter(c=>!this.hasShot(this.active,c));return [this.selected];}
 cardTitle=cardTitle;cardDescription=cardDescription;
 cardFor(player:number):Card{return player===this.active?(this.card??{type:'single'}):this.cards[player];}
 choose(c:number,p=this.active){if(this.suppress){this.suppress=false;return;}if(this.handoff||this.phase==='finished')return;if(this.phase==='battle'&&this.card?.type==='mine'){if(p===1-this.active&&!this.hasShot(this.active,c))this.selected=c;return;}if(p!==this.active)return;if(this.phase==='setup'){const id=this.occupant(c);if(id!==undefined){this.selectedShip=id;const s=this.players[this.active].ships[id];this.place(rotateShip(s,c));}else if(this.selectedShip!==null){this.place(moveShip(this.players[this.active].ships[this.selectedShip],Math.floor(c/10),c%10));}}else if(!this.hasShot(p,c)){if(this.card?.type==='double'){if(this.selected===null)this.selected=c;else if(this.selected2===null&&c!==this.selected)this.selected2=c;else if(c!==this.selected2){this.selected=this.selected2!;this.selected2=c;}}else this.selected=c;}}
 place(ship:Ship){if(canPlace(ship)){this.players[this.active].ships[ship.id]=ship;this.notice='';this.save();}else this.notice='Keep at least one ship cell inside the grid.';}
 begin(e:PointerEvent,c:number){
  if(this.phase!=='setup'||this.handoff)return;const id=this.occupant(c);if(id===undefined)return;
  const s=this.players[this.active].ships[id];this.selectedShip=id;
  this.drag={id,x:e.clientX,y:e.clientY,offset:positions(s).findIndex(p=>p.row===Math.floor(c/10)&&p.col===c%10),moved:false,candidate:null};
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
 }
 move(e:PointerEvent){
  if(!this.drag)return;const d=this.drag;if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>7)d.moved=true;if(!d.moved)return;
  const board=document.querySelector('.board')!.getBoundingClientRect();
  const col=Math.floor((e.clientX-board.left)/board.width*10),row=Math.floor((e.clientY-board.top)/board.height*10);
  const candidate=moveShip(this.players[this.active].ships[d.id],row,col,d.offset);
  d.candidate=candidate;this.ghost=cells(candidate);this.ghostValid=valid(candidate,this.players[this.active].ships);this.cd.markForCheck();
 }
 endDrag(e:PointerEvent){
  if(!this.drag)return;this.move(e);const d=this.drag;
  if(d.moved){this.suppress=true;if(d.candidate)this.place(d.candidate);setTimeout(()=>{this.suppress=false;},0);}
  this.cancelDrag();
 }
 cancelDrag(){this.drag=null;this.ghost=[];}
 shuffle(){this.players[this.active].ships=randomFleet();this.selectedShip=null;this.notice='';this.save();}
 ready(){if(!this.canConfirmFleet)return;void this.sound.unlock();this.selectedShip=null;this.notice='';if(this.active===0)this.active=1;else{this.active=0;this.phase='battle';}this.handoff=this.phase==='setup';if(this.phase==='battle'){this.cards=[drawCard(),drawCard()];this.card=this.cards[this.active];this.hints[this.active]=this.card.type==='hint'?hintFor(this.players[1-this.active],this.players[this.active].shots):null;}this.nameDraft=this.playerNames[this.active];this.save();}
 reveal(){void this.sound.unlock();this.playerNames[this.active]=playerLabel(this.nameDraft,this.active);this.save();this.handoff=false;if(this.phase==='finished')this.winnerOpen=true;}
 fire(){
  if(!this.canAct||this.phase!=='battle'||this.handoff||this.restart||!this.card)return;
  const player=this.active,opponent=1-player,card=this.card,cell=this.selected??-1,secondCell=this.selected2;
  this.result='';this.selected=null;this.selected2=null;
  if(card.type==='block'){this.result='Turn passed.';this.advanceTurn();this.save();return;}
  if(card.type==='mine'){if(cell<0||Object.hasOwn(this.players[player].shots,cell))return;this.mines[opponent]={cell,remaining:5,owner:player};this.result='Mine planted.';this.advanceTurn();this.save();return;}
  
  const targets=card.type==='horizontal'?tripleCells(cell,'row'):card.type==='vertical'?tripleCells(cell,'column'):card.type==='double'?[cell,secondCell!]:[cell];
  let hit=false,won=false,winner=player;
  for(const target of targets){const r=fireCells(this.players[player],this.players[opponent],[target]);if(r.fired.length){this.lastShot={player,cell:target};const targetHit=this.players[player].shots[target]===true;this.sound.play(targetHit);hit=hit||targetHit;won=r.won;}
   const mine=this.mines[player];if(r.fired.length&&mine&&!won){mine.remaining--;if(mine.remaining<=0){const blast=fireCells(this.players[mine.owner],this.players[player],blastCells(mine.cell));this.mineImpacts[player]={...(this.mineImpacts[player]??{}),...Object.fromEntries(blast.fired.map(c=>[c,this.players[mine.owner].shots[c]]))};for(const c of blast.fired){this.lastShot={player:mine.owner,cell:c};const blastHit=this.players[mine.owner].shots[c]===true;this.sound.play(blastHit);hit=hit||blastHit;}this.mines[player]=null;won=blast.won;if(won)winner=mine.owner;this.result='Mine detonated!';}}
   if(won)break;
  }
  this.hintActivated=false;this.hints[player]=null;if(won){this.active=winner;this.phase='finished';this.winnerOpen=true;this.result=this.name(winner)+' won!';}else{if(!this.result.startsWith('Mine detonated'))this.result=this.name(player)+(hit?' hit!':' missed.');this.advanceTurn();}this.save();
 }
 private advanceTurn(){const previous=this.active;this.hints[previous]=null;this.hintActivated=false;this.active=1-this.active;this.selected=null;this.selected2=null;this.card=this.cards[this.active];this.cards[previous]=drawCard();this.hints[this.active]=this.card?.type==='hint'?hintFor(this.players[1-this.active],this.players[this.active].shots):null;this.save();}
 ngOnDestroy(){window.removeEventListener('resize',this.syncViewport);window.visualViewport?.removeEventListener('resize',this.syncViewport);this.sound.close();this.updateSubscription?.unsubscribe();window.removeEventListener('beforeinstallprompt',this.onInstall);window.removeEventListener('appinstalled',this.onInstalled);}
 newGame(){this.nameDraft=this.playerNames[0];this.lastShot=null;this.players=[{ships:fleet(),shots:{}},{ships:fleet(),shots:{}}];this.active=0;this.phase='setup';this.handoff=true;this.restart=false;this.winnerOpen=false;this.selected=null;this.selected2=null;this.card=null;this.cards=[{type:'single'},{type:'single'}];this.mines=[null,null];this.mineImpacts=[null,null];this.hints=[null,null];this.hintActivated=false;this.selectedShip=null;this.result='';this.notice='';this.cancelDrag();this.save();}
}
bootstrapApplication(App,{providers:[provideServiceWorker('ngsw-worker.js',{enabled:!isDevMode(),registrationStrategy:'registerImmediately'})]}).catch(console.error);
