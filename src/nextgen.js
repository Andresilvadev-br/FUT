/* BRASFC V2 · Grande atualização "Ultra Pitch 2D: Next Generation".
 * A atualização sai em 15 etapas, uma versão por etapa. Este módulo guarda o roteiro (o que cada etapa traz e em
 * que versão ficou pronta) e mostra o aviso de grande atualização ao entrar no jogo sempre que uma etapa nova foi
 * concluída, com o progresso "Etapa X de 15". Também abre pelo menu principal (item Next Generation).
 * Só interface: nada aqui muda partidas, saves ou o motor. */
globalThis.BrasfcNextGen = (() => {
  'use strict';
  const SEEN = 'brasfc-v2:nextgen-etapas-vistas';
  // done: versão em que a etapa ficou pronta (vazio = ainda não).
  const STAGES = [
    { title: 'Auditoria e correções', text: 'Auditoria automática com o motor real: bola que não some nas bolas paradas, lançamentos com altura de verdade, ninguém correndo mais que um arranque e botões que não se empilham.', done: '2.7.0' },
    { title: 'Ultra Stadium', text: '20 arquiteturas modulares em 5 estilos: bairro, interior, em obras, setores, ferradura, inglês, caldeirão, olímpico, alçapão sul-americano, anel duplo, teto retrátil e mais, com centenas de combinações.', done: '2.8.0' },
    { title: 'Living World', text: 'Entorno vivo em 15 cenários: estacionamentos que enchem e esvaziam, carros sem colisão, bilheterias, catracas com fila, lanchonetes, ônibus das delegações, metrô, ambulantes e policiamento.', done: '2.9.0' },
    { title: 'Melhorias do estádio', text: '20 categorias de melhoria em 4 grupos (estrutura, torcedor, negócios e sustentabilidade), com níveis, custo, manutenção e efeito; a obra aparece no estádio com guindaste, andaimes, tapume e setor interditado; e a escolha da arquitetura dentro do estilo.', done: '2.10.0' },
    { title: 'Football Intelligence', text: 'Movimentação sem bola de verdade: apoio em diagonal, infiltração no buraco da última linha, ultrapassagem do lateral, cobertura, marcação de quem infiltra e linha defensiva que sobe e recua junta.', done: '2.11.0' },
    { title: 'Football Motion', text: '33 famílias de jogada: cruzamento da linha de fundo, antecipado e recuado, ultrapassagem, inversão, pivô, terceiro homem, sobra, arrancada, giro, tabela dupla, cobertura, diagonal, triangulação, contra-ataque por lançamento ou condução, parede, entre linhas e mais.', done: '2.12.0' },
    { title: 'Ultra Celebration', text: '15 comemorações (carrinho, aviãozinho, de joelhos, mortal, dancinha, montinho, coração, embalar, silêncio para a torcida rival, festa com o banco...), reações de quem sofreu, apito final com vencedor e vencido e, em final decidida, taça erguida e volta olímpica.', done: '2.13.0' },
    { title: 'Ultra Crowd', text: 'Torcida viva: entrada aos poucos até os 15 minutos, mosaico em etapas antes do jogo e na volta do intervalo, bandeirões, ola, avalanche no gol, sinalizadores, vaias, abandono na goleada e saída no fim.', done: '2.14.0' },
    { title: 'Living Touchline', text: 'Beira do campo viva: bandeirinhas acompanhando a linha de impedimento e levantando a bandeira, oito fotógrafos atrás dos gols com flash nas chances, seguranças de colete, cinegrafista no trilho seguindo a bola e médicos de plantão, junto dos técnicos, reservas aquecendo e gandulas.', done: '2.15.0' },
    { title: 'Ultra Cinematic', text: 'Abertura da transmissão: tomada aérea do estádio e do entorno com selo AO VIVO, ônibus das delegações chegando com batedores, entrada pelo túnel com as escalações na tela e replays em três ângulos (câmera principal, plano aberto e atrás do gol). Configurável e com pulo por toque.', done: '2.16.0' },
    { title: 'Ultra Atmosphere', text: 'Jogos de manhã com sol baixo, fim de tarde que escurece durante a partida com refletores acendendo no segundo tempo, chuva que começa, aperta e alivia inclinada pelo vento, gramado que vai molhando com poças, neblina passando e o gramado gastando nas áreas ao longo do jogo.', done: '2.17.0' },
    { title: 'Ultra Performance', text: 'Fluidez: quadros no ritmo do monitor e resolução adaptativa (hotfixes 2.15.x), cache de camadas, MultiView 21% mais leve em memória, painéis fora da tela que param de desenhar e um benchmark de MultiView com quadros reais.', done: '2.18.0' },
    { title: 'Validação e testes', text: 'Validação completa num comando só (tools/validate-nextgen.cjs): 231 testes, as 20 arquiteturas à noite com lotação máxima, 7 climas e horários, torcida e beira do campo, 12 partidas com o motor real em 1x, 4x e 8x e MultiView com 1, 4 e 8 painéis. De quebra, o jogo noturno ficou 14 vezes mais leve.', done: '2.19.0' },
    { title: 'Regras e compatibilidade', text: 'Conferência automática das regras: botões e 2.5D como padrão, tela Clássica no PC, 100% offline, o motor como autoridade (a animação só lê), nada de emoji no estádio, preferências e saves de antes da Next Generation carregando sem mudar a economia, multiplayer local, MultiView sem jogo repetido e pacotes gráficos.', done: '2.20.0' },
    { title: 'Entrega', text: 'Relatório completo da atualização (docs/next-generation.md): as 15 etapas, os problemas corrigidos, números reais conferidos em teste, medições de desempenho, regras preservadas e limitações conhecidas, com o changelog de cada versão.', done: '2.21.0' },
  ];
  const esc = text => String(text ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const doneCount = () => STAGES.filter(s => s.done).length;
  const seen = () => { try { return Number(localStorage.getItem(SEEN)) || 0; } catch { return doneCount(); } };
  const markSeen = () => { try { localStorage.setItem(SEEN, String(doneCount())); } catch { /* sem armazenamento */ } };
  const calm = () => document.documentElement.dataset.calm === '1' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';

  function css() {
    if (document.getElementById('ng-style')) return;
    const style = document.createElement('style');
    style.id = 'ng-style';
    style.textContent = `
.ng-full{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:clamp(10px,3vw,28px);padding-top:calc(clamp(10px,3vw,28px) + env(safe-area-inset-top,0px));padding-bottom:calc(clamp(10px,3vw,28px) + env(safe-area-inset-bottom,0px));overflow:hidden;touch-action:pan-y;background:radial-gradient(1200px 600px at 50% -10%,rgba(197,251,121,.16),transparent 60%),rgba(4,8,6,.9);backdrop-filter:blur(6px);color:#eef5ea;font-family:inherit;opacity:0;transition:opacity .35s}
.ng-full.on{opacity:1}
.ng{position:relative;width:min(1080px,100%);max-height:calc(100vh - 2*clamp(10px,3vw,28px));max-height:calc(100dvh - 2*clamp(10px,3vw,28px) - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;border-radius:22px;background:linear-gradient(160deg,#0e1a12 0%,#09110c 55%,#0b0f14 100%);border:1px solid rgba(197,251,121,.22);box-shadow:0 30px 90px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.05);padding:clamp(16px,3.2vw,36px);transform:translateY(18px) scale(.985);transition:transform .5s cubic-bezier(.2,.9,.2,1)}
.ng-full.on .ng{transform:none}
.ng::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:repeating-linear-gradient(90deg,transparent 0 46px,rgba(255,255,255,.018) 46px 92px)}
.ng-kicker{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:#0b1408;background:#c5fb79;border-radius:999px;padding:6px 12px}
.ng h1{margin:12px 0 4px;font-size:clamp(26px,4.6vw,52px);line-height:1.02;letter-spacing:-.02em}
.ng h1 b{color:#c5fb79}
.ng-sub{margin:0;color:#a9b8a4;font-size:clamp(13px,1.6vw,16px);max-width:760px}
.ng-progress{margin:16px 0 4px;display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap}
.ng-count{font-size:clamp(34px,6vw,64px);font-weight:900;line-height:.9;font-variant-numeric:tabular-nums}
.ng-count small{font-size:.38em;color:#a9b8a4;font-weight:700;margin-left:6px}
.ng-pct{font-weight:800;color:#c5fb79;font-size:clamp(14px,1.8vw,18px)}
.ng-bar{display:grid;grid-template-columns:repeat(15,1fr);gap:4px;margin:10px 0 22px}
.ng-bar i{height:10px;border-radius:3px;background:rgba(255,255,255,.08);position:relative;overflow:hidden}
.ng-bar i.d{background:linear-gradient(90deg,#8fd14f,#c5fb79)}
.ng-bar i.n{box-shadow:0 0 0 2px rgba(197,251,121,.55),0 0 18px rgba(197,251,121,.6)}
.ng-bar i.c::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(197,251,121,.55),transparent);animation:ng-run 1.6s linear infinite}
@keyframes ng-run{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
.ng-list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.ng-list li{position:relative;display:grid;grid-template-columns:34px 1fr;gap:10px;align-items:start;padding:12px;border-radius:14px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.06);opacity:0;transform:translateY(8px);transition:opacity .4s,transform .4s;transition-delay:calc(var(--k)*35ms + .15s)}
.ng-full.on .ng-list li{opacity:1;transform:none}
.ng-list li .n{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;font-weight:900;font-size:14px;background:rgba(255,255,255,.07);color:#a9b8a4}
.ng-list li.d .n{background:#c5fb79;color:#0b1408}
.ng-list li.d .n svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.ng-list li.c{border-color:rgba(197,251,121,.35);background:rgba(197,251,121,.06)}
.ng-list li.c .n{color:#c5fb79;box-shadow:inset 0 0 0 2px rgba(197,251,121,.6)}
.ng-list li.n{border-color:rgba(197,251,121,.6);box-shadow:0 0 0 1px rgba(197,251,121,.3),0 10px 30px rgba(197,251,121,.12)}
.ng-list b{display:block;font-size:14px;line-height:1.2}
.ng-list p{margin:4px 0 0;font-size:12px;line-height:1.35;color:#94a38f;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ng-list li.c p,.ng-list li.n p{-webkit-line-clamp:4}
.ng-tag{display:inline-block;margin-left:6px;font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;padding:2px 6px;border-radius:6px;vertical-align:1px;background:rgba(255,255,255,.08);color:#a9b8a4}
.ng-list li.d .ng-tag{background:rgba(197,251,121,.16);color:#c5fb79}
.ng-list li.n .ng-tag{background:#c5fb79;color:#0b1408}
.ng-list li.c .ng-tag{background:rgba(197,251,121,.12);color:#c5fb79}
.ng-foot{position:sticky;bottom:calc(-1*clamp(16px,3.2vw,36px));margin-bottom:calc(-1*clamp(16px,3.2vw,36px));padding:30px 0 clamp(16px,3.2vw,36px);background:linear-gradient(rgba(10,16,12,0),#0a100c 26px);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:8px}
.ng-foot small{color:#7f8e7a;max-width:600px}
.ng-go{appearance:none;border:0;border-radius:12px;background:#c5fb79;color:#0b1408;font:inherit;font-weight:900;font-size:16px;padding:13px 22px;cursor:pointer;box-shadow:0 10px 30px rgba(197,251,121,.25)}
.ng-go:focus-visible{outline:3px solid #fff;outline-offset:3px}
.ng-acts{display:flex;gap:10px;flex-wrap:wrap}
.ng-tour{appearance:none;border:1px solid rgba(197,251,121,.55);border-radius:12px;background:rgba(197,251,121,.08);color:#c5fb79;font:inherit;font-weight:900;font-size:16px;padding:12px 18px;cursor:pointer}
.ng-tour:focus-visible{outline:3px solid #fff;outline-offset:3px}
@media (max-width:860px){.ng-list{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:560px){.ng-acts{width:100%}.ng-acts button{flex:1}.ng-foot small{display:none}.ng-list{grid-template-columns:1fr}.ng-list p{display:none}.ng-list li.c p,.ng-list li.n p{display:block}.ng-bar{gap:2px}.ng-go{width:100%}}
html[data-calm="1"] .ng-full,html[data-calm="1"] .ng,html[data-calm="1"] .ng-list li{transition:none}
@media (prefers-reduced-motion:reduce){.ng-full,.ng,.ng-list li{transition:none}.ng-bar i.c::after{animation:none}}`;
    document.head.appendChild(style);
  }

  // fresh: etapas concluídas desde a última vez que o aviso foi visto (destacadas como "Nova").
  function markup(fresh) {
    const done = doneCount(), total = STAGES.length, current = STAGES.findIndex(s => !s.done);
    const items = STAGES.map((s, i) => {
      const state = s.done ? 'd' : i === current ? 'c' : 'p', isNew = s.done && i >= done - fresh;
      const tag = isNew ? 'Nova · v' + s.done : s.done ? 'v' + s.done : i === current ? 'Em andamento' : 'Em breve';
      return '<li class="' + state + (isNew ? ' n' : '') + '" style="--k:' + i + '"><span class="n">' + (s.done ? CHECK : i + 1) + '</span><div><b>' + esc(s.title) + '<span class="ng-tag">' + tag + '</span></b><p>' + esc(s.text) + '</p></div></li>';
    }).join('');
    const bar = STAGES.map((s, i) => '<i class="' + (s.done ? 'd' : i === current ? 'c' : '') + (s.done && i >= done - fresh ? ' n' : '') + '"></i>').join('');
    return '<div class="ng-full" role="dialog" aria-modal="true" aria-label="Grande atualização: Ultra Pitch 2D Next Generation"><div class="ng">' +
      '<span class="ng-kicker">' + (done === total ? 'Atualização concluída' : 'Grande atualização') + '</span>' +
      '<h1>Ultra Pitch 2D <b>Next Generation</b></h1>' +
      '<p class="ng-sub">' + (done === total ? 'As ' + total + ' etapas foram entregues: 20 arquiteturas de estádio, 15 entornos vivos, 20 categorias de melhoria, 33 famílias de jogada e 15 comemorações, com o motor de sempre decidindo cada lance.' : 'A maior atualização da história da partida 2.5D, entregue em etapas. Cada etapa pronta chega numa versão nova, sem esperar o resto.') + '</p>' +
      '<div class="ng-progress"><span class="ng-count">' + done + '/' + total + '<small>etapas concluídas</small></span><span class="ng-pct">' + Math.round(done / total * 100) + '% da atualização</span></div>' +
      '<div class="ng-bar" aria-hidden="true">' + bar + '</div>' +
      '<ol class="ng-list">' + items + '</ol>' +
      '<div class="ng-foot"><small>Os jogadores de botão, a perspectiva 2.5D, o jogo 100% offline e os seus saves continuam iguais.</small><span class="ng-acts">' + (globalThis.BrasfcNextGenTour ? '<button type="button" class="ng-tour">Ver tudo em movimento</button>' : '') + '<button type="button" class="ng-go">Continuar</button></span></div>' +
      '</div></div>';
  }

  // Abre o aviso e resolve quando o jogador fecha.
  function show({ fresh = Math.max(0, doneCount() - seen()) } = {}) {
    css();
    markSeen();
    const wrap = document.createElement('div');
    wrap.innerHTML = markup(fresh);
    const host = wrap.firstChild;
    document.body.appendChild(host);
    requestAnimationFrame(() => requestAnimationFrame(() => host.classList.add('on')));
    const button = host.querySelector('.ng-go');
    setTimeout(() => button.focus({ preventScroll: true }), 60);
    return new Promise(resolve => {
      const close = () => {
        removeEventListener('keydown', onKey, true);
        host.classList.remove('on');
        setTimeout(() => { host.remove(); resolve(); }, calm() ? 0 : 320);
      };
      const onKey = event => { if (event.key === 'Escape' || event.key === 'Enter') { event.preventDefault(); close(); } };
      addEventListener('keydown', onKey, true);
      button.addEventListener('click', close);
      host.querySelector('.ng-tour')?.addEventListener('click', () => { removeEventListener('keydown', onKey, true); host.remove(); globalThis.BrasfcNextGenTour.show().then(resolve); });
      host.addEventListener('click', event => { if (event.target === host) close(); });
    });
  }
  // Etapa nova desde o último aviso (ou nunca viu o aviso).
  const pending = () => doneCount() > seen();
  return { STAGES, show, pending, done: doneCount, total: STAGES.length };
})();
if (typeof module !== 'undefined') module.exports = globalThis.BrasfcNextGen;
