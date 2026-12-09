/* BRASFC V2 · posições reais conferidas.
 * O banco oficial (Brasfoot Next) só traz cinco grupos (GK, CB, FB, MF, FW) e um lado que muitas vezes vem trocado;
 * o importador deduzia volante, meia e ponta pelas características, e errava (ex.: Matheus Pereira virava volante).
 * Esta tabela traz a posição real de cada atleta conhecido: a primeira é a principal, as seguintes são secundárias.
 * Chave: pasta do clube no banco (país/clube). Quem não está aqui continua com a regra automática.
 * Siglas: GOL, LD, ZAG, LE, VOL, MC, MEI, PD, PE, ATA. Para corrigir: "Nome exato do CSV=POS/SEC/SEC". */
globalThis.BRASFC_REAL_POSITIONS = {
  'bra/palmeiras': 'Khellven=LD; Joaquín Piquerez=LE; Agustín Giay=LD/PD; Jefté=LE; Felipe Anderson=PD/MEI/PE; Andreas Pereira=MC/MEI/VOL; Marlon Freitas=VOL/MC; Mauricio=MEI/MC/PE; Lucas Evangelista=MC/VOL/MEI; Emiliano Martínez=VOL/MC; Vitor Roque=ATA; Paulinho=PE/ATA/PD; Jhon Arias=PD/MEI/PE; Ramón Sosa=PE/PD; José Manuel López=ATA',
  'bra/flamengo': 'Emerson Royal=LD; Guillermo Varela=LD; Ayrton Lucas=LE; Alex Sandro=LE/ZAG; Erick Pulgar=VOL/MC; Saúl Ñíguez=MC/VOL/MEI; Giorgian de Arrascaeta=MEI/MC; Lucas Paquetá=MEI/MC/PE; Jorge Carrascal=MEI/PE/PD; Nicolás de la Cruz=MC/MEI; Jorginho=VOL/MC; Evertton Araújo=VOL/MC; Luiz Araújo=PD/PE; Pedro=ATA; Samuel Lino=PE/PD; Gonzalo Plata=PD/PE; Bruno Henrique=ATA/PE',
  'bra/cruzeiro': 'William=LD; Fagner=LD; Gabriel Rojas=LE; Zé Lucas=VOL/MC; Matheus Henrique=MC/VOL/MEI; Gerson=MC/MEI/VOL; Matheus Pereira=MEI/MC/PD; Lucas Silva=VOL/MC; Lucas Romero=VOL/MC/LD; Marquinhos=PE/PD; Luis Sinisterra=PE/PD; Kaio Jorge=ATA; Néiser Villarreal=ATA; Gabriel Pec=PD/PE; Luciano Rodriguez=ATA/PE; Keny Arroyo=PD/PE; Wanderson=PE/PD',
  'bra/corinthians': 'Matheuzinho=LD; Pedro Milans=LD; Matheus Bidu=LE; Fabrizio Angileri=LE; Hugo=LE; Breno Bidon=VOL/MC; Rodrigo Garro=MEI/MC; Raniele=VOL; André Carrillo=MC/PD/MEI; Charles=VOL/MC; André=VOL; Zakaria Labyad=MEI/PD; Jesse Lingard=MEI/PE/PD; Alex Santana=MC/VOL; Yuri Alberto=ATA; Memphis Depay=ATA/MEI/PE; Pedro Raul=ATA; Kaio César=PD/PE; Gui Negão=ATA',
  'bra/vasco': 'Cuiabano=LE; Lucas Piton=LE; Paulo Henrique=LD; José Luis Rodríguez=LD; Cauan Barros=VOL/MC; Thiago Mendes=VOL/MC; Mateus Carvalho=MC/VOL; Jair=VOL/MC; Tchê Tchê=VOL/MC/LD; Johan Rojas=PD/MEI; Andrés Gómez=PE/PD; David=PE/ATA/PD; Nuno Moreira=PE/MEI; Marino Hinestroza=PE/PD; Adson=PD/PE; Loide Augusto=PD/PE; Brenner=ATA; Claudio Spinelli=ATA',
  'bra/santos': 'Igor Vinícius=LD; Gonzalo Escobar=LE; João Schmidt=VOL/MC; Gabriel Bontempo=MC/MEI; Neymar=MEI/PE/ATA; Philippe Coutinho=MEI/MC; Willian Arão=VOL/MC/ZAG; Christian Oliva=VOL/MC; Miguel Terceros=MEI/PE; Benjamín Rollheiser=PD/MEI; Everton Cebolinha=PE; Gabriel Barbosa=ATA; Thaciano=MEI/ATA; Gustavo Caballero=PD/PE; Álvaro Barreal=PE/PD; Rony=PD/ATA',
  'bra/gremio': 'Marcos Rocha=LD; Caio Paulista=LE/PE; João Pedro=LD; Marlon=LE; Juan Nardoni=VOL/MC; Erick Noriega=VOL/ZAG; Filip Krovinovic=MC/MEI; Danilo Barbosa=VOL/ZAG; Dodi=VOL/MC; Mathías Villasanti=VOL/MC; Cristian Pavón=PD/PE; Francis Amuzu=PE/PD; Tetê=PD/PE; Martin Braithwaite=ATA; Matheus Nascimento=ATA; Jovane Cabral=PE/PD; Carlos Vinícius=ATA; José Enamorado=PE/PD',
  'bra/fluminense': 'Guga=LD; Samuel Xavier=LD; Renê=LE; Guilherme Arana=LE; Matheus Martinelli=VOL/MC; Ganso=MEI; Jefferson Savarino=PD/MEI/PE; Nonato=MC/VOL; Luciano Acosta=MEI/PE; Hércules=VOL/MC; Otávio=VOL; Hulk=PD/ATA; John Kennedy=ATA; Germán Cano=ATA; Agustín Canobbio=PD/PE; Rodrigo Castillo=ATA; Yeferson Soteldo=PE/MEI; Kevin Serna=PD/PE',
  'bra/bahia': 'Luciano Juba=LE; Román Gómez=LD; Nicolás Acevedo=VOL; Jean Lucas=MC/VOL; Caio Alexandre=VOL/MC; Everton Ribeiro=MEI/MC/PD; Rodrigo Nestor=MC/MEI; Michel Araújo=MEI/PD; Ademir=PD/PE; Alejo Veliz=ATA; Willian José=ATA; Erick Pulga=PE/PD; Everaldo=ATA; Cristian Olivera=PD/PE',
  'bra/sao-paulo': 'Enzo Díaz=LE; Wendell=LE; Aurélio Buta=LD; Cédric Soares=LD; Lucas Moura=MEI/PD/ATA; Marcos Antônio=VOL/MC; Damián Bobadilla=VOL/MC; Pablo Maia=VOL; Cauly=MEI/PD; Jonathan Calleri=ATA; Luciano=ATA/MEI; Ferreira=PE/PD; André Silva=ATA; Ryan Francisco=ATA',
  'bra/bragantino': 'Vanderlan=LE; Juninho Capixaba=LE; Agustín Sant\'Anna=LD; Fabinho=VOL; Eric Ramires=MC/VOL; Ignacio Sosa=VOL/MC; Matheus Fernandes=VOL/MC; Eduardo Sasha=ATA/PE; Isidro Pitta=ATA; Vinicinho=PD/PE; Henry Mosquera=PD/ATA',
  'bra/atletico-mineiro': 'Natanael=LD; Renan Lodi=LE; Angelo Preciado=LD; Alexsander=VOL/MC; Fred=MC/VOL; Maycon=MC/VOL; Gustavo Scarpa=MEI/PE/MC; Bernard=MEI/PE; Kevin Castano=VOL; Igor Gomes=MC/MEI; Reinier=MEI; Alan Franco=VOL/MC; Tomás Pérez=VOL/MC; Mateo Cassierra=ATA; Alan Minda=PD/PE; Tomás Cuello=PE/PD; Dudu=PE/PD',
  'bra/athletico-paranaense': 'Léo Derik=LD; Gastón Benavídez=LD; Lucas Esquivel=LE; Bruno Zapelli=MEI; Jádson=VOL; Juan Portilla=VOL/MC; Stiven Mendoza=PE/ATA; Kevin Viveros=ATA; Renan Peixoto=ATA',
  'bra/vitoria': 'Luan Cândido=LE; Jamerson=LE; Matheuzinho=MEI/PD; Marinho=PD/PE; Osvaldo=PE/PD; Renato Kayzer=ATA',
  'bra/coritiba': 'Bruno Melo=LE; Fabricio Bustos=LD; Sebastián Gómez=VOL/MC; Josué Pesqueira=MEI/MC; Keno=PE/PD; Pedro Rocha=ATA/PE; Breno Lopes=PE/PD; Brian Ocampo=PE/PD',
  'bra/mirassol': 'Reinaldo=LE; Victor Luís=LE; Daniel Borges=LD; Neto Moura=VOL; Shaylon=MEI/PD; Negueba=PD/PE; Edson Carioca=ATA; Alesson=PE/PD',
  'bra/juventude': 'Alan Ruschel=LE; Diogo Barbosa=LE; Alan Kardec=ATA',
  'bra/fortaleza': 'Gabriel Fuentes=LE; Maílton=LD',
  'bra/botafogo': 'Mateo Ponte=LD; Alex Telles=LE; Vitinho=LD; Marçal=LE; Danilo=MC/VOL; Álvaro Montoro=MEI; Jordan Barrera=PE/MEI; Allan=VOL; Edenilson=MC/PD; Júnior Santos=PD/ATA; Tiquinho Soares=ATA; Matheus Martins=PE/PD; Arthur Cabral=ATA; Hakim Ziyech=PD/MEI',
  'bra/remo': 'Yago Pikachu=PD/LD; Vitor Bueno=MEI/PE',
  'bra/internacional': 'Braian Aguirre=LD; Matheus Bahia=LE; Alexandro Bernabei=LE; Rodrigo Villagra=VOL; Bruno Henrique=VOL/MC; Alan Patrick=MEI; Thiago Maia=VOL/MC; Johan Carbonero=PD/PE; Alerrandro=ATA; Kayky=PD/PE',
  'bra/chapecoense': 'Giovanni Augusto=MEI',
  'bra/ceara': 'Rafael Ramos=LD; Lucas Mugni=MEI; Vina=MEI/PE; Saulo Mineiro=ATA'
};
