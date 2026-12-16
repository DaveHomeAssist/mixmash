// Full ordinary-career actions, replay and continued Festival play; no funded/unlocked fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import {runTierCareer} from './sim/tiers.mjs';
import * as E from './engine.mjs';
import * as D from './data.mjs';

test('an earned career carries through every hold length and plays after completion',()=>{
 const first=runTierCareer(1);
 assert.equal(first.tiers.lot.reached,true);
 assert.equal(first.tiers.club.reached,true);assert.ok(first.tiers.club.nights>=5);
 assert.equal(first.tiers.amphitheater.reached,true);assert.ok(first.tiers.amphitheater.holds>=3);
 assert.ok(first.cancellations>=2);assert.equal(first.continued,true);
 assert.deepEqual(runTierCareer(1),first,'seeded career replay');
});
test('careless later-tier choices use the same genuinely earned Lot starting career',()=>{
 // Seed 9: careful play completes the Festival; careless play does not (CT-DEC-26 as amended by CT-DEC-36).
 const careful=runTierCareer(9),careless=runTierCareer(9,false);
 assert.deepEqual(careless.tiers.lot,careful.tiers.lot);
 assert.equal(careful.tiers.festival.reached,true);
 assert.equal(careless.tiers.festival.reached,false);
 assert.ok(careless.tiers.club.nights>=5);
});

test('FOH-BAL-02 C: the Festival finale is earned by headline shows and ends on one',()=>{
 const s=E.createGame(1);s.unlocks={...s.unlocks,club:true,amphitheater:true,festival:true};s.cash=D.FEST_GOAL.cash;
 s.reputation.artists[D.FEST_ROSTER[0]]=D.FEST_GOAL.loyalAct;
 const show=(id,satisfaction,result='pass',venueId='festival')=>({showId:id,seed:id,deal:'guarantee',attendance:6000,satisfaction,net:result==='pass'?1000:-1000,artistPay:0,result,weakest:null,settledAt:null,venueId,night:1});
 const q=D.FEST_GOAL.headlineSatisfaction,need=D.FEST_GOAL.headliners;
 const fest=h=>E.careerProgress({...s,history:h}).tier.festival;
 const headlines=n=>Array.from({length:n},(_,i)=>show(i+1,q));
 assert.equal(fest(headlines(need-1)).met,false,'one headline short');
 assert.equal(fest(headlines(need)).met,true,'enough headlines, finale on one');
 assert.equal(fest([...headlines(need),show(need+1,q+5,'retry')]).met,false,'a retry is not a finale');
 assert.equal(fest([...headlines(need-1),show(need,q-1)]).headliners,need-1,'a pass below the quality bar is not a headline');
 assert.equal(fest([...headlines(need-1),show(need,q,'pass','amphitheater')]).headliners,need-1,'only Split Acre shows headline');
 assert.equal(E.isHeadline(show(1,q)),true);
 // Saved careers are not reverted: a completed save stays complete under the new goal.
 const saved=E.normalizeState(JSON.parse(JSON.stringify({...s,history:headlines(1),unlocks:{...s.unlocks,complete:true}})));
 assert.equal(saved.unlocks.complete,true);
});

