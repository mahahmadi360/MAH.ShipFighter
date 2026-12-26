import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';

let server,browser;
before(async()=>{
  server=spawn('npm',['run','start','--','--host','127.0.0.1','--port','4200'],{stdio:'ignore',shell:process.platform==='win32'});
  let ready=false;
  for(let i=0;i<90;i++){
    try{const response=await fetch('http://127.0.0.1:4200');if(response.ok){ready=true;break;}}catch{}
    await delay(1000);
  }
  assert.ok(ready,'Angular dev server did not start');
  browser=await chromium.launch({headless:true});
});
after(async()=>{await browser?.close();if(process.platform==='win32'&&server?.pid)spawnSync('taskkill',['/PID',String(server.pid),'/T','/F'],{stdio:'ignore'});else server?.kill('SIGTERM');});

const ships=()=>[5,4,3,3,2].map((size,id)=>({id,name:['Carrier','Battleship','Cruiser','Submarine','Destroyer'][id],size,row:id*2,col:1,vertical:false,direction:0}));
async function openGame(card0='single',card1='single',extra={}){
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  const page=await context.newPage();
  const state={version:6,phase:'battle',active:0,players:[{ships:ships(),shots:{}},{ships:ships(),shots:{}}],cards:[{type:card0},{type:card1}],mines:[],hints:[null,null],playerNames:['Player 1','Player 2'],...extra};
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

test('mine is planted on the active board and shows a five-action countdown on that cell',async()=>{
 const {page,context}=await openGame('mine');
 assert.equal(await page.locator('.playfield.passive .cell:enabled').count(),0);
 await cell(page,'.playfield.current','A1').click();
 assert.equal(await page.locator('.playfield.current .cell.target').count(),1);
 assert.equal(await confirm(page).isEnabled(),true);
 await confirm(page).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.deepEqual(saved.mines,[{cell:0,remaining:5,owner:0}]);
 assert.equal(saved.active,1);
 assert.equal((await page.locator('.playfield:not(.player-two) .cell.mined').getAttribute('aria-label')),'A1');
 assert.equal((await page.locator('.playfield:not(.player-two) .cell.mined .mine-count').innerText()).trim(),'5');
 await context.close();
});

test('mine can only target unfired cells without a mine',async()=>{
 const {page,context}=await openGame('mine','single',{players:[{ships:ships(),shots:{0:false}},{ships:ships(),shots:{}}],mines:[{cell:1,remaining:3,owner:0}]});
 assert.equal(await cell(page,'.playfield.current','A1 miss').isDisabled(),true);
 assert.equal(await cell(page,'.playfield.current','B1').isDisabled(),true);
 await cell(page,'.playfield.current','C1').click();
 await confirm(page).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.deepEqual(saved.mines,[{cell:1,remaining:2,owner:0},{cell:2,remaining:5,owner:0}]);
 await context.close();
});

test('every action by either player counts mines down, including Pass',async()=>{
 const {page,context}=await openGame('block','single',{mines:[{cell:55,remaining:5,owner:0},{cell:22,remaining:3,owner:1}]});
 await confirm(page).click();
 let saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.deepEqual(saved.mines.map(m=>m.remaining),[4,2]);
 await cell(page,'.playfield.current','A1').click();
 await confirm(page).click();
 saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.deepEqual(saved.mines.map(m=>m.remaining),[3,1]);
 await context.close();
});

test('mine detonates on the fifth action and blasts its 3x3 area for its owner',async()=>{
 const {page,context}=await openGame('single','single',{active:1,mines:[{cell:55,remaining:1,owner:0}]});
 await cell(page,'.playfield.current','A1').click();
 await confirm(page).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.deepEqual(saved.mines,[]);
 assert.deepEqual(Object.keys(saved.players[0].shots).sort(),['44','45','46','54','55','56','64','65','66']);
 assert.deepEqual(Object.keys(saved.players[1].shots),['0']);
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

test('block card disables targeting and Pass hands the turn over immediately',async()=>{
 const {page,context}=await openGame('block');
 assert.equal(await confirm(page).innerText(),'Pass');
 assert.equal(await confirm(page).isEnabled(),true);
 assert.equal(await cell(page,'.playfield.current','A1').isDisabled(),true);
 assert.equal(await page.locator('.playfield.current .cell:enabled').count(),0);
 await confirm(page).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.equal(saved.active,1);
 assert.deepEqual(saved.players[0].shots,{});
 assert.equal(await page.locator('.block-message').count(),0);
 await context.close();
});

test('cards toggle switches to single shots only, pauses mines and restores the same card',async()=>{
 const {page,context}=await openGame('block','hint',{mines:[{cell:99,remaining:2,owner:0}]});
 const toggle=page.locator('.header-actions .cards-toggle'),title=page.locator('.card-slot strong');
 assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 assert.equal(await title.textContent(),'Block');
 await toggle.click();
 await page.locator('.card-slot').waitFor({state:'detached'});
 assert.equal(await toggle.getAttribute('aria-pressed'),'false');
 assert.equal(await page.locator('.mine-count').count(),0);
 await toggle.click();
 await page.locator('.card-slot .card-block').waitFor();
 assert.equal(await page.locator('.mine-count').count(),1);
 await toggle.click();
 await cell(page,'.playfield.current','A1').click();
 assert.equal(await page.locator('.playfield.current .cell.target').count(),1);
 await confirm(page).click();
 await page.locator('.app.red').waitFor();
 assert.equal(await page.locator('.card-slot').count(),0);
 assert.equal(await page.locator('.hint-row,.hint-column').count(),0);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ship-fighter-v1')));
 assert.deepEqual(Object.keys(saved.players[0].shots),['0']);
 assert.equal(saved.mines[0].remaining,2);
 await page.reload();
 await page.locator('.cards-toggle[aria-pressed="false"]').waitFor();
 assert.equal(await page.locator('.card-slot').count(),0);
 await context.close();
});
