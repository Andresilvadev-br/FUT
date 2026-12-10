'use strict';

// Centro de Treinamento: comissão, mercado, calendário, treinos, departamento médico, CPU e saves antigos.
const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');
require('../src/saves.js');

const ROLES = ['medico', 'fisico', 'auxiliar'];
const copy = value => JSON.parse(JSON.stringify(value));
const career = (coaches = [{ name: 'Ana', clubId: 'bra-1-1' }], seed = 'ct') => V2.createCareer(V2.defaultCatalog(), ['BRA'], coaches, seed);
const pro = (role, stars, id = role + stars) => ({ id, role, name: 'Profissional ' + stars, sex: 'f', age: 40, nat: 'BRA', stars, salary: 8000 });
// Convidados de copas (club.guest) só existem para jogar: o jogo não faz gestão deles.
const managed = state => Object.values(state.clubs).filter(club => !club.guest);
const playRound = state => { const year = state.year, week = state.week; while (state.year === year && state.week === week && !state.complete) V2.submitTurn(state); };

test('carreira nova traz comissão, mercado e CT válidos em todos os clubes', () => {
  const state = career();
  for (const club of managed(state)) {
    assert.deepEqual(Object.keys(club.staff).sort(), [...ROLES].sort());
    assert.ok(club.ct && typeof club.ct.cond === 'number');
  }
  for (const role of ROLES) assert.ok(state.staffMarket.list.filter(member => member.role === role).length >= 3);
  for (const member of state.staffMarket.list) {
    assert.ok(member.name && member.nat && member.age >= 25 && member.salary > 0);
    assert.ok(member.stars >= 1 && member.stars <= 5);
  }
  V2Saves.validate(copy(state));
});

test('cada profissional tem um nome só dele, na criação e depois de uma temporada', () => {
  const state = V2.createCareer(V2.defaultCatalog(), Object.keys(V2.defaultCatalog().leagues), [{ name: 'Ana', clubId: 'bra-1-1' }], 'nomes');
  const check = moment => {
    const names = managed(state).flatMap(club => Object.values(club.staff)).filter(Boolean).concat(state.staffMarket.list).map(member => member.name);
    assert.equal(new Set(names).size, names.length, moment);
  };
  check('criação');
  while (!state.complete) playRound(state);
  V2.nextSeason(state);
  check('virada');
});

test('benefícios crescem com as estrelas e só valem para a função do profissional', () => {
  const none = V2.staffBenefits({});
  let last = none;
  for (let stars = 1; stars <= 5; stars++) {
    const now = V2.staffBenefits({ staff: { medico: pro('medico', stars), fisico: pro('fisico', stars), auxiliar: pro('auxiliar', stars) } });
    for (const key of ['healing', 'energy', 'training', 'chemistry']) assert.ok(now[key] > last[key], key);
    for (const key of ['wear', 'risk']) assert.ok(now[key] < last[key], key);
    last = now;
  }
  const doctor = V2.staffBenefits({ staff: { medico: pro('medico', 5) } });
  assert.ok(doctor.healing > none.healing);
  assert.equal(doctor.training, none.training);
  assert.equal(doctor.wear, none.wear);
});

test('contratar substitui, cobra a rescisão uma vez e tira o profissional do mercado', () => {
  const state = career(), club = state.clubs['bra-1-1'];
  club.budget = 5e7;
  club.staff.medico = pro('medico', 2, 'antigo');
  const target = state.staffMarket.list.find(member => member.role === 'medico'), before = club.budget;
  const { member, replaced } = V2.hireStaff(state, club.id, target.id);
  assert.equal(member.id, target.id);
  assert.equal(replaced.id, 'antigo');
  assert.equal(club.budget, before - 8000);
  assert.equal(club.staff.medico.id, target.id);
  assert.ok(!state.staffMarket.list.some(entry => entry.id === target.id));
  assert.throws(() => V2.hireStaff(state, club.id, target.id));
  const balance = club.budget, salary = club.staff.medico.salary;
  V2.fireStaff(state, club.id, 'medico');
  assert.equal(club.staff.medico, null);
  assert.equal(club.budget, balance - salary);
  assert.throws(() => V2.fireStaff(state, club.id, 'medico'));
  V2Saves.validate(copy(state));
});

test('sem dinheiro não há contratação e nada muda', () => {
  const state = career(), club = state.clubs['bra-1-1'];
  club.budget = 0;
  const before = JSON.stringify(state);
  assert.throws(() => V2.hireStaff(state, club.id, state.staffMarket.list[0].id));
  assert.equal(JSON.stringify(state), before);
});

