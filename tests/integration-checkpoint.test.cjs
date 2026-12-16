'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');
require('../src/saves.js');

function career() {
  return V2.createCareer(V2.defaultCatalog(), ['BRA', 'ARG'], [{ name: 'Treinadora', clubId: 'bra-1-1' }], 'economia-integrada');
}

function endOfSeason(state, extraWeeks = 0) {
  state.lastWeek += extraWeeks;
  state.week = state.lastWeek;
  V2.finishRound(state, { year: state.year, week: state.week, entries: [] });
  return Object.fromEntries(Object.values(state.clubs).filter(club => !club.guest).map(club => [club.id, club.book.premios]));
}

test('premiação doméstica independe de datas alheias à liga e distribui parte comum aos clubes', () => {
  const state = career();
  const baseline = structuredClone(state);
  const prizes = endOfSeason(state);
  const extended = endOfSeason(baseline, 20);
  assert.deepEqual(extended, prizes);
  const amounts = Object.entries(prizes).filter(([id]) => state.clubs[id].country === 'BRA' && state.clubs[id].division === 1).map(([, amount]) => amount);
  assert.ok(Math.min(...amounts) > 0);
  assert.ok(Math.max(...amounts) / Math.min(...amounts) <= 1.51);
});

test('save anterior conserva as regras já em vigor e começa a temporada seguinte sem novos créditos fixos', () => {
  const state = career();
  delete state.financeEdition;
  const legacy = V2.prepareState(V2Saves.validate(JSON.parse(JSON.stringify(state))));
  const prizes = endOfSeason(legacy);
  assert.equal(prizes['bra-1-1'], Math.round(legacy.lastWeek * legacy.leagues['BRA-1'].tv * .5 / 1000) * 1000);
  const budgets = Object.fromEntries(Object.entries(legacy.clubs).map(([id, club]) => [id, club.budget]));
  V2.nextSeason(legacy);
  assert.equal(legacy.financeEdition, 1);
  assert.deepEqual(Object.fromEntries(Object.entries(legacy.clubs).map(([id, club]) => [id, club.budget])), budgets);
  V2Saves.validate(legacy);
});

test('reajuste comercial dos quatro espaços migra contratos ativos uma única vez sem criar saldo', () => {
  const state = career();
  const ids = ['bra-1-1','bra-1-2']; // humano e CPU recebem exatamente o mesmo reajuste
  for (const id of ids) {
    const club=state.clubs[id];
    club.sponsor={name:'Master',perRound:51000,winBonus:10000,until:state.year+1};
    club.slotSponsors={
      material:{name:'Material',perRound:7000,winBonus:6000,until:state.year+1},
      manga:{name:'Manga',perRound:6000,winBonus:0,until:state.year+1},
      costas:{name:'Costas',perRound:5000,winBonus:0,until:state.year+1}
    };
  }
  delete state.sponsorEdition;
  const balances=Object.fromEntries(ids.map(id=>[id,state.clubs[id].budget]));
  const first=V2.prepareState(V2Saves.validate(JSON.parse(JSON.stringify(state))));
  const values=club=>V2.sponsorsOf(first,club).map(s=>[s.name,s.perRound,s.winBonus,s.until]);
  for(const id of ids) {
    const club=first.clubs[id];
    assert.deepEqual(values(club),[['Master',179000,35000,state.year+1],['Material',53000,45000,state.year+1],['Manga',53000,0,state.year+1],['Costas',48000,0,state.year+1]]);
    assert.equal(club.budget,balances[id]);
    assert.ok(V2.financeProjection(first,club).income >= 333000);
  }
  const again=V2.prepareState(V2Saves.validate(JSON.parse(JSON.stringify(first))));
  for(const id of ids) assert.deepEqual(again.clubs[id].sponsor,first.clubs[id].sponsor);
  for(const id of ids) assert.deepEqual(again.clubs[id].slotSponsors,first.clubs[id].slotSponsors);
});
test('patrocínio novo valoriza espaços secundários e não cresce sem limite com a folha', () => {
  const state=career(), club=state.clubs['bra-1-1'];
  const master=V2.sponsorOffers(state,club)[0].perRound;
  assert.ok(master>0);
  assert.ok(V2.slotOffers(state,club,'material')[0].perRound>master*.18);
  assert.ok(V2.slotOffers(state,club,'manga')[0].perRound>master*.14);
  assert.ok(V2.slotOffers(state,club,'costas')[0].perRound>master*.12);
  for(const p of club.players) p.salary*=100;
  const high=V2.sponsorOffers(state,club)[0].perRound;
  assert.ok(high <= master*1.7, 'folha artificial não multiplica patrocínio por 100');
});
test('CPU não recebe jogadores seniores gratuitos para ultrapassar a cobertura mínima', () => {
  const state=career();
  endOfSeason(state);
  const club=state.clubs['bra-1-2'];
  const required={GOL:2,DEF:6,MEI:6,ATA:4};
  club.players=Object.entries(required).flatMap(([pos,n])=>club.players.filter(p=>p.position===pos).slice(0,n));
  assert.equal(club.players.length,18);
  for(const p of club.players) {p.age=24;p.contract=5;delete p.retiring;delete p.precontract;}
  club.youth=[];
  V2.nextSeason(state);
  assert.ok(!club.players.some(p=>p.id.startsWith(club.id+':l'+state.year+'-')), 'não cria seniores para completar 22');
  for(const [pos,n] of Object.entries(required)) assert.ok(club.players.filter(p=>p.position===pos).length>=n);
});

