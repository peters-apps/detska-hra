/* ==========================================================
   games/shapes.js — Vkládačka tvarů
   · 3 tvary dole, které se přetahují do siluet nahoře
   · drop zóny podle kola: 1–3 → 3, 4–6 → 5, 7–9 → 7, 10–12 → 9
   · přetahovaný tvar má stejnou velikost jako jeho drop zóna
   · po 12. kole finále s tančícími tvary
   Pravidla rozmístění, přetahování a finále jsou v js/core.js (sorter).
   ========================================================== */
(function () {
  'use strict';

  var C = window.Core;

  var SHAPES = ['circle', 'square', 'triangle', 'star', 'heart', 'rectangle'];
  // veselé akordy pro každý tvar (Hz)
  var CHORDS = {
    circle:    [523.25, 659.25, 783.99, 1046.5],   // C dur
    square:    [587.33, 739.99, 880.00, 1174.66],  // D dur
    triangle:  [659.25, 830.61, 987.77, 1318.51],  // E dur
    star:      [698.46, 880.00, 1046.5, 1396.91],  // F dur
    heart:     [783.99, 987.77, 1174.66, 1567.98], // G dur
    rectangle: [880.00, 1108.73, 1318.51, 1760.0]  // A dur
  };
  // místo, kde končí tělo tvaru (v souřadnicích 0–100), odtud vycházejí nožičky
  var BOTTOM = { circle: 94, square: 93, triangle: 87, star: 96, heart: 90, rectangle: 76 };

  var lastColors = [];
  var lastOrder = '';

  function faceCy(shape) { return shape === 'triangle' ? 62 : 48; }

  // přetahovaný tvar: plochá základní barva, bez stínů a odlesků
  function pieceMarkup(shape, color) {
    return '<svg viewBox="0 0 100 100">' +
      C.shapeMarkup(shape, 'fill="' + color + '"') +
      C.faceMarkup(faceCy(shape)) + '</svg>';
  }
  // drop zóna: plochá světlá silueta s přerušovaným obrysem
  function slotMarkup(shape, color) {
    return '<svg viewBox="0 0 100 100">' +
      C.shapeMarkup(shape, 'fill="' + C.shade(color, 0.6) + '" stroke="' + color +
        '" stroke-width="5" stroke-dasharray="9 7" stroke-linecap="round"') +
      '</svg>';
  }

  function pickColors() {
    var colors;
    for (var tries = 0; tries < 20; tries++) {
      colors = C.shuffle(C.PALETTE).slice(0, SHAPES.length);
      var overlap = colors.filter(function (c) { return lastColors.indexOf(c) >= 0; }).length;
      if (overlap <= 3) break;
    }
    lastColors = colors;
    return colors;
  }

  function makeRound(round) {
    var colors = pickColors();
    var colorOf = {};
    SHAPES.forEach(function (sh, i) { colorOf[sh] = colors[i]; });

    // 3 tvary k přetažení (vždy jiná sada než v minulém kole)
    var picks, key;
    do {
      picks = C.shuffle(SHAPES).slice(0, 3);
      key = picks.slice().sort().join();
    } while (key === lastOrder);
    lastOrder = key;

    // drop zóny: 3 správné siluety + rozptylující siluety z ostatních tvarů
    var others = SHAPES.filter(function (sh) { return picks.indexOf(sh) < 0; });
    var slotShapes = picks.slice();
    var extra = C.slotCount(round) - 3;
    var pool = C.shuffle(others);
    for (var i = 0; i < extra; i++) slotShapes.push(pool[i % pool.length]);
    slotShapes = C.shuffle(slotShapes);

    return {
      pieces: picks.map(function (sh) {
        return {
          key: sh, color: colorOf[sh],
          markup: pieceMarkup(sh, colorOf[sh]),
          chord: CHORDS[sh]
        };
      }),
      slots: slotShapes.map(function (sh) {
        return { key: sh, markup: slotMarkup(sh, colorOf[sh]) };
      })
    };
  }

  // tančící tvary pro finále: všech 6 tvarů v různých barvách
  function dancers() {
    var fc = C.shuffle(C.PALETTE).slice(0, SHAPES.length);
    return SHAPES.map(function (sh, i) {
      return {
        body: C.shapeMarkup(sh, 'fill="' + fc[i] + '"') + C.faceMarkup(faceCy(sh)),
        bottom: BOTTOM[sh]
      };
    });
  }

  // ikona na kartě v menu (bez textu)
  function cardMarkup() {
    return '<svg viewBox="0 0 200 200" aria-hidden="true">' +
      '<g transform="translate(10 22) scale(.8)">' + C.shapeMarkup('circle', 'fill="#ff595e"') + C.faceMarkup(48) + '</g>' +
      '<g transform="translate(106 22) scale(.8)">' + C.shapeMarkup('square', 'fill="#1982c4"') + C.faceMarkup(48) + '</g>' +
      '<g transform="translate(58 108) scale(.8)">' + C.shapeMarkup('triangle', 'fill="#ffca3a"') + C.faceMarkup(62) + '</g>' +
      '</svg>';
  }

  C.registerGame({
    id: 'shapes',
    label: 'Vkládačka tvarů',
    bg: '#fff6d6',
    card: cardMarkup,
    start: function () {
      C.sorter.start({ makeRound: makeRound, dancers: dancers });
    },
    stop: function () {
      C.sorter.stop();
    }
  });
})();
