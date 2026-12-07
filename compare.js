/*
 * Before/after slider with a live scope: a waveform for film frames, a
 * vectorscope for portraits. The scopes are calculated from the actual pixels
 * of the picture on screen, and follow the slider as it moves.
 */
var WAVEFORM_SAMPLE_WIDTH = 480;
var WAVEFORM_SAMPLE_HEIGHT = 270;
var WAVEFORM_HEIGHT = 160;
var VECTORSCOPE_SIZE = 320;
var VECTORSCOPE_ZOOM = 2; // shows the low saturation of film images more clearly
var SCOPE_RED = 150, SCOPE_GREEN = 255, SCOPE_BLUE = 160;

// The same crop as the picture on screen
function samplePixels(image, width, height) {
  var canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  var scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  var cropWidth = width / scale;
  var cropHeight = height / scale;
  canvas.getContext("2d").drawImage(
    image,
    (image.naturalWidth - cropWidth) / 2, (image.naturalHeight - cropHeight) / 2, cropWidth, cropHeight,
    0, 0, width, height
  );
  return canvas.getContext("2d").getImageData(0, 0, width, height).data;
}

function paintCounts(canvas, counts, gain) {
  var context = canvas.getContext("2d");
  var picture = context.createImageData(canvas.width, canvas.height);
  for (var i = 0; i < counts.length; i++) {
    if (counts[i] > 0) {
      var strength = Math.min(1, Math.sqrt(counts[i] / gain));
      picture.data[i * 4] = SCOPE_RED * strength;
      picture.data[i * 4 + 1] = SCOPE_GREEN * strength;
      picture.data[i * 4 + 2] = SCOPE_BLUE * strength;
      picture.data[i * 4 + 3] = 255;
    }
  }
  context.putImageData(picture, 0, 0);
  return context;
}

function drawWaveform(before, after, splitColumn, canvas) {
  var counts = new Uint16Array(WAVEFORM_SAMPLE_WIDTH * WAVEFORM_HEIGHT);

  for (var y = 0; y < WAVEFORM_SAMPLE_HEIGHT; y++) {
    for (var x = 0; x < WAVEFORM_SAMPLE_WIDTH; x++) {
      var pixels = x < splitColumn ? before : after;
      var i = (y * WAVEFORM_SAMPLE_WIDTH + x) * 4;

      // Rec. 709 brightness
      var luma = 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
      var row = Math.round((1 - luma / 255) * (WAVEFORM_HEIGHT - 1));
      counts[row * WAVEFORM_SAMPLE_WIDTH + x]++;
    }
  }

  var context = paintCounts(canvas, counts, 8);
  context.strokeStyle = "rgba(255, 255, 255, .3)";
  context.lineWidth = 1;
  [0, 0.25, 0.5, 0.75, 1].forEach(function (level) {
    var guideY = Math.round((WAVEFORM_HEIGHT - 1) * (1 - level)) + 0.5;
    context.beginPath();
    context.moveTo(0, guideY);
    context.lineTo(WAVEFORM_SAMPLE_WIDTH, guideY);
    context.stroke();
  });
  context.strokeStyle = "rgba(255, 255, 255, .6)";
  context.beginPath();
  context.moveTo(splitColumn + 0.5, 0);
  context.lineTo(splitColumn + 0.5, WAVEFORM_HEIGHT);
  context.stroke();
}

function drawVectorscope(before, after, splitColumn, canvas) {
  var counts = new Uint16Array(VECTORSCOPE_SIZE * VECTORSCOPE_SIZE);
  var center = VECTORSCOPE_SIZE / 2;

  for (var y = 0; y < VECTORSCOPE_SIZE; y++) {
    for (var x = 0; x < VECTORSCOPE_SIZE; x++) {
      var pixels = x < splitColumn ? before : after;
      var i = (y * VECTORSCOPE_SIZE + x) * 4;
      var red = pixels[i], green = pixels[i + 1], blue = pixels[i + 2];

      // Rec. 709 colour difference
      var luma = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      var cb = (blue - luma) / 1.8556 / 255;
      var cr = (red - luma) / 1.5748 / 255;

      var scopeX = Math.round(center + cb * VECTORSCOPE_SIZE * VECTORSCOPE_ZOOM);
      var scopeY = Math.round(center - cr * VECTORSCOPE_SIZE * VECTORSCOPE_ZOOM);
      if (scopeX >= 0 && scopeX < VECTORSCOPE_SIZE && scopeY >= 0 && scopeY < VECTORSCOPE_SIZE) {
        counts[scopeY * VECTORSCOPE_SIZE + scopeX]++;
      }
    }
  }

  var context = paintCounts(canvas, counts, 30);
  context.strokeStyle = "rgba(255, 255, 255, .3)";
  context.lineWidth = 1;
  context.beginPath();
  context.arc(center, center, center - 2, 0, Math.PI * 2);
  context.moveTo(center - 8, center);
  context.lineTo(center + 8, center);
  context.moveTo(center, center - 8);
  context.lineTo(center, center + 8);
  context.stroke();

  // Skin tone line, the reference every colourist looks for
  var skinAngle = 123 * Math.PI / 180;
  context.strokeStyle = "#c9a24b";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(center, center);
  context.lineTo(center + Math.cos(skinAngle) * (center - 2), center - Math.sin(skinAngle) * (center - 2));
  context.stroke();
}

