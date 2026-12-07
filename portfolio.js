/*
 * Project popup and thumbnail animation.
 * The projects themselves are written in portfolio.html, so search engines can read them.
 */

function createElement(tag, className, text) {
  var element = document.createElement(tag);
  element.className = className;
  if (text) {
    element.textContent = text;
  }
  return element;
}

function createThumb(src, alt) {
  var thumb = createElement("div", "project-thumb");
  if (src) {
    var image = document.createElement("img");
    image.src = src;
    image.alt = alt;
    image.loading = "lazy";
    thumb.appendChild(image);
  }
  return thumb;
}

function createVideo(vimeo, title) {
  var thumb = createElement("div", "project-thumb");
  var iframe = document.createElement("iframe");
  iframe.src = "https://player.vimeo.com/video/" + vimeo + "?badge=0&autopause=0";
  iframe.title = title;
  iframe.allow = "autoplay; fullscreen; picture-in-picture";
  iframe.allowFullscreen = true;
  thumb.appendChild(iframe);
  return thumb;
}

function fillDetails(card) {
  var title = card.querySelector(".project-title").textContent;
  var image = card.querySelector(".project-thumb img");
  var vimeo = card.getAttribute("data-vimeo");
  var poster = card.getAttribute("data-poster");
  var stills = card.getAttribute("data-stills");

  details.textContent = "";
  if (vimeo) {
    details.appendChild(createVideo(vimeo, title));
  } else if (poster) {
    // The large still, at its own shape, so wide and Super 8 frames aren't cropped
    var posterImage = createElement("img", "project-poster");
    posterImage.src = poster;
    posterImage.alt = title;
    details.appendChild(posterImage);
  } else {
    details.appendChild(createThumb(image && image.getAttribute("src"), title));
  }
  details.appendChild(createElement("h2", "cover-heading project-details-title", title));

  var facts = card.querySelector(".project-facts");
  if (facts) {
    var factsCopy = facts.cloneNode(true);
    factsCopy.removeAttribute("hidden");
    details.appendChild(factsCopy);
  }

  var laurels = card.querySelector(".project-laurels");
  if (laurels) {
    var laurelsCopy = laurels.cloneNode(true);
    laurelsCopy.removeAttribute("hidden");
    details.appendChild(laurelsCopy);
  }

  var before = card.getAttribute("data-before");
  var after = card.getAttribute("data-after");
  if (before && after) {
    details.appendChild(createCompare(before, after, title));
  }

  if (stills) {
    var stillsGrid = createElement("div", "project-stills");
    stills.split(",").forEach(function (still) {
      stillsGrid.appendChild(createThumb(still.trim(), title));
    });
    details.appendChild(stillsGrid);
  }
}

function findCardFromLink() {
  var name = window.location.hash.slice(1);
  return cards.filter(function (card) {
    return card.getAttribute("data-project") === name;
  })[0];
}

// The link decides what is on screen, so the back button and shared links just work
function showProjectFromLink() {
  var card = findCardFromLink();
  if (card) {
    fillDetails(card);
    popup.scrollTop = 0;
    if (!popup.open) {
      popup.showModal();
      document.documentElement.classList.add("popup-open");
    }
  } else {
    closePopup();
  }
}

// Moves to the project before or after the open one, wrapping around at the ends.
// It replaces the link instead of adding to the history, so Back and the X still return to the grid.
function stepProject(direction) {
  var index = cards.indexOf(findCardFromLink());
  if (index === -1) {
    return;
  }
  var next = cards[(index + direction + cards.length) % cards.length];
  window.history.replaceState(null, "", "#" + next.getAttribute("data-project"));
  showProjectFromLink();
}

// Plays the fade-out first, then actually closes
function closePopup() {
  if (!popup.open || popup.classList.contains("closing")) {
    return;
  }
  if (reduceMotion) {
    popup.close();
    return;
  }
  popup.classList.add("closing");
  setTimeout(function () {
    popup.close();
  }, 200);
}

// Fades in the thumbnails one row at a time, and only when a row reaches the screen
function revealProjectsByRow() {
  if (!("IntersectionObserver" in window)) {
    cards.forEach(function (card) {
      card.classList.add("is-visible");
    });
    return;
  }
  var firstRowDelay = 0.3; // seconds, lets the title appear first on page load
  var nextRowDelay = 0.12; // seconds between one row and the next

  var observer = new IntersectionObserver(function (entries) {
    var rows = [];
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        var top = entry.target.offsetTop;
        if (rows.indexOf(top) === -1) {
          rows.push(top);
        }
        entry.target.style.transitionDelay = (firstRowDelay + rows.indexOf(top) * nextRowDelay) + "s";
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
    firstRowDelay = 0; // rows revealed later by scrolling don't need to wait
  }, { threshold: 0.1 });

  cards.forEach(function (card) {
    observer.observe(card);
  });
}

var cards = Array.prototype.slice.call(document.querySelectorAll(".project"));
var popup = document.getElementById("project-popup");
var details = document.getElementById("project-details");
var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var openedFromGrid = false;

revealProjectsByRow();

window.addEventListener("hashchange", function () {
  openedFromGrid = true;
  showProjectFromLink();
});

document.getElementById("project-close").addEventListener("click", closePopup);
document.getElementById("project-previous").addEventListener("click", function () { stepProject(-1); });
document.getElementById("project-next").addEventListener("click", function () { stepProject(1); });

// Left and right arrow keys, except while moving a before/after slider
document.addEventListener("keydown", function (event) {
  var onSlider = event.target.classList && event.target.classList.contains("compare-slider");
  if (!popup.open || onSlider) {
    return;
  }
  if (event.key === "ArrowLeft") {
    stepProject(-1);
  } else if (event.key === "ArrowRight") {
    stepProject(1);
  }
});

// Swiping sideways on a phone, except on a before/after slider
var swipeStart = null;
popup.addEventListener("touchstart", function (event) {
  var touch = event.touches[0];
  swipeStart = event.target.classList.contains("compare-slider") ? null : { x: touch.clientX, y: touch.clientY };
}, { passive: true });
popup.addEventListener("touchend", function (event) {
  if (!swipeStart) {
    return;
  }
  var touch = event.changedTouches[0];
  var dx = touch.clientX - swipeStart.x;
  var dy = touch.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    stepProject(dx < 0 ? 1 : -1);
  }
});

// A click on the empty area around the details closes the popup
popup.addEventListener("click", function (event) {
  if (event.target === popup) {
    closePopup();
  }
});

// The Esc key would close at once, so play the fade-out instead
popup.addEventListener("cancel", function (event) {
  event.preventDefault();
  closePopup();
});

// Runs on every way of closing
popup.addEventListener("close", function () {
  popup.classList.remove("closing");
  details.textContent = ""; // also stops the video
  document.documentElement.classList.remove("popup-open");
  if (findCardFromLink()) {
    if (openedFromGrid) {
      window.history.back();
    } else {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }
  openedFromGrid = false;
});

showProjectFromLink();
