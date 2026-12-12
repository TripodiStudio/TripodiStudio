/*
 * Every now and then a fat rainbow stripe sweeps across the black background, each time
 * at a random slant and in a random direction. It is wider than the window, and its
 * colours ripple as it moves. A halftone dot pattern sits
 * on top of it, like a print.
 *
 * Settings you can change:
 */
var STRIPE_FIRST = 2000;      // milliseconds before the first stripe after a page opens
var STRIPE_GAP_MIN = 8000;    // shortest wait between stripes, in milliseconds
var STRIPE_GAP_MAX = 14000;   // longest wait between stripes
var STRIPE_LENGTH = 3250;     // how long one sweep takes, in milliseconds
var STRIPE_WIDTH = 4 / 3;     // how fat the stripe is, as a part of the window measured the way it travels
var STRIPE_STRENGTH = 0.6;    // brightness, from 0 (invisible) to 1 (full colour)
var STRIPE_RIPPLE = 1;        // how wavy: 0 is straight, 2 is very wavy
var HALFTONE_SIZE = 7;        // distance between the halftone dots, in pixels
var HALFTONE_SOLID = 0.3;     // how much plain colour shows between the dots: 0 only dots, 1 no dots

(function () {
  // People who ask their device for less motion don't get the animation
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  var BANDS = 48;     // thin colour bands across the stripe

  // The rainbow, in order across the stripe: [hue, saturation, lightness, how much room it gets].
  // Blue is naturally darker than the other colours on screen, so it gets more room and more light.
  var RAINBOW = [
    [0, 95, 58, 1],      // red
    [28, 100, 56, 1],    // orange
    [52, 100, 55, 1],    // yellow
    [120, 85, 50, 1],    // green
    [185, 100, 52, 1],   // cyan
    [210, 100, 62, 1.6], // sky blue
    [228, 100, 64, 1.8], // blue
    [250, 95, 68, 1.4],  // deep blue
    [280, 85, 64, 1],    // violet
    [320, 90, 60, 1]     // magenta
  ];
  var RAINBOW_TOTAL = RAINBOW.reduce(function (sum, c) { return sum + c[3]; }, 0);

  // The colour at a point across the rainbow (0 to 1, going round), blended between neighbours
  function colourAt(position) {
    position = ((position % 1) + 1) % 1;
    var room = position * RAINBOW_TOTAL;
    for (var i = 0; i < RAINBOW.length; i++) {
      var here = RAINBOW[i];
      if (room < here[3] || i === RAINBOW.length - 1) {
        var next = RAINBOW[(i + 1) % RAINBOW.length];
        var mix = Math.min(1, room / here[3]);
        var nextHue = next[0] < here[0] ? next[0] + 360 : next[0];
        return [
          (here[0] + (nextHue - here[0]) * mix) % 360,
          here[1] + (next[1] - here[1]) * mix,
          here[2] + (next[2] - here[2]) * mix
        ];
      }
      room -= here[3];
    }
  }
  var STEPS = 70;     // points along each band's edge

  var canvas, ctx, stripe, sctx, dots, dctx, pattern, width, height, scale;
  var sweep = null;   // the stripe on screen right now, if any
  var timer = null;

  function setUp() {
    canvas = document.createElement("canvas");
    canvas.className = "wave-layer";
    canvas.setAttribute("aria-hidden", "true");
    document.body.insertBefore(canvas, document.body.firstChild);
    ctx = canvas.getContext("2d");
    stripe = document.createElement("canvas"); // the plain stripe, off screen
    sctx = stripe.getContext("2d");
    dots = document.createElement("canvas");   // the stripe cut into halftone dots, off screen
    dctx = dots.getContext("2d");
    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", function () {
      // Don't pile up stripes in a tab nobody is looking at
      if (document.hidden) {
        clearTimeout(timer);
      } else if (!sweep) {
        schedule(STRIPE_GAP_MIN / 3);
      }
    });
    schedule(STRIPE_FIRST);
  }

  function resize() {
    scale = Math.min(window.devicePixelRatio || 1, 1.5); // sharper on good screens, but not too heavy
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = stripe.width = dots.width = Math.round(width * scale);
    canvas.height = stripe.height = dots.height = Math.round(height * scale);
    pattern = makeHalftone();
  }

  // One tile of the halftone screen: a round dot, turned 45 degrees like a print screen
  function makeHalftone() {
    var size = Math.max(3, Math.round(HALFTONE_SIZE * scale));
    var tile = document.createElement("canvas");
    tile.width = tile.height = size;
    var t = tile.getContext("2d");
    t.fillStyle = "#fff";
    t.beginPath();
    t.arc(size / 2, size / 2, size * 0.36, 0, Math.PI * 2);
    t.fill();
    var p = ctx.createPattern(tile, "repeat");
    if (p.setTransform && window.DOMMatrix) {
      p.setTransform(new DOMMatrix().rotate(45));
    }
    return p;
  }

  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(start, delay);
  }

  function start() {
    sweep = {
      began: performance.now(),
      hue: Math.random(),         // where the rainbow starts, so each stripe is a little different
      seed: Math.random() * 100,  // so the ripples are different each time
      angle: Math.random() * Math.PI,       // the slant of the stripe, any angle
      forward: Math.random() < 0.5 ? 1 : -1 // which of the two sides it comes in from
    };
    requestAnimationFrame(frame);
  }

  function frame(now) {
    var t = (now - sweep.began) / STRIPE_LENGTH;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (t >= 1) {
      sweep = null;
      schedule(STRIPE_GAP_MIN + Math.random() * (STRIPE_GAP_MAX - STRIPE_GAP_MIN));
      return;
    }
    drawStripe(t, now / 1000);
    applyHalftone();
    requestAnimationFrame(frame);
  }

  // How far a colour band's edge is pushed sideways at a point along the stripe:
  // a slow, big swell plus faster, smaller ripples, all moving
  function ripple(along, band, time) {
    var s = sweep.seed;
    return STRIPE_RIPPLE * (
      34 * Math.sin(along / 160 + time * 1.6 + s) +
      16 * Math.sin(along / 70 - time * 2.6 + band * 0.22 + s * 2) +
      7 * Math.sin(along / 28 + time * 4.1 + band * 0.45));
  }

  function drawStripe(t, time) {
    // Work in a frame turned to this sweep's slant: "along" runs down the length of the
    // stripe and "across" is the way it travels
    var angle = sweep.angle;
    var cos = Math.cos(angle), sin = Math.sin(angle);
    var corners = [[0, 0], [width, 0], [0, height], [width, height]];
    var alongs = corners.map(function (c) { return c[0] * cos + c[1] * sin; });
    var acrosses = corners.map(function (c) { return -c[0] * sin + c[1] * cos; });
    var alongStart = Math.min.apply(null, alongs), alongEnd = Math.max.apply(null, alongs);
    var acrossMin = Math.min.apply(null, acrosses), acrossMax = Math.max.apply(null, acrosses);
    var fat = (acrossMax - acrossMin) * STRIPE_WIDTH;  // the same look whichever way it travels
    var margin = 60 * STRIPE_RIPPLE + 40;

    // The stripe slides from fully off one side of the window to fully off the other
    var ease = t * t * (3 - 2 * t) * 0.5 + t * 0.5;     // a gentle start and finish
    var travel = ease * (acrossMax - acrossMin + fat + margin * 2);
    var middle = sweep.forward > 0
      ? acrossMax + fat / 2 + margin - travel
      : acrossMin - fat / 2 - margin + travel;
    var fadeIn = Math.min(1, t / 0.08), fadeOut = Math.min(1, (1 - t) / 0.08);
    var strength = STRIPE_STRENGTH * Math.min(fadeIn, fadeOut);

    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, stripe.width, stripe.height);
    sctx.setTransform(scale * cos, scale * sin, -scale * sin, scale * cos, 0, 0);
    sctx.globalCompositeOperation = "source-over"; // bands overlap a hair, so they must not add up into bright seams

    var hue = sweep.hue + time * 0.07;                   // the colours drift as it moves
    var step = (alongEnd - alongStart + 200) / STEPS;
    for (var b = 0; b < BANDS; b++) {
      var from = middle - fat / 2 + (b / BANDS) * fat;
      var to = from + fat / BANDS + 1.5;                 // overlap a little so no gaps show
      var soft = Math.pow(Math.sin(Math.PI * (b + 0.5) / BANDS), 0.7); // soft outer edges
      var c = colourAt(hue + (b / BANDS) * 0.9);         // most of the rainbow fits in one stripe
      sctx.fillStyle = "hsla(" + c[0] + "," + c[1] + "%," + c[2] + "%," + (strength * soft) + ")";
      sctx.beginPath();
      var along, i;
      for (i = 0; i <= STEPS; i++) {
        along = alongStart - 100 + i * step;
        var a1 = from + ripple(along, b, time);
        if (i === 0) { sctx.moveTo(along, a1); } else { sctx.lineTo(along, a1); }
      }
      for (i = STEPS; i >= 0; i--) {
        along = alongStart - 100 + i * step;
        sctx.lineTo(along, to + ripple(along, b + 1, time));
      }
      sctx.closePath();
      sctx.fill();
    }
  }

  // Shows the stripe partly as plain colour and partly cut into halftone dots
  function applyHalftone() {
    dctx.globalCompositeOperation = "source-over";
    dctx.clearRect(0, 0, dots.width, dots.height);
    dctx.drawImage(stripe, 0, 0);
    dctx.globalCompositeOperation = "destination-in";
    dctx.fillStyle = pattern;
    dctx.fillRect(0, 0, dots.width, dots.height);

    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = HALFTONE_SOLID;
    ctx.drawImage(stripe, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(dots, 0, 0);
    ctx.globalCompositeOperation = "source-over";
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setUp);
  } else {
    setUp();
  }
})();
