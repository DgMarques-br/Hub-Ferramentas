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