test('o salário entra uma única vez por rodada no caixa', () => {
  const state = career(), club = state.clubs['bra-1-1'];
  for (const role of ROLES) club.staff[role] = pro(role, 3);
  const cost = V2.staffCost(club);
  assert.equal(cost, ROLES.reduce((sum, role) => sum + V2.staffPerRound(club.staff[role]), 0));
  V2.train(state, club.id);
  assert.equal(club.book?.staff || 0, 0, 'treinar não cobra salário');
  playRound(state);
  assert.equal(club.book.staff, -cost);
});

test('treinar antes e depois avançar aplica a semana só uma vez', () => {
  const state = career(), club = state.clubs['bra-1-1'];
  V2.train(state, club.id);
  assert.throws(() => V2.train(state, club.id));
  const report = JSON.stringify(club.ct.last), progress = JSON.stringify(club.players.map(player => [player.id, player.skill, player.tp]));
  V2.submitTurn(state, { live: true });
  assert.equal(JSON.stringify(club.ct.last), report);
  assert.equal(JSON.stringify(club.players.map(player => [player.id, player.skill, player.tp])), progress);
});

test('treinar antes ou deixar o avanço treinar leva ao mesmo resultado', () => {
  const early = career(), normal = career();
  V2.train(early, 'bra-1-1');
  V2.submitTurn(early, { live: true });
  V2.submitTurn(normal, { live: true });
  assert.deepEqual(copy(early.clubs['bra-1-1']), copy(normal.clubs['bra-1-1']));
});

test('dois treinadores locais: cada um treina o próprio clube ao passar a vez; a CPU treina sozinha', () => {
  const state = career([{ name: 'Ana', clubId: 'bra-1-1' }, { name: 'Bia', clubId: 'bra-1-2' }]);
  V2.setTraining(state, 'bra-1-1', 1, 0, 'goleiros');
  assert.equal(V2.submitTurn(state, { live: true }), null);
  assert.ok(V2.weekTrained(state, state.clubs['bra-1-1']));
  assert.ok(!V2.weekTrained(state, state.clubs['bra-1-2']));
  assert.ok(!V2.weekTrained(state, state.clubs['bra-1-3']));
  V2.submitTurn(state, { live: true });
  assert.equal(state.clubs['bra-1-1'].ct.last.days[0].focus, 'goleiros');
  for (const id of ['bra-1-2', 'bra-1-3', 'bra-2-1']) assert.ok(V2.weekTrained(state, state.clubs[id]), id);
});

test('planejamento: escolher, copiar, voltar ao automático e recusar o passado', () => {
  const state = career(), club = state.clubs['bra-1-1'];
  V2.setTraining(state, club.id, 2, 1, 'descanso');
  assert.deepEqual(V2.weekPlan(state, club, 2)[1], { day: 1, focus: 'descanso', manual: true });
  V2.copyTraining(state, club.id, 2);
  assert.equal(V2.weekPlan(state, club, 3)[1].focus, 'descanso');
  V2Saves.validate(copy(state));
  V2.setTraining(state, club.id, 2, 1, null);
  assert.equal(V2.weekPlan(state, club, 2)[1].manual, false);
  V2.autoTraining(state, club.id);
  assert.deepEqual(club.ct.plan, {});
  assert.throws(() => V2.setTraining(state, club.id, 2, 0, 'inexistente'));
  assert.throws(() => V2.setTraining(state, club.id, 2, 99, 'defesa'));
  V2.train(state, club.id);
  assert.throws(() => V2.setTraining(state, club.id, 1, 0, 'defesa'));
  playRound(state);
  assert.throws(() => V2.setTraining(state, club.id, 1, 0, 'defesa'));
});

test('cada modalidade tem efeito próprio', () => {
  const run = focus => {
    const state = career(), club = state.clubs['bra-1-1'];
    club.players.forEach(player => { player.fitness = 70; });
    for (let day = 0; day < V2.roundDays(state) - 1; day++) V2.setTraining(state, club.id, 1, day, focus);
    V2.train(state, club.id);
    return club.ct.last;
  };
  const delta = ([before, after]) => after - before, trained = report => report.days.reduce((sum, day) => sum + day.trained, 0);
  const all = Object.fromEntries(Object.keys(V2.trainings).map(focus => [focus, run(focus)]));
  assert.ok(delta(all.recuperacao.energy) > 0);
  assert.ok(delta(all.descanso.energy) > 0);
  assert.ok(delta(all.fisico.energy) < delta(all.recuperacao.energy));
  assert.ok(delta(all.fisico.cond) > 0 && delta(all.defesa.cond) < delta(all.fisico.cond));
  assert.ok(delta(all.entrosamento.cohesion) > delta(all.defesa.cohesion));
  for (const focus of ['finalizacao', 'defesa', 'criacao', 'goleiros']) assert.ok(trained(all[focus]) > 0, focus);
  assert.equal(trained(all.descanso), 0);
  assert.ok(trained(all.goleiros) < trained(all.defesa));
});

