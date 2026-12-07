/*
 * Random background photo, chosen again on every page load.
 * To add a photo: put it in images/backgrounds/ and add one line to this list.
 * To remove a photo: delete its line.
 */
var backgrounds = [
  "images/backgrounds/amaranti.webp",
  "images/backgrounds/enomena.webp",
  "images/backgrounds/planites.webp",
  "images/backgrounds/dune.webp",
  "images/backgrounds/defile.webp",
  "images/backgrounds/mila.webp",
  "images/backgrounds/yama-2.webp",
  "images/backgrounds/yama-3.webp",
  "images/backgrounds/nameday.webp"
];

function chooseBackground() {
  var last = null;
  try {
    last = sessionStorage.getItem("lastBackground");
  } catch (error) {}

  // Avoid showing the same photo twice in a row
  var choices = backgrounds.filter(function (background) {
    return background !== last;
  });
  if (choices.length === 0) {
    choices = backgrounds;
  }
  var chosen = choices[Math.floor(Math.random() * choices.length)];

  try {
    sessionStorage.setItem("lastBackground", chosen);
  } catch (error) {}
  return chosen;
}

// Starts the grade animation only once the photo has arrived
function showBackgroundWhenLoaded(background) {
  var photo = new Image();
  photo.onload = photo.onerror = function () {
    document.documentElement.classList.add("background-ready");
  };
  photo.src = background;
}

document.documentElement.classList.add("js");

var pageBackground = chooseBackground();
document.documentElement.style.setProperty("--page-background", "url(\"" + pageBackground + "\")");
showBackgroundWhenLoaded(pageBackground);
