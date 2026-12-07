/*
 * Contact form. Messages are delivered to the studio's inbox by Formspree.
 * Until FORMSPREE_ID is filled in, sending opens the visitor's email program instead.
 */

// The code of your form on formspree.io, the part after /f/ in its address, e.g. "xyzabcde"
var FORMSPREE_ID = "mgayvakp";

// Built here so that spam bots reading the page don't find the address
var STUDIO_EMAIL = "filiolsefski" + "@" + "gmail.com";

var form = document.getElementById("contact-form");
var errorLine = document.getElementById("form-error");
var note = document.getElementById("form-note");
var button = form.querySelector('button[type="submit"]');
var pageOpened = Date.now();
var SUCCESS_TEXT = "Ευχαριστούμε! Λάβαμε το μήνυμά σας και θα σας απαντήσουμε σύντομα.";

function field(name) {
  return form.elements[name].value.trim();
}

function chosenNeeds() {
  return Array.prototype.slice.call(form.querySelectorAll('input[name="needs"]:checked')).map(function (box) {
    return box.value;
  });
}

function subjectLine() {
  var type = field("type");
  return "Νέο πρότζεκτ" + (type ? ": " + type : "") + " (" + field("name") + ")";
}

// The email with everything the visitor filled in, for when Formspree isn't set up
function buildMailto() {
  var needs = chosenNeeds();
  var lines = [
    "Όνομα: " + field("name"),
    "Email: " + field("email")
  ];
  if (field("phone")) { lines.push("Τηλέφωνο: " + field("phone")); }
  if (field("type")) { lines.push("Είδος έργου: " + field("type")); }
  if (needs.length) { lines.push("Τι χρειάζεται: " + needs.join(", ")); }
  if (field("deadline")) { lines.push("Προθεσμία: " + field("deadline")); }
  lines.push("", field("message"));

  return "mailto:" + STUDIO_EMAIL +
    "?subject=" + encodeURIComponent(subjectLine()) +
    "&body=" + encodeURIComponent(lines.join("\n"));
}

// What arrives in the studio's inbox, with Greek labels
function buildFormData() {
  var data = new FormData();
  data.append("Όνομα", field("name"));
  data.append("email", field("email"));
  if (field("phone")) { data.append("Τηλέφωνο", field("phone")); }
  if (field("type")) { data.append("Είδος έργου", field("type")); }
  if (chosenNeeds().length) { data.append("Τι χρειάζεται", chosenNeeds().join(", ")); }
  if (field("deadline")) { data.append("Προθεσμία", field("deadline")); }
  data.append("Μήνυμα", field("message"));
  data.append("_subject", subjectLine());
  data.append("_gotcha", form.elements._gotcha.value); // stays empty for people, spam bots fill it in
  return data;
}

function showNote(text, isError) {
  note.textContent = text;
  note.classList.toggle("form-error", Boolean(isError));
  note.classList.toggle("form-success", text === SUCCESS_TEXT);
  note.hidden = false;
}

function hideForm() {
  form.reset();
  Array.prototype.slice.call(form.querySelectorAll("input, select, textarea, fieldset, button, .form-row-two")).forEach(function (part) {
    part.hidden = true;
  });
  showNote(SUCCESS_TEXT);
}

// Bots fill in the hidden field or send within seconds of loading the page.
// They get the normal thank-you, but nothing is sent, so they don't use up the monthly messages.
function looksLikeBot() {
  return form.elements._gotcha.value !== "" || Date.now() - pageOpened < 3000;
}

function sendWithFormspree() {
  button.disabled = true;
  button.textContent = "Αποστολή…";
  fetch("https://formspree.io/f/" + FORMSPREE_ID, {
    method: "POST",
    body: buildFormData(),
    headers: { "Accept": "application/json" }
  }).then(function (response) {
    if (!response.ok) {
      throw new Error("Formspree answered " + response.status);
    }
    hideForm();
  }).catch(function () {
    button.disabled = false;
    button.textContent = "Αποστολή";
    showNote("Κάτι πήγε στραβά και το μήνυμα δεν στάλθηκε. Δοκιμάστε ξανά ή γράψτε μας στο " + STUDIO_EMAIL + ".", true);
  });
}

// Names exactly what's missing, and marks those fields, instead of one general message
function findProblem() {
  var missing = [];
  ["name", "email", "message"].forEach(function (name) {
    form.elements[name].classList.remove("is-missing");
  });
  if (!field("name")) { missing.push("name"); }
  if (!field("email")) { missing.push("email"); }
  if (!field("message")) { missing.push("message"); }
  missing.forEach(function (name) {
    form.elements[name].classList.add("is-missing");
  });
  if (missing.length) {
    var names = { name: "όνομα", email: "email", message: "μήνυμα" };
    return "Συμπληρώστε: " + missing.map(function (name) { return names[name]; }).join(", ") + ".";
  }
  // Lenient on purpose: anything with something@something.something passes
  if (!/^\S+@\S+\.\S+$/.test(field("email"))) {
    form.elements.email.classList.add("is-missing");
    return "Το email δεν φαίνεται σωστό. Ελέγξτε το, π.χ. onoma@gmail.com.";
  }
  return null;
}

// Greys out the "Είδος έργου" prompt until a real choice is made
var typeSelect = form.elements.type;
function markEmptySelect() {
  typeSelect.classList.toggle("is-empty", !typeSelect.value);
}
typeSelect.addEventListener("change", markEmptySelect);
markEmptySelect();

form.addEventListener("submit", function (event) {
  event.preventDefault();

  var problem = findProblem();
  if (problem) {
    errorLine.textContent = problem;
    errorLine.hidden = false;
    return;
  }
  errorLine.hidden = true;

  if (looksLikeBot()) {
    hideForm();
    return;
  }

  if (FORMSPREE_ID) {
    sendWithFormspree();
  } else {
    window.location.href = buildMailto();
    showNote("Ανοίγει το πρόγραμμα email σας με το μήνυμα έτοιμο. Αν δεν ανοίξει, γράψτε μας στο " + STUDIO_EMAIL + ".");
  }
});
