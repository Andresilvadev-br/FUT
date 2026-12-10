'use strict';

// Conferência individual: atletas conhecidos com os dados exatamente como vêm no banco do Brasfoot Next
// (clube, nome, país, idade, grupo, pé e características) e a posição real que o jogo tem de dar a cada um.
const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');
require('../src/packs.js');

const KNOWN = `
bra/flamengo,Giorgian de Arrascaeta,URU,32,MF,R,stamina,passing,MEI
bra/flamengo,Pedro,BRA,29,FW,R,finishing,heading,ATA
bra/flamengo,Erick Pulgar,CHI,32,MF,L,finishing,playmaking,VOL
bra/flamengo,Bruno Henrique,BRA,36,FW,R,heading,finishing,ATA PE
bra/flamengo,Samuel Lino,BRA,27,FW,R,pace,crossing,PE
bra/flamengo,Gonzalo Plata,ECU,26,FW,L,pace,finishing,PD
bra/flamengo,Ayrton Lucas,BRA,29,FB,R,marking,crossing,LE
bra/flamengo,Léo Pereira,BRA,30,CB,L,tackling,heading,ZAG
bra/flamengo,Agustín Rossi,ARG,31,GK,R,positioning,reflexes,GOL
bra/flamengo,Jorginho,ITA,35,MF,L,finishing,playmaking,VOL
bra/flamengo,Lucas Paquetá,BRA,29,MF,L,dribbling,playmaking,MEI MC
bra/flamengo,Saúl Ñíguez,ESP,32,MF,L,playmaking,dribbling,MC VOL
bra/flamengo,Guillermo Varela,URU,33,FB,R,pace,crossing,LD
bra/flamengo,Alex Sandro,BRA,35,FB,R,stamina,crossing,LE
bra/palmeiras,Gustavo Gómez,PAR,33,CB,R,marking,tackling,ZAG
bra/palmeiras,Vitor Roque,BRA,21,FW,L,finishing,dribbling,ATA
bra/palmeiras,José Manuel López,ARG,26,FW,R,finishing,pace,ATA
bra/palmeiras,Joaquín Piquerez,URU,28,FB,L,pace,tackling,LE
bra/palmeiras,Khellven,BRA,25,FB,L,marking,crossing,LD
bra/palmeiras,Andreas Pereira,BRA,30,MF,R,passing,finishing,MC MEI
bra/palmeiras,Ramón Sosa,PAR,27,FW,R,finishing,dribbling,PE
bra/palmeiras,Felipe Anderson,BRA,33,MF,R,pace,crossing,PD MEI
bra/palmeiras,Emiliano Martínez,URU,27,MF,L,dribbling,playmaking,VOL
bra/palmeiras,Carlos Miguel,BRA,28,GK,R,rushing-out,positioning,GOL
bra/corinthians,Memphis Depay,NED,32,FW,R,dribbling,playmaking,ATA
bra/corinthians,Rodrigo Garro,ARG,28,MF,R,passing,finishing,MEI
bra/corinthians,Yuri Alberto,BRA,25,FW,R,finishing,heading,ATA
bra/corinthians,Hugo Souza,BRA,27,GK,L,positioning,reflexes,GOL
bra/corinthians,André Carrillo,PER,35,MF,R,marking,passing,MC PD MEI
bra/corinthians,Breno Bidon,BRA,21,MF,L,stamina,tackling,VOL MC
bra/corinthians,Matheus Bidu,BRA,27,FB,R,marking,crossing,LE
bra/corinthians,Gustavo Henrique,BRA,33,CB,R,marking,passing,ZAG
bra/cruzeiro,Matheus Pereira,BRA,30,MF,L,stamina,tackling,MEI
bra/cruzeiro,Kaio Jorge,BRA,24,FW,R,pace,crossing,ATA
bra/cruzeiro,Lucas Silva,BRA,33,MF,R,passing,finishing,VOL
bra/cruzeiro,Cássio,BRA,39,GK,R,reflexes,penalty-saving,GOL
bra/cruzeiro,Fabrício Bruno,BRA,30,CB,R,marking,passing,ZAG
bra/cruzeiro,Gerson,BRA,29,MF,L,playmaking,passing,MC
bra/cruzeiro,William,BRA,31,FB,L,marking,crossing,LD
bra/sao-paulo,Lucas Moura,BRA,34,MF,L,dribbling,playmaking,MEI PD
bra/sao-paulo,Jonathan Calleri,ARG,33,FW,L,heading,pace,ATA
bra/sao-paulo,Robert Arboleda,ECU,35,CB,R,tackling,marking,ZAG
bra/sao-paulo,Luciano,BRA,33,FW,R,dribbling,finishing,ATA
bra/sao-paulo,Enzo Díaz,ARG,31,FB,L,stamina,crossing,LE
bra/fluminense,Hulk,BRA,40,FW,R,crossing,pace,ATA PD
bra/atletico-mineiro,Gustavo Scarpa,BRA,32,MF,R,passing,tackling,MEI PE
bra/fluminense,Guilherme Arana,BRA,29,FB,R,pace,crossing,LE
bra/atletico-mineiro,Everson,BRA,36,GK,L,reflexes,rushing-out,GOL
bra/fluminense,Ganso,BRA,37,MF,L,passing,finishing,MEI
bra/fluminense,Matheus Martinelli,BRA,25,MF,R,stamina,tackling,VOL MC
bra/fluminense,Germán Cano,ARG,38,FW,R,heading,pace,ATA
bra/fluminense,Thiago Silva,BRA,42,CB,R,marking,tackling,ZAG
bra/fluminense,Fábio,BRA,33,GK,R,rushing-out,reflexes,GOL
bra/internacional,Alan Patrick,BRA,35,MF,R,passing,finishing,MEI
bra/internacional,Sergio Rochet,URU,33,GK,R,positioning,rushing-out,GOL
arg/boca-juniors,Enner Valencia,ECU,37,FW,R,finishing,pace,ATA
bra/gremio,Weverton,BRA,39,GK,R,reflexes,positioning,GOL
bra/santos,Philippe Coutinho,BRA,34,MF,R,finishing,passing,MEI
bra/santos,Neymar,BRA,34,MF,R,tackling,passing,PE MEI ATA
bra/bahia,Everton Ribeiro,BRA,37,MF,R,tackling,marking,MEI
eng/liverpool,Virgil Van Dijk,NED,35,CB,L,tackling,marking,ZAG
tur/trabzonspor,Mohamed Salah,EGY,34,FW,L,finishing,dribbling,PD
eng/liverpool,Alexander Isak,SWE,27,FW,R,finishing,dribbling,ATA
eng/arsenal,Bukayo Saka,ENG,25,FW,L,crossing,dribbling,PD
eng/arsenal,William Saliba,FRA,25,CB,R,tackling,marking,ZAG
eng/arsenal,Declan Rice,ENG,27,MF,L,stamina,crossing,VOL MC
eng/arsenal,Martin Ødegaard,NOR,28,MF,R,playmaking,passing,MEI MC
eng/manchester-city,Erling Haaland,NOR,26,FW,L,finishing,pace,ATA
esp/fc-barcelona,Rodri,ESP,30,MF,R,tackling,marking,VOL
eng/chelsea,Moises Caicedo,ECU,25,MF,R,stamina,tackling,VOL MC
eng/chelsea,Cole Palmer,ENG,24,MF,L,playmaking,dribbling,MEI PD
esp/real-madrid,Vinícius Júnior,BRA,26,FW,R,pace,dribbling,PE
esp/real-madrid,Jude Bellingham,ENG,23,MF,R,stamina,dribbling,MEI MC
esp/real-madrid,Aurelien Tchouameni,FRA,26,MF,L,passing,tackling,VOL
esp/real-madrid,Federico Valverde,URU,28,MF,R,stamina,pace,MC
esp/real-madrid,Trent Alexander Arnold,ENG,28,FB,R,crossing,stamina,LD
esp/fc-barcelona,Lamine Yamal,ESP,19,FW,L,dribbling,crossing,PD
esp/fc-barcelona,Pedri,ESP,24,MF,L,playmaking,dribbling,MC MEI
usa/chicago-fire,Robert Lewandowski,POL,38,FW,R,finishing,heading,ATA
esp/fc-barcelona,Raphinha,BRA,30,FW,L,stamina,pace,PE PD ATA
ita/inter,Lautaro Martinez,ARG,29,FW,L,finishing,heading,ATA
ita/inter,Nicolo Barella,ITA,29,MF,R,passing,stamina,MC
ita/inter,Alessandro Bastoni,ITA,27,CB,L,tackling,marking,ZAG`.trim().split('\n').map(line => line.split(','));

