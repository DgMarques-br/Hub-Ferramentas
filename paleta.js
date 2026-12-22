/*
 * Hub · Paleta de Cores e Modos Claro/Escuro Personalizados
 * ------------------------------------------------------------------
 * Script compartilhado pelas páginas do Hub (exceto o Dashboard de
 * Marketplaces). Lê do localStorage:
 *
 *   'hubPaleta' = { primaria, secundaria }   (cores de destaque)
 *       - principal  -> --amber, --amber-wash, --glow1
 *       - secundária -> --teal, --teal-dark, --teal-wash, --glow2
 *
 *   'hubModos'  = { claro?, escuro? }         (cor de fundo de cada modo)
 *       -> --bg, --paper, --ink, --ink-soft, --line, --line-soft
 *          (e --workbench no escuro)
 *
 * A partir de UMA cor escolhida, gera todas as variações. Os fundos são
 * forçados para a faixa do modo (o claro continua claro, o escuro
 * continua escuro) e o texto/destaques são ajustados para manter
 * contraste de leitura (WCAG >= 4,5:1) sobre os cartões.
 *
 * Prioridade: o Tema Festivo (festivo.js) continua vencendo nas cores
 * de destaque. Os seletores daqui têm especificidade MENOR que os do
 * festivo (:root[data-paleta] < html:root[data-festivo=...]). O festivo
 * não mexe nos fundos, então os modos personalizados valem sempre.
 *
 * - Escolhidos em Configurações na tela inicial (index.html).
 * - Atualiza ao vivo as outras abas abertas (evento 'storage').
 * - 100% local: sem rede, sem dependências.
 */