function createScope(width, height, label, showCaption) {
  var figure = document.createElement("figure");
  figure.className = "scope";
  var canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.setAttribute("aria-label", label);
  figure.appendChild(canvas);
  if (showCaption) {
    var caption = document.createElement("figcaption");
    caption.textContent = label;
    figure.appendChild(caption);
  }
  return figure;
}

function createCompareImage(src, className, alt) {
  var image = document.createElement("img");
  image.src = src;
  image.alt = alt;
  image.className = className;
  return image;
}

function createCompareLabel(text, className) {
  var label = document.createElement("span");
  label.className = "compare-label " + className;
  label.textContent = text;
  return label;
}

// isPortrait: a square picture with a vectorscope. Otherwise 16:9 with a waveform.
function createCompare(beforeSrc, afterSrc, title, isPortrait) {
  var compare = document.createElement("div");
  compare.className = isPortrait ? "compare compare-portrait" : "compare";

  var frame = document.createElement("div");
  frame.className = "compare-frame";
  var after = createCompareImage(afterSrc, "compare-after", title + ": μετά");
  var before = createCompareImage(beforeSrc, "compare-before", title + ": πριν");

  var slider = document.createElement("input");
  slider.type = "range";
  slider.min = 0;
  slider.max = 100;
  slider.value = 50;
  slider.className = "compare-slider";
  slider.setAttribute("aria-label", "Σύγκριση πριν και μετά");

  var handle = document.createElement("div");
  handle.className = "compare-handle";

  frame.appendChild(after);
  frame.appendChild(before);
  frame.appendChild(createCompareLabel("Πριν", "compare-label-before"));
  frame.appendChild(createCompareLabel("Μετά", "compare-label-after"));
  frame.appendChild(slider);
  frame.appendChild(handle);
  compare.appendChild(frame);

  var sampleWidth = isPortrait ? VECTORSCOPE_SIZE : WAVEFORM_SAMPLE_WIDTH;
  var sampleHeight = isPortrait ? VECTORSCOPE_SIZE : WAVEFORM_SAMPLE_HEIGHT;
  var scope = isPortrait
    ? createScope(VECTORSCOPE_SIZE, VECTORSCOPE_SIZE, "Vectorscope", false)
    : createScope(WAVEFORM_SAMPLE_WIDTH, WAVEFORM_HEIGHT, "Waveform", true);
  compare.appendChild(scope);

  var beforePixels = null;
  var afterPixels = null;

  function update() {
    frame.style.setProperty("--split", slider.value + "%");
    if (beforePixels && afterPixels) {
      var draw = isPortrait ? drawVectorscope : drawWaveform;
      draw(beforePixels, afterPixels, Math.round(slider.value / 100 * sampleWidth), scope.querySelector("canvas"));
    }
  }

  function sampleWhenBothLoaded() {
    if (before.complete && after.complete && before.naturalWidth && after.naturalWidth) {
      try {
        beforePixels = samplePixels(before, sampleWidth, sampleHeight);
        afterPixels = samplePixels(after, sampleWidth, sampleHeight);
        update();
      } catch (error) {
        scope.style.display = "none"; // browsers don't let pages read pictures opened from a disk or another site
      }
    }
  }

  before.addEventListener("load", sampleWhenBothLoaded);
  after.addEventListener("load", sampleWhenBothLoaded);
  slider.addEventListener("input", update);
  update();
  sampleWhenBothLoaded();
  return compare;
}