test('médico melhor devolve o lesionado antes e a previsão do departamento se cumpre', () => {
  const recover = stars => {
    const state = career(), club = state.clubs['bra-1-1'];
    club.staff.medico = stars ? pro('medico', stars) : null;
    const used = new Set(V2.lineUp(club).map(player => player.id)), player = club.players.find(entry => !used.has(entry.id));
    player.injury = 8;
    const [entry] = V2.medicalReport(state, club);
    assert.equal(entry.player.id, player.id);
    assert.ok(entry.kind);
    let rounds = 0;
    while (player.injury > 0 && rounds < 20) { playRound(state); rounds++; }
    assert.ok(Math.abs(rounds - entry.rounds) <= 1, 'previsto ' + entry.rounds + ', real ' + rounds);
    return { rounds, saved: entry.saved };
  };
  const none = recover(0), best = recover(5);
  assert.ok(best.rounds < none.rounds);
  assert.equal(none.saved, 0);
  assert.ok(best.saved > 0);
});

test('save antigo (níveis 1 a 3 e treino já usado) migra uma vez e continua jogável', () => {
  const old = career([{ name: 'Ana', clubId: 'bra-1-1' }, { name: 'Bia', clubId: 'bra-1-2' }]);
  delete old.staffMarket;
  for (const club of Object.values(old.clubs)) {
    delete club.ct; delete club.staff;
    club.players.forEach(player => { delete player.tp; delete player.tg; delete player.inj; });
  }
  old.clubs['bra-1-1'].staff = { medico: 3, fisico: 2, auxiliar: 1 };
  old.clubs['bra-1-1'].lastTrainingWeek = old.week;
  old.clubs['bra-1-1'].players[0].injury = 3;
  const state = V2Saves.validate(copy(old)) || copy(old);
  const club = state.clubs['bra-1-1'], budget = club.budget;
  V2.submitTurn(state, { live: true });
  assert.ok(club.staff.medico.stars > club.staff.fisico.stars);
  assert.equal(club.staff.auxiliar, null);
  assert.equal(club.budget, budget, 'a migração não cobra nada');
  assert.equal(V2.medicalReport(state, club).length, 1);
  const staff = JSON.stringify(club.staff);
  playRound(state);
  assert.equal(JSON.stringify(club.staff), staff);
  V2Saves.validate(copy(state));
});

test('save com comissão ou plano adulterado é recusado', () => {
  const bad = change => { const state = copy(career()); change(state.clubs['bra-1-1'], state); assert.throws(() => V2Saves.validate(state)); };
  bad(club => { club.staff.medico = pro('medico', 9); });
  bad(club => { club.staff.medico = pro('fisico', 3); });
  bad(club => { club.staff.medico = { ...pro('medico', 3), look: '1" onclick="x' }; });
  bad(club => { club.ct.plan = { 2: ['voar'] }; });
  bad((club, state) => { state.staffMarket.list[0].salary = -5; });
});

test('temporada inteira: CPU cuida da comissão, evolução respeita o limite e a virada limpa o plano', () => {
  const state = career([{ name: 'Ana', clubId: 'bra-1-1' }], 'ct-temporada');
  while (!state.complete) playRound(state);
  for (const club of managed(state)) {
    if (club.id !== 'bra-1-1') assert.ok(ROLES.some(role => club.staff[role]), club.id + ' ficou sem comissão');
    for (const player of club.players) assert.ok((player.tg || 0) <= V2.trainingCap(player.age));
  }
  V2Saves.validate(copy(state));
  V2.nextSeason(state);
  const ids = managed(state).flatMap(club => ROLES.map(role => club.staff[role]?.id)).concat(state.staffMarket.list.map(member => member.id)).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length, 'ninguém trabalha em dois lugares');
  assert.ok(managed(state).every(club => club.players.every(player => !player.tg) && !Object.keys(club.ct.plan).length));
  V2Saves.validate(copy(state));
});