test('atletas conhecidos recebem a posição real (volante, meia central, meia ofensivo, pontas, laterais e zagueiros)', () => {
  const wrong = [];
  KNOWN.forEach(([club, name, country, age, position, side, trait1, trait2, expected], index) => {
    const detail = V2Packs.playerPosition({ name, country, age, position, side, trait1, trait2 }, club + ':j' + index);
    if (!expected.split(' ').includes(detail.pos)) wrong.push(`${name} (${club}): ${detail.pos}, esperado ${expected}`);
    assert.equal(V2.coarseOf[detail.pos], detail.position, name);
    assert.ok(!detail.secondary.includes(detail.pos), name);
  });
  assert.deepEqual(wrong, []);
});

test('meia ofensivo, volante e meia central aparecem como posição principal, com as secundárias da ficha', () => {
  const at = name => { const row = KNOWN.find(entry => entry[1] === name); const [club, , country, age, position, side, trait1, trait2] = row;
    return V2Packs.playerPosition({ name, country, age, position, side, trait1, trait2 }, club + ':j0'); };
  assert.equal(at('Giorgian de Arrascaeta').pos, 'MEI');
  assert.equal(at('Matheus Pereira').pos, 'MEI');
  assert.equal(at('Erick Pulgar').pos, 'VOL');
  assert.equal(at('Nicolo Barella').pos, 'MC');
  assert.equal(at('Vinícius Júnior').pos, 'PE');
  assert.equal(at('Bukayo Saka').pos, 'PD');
  assert.equal(at('Federico Valverde').pos, 'MC');
  assert.ok(at('Federico Valverde').secondary.includes('LD'));
});
