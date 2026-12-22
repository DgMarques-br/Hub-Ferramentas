/*
 * Hub · Tema Festivo
 * ------------------------------------------------------------------
 * Script compartilhado por todas as páginas do Hub. Lê a preferência
 * salva em localStorage ('hubFestivo' = 'off' | 'natal' | 'carnaval')
 * e aplica cores, decorações e animações temáticas.
 *
 * - Ativado em Configurações na tela inicial (index.html).
 * - Atualiza ao vivo as outras abas abertas (evento 'storage').
 * - Respeita "Reduzir Animações" (hubReducedMotion) e o
 *   prefers-reduced-motion do sistema: nesses casos só aplica as cores
 *   e as decorações estáticas, sem partículas.
 * - 100% local: sem rede, sem dependências.
 *
 * Desempenho: nenhum laço em JavaScript. Todas as animações usam só
 * `transform` e `opacity`, que o navegador executa na GPU (compositor),
 * fora da thread principal — não disputam com digitação, cliques e
 * scripts da página e não forçam repintura.
 */
(function () {
  'use strict';

  var KEY = 'hubFestivo';
  var root = document.documentElement;

  var TEMAS = {
    natal: {
      mascote: '🎅',
      saudacao: '🎄 Boas Festas! Um Feliz Natal da equipe do Hub.',
      cliqueCores: ['#FBC02D', '#FFE082', '#E53935', '#43A047', '#FFFFFF']
    },
    carnaval: {
      mascote: '🎭',
      saudacao: '🎭 Bom Carnaval! Bora trabalhar no ritmo do samba.',
      cliqueCores: ['#FF3D7F', '#FFC107', '#00C2FF', '#7C4DFF', '#00E676', '#FF6D00']
    }
  };

  var CORES_LAMPADAS = ['#E53935', '#43A047', '#FBC02D', '#1E88E5', '#D81B60'];
  var CORES_CONFETE = ['#FF3D7F', '#FFC107', '#00C2FF', '#7C4DFF', '#00E676', '#FF6D00'];

  /* ------------------------------------------------------------------
   * CSS (injetado uma única vez)
   * ------------------------------------------------------------------ */
  function svgUrl(svg) { return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'; }
  var FIO = svgUrl("<svg xmlns='http://www.w3.org/2000/svg' width='48' height='16'><path d='M0 2 Q24 18 48 2' fill='none' stroke='#2F3B35' stroke-width='1.6'/></svg>");
  var FIO_ESCURO = svgUrl("<svg xmlns='http://www.w3.org/2000/svg' width='48' height='16'><path d='M0 2 Q24 18 48 2' fill='none' stroke='#7C8E85' stroke-width='1.6'/></svg>");
  var FLOCO = svgUrl("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'><g stroke='#789BBE' stroke-width='1.6' stroke-linecap='round'><path d='M10 1v18M2.2 5.5l15.6 9M2.2 14.5l15.6-9'/></g></svg>");
  var FLOCO_ESCURO = svgUrl("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'><g stroke='#FFFFFF' stroke-width='1.6' stroke-linecap='round'><path d='M10 1v18M2.2 5.5l15.6 9M2.2 14.5l15.6-9'/></g></svg>");
  // Queda do topo ao rodapé com balanço senoidal (2 ondas) e giro opcional,
  // tudo num só transform para o compositor animar sem a thread principal.
  function keyframesQueda(nome, giro) {
    var passos = 16, s = '@keyframes ' + nome + '{';
    for (var k = 0; k <= passos; k++) {
      var f = k / passos;
      s += (f * 100).toFixed(2) + '%{transform:translate3d(calc(var(--a) * ' + Math.sin(f * Math.PI * 4).toFixed(3) +
        '),calc((100vh + 48px) * ' + f.toFixed(4) + ' - 24px),0)' +
        (giro ? ' rotate3d(1,.4,.2,' + Math.round(f * giro) + 'deg)' : '') + '}';
    }
    return s + '}';
  }
  var ARCO_IRIS = '#FF3D7F,#FFC107,#00C2FF,#7C4DFF,#00E676,#FF6D00';

  var CSS = [
    /* Paletas: Natal */
    'html:root[data-festivo="natal"]{',
    '--amber:#C62828;--amber-wash:#FDE8E8;--teal:#1B7A3E;--teal-dark:#135C2E;--teal-wash:#E3F3E8;',
    '--glow1:rgba(198,40,40,.16);--glow2:rgba(27,122,62,.14)}',
    'html:root[data-festivo="natal"][data-theme="dark"]{',
    '--amber:#F87171;--amber-wash:#3A1414;--teal:#4ADE80;--teal-dark:#86EFAC;--teal-wash:#0F2E1B;',
    '--glow1:rgba(248,113,113,.10);--glow2:rgba(74,222,128,.08)}',

    /* Paletas: Carnaval */
    'html:root[data-festivo="carnaval"]{',
    '--amber:#C2187A;--amber-wash:#FCE7F3;--teal:#6D28D9;--teal-dark:#5B21B6;--teal-wash:#EDE9FE;',
    '--glow1:rgba(236,72,153,.18);--glow2:rgba(250,204,21,.16)}',
    'html:root[data-festivo="carnaval"][data-theme="dark"]{',
    '--amber:#F472B6;--amber-wash:#3B0F2A;--teal:#A78BFA;--teal-dark:#C4B5FD;--teal-wash:#2A1B4A;',
    '--glow1:rgba(244,114,182,.10);--glow2:rgba(250,204,21,.07)}',

    /* Emoji temático ao lado dos sobretítulos */
    'html[data-festivo="natal"] .brand-eyebrow::before{content:"🎄 ";letter-spacing:0}',
    'html[data-festivo="carnaval"] .brand-eyebrow::before{content:"🎭 ";letter-spacing:0}',

    /* Camada das partículas: não intercepta cliques, contém o layout */
    '.hubf-chuva{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:9990;contain:strict}',
    /* Uma única animação por partícula (queda + balanço [+ giro]) = 1 camada cada */
    '.hubf-p{position:absolute;top:0;display:block;will-change:transform;animation:hubfCairNeve var(--dur) linear var(--dl) infinite}',
    keyframesQueda('hubfCairNeve', 0),
    keyframesQueda('hubfCairConfete', 1080),

    /* Neve */
    '.hubf-neve{width:var(--s);height:var(--s);border-radius:50%;background:rgba(120,155,190,.75)}',
    'html[data-theme="dark"] .hubf-neve{background:rgba(255,255,255,.85)}',
    '.hubf-floco{width:var(--s);height:var(--s);background:' + FLOCO + ' center/contain no-repeat;opacity:.8}',
    'html[data-theme="dark"] .hubf-floco{background-image:' + FLOCO_ESCURO + '}',

    /* Confete: cai, balança e gira */
    '.hubf-confete{width:var(--w);height:var(--h);background:var(--c);border-radius:1px;opacity:.9;animation-name:hubfCairConfete}',
    '.hubf-confete.redondo{border-radius:50%}',

    /* Explosão ao clicar (animada via Web Animations, também na GPU) */
    '.hubf-faisca{position:fixed;left:0;top:0;pointer-events:none;z-index:9994;will-change:transform,opacity}',
    '.hubf-faisca.estrela{clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)}',

    /* Natal: varal de luzes (4 grupos piscam alternados, só opacity) */
    '.hubf-guirlanda{position:fixed;top:0;left:0;right:0;height:26px;pointer-events:none;z-index:9991;',
    'background-image:' + FIO + ';background-repeat:repeat-x;background-size:48px 16px}',
    'html[data-theme="dark"] .hubf-guirlanda{background-image:' + FIO_ESCURO + '}',
    '.hubf-grupo{position:absolute;inset:0;will-change:opacity;animation:hubfPisca 1.8s ease-in-out var(--dl) infinite}',
    '.hubf-grupo i{position:absolute;top:11px;width:8px;height:12px;border-radius:50% 50% 50% 50%/40% 40% 60% 60%;',
    'background:var(--c);box-shadow:0 0 9px 2px var(--c)}',
    '.hubf-grupo i::before{content:"";position:absolute;top:-3px;left:2px;width:4px;height:4px;border-radius:1px;background:#3C4A42}',
    '@keyframes hubfPisca{0%,100%{opacity:1}50%{opacity:.3}}',

    /* Carnaval: faixa colorida (desliza via transform) + serpentinas */
    '.hubf-faixa{position:fixed;top:0;left:0;right:0;height:5px;z-index:9991;pointer-events:none;overflow:hidden}',
    '.hubf-faixa::before{content:"";position:absolute;top:0;left:0;height:100%;width:200%;will-change:transform;',
    'background:linear-gradient(90deg,' + ARCO_IRIS + ',' + ARCO_IRIS + ',#FF3D7F);animation:hubfFaixa 5s linear infinite}',
    '@keyframes hubfFaixa{from{transform:translate3d(0,0,0)}to{transform:translate3d(-50%,0,0)}}',
    '.hubf-serp{position:fixed;top:3px;width:14px;pointer-events:none;z-index:9991;transform-origin:top center;',
    'will-change:transform;animation:hubfBalanco 2.6s ease-in-out var(--dl) infinite alternate}',
    '.hubf-serp svg{display:block}',
    '@keyframes hubfBalanco{from{transform:rotate(-9deg)}to{transform:rotate(9deg)}}',

    /* Mascote que espia no canto */
    '.hubf-mascote{position:fixed;right:24px;bottom:-80px;font-size:46px;line-height:1;z-index:9992;pointer-events:none;',
    'text-shadow:0 6px 10px rgba(0,0,0,.25);transition:transform .9s cubic-bezier(.34,1.56,.64,1)}',
    '.hubf-mascote.on{transform:translateY(-92px) rotate(-10deg)}',

    /* Saudação (uma vez por sessão) */
    '.hubf-saudacao{position:fixed;top:32px;left:50%;transform:translate(-50%,-24px);opacity:0;z-index:9993;pointer-events:none;',
    'background:var(--paper,#fff);color:var(--ink,#17211D);border:1px solid var(--amber,#C2610F);',
    'padding:10px 18px;border-radius:999px;font:700 13px/1.25 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    'box-shadow:0 12px 30px rgba(0,0,0,.18);white-space:nowrap;max-width:calc(100vw - 24px);overflow:hidden;text-overflow:ellipsis;',
    'transition:opacity .5s ease,transform .7s cubic-bezier(.34,1.56,.64,1)}',
    '.hubf-saudacao.on{opacity:1;transform:translate(-50%,0)}',

    /* Redução de movimento: decorações ficam estáticas */
    'html.reduced-motion .hubf-grupo,html.reduced-motion .hubf-faixa::before,html.reduced-motion .hubf-serp{animation:none!important}',
    '@media (prefers-reduced-motion:reduce){.hubf-grupo,.hubf-faixa::before,.hubf-serp{animation:none!important}}'
  ].join('\n');

  function injetarCSS() {
    if (document.getElementById('hubf-style')) return;
    var st = document.createElement('style');
    st.id = 'hubf-style';
    st.textContent = CSS;
    (document.head || root).appendChild(st);
  }

  /* ------------------------------------------------------------------
   * Utilidades
   * ------------------------------------------------------------------ */
  function lerModo() {
    try {
      var m = localStorage.getItem(KEY);
      return TEMAS[m] ? m : 'off';
    } catch (e) { return 'off'; }
  }
  function reduzido() {
    return root.classList.contains('reduced-motion') ||
      !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
  function px(n) { return n.toFixed(1) + 'px'; }
  function seg(n) { return n.toFixed(2) + 's'; }

  /* ------------------------------------------------------------------
   * Estado
   * ------------------------------------------------------------------ */
  var modoAtual = 'off';
  var montado = false;
  var estavaReduzido = null;
  var elementos = [];
  var timers = [];
  var guirlanda = null;
  var resizeTimer = 0;
  var faiscasVivas = 0;

  function addEl(el) { document.body.appendChild(el); elementos.push(el); return el; }
  function addTimer(id) { timers.push(id); return id; }
  function criar(tag, cls) {
    var el = document.createElement(tag);
    el.className = cls;
    el.setAttribute('aria-hidden', 'true');
    return el;
  }

  /* ------------------------------------------------------------------
   * Partículas ambientes (CSS puro)
   * ------------------------------------------------------------------ */
  function montarChuva() {
    var w = window.innerWidth;
    var natal = modoAtual === 'natal';
    var n = natal ? Math.round(Math.max(14, Math.min(34, w / 50)))
                  : Math.round(Math.max(10, Math.min(24, w / 70)));
    var camada = addEl(criar('div', 'hubf-chuva'));
    var html = '';
    for (var i = 0; i < n; i++) {
      var dur = natal ? rnd(10, 18) : rnd(7, 13);
      // atraso negativo: já começa com as partículas espalhadas pela tela
      var estilo = 'left:' + rnd(0, 100).toFixed(2) + 'vw;--dur:' + seg(dur) + ';--dl:' + seg(-rnd(0, dur));
      var cls;
      if (natal) {
        var s = rnd(2, 7);
        var floco = s > 5 && Math.random() < 0.6;
        if (floco) s += 4;
        cls = floco ? 'hubf-floco' : 'hubf-neve';
        estilo += ';--s:' + px(s) + ';--a:' + px(rnd(8, 26));
      } else {
        var redondo = Math.random() < 0.22;
        var h = rnd(3, 6);
        cls = 'hubf-confete' + (redondo ? ' redondo' : '');
        estilo += ';--w:' + px(redondo ? h * 1.4 : rnd(6, 10)) + ';--h:' + px(redondo ? h * 1.4 : h) +
          ';--c:' + pick(CORES_CONFETE) + ';--a:' + px(rnd(10, 30));
      }
      html += '<i class="hubf-p ' + cls + '" style="' + estilo + '"></i>';
    }
    camada.innerHTML = html;
  }

  /* ------------------------------------------------------------------
   * Explosão ao clicar (Web Animations API → GPU)
   * ------------------------------------------------------------------ */
  function explosao(x, y) {
    var tema = TEMAS[modoAtual];
    if (!tema || faiscasVivas > 60) return;
    var natal = modoAtual === 'natal';
    var n = natal ? 12 : 16;
    for (var i = 0; i < n; i++) {
      var el = criar('span', 'hubf-faisca' + (natal ? ' estrela' : ''));
      var tam = natal ? rnd(7, 12) : rnd(5, 9);
      el.style.width = px(tam);
      el.style.height = px(natal ? tam : (Math.random() < 0.25 ? tam : tam * 0.6));
      el.style.background = pick(tema.cliqueCores);
      if (!natal && Math.random() < 0.25) el.style.borderRadius = '50%';
      document.body.appendChild(el);
      faiscasVivas++;

      var ang = rnd(0, Math.PI * 2), dist = rnd(40, 110);
      var dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist - 40;
      var giro = rnd(-360, 360);
      var base = 'translate3d(' + px(x - tam / 2) + ',' + px(y - tam / 2) + ',0)';
      var anim = el.animate([
        { transform: base + ' translate3d(0,0,0) rotate(0deg) scale(.6)', opacity: 1 },
        { transform: base + ' translate3d(' + px(dx) + ',' + px(dy) + ',0) rotate(' + (giro / 2) + 'deg) scale(1)', opacity: 1, offset: 0.45 },
        { transform: base + ' translate3d(' + px(dx * 1.3) + ',' + px(dy + 110) + ',0) rotate(' + giro + 'deg) scale(.8)', opacity: 0 }
      ], { duration: rnd(900, 1300), easing: 'cubic-bezier(.2,.7,.4,1)' });
      anim.onfinish = anim.oncancel = (function (e) {
        return function () { if (e.parentNode) e.parentNode.removeChild(e); faiscasVivas--; };
      })(el);
    }
  }

  function aoClicar(e) {
    if (e.button !== undefined && e.button !== 0) return;
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;
    explosao(e.clientX, e.clientY);
  }

  /* ------------------------------------------------------------------
   * Decorações fixas
   * ------------------------------------------------------------------ */
  function montarGuirlanda() {
    if (!guirlanda) guirlanda = addEl(criar('div', 'hubf-guirlanda'));
    var n = Math.ceil(window.innerWidth / 48);
    var grupos = ['', '', '', ''];
    for (var i = 0; i < n; i++) {
      grupos[i % 4] += '<i style="left:' + (i * 48 + 20) + 'px;--c:' + CORES_LAMPADAS[i % CORES_LAMPADAS.length] + '"></i>';
    }
    var html = '';
    for (var g = 0; g < 4; g++) html += '<div class="hubf-grupo" style="--dl:' + seg(g * 0.45) + '">' + grupos[g] + '</div>';
    guirlanda.innerHTML = html;
  }

  function montarCarnaval() {
    addEl(criar('div', 'hubf-faixa'));
    var w = window.innerWidth;
    var n = w < 700 ? 4 : 8;
    for (var i = 0; i < n; i++) {
      var h = Math.round(rnd(18, 34));
      var d = 'M7 0';
      for (var y = 0; y < h; y += 12) d += ' C14 ' + (y + 3) + ',0 ' + (y + 9) + ',7 ' + (y + 12);
      var el = criar('div', 'hubf-serp');
      el.style.left = Math.round(((i + 0.5) / n) * w + rnd(-30, 30)) + 'px';
      el.style.setProperty('--dl', seg(-rnd(0, 2.6)));
      el.innerHTML = '<svg width="14" height="' + (h + 2) + '" viewBox="0 0 14 ' + (h + 2) + '">' +
        '<path d="' + d + '" fill="none" stroke="' + CORES_CONFETE[i % CORES_CONFETE.length] +
        '" stroke-width="2.2" stroke-linecap="round"/></svg>';
      addEl(el);
    }
  }

  function montarMascote() {
    var m = addEl(criar('div', 'hubf-mascote'));
    m.textContent = TEMAS[modoAtual].mascote;
    function espiar() {
      m.classList.add('on');
      addTimer(setTimeout(function () { m.classList.remove('on'); }, 3200));
    }
    addTimer(setTimeout(espiar, 1600));
    addTimer(setInterval(espiar, 45000));
  }

  function mostrarSaudacao() {
    var chave = 'hubFestivoSaudado';
    try { if (sessionStorage.getItem(chave) === modoAtual) return; sessionStorage.setItem(chave, modoAtual); } catch (e) { /* ignora */ }
    var s = addEl(criar('div', 'hubf-saudacao'));
    s.removeAttribute('aria-hidden');
    s.setAttribute('role', 'status');
    s.textContent = TEMAS[modoAtual].saudacao;
    addTimer(setTimeout(function () { s.classList.add('on'); }, 500));
    addTimer(setTimeout(function () { s.classList.remove('on'); }, 5000));
  }

  function aoRedimensionar() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (modoAtual === 'natal' && guirlanda) montarGuirlanda(); }, 200);
  }

  /* ------------------------------------------------------------------
   * Montagem / desmontagem
   * ------------------------------------------------------------------ */
  function desmontar() {
    timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
    timers = [];
    clearTimeout(resizeTimer);
    elementos.forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
    elementos = [];
    guirlanda = null;
    window.removeEventListener('resize', aoRedimensionar);
    document.removeEventListener('pointerdown', aoClicar, true);
    montado = false;
  }

  function montar() {
    desmontar();
    if (modoAtual === 'off' || !document.body) return;
    montado = true;
    estavaReduzido = reduzido();

    if (modoAtual === 'natal') {
      montarGuirlanda();
      window.addEventListener('resize', aoRedimensionar);
    } else {
      montarCarnaval();
    }

    if (!estavaReduzido) {
      montarChuva();
      montarMascote();
      if (typeof Element !== 'undefined' && Element.prototype.animate) {
        document.addEventListener('pointerdown', aoClicar, true);
      }
    }
    mostrarSaudacao();
  }

  function aplicar(modo) {
    modoAtual = TEMAS[modo] ? modo : 'off';
    if (modoAtual === 'off') root.removeAttribute('data-festivo');
    else root.setAttribute('data-festivo', modoAtual);

    if (document.body) montar();
    else if (modoAtual !== 'off') document.addEventListener('DOMContentLoaded', function () { if (!montado) montar(); }, { once: true });
  }

  /* ------------------------------------------------------------------
   * Inicialização
   * ------------------------------------------------------------------ */
  injetarCSS();
  aplicar(lerModo());

  // Outras abas: aplica a mudança feita em Configurações na hora
  window.addEventListener('storage', function (e) {
    if (e.key === KEY) aplicar(lerModo());
  });

  // "Reduzir Animações" ligado/desligado ao vivo: remonta sem/com partículas
  if (window.MutationObserver) {
    new MutationObserver(function () {
      if (montado && reduzido() !== estavaReduzido) montar();
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  window.HubFestivo = {
    get: lerModo,
    set: function (modo) {
      var m = TEMAS[modo] ? modo : 'off';
      try { localStorage.setItem(KEY, m); } catch (e) { /* ignora */ }
      try { sessionStorage.removeItem('hubFestivoSaudado'); } catch (e) { /* ignora */ }
      aplicar(m);
    },
    temas: Object.keys(TEMAS)
  };
})();

(() => {
  const SS = sessionStorage;
  const K_ON = 'hubSessaoAtiva', K_POS = 'hubSessaoPos', K_PAGS = 'hubSessaoPaginas', K_ULT = 'hubSessaoUltima', K_FORM = 'hubSessaoForm';
  const SEQ = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'];
  const EXCLUIR = /gerador-descricao-ia|index\.html/i;
  const PADRAO = ['catalogo-busca-sap.html', 'consulta-anatel.html', 'buscador-links.html', 'leitor-planilha-compras.html', 'formatador-anuncios.html', 'pedidos-anuncios.html', 'formatador-imagem.html', 'Dashboard_Marketplaces.html', 'painel-validacao.html'];
  const PRODUTOS = [
    { titulo: 'teclado mecanico gamer rgb abnt2 switch blue usb', desc: 'Teclado mecânico com switches de alta durabilidade e iluminação RGB personalizável.\nIdeal para jogos e digitação intensa.', specs: 'Marca: Redragon\nModelo: K552\nConexão: USB\nLayout: ABNT2\nIluminação: RGB', dims: ['4', '45', '15', '0,9 kg'], itens: '- 1 Teclado\n- 1 Manual', ean: '7891234567895', sku: 'NAC013738' },
    { titulo: 'ssd nvme 1tb m.2 2280 leitura 3500mb/s', desc: 'SSD NVMe de alto desempenho para quem precisa de velocidade.\nCarregamento rápido de sistemas e jogos.', specs: 'Capacidade: 1TB\nInterface: PCIe 3.0 x4 NVMe\nFormato: M.2 2280\nLeitura: 3500 MB/s\nGravação: 3000 MB/s', dims: ['1', '12', '8', '50 g'], itens: '- 1 SSD NVMe\n- 1 Parafuso de fixação', ean: '7899876543210', sku: 'NAC021455' },
    { titulo: 'mouse sem fio 1600 dpi para pc e notebook', desc: 'Mouse sem fio confortável, com receptor USB nano.\nBateria de longa duração.', specs: 'Conexão: Wireless 2.4 GHz\nDPI: 1600\nBotões: 4\nAlimentação: 1 pilha AA', dims: ['4', '11', '6', '80 g'], itens: '- 1 Mouse\n- 1 Receptor USB\n- 1 Pilha AA', ean: '7894561237890', sku: 'NAC009812' },
    { titulo: 'monitor led 24 polegadas full hd hdmi 75hz', desc: 'Monitor com painel IPS e bordas finas.\nCores vivas e ótimo ângulo de visão.', specs: 'Tamanho: 24"\nResolução: 1920 x 1080\nTaxa de atualização: 75 Hz\nEntradas: HDMI e VGA', dims: ['45', '60', '18', '3,8 kg'], itens: '- 1 Monitor\n- 1 Base\n- 1 Cabo HDMI\n- 1 Fonte', ean: '7893216549870', sku: 'NAC017003' }
  ];
  const BUSCAS = ['Teclado', 'Mouse', 'SSD', 'Monitor', 'Headset', 'Notebook', 'Fonte', 'Cabo HDMI', 'Roteador', 'Webcam'];
  const root = document.documentElement;
  let ativo = false, cursor = null, cx = 0, cy = 0, inicio = null, t0 = 0, wake = null;

  class Parou extends Error {}
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const calmo = () => root.classList.contains('reduced-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sleep = ms => new Promise((res, rej) => setTimeout(() => ativo ? res() : rej(new Parou()), ms));
  const $ = id => document.getElementById(id);
  const ehHub = () => !!$('heroSearch');
  const paginaAtual = () => decodeURIComponent(location.pathname.split('/').pop() || 'index.html');

  function visivel(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    if (r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.05;
  }
  const exibido = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const todos = sel => [...document.querySelectorAll(sel)].filter(visivel);

  /* ---------- gatilho (só no Hub) ---------- */
  let seq = 0;
  document.addEventListener('keydown', e => {
    if (ativo || !e.isTrusted || !ehHub()) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) { seq = 0; return; }
    if (e.key === SEQ[seq]) {
      if (++seq === SEQ.length) { seq = 0; e.preventDefault(); e.stopPropagation(); comecar(); }
    } else seq = e.key === SEQ[0] ? 1 : 0;
  }, true);

  function comecar() {
    const links = [...document.querySelectorAll('a.card-link.tool[href], a.nav-item[href]')]
      .filter(a => a.getAttribute('aria-disabled') !== 'true')
      .map(a => a.getAttribute('href'))
      .filter(h => /\.html$/i.test(h) && !EXCLUIR.test(h));
    const lista = [...new Set(links)];
    SS.setItem(K_PAGS, JSON.stringify(lista.length ? lista : PADRAO));
    SS.setItem(K_ON, '1');
    SS.removeItem(K_POS);
    ativar();
  }

  /* ---------- ciclo de vida ---------- */
  function ativar() {
    if (ativo) return;
    ativo = true; t0 = Date.now(); inicio = null;
    root.classList.add('hub-sessao');
    const st = document.createElement('style');
    st.id = 'hub-sessao-style';
    st.textContent = 'html.hub-sessao, html.hub-sessao * { cursor: none !important; }';
    document.head.appendChild(st);
    cursor = document.createElement('div');
    cursor.style.cssText = 'position:fixed;left:0;top:0;width:20px;height:20px;z-index:2147483647;pointer-events:none;will-change:transform;filter:drop-shadow(0 1px 2px rgba(0,0,0,.35));';
    cursor.innerHTML = '<svg width="20" height="20" viewBox="0 0 20 20"><path d="M2 1 L2 16 L6 12.5 L8.8 18.5 L11.2 17.4 L8.5 11.5 L13.5 11.5 Z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg>';
    document.body.appendChild(cursor);
    let pos = null;
    try { pos = JSON.parse(SS.getItem(K_POS)); } catch (_) {}
    moverPara(pos ? Math.min(pos[0], innerWidth - 20) : innerWidth / 2, pos ? Math.min(pos[1], innerHeight - 20) : innerHeight / 2, 0);

    addEventListener('mousemove', aoMover, true);
    addEventListener('mousedown', parar, true);
    addEventListener('wheel', parar, { capture: true, passive: true });
    addEventListener('keydown', aoTeclar, true);
    addEventListener('touchstart', parar, { capture: true, passive: true });
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { wake = w; }).catch(() => {});
    executar();
  }

  function aoMover(e) {
    if (!e.isTrusted || Date.now() - t0 < 700) return;
    if (!inicio) { inicio = { x: e.clientX, y: e.clientY }; return; }
    if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 12) parar();
  }
  function aoTeclar(e) { if (e.isTrusted) parar(); }

  function parar(e) {
    if (!ativo || (e && e.isTrusted === false)) return;
    ativo = false;
    [K_ON, K_POS, K_PAGS, K_ULT].forEach(k => SS.removeItem(k));
    removeEventListener('mousemove', aoMover, true);
    removeEventListener('mousedown', parar, true);
    removeEventListener('wheel', parar, true);
    removeEventListener('keydown', aoTeclar, true);
    removeEventListener('touchstart', parar, true);
    root.classList.remove('hub-sessao');
    const st = $('hub-sessao-style'); if (st) st.remove();
    if (cursor) { cursor.remove(); cursor = null; }
    if (wake) { wake.release().catch(() => {}); wake = null; }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (SS.getItem(K_FORM)) {
      SS.removeItem(K_FORM);
      try { if (typeof limparCampos === 'function') limparCampos(); } catch (_) {}
    }
  }

  async function executar() {
    try {
      await sleep(rand(1400, 2400));
      const nome = paginaAtual().toLowerCase();
      const chave = Object.keys(FLUXOS).find(k => nome.startsWith(k.toLowerCase()));
      await (ehHub() ? fluxoHub : (FLUXOS[chave] || fluxoGenerico))();
      await sleep(rand(1500, 3500));
      await sairDaPagina();
    } catch (e) {
      if (e instanceof Parou) return;
      console.warn(e);
      try { await sleep(2000); await sairDaPagina(); } catch (_) {}
    }
  }

  /* ---------- primitivas ---------- */
  function moverPara(x, y, dur) {
    if (!cursor) return 0;
    if (calmo()) dur = 0;
    cursor.style.transition = dur ? `transform ${dur}ms cubic-bezier(.45,.05,.25,1)` : 'none';
    cursor.style.transform = `translate(${x}px, ${y}px)`;
    cx = x; cy = y;
    return dur;
  }

  async function irAte(el) {
    if (!el) return;
    if (!visivel(el)) {
      el.scrollIntoView({ block: 'center', behavior: calmo() ? 'auto' : 'smooth' });
      await sleep(750);
    }
    const r = el.getBoundingClientRect();
    const x = r.left + rand(r.width * 0.3, r.width * 0.7);
    const y = r.top + rand(r.height * 0.35, r.height * 0.65);
    const dist = Math.hypot(x - cx, y - cy);
    await sleep(moverPara(x, y, Math.min(1300, 300 + dist * 0.8)) + 120);
  }

  function onda() {
    if (calmo() || !cursor) return;
    const o = document.createElement('div');
    o.style.cssText = `position:fixed;left:${cx - 12}px;top:${cy - 12}px;width:24px;height:24px;border-radius:50%;background:rgba(120,120,120,.35);pointer-events:none;z-index:2147483646;`;
    document.body.appendChild(o);
    o.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.6)', opacity: 0 }], { duration: 450, easing: 'ease-out' }).onfinish = () => o.remove();
  }

  async function clicar(el) {
    if (!el || !exibido(el)) return false;
    await irAte(el);
    onda();
    await sleep(rand(120, 260));
    el.click();
    return true;
  }

  async function digitar(el, texto, eventos = true) {
    if (!el || !exibido(el) || el.disabled || el.readOnly) return;
    await irAte(el);
    onda();
    el.focus({ preventScroll: true });
    await sleep(rand(250, 500));
    for (const ch of texto) {
      el.value += ch;
      if (eventos) el.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(ch === '\n' ? rand(300, 700) : (Math.random() < 0.06 ? rand(300, 650) : rand(45, 150)));
    }
  }

  async function apagar(el, eventos = true, ate = '') {
    if (!el) return;
    while (el.value.length > ate.length && el.value.startsWith(ate)) {
      el.value = el.value.slice(0, -1);
      if (eventos) el.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(rand(25, 70));
    }
  }

  async function passear(sel, n) {
    const alvos = todos(sel || 'a, button, input, select, textarea, label, th, td, h1, h2, h3, li, .card');
    for (let i = 0; i < n && alvos.length; i++) {
      await irAte(pick(alvos));
      await sleep(rand(500, 1800));
    }
  }

  function rolaveis() {
    const se = document.scrollingElement;
    const lista = [...document.querySelectorAll('div, main, section, ul, table, tbody, aside')].filter(el => {
      if (el.scrollHeight - el.clientHeight < 40 || !visivel(el)) return false;
      const oy = getComputedStyle(el).overflowY;
      return oy === 'auto' || oy === 'scroll';
    });
    if (se && se.scrollHeight - se.clientHeight > 40) lista.push(se);
    return lista;
  }

  async function rolar(el, vezes = randInt(1, 3)) {
    const alvo = el || pick(rolaveis());
    if (!alvo) return;
    if (alvo !== document.scrollingElement) await irAte(alvo);
    for (let i = 0; i < vezes; i++) {
      alvo.scrollBy({ top: Math.random() < 0.25 ? -rand(80, 220) : rand(120, 380), behavior: calmo() ? 'auto' : 'smooth' });
      await sleep(rand(600, 1300));
    }
  }

  /* ---------- navegação ---------- */
  function paginas() {
    try { const l = JSON.parse(SS.getItem(K_PAGS)); if (Array.isArray(l) && l.length) return l; } catch (_) {}
    return PADRAO;
  }
  function proximaFerramenta() {
    const ult = SS.getItem(K_ULT) || '';
    const l = paginas().filter(p => p !== ult && p !== paginaAtual());
    return pick(l.length ? l : paginas());
  }
  function irPara(href) {
    SS.setItem(K_POS, JSON.stringify([cx, cy]));
    location.href = href;
  }
  async function sairDaPagina() {
    if (!ativo) return;
    SS.setItem(K_ULT, paginaAtual());
    if (ehHub()) return; // o fluxo do Hub já navega
    if (Math.random() < 0.6) {
      const voltar = document.querySelector('a.nav-back');
      SS.setItem(K_POS, JSON.stringify([cx, cy]));
      if (voltar && await clicar(voltar)) return;
      irPara('index.html');
    } else {
      irPara(proximaFerramenta());
    }
  }

  /* ---------- fluxos ---------- */
  async function fluxoGenerico() {
    await passear(null, randInt(2, 4));
    await rolar();
    await passear(null, randInt(1, 3));
    await rolar();
  }

  async function fluxoHub() {
    const destino = proximaFerramenta();
    await passear('a.card-link.tool .card, .nav-item', randInt(2, 4));
    if (Math.random() < 0.4) await rolar(null, randInt(1, 2));
    const card = document.querySelector(`a.card-link.tool[href="${destino}"]`);
    const titulo = card && card.querySelector('.card-title');
    const busca = $('heroSearch');
    if (titulo && busca && Math.random() < 0.65) {
      const palavra = titulo.textContent.trim().split(/\s+/)[0].toLowerCase();
      await digitar(busca, palavra);
      await sleep(rand(700, 1400));
    }
    SS.setItem(K_ULT, 'index.html');
    SS.setItem(K_POS, JSON.stringify([cx, cy]));
    if (card && exibido(card) && await clicar(card)) return;
    irPara(destino);
  }

  async function buscarEm(campo, rodadas, depois) {
    for (let i = 0; i < rodadas; i++) {
      await digitar(campo, pick(BUSCAS));
      await sleep(rand(1200, 2200));
      if (depois) await depois();
      await apagar(campo);
      await sleep(rand(600, 1200));
    }
  }

  const FLUXOS = {
    'formatador-anuncios': async () => {
      const ids = ['tituloOrig', 'descOrig', 'specsOrig', 'itensOrig', 'eanOrig', 'anatelOrig', 'nacOrig'];
      const track = $('pagesTrack');
      const naPagina2 = () => track && track.classList.contains('show-page-2');
      const tab = nome => document.querySelector(`.tab-btn[onclick*="'${nome}'"]`);
      const vazio = ids.every(id => $(id) && !$(id).value.trim()) && [...document.querySelectorAll('.dim-bloco input')].every(i => !i.value.trim());
      if (!vazio) {
        // há um rascunho do usuário: só navega, sem tocar nos campos
        await clicar(tab('preview')); await rolar($('previewOutput'));
        await clicar(tab('html'));
        await clicar($('btnSwitchPage')); await passear('#page2 input, #page2 textarea', 2);
        if (naPagina2()) await clicar($('btnSwitchPage'));
        return;
      }
      SS.setItem(K_FORM, '1');
      const p = pick(PRODUTOS);
      if (naPagina2()) await clicar($('btnSwitchPage'));
      await digitar($('tituloOrig'), p.titulo);
      await sleep(rand(600, 1200));
      await digitar($('descOrig'), p.desc);
      await sleep(rand(500, 1000));
      await digitar($('specsOrig'), p.specs);
      await sleep(rand(800, 1500));
      await clicar(tab('preview'));
      await rolar($('previewOutput'), randInt(1, 2));
      await sleep(rand(1000, 2000));
      await clicar($('btnSwitchPage'));
      await sleep(900);
      const bloco = document.querySelector('#containerDims .dim-bloco');
      if (bloco) {
        const campos = ['.dim-altura', '.dim-comprimento', '.dim-largura', '.dim-peso'];
        for (let i = 0; i < campos.length; i++) { await digitar(bloco.querySelector(campos[i]), p.dims[i]); await sleep(rand(250, 600)); }
      }
      await digitar($('itensOrig'), p.itens);
      await sleep(rand(400, 900));
      await digitar($('eanOrig'), p.ean);
      await digitar($('nacOrig'), p.sku);
      await sleep(rand(800, 1500));
      await clicar(document.querySelector('button[onclick^="processarHTML"]'));
      await sleep(rand(1200, 2000));
      await clicar(tab('html'));
      await rolar($('htmlOutput'), randInt(1, 2));
      await clicar(tab('preview'));
      await rolar($('previewOutput'), randInt(1, 3));
      await sleep(rand(2000, 4000));
      await irAte(document.querySelector('button[onclick^="copiarTexto"]'));
      await sleep(rand(800, 1500));
      await clicar(document.querySelector('button[onclick^="limparCampos"]'));
      SS.removeItem(K_FORM);
      await sleep(rand(800, 1500));
      await clicar(tab('html'));
    },

    'catalogo-busca-sap': async () => {
      const campo = $('searchInput');
      await buscarEm(campo, randInt(1, 2), async () => {
        await passear('#results tbody tr, tbody tr', randInt(2, 4));
        await rolar(null, randInt(1, 2));
        if (Math.random() < 0.5) {
          const seg = todos('.seg-btn[data-src]');
          if (seg.length) { await clicar(pick(seg)); await sleep(rand(900, 1600)); await clicar(document.querySelector('.seg-btn[data-src="todas"]')); }
        }
      });
    },

    'consulta-anatel': async () => {
      const campo = $('q');
      if (!exibido(campo)) return fluxoGenerico();
      await buscarEm(campo, randInt(1, 2), async () => {
        const linhas = todos('#tbody tr[data-pos]').slice(0, 10);
        if (linhas.length) {
          await passear('#tbody tr[data-pos]', randInt(1, 3));
          await clicar(pick(linhas));
          await sleep(rand(1500, 2500));
          await passear('#drawer dd, #drawer dt, #drawer td, #drawer h2, #drawer h3', randInt(1, 3));
          if (Math.random() < 0.5) { await clicar($('dwNext')); await sleep(rand(1200, 2000)); }
          await clicar($('dwClose'));
        } else await rolar();
      });
    },

    'buscador-links': async () => {
      const campo = $('termo');
      for (let i = 0; i < randInt(1, 2); i++) {
        await digitar(campo, pick(['NAC0' + randInt(10000, 29999), pick(BUSCAS)]), false);
        await sleep(rand(600, 1200));
        await irAte($('btn'));
        await sleep(rand(800, 1500));
        await apagar(campo, false);
        await sleep(rand(500, 900));
      }
      await passear('.filter-btn, .card, .btn-region', randInt(1, 3));
      await rolar();
    },

    'leitor-planilha-compras': async () => {
      const campo = $('busca');
      if (exibido(campo)) {
        await buscarEm(campo, randInt(1, 2), async () => { await passear('li, tr, .card', randInt(2, 4)); await rolar(); });
      } else await fluxoGenerico();
    },

    'pedidos-anuncios': async () => {
      const campo = $('busca');
      if (!exibido(campo)) return fluxoGenerico();
      const st = todos('button[data-st]');
      const ativoSt = document.querySelector('button[data-st].active, button[data-st][aria-pressed="true"]') || document.querySelector('button[data-st="todos"]');
      if (st.length) { await clicar(pick(st)); await sleep(rand(1000, 2000)); await passear('.p-abrir, .card, li', randInt(1, 3)); await clicar(ativoSt); }
      await buscarEm(campo, 1, async () => { await passear('.p-abrir, .card, li', randInt(1, 3)); });
      await rolar();
    },

    'formatador-imagem': async () => {
      await passear('#dropZone, input[type="range"], .btn-move, .input-color', randInt(2, 4));
      const nome = $('inpNomeArquivo');
      if (exibido(nome) && !nome.value) {
        await digitar(nome, 'Produto_' + pick(['Teclado', 'Mouse', 'SSD', 'Monitor']) + '_Fotos', false);
        await sleep(rand(1000, 2000));
        await apagar(nome, false);
      }
      await rolar();
    },

    'painel-validacao': async () => {
      await passear('h1, h2, h3, td, th, li, .card, .stat', randInt(3, 5));
      await rolar();
      await passear('h2, h3, td, li, .card', randInt(1, 3));
    },

    'Dashboard_Marketplaces': async () => {
      const navs = todos('.nav-item[onclick^="switchView"]');
      const navInicial = document.querySelector('.nav-item.active[onclick^="switchView"]');
      const ufs = todos('.btn-uf');
      const ufInicial = document.querySelector('.btn-uf.active');
      await passear('.card, .kpi, h2, h3, td', randInt(2, 3));
      if (ufs.length) { await clicar(pick(ufs)); await sleep(rand(1500, 2500)); await rolar(); await clicar(ufInicial); }
      if (navs.length > 1) {
        await clicar(pick(navs.filter(n => n !== navInicial)));
        await sleep(rand(1200, 2000));
        const busca = $('inputBusca');
        if (exibido(busca) && visivel(busca) && !busca.value) await buscarEm(busca, 1, () => passear('td, tr', randInt(1, 3)));
        await rolar();
        await clicar(navInicial);
      }
      await rolar();
    }
  };

  /* ---------- retomada ao carregar cada página ---------- */
  if (SS.getItem(K_ON) === '1') {
    const iniciar = () => setTimeout(ativar, 300);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
    else iniciar();
  }
})();
