/* ==========================================================
   games/colors.js — Třídění barev
   · dole 3 předměty (jablíčko, balonek, hvězda) v barvách
   · nahoře 3 / 5 / 7 / 9 košíků; předmět se přetáhne do košíku
     stejné barvy (ostatní košíky jsou rozptylovače)
   · po 12. kole finále s tančícími předměty
   Pravidla rozmístění, přetahování a finále jsou v js/core.js (sorter).
   ========================================================== */
(function () {
  'use strict';

  var C = window.Core;

  // druhy předmětů: akord pro zvuk zapadnutí a výška postavy ve finále
  var KINDS = [
    { kind: 'apple',   chord: [523.25, 659.25, 783.99, 1046.5], bottom: 88 },   // C dur
    { kind: 'balloon', chord: [587.33, 739.99, 880.00, 1174.66], bottom: 80 }, // D dur
    { kind: 'star',    chord: [698.46, 880.00, 1046.5, 1396.91], bottom: 96 }  // F dur
  ];

  var lastColors = [];

  // tělo předmětu v souřadnicích 0–100; předmět má vždy jednu barvu
  function itemBody(kind, color) {
    if (kind === 'apple') {
      return '<path d="M50 30 C 30 18, 6 26, 8 56 C 10 82, 30 96, 50 88 C 70 96, 90 82, 92 56 C 94 26, 70 18, 50 30 Z" fill="' + color + '"/>' +
        '<path d="M50 30 C 52 14, 62 8, 72 8 C 70 20, 62 30, 50 30 Z" fill="#4c9a2a"/>' +
        '<path d="M50 30 L50 16" stroke="#6b4a2b" stroke-width="4" stroke-linecap="round"/>' +
        C.faceMarkup(56);
    }
    if (kind === 'balloon') {
      return '<path d="M50 84 Q 42 92 50 100" stroke="#5a5a6e" stroke-width="2.5" fill="none"/>' +
        '<polygon points="45,76 55,76 50,84" fill="' + color + '" stroke-linejoin="round"/>' +
        '<ellipse cx="50" cy="40" rx="36" ry="38" fill="' + color + '"/>' +
        C.faceMarkup(40);
    }
    // hvězda s mrkajícím obličejem
    return C.shapeMarkup('star', 'fill="' + color + '"') + C.faceMarkup(48);
  }

  // košík: plochý tvar s rukou; drop zóna = světlá silueta s přerušovaným obrysem
  function basketMarkup(color) {
    var fill = C.shade(color, 0.6);
    var dash = 'stroke="' + color + '" stroke-width="5" stroke-dasharray="9 7" stroke-linecap="round" stroke-linejoin="round"';
    return '<svg viewBox="0 0 100 100">' +
      '<path d="M34 48 Q50 8 66 48" fill="none" stroke="' + color + '" stroke-width="6" stroke-linecap="round" stroke-dasharray="9 7"/>' +
      '<path d="M28 48 L72 48 L65 88 Q64 94 58 94 L42 94 Q36 94 35 88 Z" fill="' + fill + '" ' + dash + '/>' +
      '</svg>';
  }

  // n různých barev; s minulým kolem se má překrývat co nejméně
  function pickColors(n) {
    var cols;
    for (var tries = 0; tries < 20; tries++) {
      cols = C.shuffle(C.PALETTE).slice(0, n);
      var overlap = cols.filter(function (c) { return lastColors.indexOf(c) >= 0; }).length;
      if (overlap <= Math.max(1, n - 3)) break;
    }
    lastColors = cols;
    return cols;
  }

  function makeRound(round) {
    var n = C.slotCount(round);
    var cols = pickColors(n);            // první 3 barvy patří předmětům, zbytek jsou rozptylovače
    var kinds = C.shuffle(KINDS);

    return {
      pieces: kinds.map(function (k, i) {
        return {
          key: cols[i], color: cols[i],
          markup: '<svg viewBox="0 0 100 100">' + itemBody(k.kind, cols[i]) + '</svg>',
          chord: k.chord
        };
      }),
      slots: C.shuffle(cols).map(function (color) {
        return { key: color, markup: basketMarkup(color) };
      })
    };
  }

  // tančící předměty pro finále (každý v jiné barvě)
  function dancers() {
    var fc = C.shuffle(C.PALETTE).slice(0, KINDS.length);
    return KINDS.map(function (k, i) {
      return { body: itemBody(k.kind, fc[i]), bottom: k.bottom };
    });
  }

  // ikona na kartě v menu (bez textu)
  function cardMarkup() {
    return '<svg viewBox="0 0 200 200" aria-hidden="true">' +
      '<g transform="translate(10 50) scale(.8)"><svg viewBox="0 0 100 100" x="0" y="0" width="100" height="100" overflow="visible">' + itemBody('apple', '#ff595e') + '</svg></g>' +
      '<g transform="translate(108 8) scale(.72)"><svg viewBox="0 0 100 100" x="0" y="0" width="100" height="100" overflow="visible">' + itemBody('balloon', '#1982c4') + '</svg></g>' +
      '<g transform="translate(104 100) scale(.8)"><svg viewBox="0 0 100 100" x="0" y="0" width="100" height="100" overflow="visible">' + itemBody('star', '#ffca3a') + '</svg></g>' +
      '</svg>';
  }

  C.registerGame({
    id: 'colors',
    label: 'Třídění barev',
    bg: '#e4f6ff',
    card: cardMarkup,
    start: function () {
      C.sorter.start({ makeRound: makeRound, dancers: dancers });
    },
    stop: function () {
      C.sorter.stop();
    }
  });
})();
