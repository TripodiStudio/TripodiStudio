/*
 * Team page: portrait sliders, and each person's portrait, bio and credits
 * fading in one after the other when they reach the screen.
 */
var STEP_DELAY = 0.15; // seconds between one item and the next
var FIRST_PERSON_DELAY = 0.4; // seconds, lets the top bar appear first on page load

var people = Array.prototype.slice.call(document.querySelectorAll(".person"));

people.forEach(function (person) {
  var portrait = person.querySelector(".portrait");
  var compare = createCompare(
    portrait.getAttribute("data-before"),
    portrait.getAttribute("data-after"),
    person.querySelector(".cover-heading").textContent,
    true
  );
  portrait.textContent = "";
  portrait.appendChild(compare);
});

function revealPerson(person, startDelay) {
  var items = Array.prototype.slice.call(person.querySelectorAll(".team-reveal"));
  items.forEach(function (item, index) {
    item.style.transitionDelay = (startDelay + index * STEP_DELAY) + "s";
    item.classList.add("is-visible");
  });
  return startDelay + items.length * STEP_DELAY; // when the next person can start
}

if ("IntersectionObserver" in window) {
  var startDelay = FIRST_PERSON_DELAY;
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        startDelay = revealPerson(entry.target, startDelay);
        observer.unobserve(entry.target);
      }
    });
    startDelay = 0; // people revealed later by scrolling don't need to wait
  }, { rootMargin: "0px 0px -10% 0px" });

  people.forEach(function (person) {
    observer.observe(person);
  });
} else {
  people.forEach(function (person) {
    revealPerson(person, 0);
  });
}