(function () {
  'use strict';

  var KEY = 'hubPaleta';
  var KEY_MODOS = 'hubModos';
  var STYLE_ID = 'hubp-style';
  var root = document.documentElement;

  var PRESETS = [
    { id: 'oceano',     nome: 'Oceano',     primaria: '#1D6FD1', secundaria: '#0E9AA7' },
    { id: 'floresta',   nome: 'Floresta',   primaria: '#2E7D32', secundaria: '#8D6E2F' },
    { id: 'uva',        nome: 'Uva',        primaria: '#7B3FC4', secundaria: '#C2185B' },
    { id: 'por-do-sol', nome: 'Pôr do sol', primaria: '#E0461C', secundaria: '#B8860B' },
    { id: 'rosa',       nome: 'Rosa',       primaria: '#D6336C', secundaria: '#7048E8' },
    { id: 'grafite',    nome: 'Grafite',    primaria: '#3F4A5A', secundaria: '#0F8B6C' }
  ];

  /* Fundos prontos (o primeiro de cada lista = padrão do Hub) */
  var PRESETS_MODOS = {
    claro: [
      { id: 'padrao',  nome: 'Padrão',  cor: '#F7F6F3' },
      { id: 'gelo',    nome: 'Gelo',    cor: '#EDF2F8' },
      { id: 'creme',   nome: 'Creme',   cor: '#F6EFE2' },
      { id: 'menta',   nome: 'Menta',   cor: '#E9F4EE' },
      { id: 'lavanda', nome: 'Lavanda', cor: '#F0EDF8' },
      { id: 'cinza',   nome: 'Cinza',   cor: '#EEEEEE' }
    ],
    escuro: [
      { id: 'padrao',     nome: 'Padrão',     cor: '#0A0F0D' },
      { id: 'meia-noite', nome: 'Meia-noite', cor: '#0A0F1E' },
      { id: 'carvao',     nome: 'Carvão',     cor: '#111111' },
      { id: 'cafe',       nome: 'Café',       cor: '#14100C' },
      { id: 'ameixa',     nome: 'Ameixa',     cor: '#130D1A' },
      { id: 'oceano',     nome: 'Abismo',     cor: '#071419' }
    ]
  };

  /* ------------------------------------------------------------------
   * Conversões de cor
   * ------------------------------------------------------------------ */
  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }

  function normalizarHex(hex) {
    if (typeof hex !== 'string') return null;
    var h = hex.trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(h)) h = h.replace(/(.)/g, '$1$1');
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    return '#' + h.toUpperCase();
  }

  function hexToRgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(function (v) {
      var s = Math.round(clamp(v, 0, 255)).toString(16);
      return s.length === 1 ? '0' + s : s;
    }).join('').toUpperCase();
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2, d = max - min;
    if (d) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: h, s: s * 100, l: l * 100 };
  }

  function hexToHsl(hex) { var c = hexToRgb(hex); return rgbToHsl(c.r, c.g, c.b); }

  function hslToHex(h, s, l) {
    s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
    var k = function (n) { return (n + h / 30) % 12; };
    var a = s * Math.min(l, 1 - l);
    var f = function (n) { return l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); };
    return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
  }

  function rgba(hex, a) {
    var c = hexToRgb(hex);
    return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + a + ')';
  }

  // Luminância relativa e contraste (WCAG)
  function luminancia(hex) {
    var c = hexToRgb(hex);
    var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function contraste(a, b) {
    var la = luminancia(a), lb = luminancia(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  var MIN_CONTRASTE = 4.5;
  var SUPERFICIE_PADRAO = { claro: '#FFFFFF', escuro: '#101614' };

  /* ------------------------------------------------------------------
   * Fundos: de uma cor -> superfícies e textos do modo
   * ------------------------------------------------------------------ */
  function derivarModo(hex, modo) {
    var c = hexToHsl(hex), h = c.h, l, s, paper;
    if (modo === 'claro') {
      s = Math.min(c.s, 55);
      l = clamp(c.l, 84, 98);
      paper = hslToHex(h, s * 0.6, l + (100 - l) * 0.8);
      var ink = hslToHex(h, Math.min(s, 30), 12);
      var lSoft = 40;
      while (lSoft > 20 && contraste(hslToHex(h, Math.min(s, 16), lSoft), paper) < MIN_CONTRASTE) lSoft--;
      return {
        bg: hslToHex(h, s, l), paper: paper, ink: ink,
        inkSoft: hslToHex(h, Math.min(s, 16), lSoft),
        line: hslToHex(h, Math.min(s, 25), l - 7),
        lineSoft: hslToHex(h, Math.min(s, 22), l - 3.5)
      };
    }
    s = Math.min(c.s, 45);
    l = clamp(c.l, 3, 16);
    paper = hslToHex(h, s, l + 3.5);
    var lSoftE = 62;
    while (lSoftE < 85 && contraste(hslToHex(h, Math.min(s, 16), lSoftE), paper) < MIN_CONTRASTE + 1) lSoftE++;
    return {
      bg: hslToHex(h, s, l), paper: paper, workbench: hslToHex(h, s, l + 1.8),
      ink: hslToHex(h, Math.min(s, 20), 92),
      inkSoft: hslToHex(h, Math.min(s, 16), lSoftE),
      line: hslToHex(h, Math.min(s, 25), l + 12),
      lineSoft: hslToHex(h, Math.min(s, 25), l + 6)
    };
  }

  /* ------------------------------------------------------------------
   * Destaques: de uma cor -> variáveis do tema claro e escuro
   * (sup = cor dos cartões de cada modo, para medir o contraste)
   * ------------------------------------------------------------------ */
  function derivar(hex, sup) {
    sup = sup || SUPERFICIE_PADRAO;
    var hsl = hexToHsl(hex), h = hsl.h, s = hsl.s, l = hsl.l;
    var lClaro = clamp(l, 18, 55);
    while (lClaro > 12 && contraste(hslToHex(h, s, lClaro), sup.claro) < MIN_CONTRASTE) lClaro--;
    var sEscuro = Math.min(s, 90);
    var lEscuro = clamp(l, 50, 82);
    while (lEscuro < 88 && contraste(hslToHex(h, sEscuro, lEscuro), sup.escuro) < MIN_CONTRASTE + 1) lEscuro++;
    var claro = hslToHex(h, s, lClaro);
    var escuro = hslToHex(h, sEscuro, lEscuro);
    return {
      claro: {
        base: claro,
        dark: hslToHex(h, s, lClaro - 10),
        wash: hslToHex(h, Math.min(s, 80), 95)
      },
      escuro: {
        base: escuro,
        dark: hslToHex(h, sEscuro, Math.min(lEscuro + 14, 90)),
        wash: hslToHex(h, Math.min(s, 45), clamp(hexToHsl(sup.escuro).l + 5, 10, 22))
      }
    };
  }

  function varsModo(m) {
    return '--bg:' + m.bg + ';--paper:' + m.paper + ';--ink:' + m.ink + ';--ink-soft:' + m.inkSoft +
      ';--line:' + m.line + ';--line-soft:' + m.lineSoft + ';' + (m.workbench ? '--workbench:' + m.workbench + ';' : '');
  }

  function gerarCSS(p, modos) {
    var css = [];
    var mc = modos && modos.claro ? derivarModo(modos.claro, 'claro') : null;
    var me = modos && modos.escuro ? derivarModo(modos.escuro, 'escuro') : null;
    if (mc) css.push(':root[data-modo-claro]:not([data-theme="dark"]){' + varsModo(mc) + '}');
    if (me) css.push(':root[data-modo-escuro][data-theme="dark"]{' + varsModo(me) + '}');
    if (p) {
      var sup = { claro: mc ? mc.paper : SUPERFICIE_PADRAO.claro, escuro: me ? me.paper : SUPERFICIE_PADRAO.escuro };
      var a = derivar(p.primaria, sup), t = derivar(p.secundaria, sup);
      css.push(
        ':root[data-paleta]{' +
        '--amber:' + a.claro.base + ';--amber-wash:' + a.claro.wash + ';' +
        '--teal:' + t.claro.base + ';--teal-dark:' + t.claro.dark + ';--teal-wash:' + t.claro.wash + ';' +
        '--glow1:' + rgba(a.claro.base, 0.16) + ';--glow2:' + rgba(t.claro.base, 0.12) + '}',
        ':root[data-paleta][data-theme="dark"]{' +
        '--amber:' + a.escuro.base + ';--amber-wash:' + a.escuro.wash + ';' +
        '--teal:' + t.escuro.base + ';--teal-dark:' + t.escuro.dark + ';--teal-wash:' + t.escuro.wash + ';' +
        '--glow1:' + rgba(a.escuro.base, 0.08) + ';--glow2:' + rgba(t.escuro.base, 0.07) + '}'
      );
    }
    return css.join('\n');
  }

  /* ------------------------------------------------------------------
   * Leitura / aplicação
   * ------------------------------------------------------------------ */
  function validar(p) {
    if (!p || typeof p !== 'object') return null;
    var pri = normalizarHex(p.primaria), sec = normalizarHex(p.secundaria);
    if (!pri || !sec) return null;
    return { primaria: pri, secundaria: sec };
  }

  function validarModos(m) {
    if (!m || typeof m !== 'object') return null;
    var v = {}, c = normalizarHex(m.claro), e = normalizarHex(m.escuro);
    if (c) v.claro = c;
    if (e) v.escuro = e;
    return c || e ? v : null;
  }

  function lerJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function ler() { return validar(lerJSON(KEY)); }
  function lerModos() { return validarModos(lerJSON(KEY_MODOS)); }

  function salvar(k, v) {
    try {
      if (v) localStorage.setItem(k, JSON.stringify(v));
      else localStorage.removeItem(k);
    } catch (e) { /* ignora */ }
  }

  function attr(nome, on) { if (on) root.setAttribute(nome, ''); else root.removeAttribute(nome); }

  var atual = { paleta: null, modos: null };

  function aplicar(p, modos) {
    atual = { paleta: p, modos: modos };
    var st = document.getElementById(STYLE_ID);
    if (!st && (p || modos)) {
      st = document.createElement('style');
      st.id = STYLE_ID;
      (document.head || root).appendChild(st);
    }
    if (st) st.textContent = gerarCSS(p, modos);
    attr('data-paleta', !!p);
    attr('data-modo-claro', !!(modos && modos.claro));
    attr('data-modo-escuro', !!(modos && modos.escuro));
  }

  aplicar(ler(), lerModos());

  window.addEventListener('storage', function (e) {
    if (e.key === KEY || e.key === KEY_MODOS || e.key === null) aplicar(ler(), lerModos());
  });

  window.HubPaleta = {
    /* Cores de destaque */
    get: ler,
    preview: function (p) { aplicar(validar(p), atual.modos); },
    set: function (p) { var v = validar(p); salvar(KEY, v); aplicar(v, atual.modos); return v; },
    presets: PRESETS,

    /* Fundos dos modos claro/escuro */
    getModos: lerModos,
    previewModos: function (m) { aplicar(atual.paleta, validarModos(m)); },
    setModos: function (m) { var v = validarModos(m); salvar(KEY_MODOS, v); aplicar(atual.paleta, v); return v; },
    presetsModos: PRESETS_MODOS,

    util: {
      derivar: derivar, derivarModo: derivarModo, contraste: contraste,
      normalizarHex: normalizarHex, hexToRgb: hexToRgb, rgbToHex: rgbToHex, rgbToHsl: rgbToHsl, hslToHex: hslToHex
    }
  };
})();
