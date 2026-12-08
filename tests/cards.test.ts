import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fleet,cells} from '../src/engine.ts';
import {drawCard,blastCells,tripleCells,hintFor,fireCells} from '../src/cards.ts';

test('card draw uses 80% normal and equal special buckets',()=>{
 assert.deepEqual(drawCard(()=>0.79),{type:'single'});
 const expected=['block','mine','horizontal','vertical','double','hint'];
 for(let i=0;i<expected.length;i++){
  const values=[0.8,(i+0.1)/6];let n=0;
  assert.deepEqual(drawCard(()=>values[n++]??0),{type:expected[i]});
 }
});
test('blast area is a clipped 3x3 neighbourhood',()=>{
 assert.deepEqual(blastCells(0),[0,1,10,11]);
 assert.deepEqual(blastCells(55),[44,45,46,54,55,56,64,65,66]);
 assert.deepEqual(blastCells(99),[88,89,98,99]);
});
test('horizontal and vertical triple shots clip at board edges',()=>{
 assert.deepEqual(tripleCells(20,'row'),[20,21]);
 assert.deepEqual(tripleCells(20,'column'),[10,20,30]);
 assert.deepEqual(tripleCells(99,'row'),[98,99]);
 assert.deepEqual(tripleCells(99,'column'),[89,99]);
});
test('hint reveals a row or column containing a hidden ship cell, not the cell',()=>{
 const defender={ships:fleet(),shots:{}};
 const hint=hintFor(defender,{},()=>0);
 assert.ok(hint);
 assert.equal(hint!.axis,'row');
 assert.ok(defender.ships.flatMap(cells).some(c=>Math.floor(c/10)===hint!.value));
});
test('multi-cell fire ignores duplicates and already fired cells',()=>{
 const attacker={ships:fleet(),shots:{0:false}},defender={ships:fleet(),shots:{}};
 const result=fireCells(attacker,defender,[0,1,1,2,100]);
 assert.deepEqual(result.fired,[1,2]);
 assert.equal(Object.keys(attacker.shots).length,3);
});
