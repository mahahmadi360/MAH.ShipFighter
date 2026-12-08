import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';

let server,browser;
before(async()=>{
  server=spawn('npm',['run','start','--','--port','4200'],{stdio:'ignore'});
  let ready=false;
  for(let i=0;i<90;i++){
    try{const response=await fetch('http://127.0.0.1:4200');if(response.ok){ready=true;break;}}catch{}
    await delay(1000);
  }
  assert.ok(ready,'Angular dev server did not start');
  browser=await chromium.launch({headless:true});
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');});

const ships=()=>[5,4,3,3,2].map((size,id)=>({id,name:['Carrier','Battleship','Cruiser','Submarine','Destroyer'][id],size,row:id*2,col:1,vertical:false,direction:0}));
async function openGame(card0='single',card1='single',extra={}){
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  const page=await context.newPage();
  const state={version:5,phase:'battle',active:0,players:[{ships:ships(),shots:{}},{ships:ships(),shots:{}}],cards:[{type:card0},{type:card1}],mines:[null,null],hints:[null,null],playerNames:['Player 1','Player 2'],...extra};
  await page.addInitScript(value=>localStorage.setItem('ship-fighter-v1',JSON.stringify(value)),state);
  await page.goto('http://127.0.0.1:4200');
  await page.locator('.playfield.current .board').waitFor();
  return {page,context};
}
const cell=(page,board,coord)=>page.locator(board+' .cell[aria-label="'+coord+'"]');
const confirm=page=>page.locator('.controls .primary');

test('single shot retargets the latest clicked cell',async()=>{
 const {page,context}=await openGame();
 await cell(page,'.playfield.current','A1').click();
 await cell(page,'.playfield.current','B2').click();
 await page.waitForFunction(()=>!!document.querySelector('.playfield.current .cell.target[aria-label="B2"]'));
 assert.equal(await page.locator('.playfield.current .cell.target').count(),1);
 assert.equal(await cell(page,'.playfield.current','B2').getAttribute('class').then(x=>x.includes('target')),true,'latest single target should be B2; actual targets: '+JSON.stringify(await page.locator('.playfield.current .cell.target').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label')))));
 assert.equal(await confirm(page).isEnabled(),true);
 await confirm(page).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.deepEqual(Object.keys(saved.players[0].shots),['11']);
 assert.equal(saved.active,1);
 await context.close();
});

test('double shot keeps only the two latest distinct selections',async()=>{
 const {page,context}=await openGame('double');
 for(const coord of ['A1','B2','C3','D4'])await cell(page,'.playfield.current',coord).click();
 await page.waitForFunction(()=>!!document.querySelector('.playfield.current .cell.secondary-target[aria-label="D4"]'));
 assert.equal(await page.locator('.playfield.current .cell.target').count(),2);
 assert.equal(await cell(page,'.playfield.current','C3').getAttribute('class').then(x=>x.includes('target')),true);
 assert.equal(await cell(page,'.playfield.current','D4').getAttribute('class').then(x=>x.includes('secondary-target')),true,'latest double targets should be C3 and D4; actual: '+JSON.stringify(await page.locator('.playfield.current .cell.target').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label')))));
 assert.equal(await confirm(page).isEnabled(),true);
 await confirm(page).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.deepEqual(Object.keys(saved.players[0].shots).sort(),['22','33']);
 await context.close();
});

test('horizontal and vertical triple shots preview and fire three cells',async()=>{
 for(const [card,expected] of [['horizontal',['D5','E5','F5']],['vertical',['E4','E5','E6']]]){
  const {page,context}=await openGame(card);
  await cell(page,'.playfield.current','E5').click();
  assert.equal(await page.locator('.playfield.current .cell.target').count(),3);
  for(const coord of expected)assert.ok((await cell(page,'.playfield.current',coord).getAttribute('class')).includes('target'));
  assert.equal(await confirm(page).isEnabled(),true);
  await confirm(page).click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
  assert.equal(Object.keys(saved.players[0].shots).length,3);
  await context.close();
 }
});

test('mine is selectable on opponent grid and plants with a five-shot fuse',async()=>{
 const {page,context}=await openGame('mine');
 await cell(page,'.playfield.player-two','A1').click();
 assert.equal(await confirm(page).isEnabled(),true);
 await confirm(page).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.deepEqual(saved.mines[1],{cell:0,remaining:5,owner:0});
 await page.waitForFunction(()=>document.querySelectorAll('.playfield.player-two .cell.mined').length===1);
 assert.equal(await page.locator('.playfield.player-two .cell.mined').count(),1,'the planted mine must be rendered on the opponent board');
 assert.equal(await page.locator('.playfield:not(.player-two) .cell.mined').count(),0,'the attacker board must not display the incoming mine');
 assert.equal(await page.locator('.playfield.player-two .placed-mine-icon').count(),1);
 await context.close();
});

test('mine cannot be planted on a cell already fired at by its owner',async()=>{
 const {page,context}=await openGame('mine','single',{players:[{ships:ships(),shots:{0:false}},{ships:ships(),shots:{}}]});
 assert.equal(await cell(page,'.playfield.player-two','A1').isDisabled(),true);
 assert.equal(await cell(page,'.playfield.player-two','B1').isDisabled(),false);
 await cell(page,'.playfield.player-two','B1').click();
 assert.equal(await confirm(page).isEnabled(),true);
 await confirm(page).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.equal(saved.mines[1].cell,1);
 await context.close();
});

test('mine detonates on zero and applies a 3x3 blast',async()=>{
 const {page,context}=await openGame('single','single',{active:1,mines:[null,{cell:55,remaining:1,owner:0}]});
 await cell(page,'.playfield.current','A1').click();
 await confirm(page).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.equal(saved.mines[1],null);
 assert.deepEqual(Object.keys(saved.players[0].shots).sort(),['44','45','46','54','55','56','64','65','66']);
 assert.deepEqual(Object.keys(saved.mineImpacts[1]).sort(),['44','45','46','54','55','56','64','65','66'],'the blast must be rendered on the board where the mine detonated');
 await page.waitForFunction(()=>document.querySelectorAll('.playfield.player-two .cell.hit,.playfield.player-two .cell.miss').length===9);
 assert.equal(await page.locator('.playfield.player-two .cell.hit,.playfield.player-two .cell.miss').count(),9,'all nine blast cells must appear on the victim board');
 await context.close();
});

test('mine countdown drops by one after each incoming shot',async()=>{
 const {page,context}=await openGame('single','single',{active:1,mines:[null,{cell:55,remaining:5,owner:0}]});
 await cell(page,'.playfield.current','A1').click();
 await confirm(page).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.equal(saved.mines[1].remaining,4);
 await context.close();
});

test('card face contains only its icon and title',async()=>{
 const {page,context}=await openGame('single');
 assert.equal((await page.locator('.game-card').innerText()).trim(),'Single shot');
 assert.equal(await page.locator('.game-card .card-kicker,.game-card>span').count(),0);
 await context.close();
});

test('hint is visible immediately, but does not restrict the shot to its line',async()=>{
 const {page,context}=await openGame('single','hint');
 await cell(page,'.playfield.current','A1').click();
 await confirm(page).click();
 await page.waitForFunction(()=>document.querySelectorAll('.playfield.current .cell.hint-row,.playfield.current .cell.hint-column').length===10);
 const outside=page.locator('.playfield.current .cell:not(.hint-row):not(.hint-column):not(.hit):not(.miss)').first();
 await outside.click();
 await page.waitForFunction(()=>document.querySelectorAll('.playfield.current .cell.target').length===1);
 assert.equal(await confirm(page).isEnabled(),true,'hint should allow selecting outside its line; selected: '+JSON.stringify(await page.locator('.playfield.current .cell.target').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label')))));
 await confirm(page).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.equal(Object.keys(saved.players[1].shots).length,1);
 assert.equal(saved.hints[1],null);
 await context.close();
});

test('block card changes Confirm shot to Pass and passes the turn',async()=>{
 const {page,context}=await openGame('block');
 assert.equal(await confirm(page).innerText(),'Pass');
 assert.equal(await confirm(page).isEnabled(),true,'Pass must be enabled without selecting a target');
 assert.equal(await page.locator('.playfield.current .cell.target').count(),0,'block must not require a target');
 await confirm(page).click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')).active===1,null,{timeout:1000});
 await context.close();
});
