import type {Player} from './engine';
const shipCells=(ship:Player['ships'][number]):number[]=>{const direction=ship.direction??(ship.vertical?1:0);const vectors=[[0,1],[1,0],[0,-1],[-1,0]] as const;const [dy,dx]=vectors[direction];return Array.from({length:ship.size},(_,n)=>({row:ship.row+dy*n,col:ship.col+dx*n})).filter(p=>p.row>=0&&p.row<10&&p.col>=0&&p.col<10).map(p=>p.row*10+p.col);};

export type CardType='single'|'block'|'mine'|'horizontal'|'vertical'|'double'|'hint';
export type Card={type:CardType};
/** A mine sits on its owner's opponent board and counts down once per action, by either player. */
export type Mine={cell:number;remaining:number;owner:number};
export const MINE_FUSE=5;
export type Hint={axis:'row'|'column';value:number};

export const SPECIAL_CARDS:CardType[]=['block','mine','horizontal','vertical','double','hint'];
export function drawCard(random:()=>number=Math.random):Card{
  if(random()<0.7)return {type:'single'};
  return {type:SPECIAL_CARDS[Math.floor(random()*SPECIAL_CARDS.length)]};
}
export function cardTitle(card:Card):string{
  return ({single:'Single shot',block:'Block',mine:'Mine',horizontal:'Horizontal triple',vertical:'Vertical triple',double:'Double shot',hint:'Recon hint'})[card.type];
}
export function cardDescription(card:Card):string{
  return ({single:'Fire at one cell.',block:'Pause for 3 seconds. The turn then passes.',mine:'Plant a mine on an unshot enemy cell. It explodes after their next 5 shots.',horizontal:'Fire at the selected cell and its left and right neighbours.',vertical:'Fire at the selected cell and its upper and lower neighbours.',double:'Choose two different cells to fire at.',hint:'Reveal one random row or column that contains at least one hidden enemy ship cell.'})[card.type];
}
export function blastCells(center:number):number[]{
  const row=Math.floor(center/10),col=center%10,result:number[]=[];
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const y=row+dy,x=col+dx;
    if(y>=0&&y<10&&x>=0&&x<10)result.push(y*10+x);
  }
  return result;
}
export function tripleCells(center:number,axis:'row'|'column'):number[]{
  const row=Math.floor(center/10),col=center%10;
  return (axis==='row'?[col-1,col,col+1].filter(x=>x>=0&&x<10).map(x=>row*10+x):[row-1,row,row+1].filter(y=>y>=0&&y<10).map(y=>y*10+col));
}
export function hintFor(defender:Player,shots:Record<number,boolean>,random:()=>number=Math.random):Hint|null{
  const hidden=defender.ships.flatMap(shipCells).filter(cell=>!Object.hasOwn(shots,cell));
  if(!hidden.length)return null;
  const cell=hidden[Math.floor(random()*hidden.length)],row=Math.floor(cell/10),col=cell%10;
  return random()<0.5?{axis:'row',value:row}:{axis:'column',value:col};
}
export function fireCells(attacker:Player,defender:Player,targets:number[]):{fired:number[];won:boolean}{
  const fired:number[]=[];
  for(const cell of [...new Set(targets)]){
    if(!Number.isInteger(cell)||cell<0||cell>99||Object.hasOwn(attacker.shots,cell))continue;
    const hit=defender.ships.some(ship=>shipCells(ship).includes(cell));
    attacker.shots[cell]=hit;fired.push(cell);
  }
  return {fired,won:defender.ships.flatMap(shipCells).every(cell=>attacker.shots[cell]===true)};
}
export const validMine=(m:any):m is Mine=>!!m&&Number.isInteger(m.cell)&&m.cell>=0&&m.cell<100&&Number.isInteger(m.remaining)&&m.remaining>=1&&m.remaining<=MINE_FUSE&&(m.owner===0||m.owner===1);
/** Count every mine down by one action; mines reaching zero blast their 3x3 area as shots by their owner. */
export function tickMines(players:Player[],mines:Mine[]):{mines:Mine[];blasts:{owner:number;fired:number[];hit:boolean;won:boolean}[]}{
  const left:Mine[]=[],blasts:{owner:number;fired:number[];hit:boolean;won:boolean}[]=[];
  for(const mine of mines){
    if(mine.remaining>1){left.push({...mine,remaining:mine.remaining-1});continue;}
    const attacker=players[mine.owner],r=fireCells(attacker,players[1-mine.owner],blastCells(mine.cell));
    blasts.push({owner:mine.owner,fired:r.fired,hit:r.fired.some(c=>attacker.shots[c]===true),won:r.won});
  }
  return {mines:left,blasts};
}