test('calendário é sorteado a cada temporada, preserva mandos e é determinístico', () => {
  const create=()=>career();
  const state=create(), twin=create();
  const schedule=s=>s.fixtures.filter(f=>f.comp==='BRA-1').sort((a,b)=>a.week-b.week);
  const signature=s=>schedule(s).map(f=>[f.week,f.home,f.away]);
  const initial=signature(state);
  assert.deepEqual(signature(twin),initial);
  // Isola o sorteio da mudança de divisão: mantém os mesmos participantes.
  for(const league of Object.values(state.leagues)) {league.relegated=0;league.relegatedDirect=0;}
  for(const league of Object.values(twin.leagues)) {league.relegated=0;league.relegatedDirect=0;}
  endOfSeason(state);endOfSeason(twin);
  V2.nextSeason(state);V2.nextSeason(twin);
  assert.deepEqual(signature(state),signature(twin));
  assert.notDeepEqual(signature(state).map(r=>r.slice(1)),initial.map(r=>r.slice(1)));
  const pairs=list=>list.map(r=>r[1]+'|'+r[2]).sort();
  assert.deepEqual(pairs(signature(state)),pairs(initial));
  for(const id of Object.keys(state.leagues['BRA-1'].table)) {
    const games=schedule(state).filter(f=>f.home===id||f.away===id);
    assert.equal(games.filter(f=>f.home===id).length,games.filter(f=>f.away===id).length);
    assert.equal(new Set(games.map(f=>f.week)).size,games.length);
  }
  V2Saves.validate(JSON.parse(JSON.stringify(state)));
});

test('boa fase humana entra nos atributos da nova rodada sem aumentar força base nem alterar replay antigo', () => {
  const state=career(), club=state.clubs['bra-1-1'];
  const fixture=state.fixtures.find(f=>f.home===club.id||f.away===club.id);
  club.formRun=[3,3,3,3,3];
  for(const p of club.players){p.formApps=5;p.confidence=3;p.fitness=100;p.injury=0;delete p.rehab;}
  const opts={human:true,shortRest:false,context:{positionAware:true,equilibrium:true,formBoost:false}};
  const old=V2.prepareSide(club,fixture,opts).setup;
  const before=club.players.map(p=>p.skill);
  const current=V2.prepareSide(club,fixture,{...opts,context:{...opts.context,formBoost:true}}).setup;
  assert.ok(current.players.some((p,i)=>Object.keys(p.attributes).some(k=>p.attributes[k]>old.players[i].attributes[k])));
  assert.deepEqual(club.players.map(p=>p.skill),before);
  assert.ok(club.players.every(p=>V2.formBoost(club,p)<=3));
  club.formRun=[0,0,1,0,3];
  const cooled=V2.prepareSide(club,fixture,{...opts,context:{...opts.context,formBoost:true}}).setup;
  assert.deepEqual(cooled.players.map(p=>p.attributes),old.players.map(p=>p.attributes));
});
test('treinos humanos geram XP de evolução permanente sem duplicar a mesma semana', () => {
  const state=career(), club=state.clubs['bra-1-1'], cpu=state.clubs['bra-1-2'];
  const player=club.players.find(p=>p.position==='ATA');
  const cpuPlayer=cpu.players[0];
  player.age=21;player.skill=65;player.injury=0;player.fitness=100;
  const before=player.skill;
  for(let week=1;week<=Math.min(12,state.lastWeek);week++){
    state.week=week;
    player.fitness=100;
    for(let day=0;day<V2.roundDays(state)-1;day++)V2.setTraining(state,club.id,week,day,'finalizacao');
    V2.train(state,club.id);
    const xp=player.devXP, skill=player.skill;
    assert.throws(()=>V2.train(state,club.id),/já foram feitos/);
    assert.equal(player.devXP,xp);assert.equal(player.skill,skill);
  }
  assert.ok(player.skill>before);
  assert.ok(player.devGain<=9);
  assert.equal(cpuPlayer.devYear,undefined);
  V2Saves.validate(JSON.parse(JSON.stringify(state)));
});
