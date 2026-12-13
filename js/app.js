(function () {
  "use strict";

  var nav = document.getElementById("feature-nav");
  var main = document.getElementById("feature-root");
  var panels = new Map();
  var currentId = null;

  function resolve(id) {
    var features = Oficina.all();
    for (var i = 0; i < features.length; i++) {
      if (features[i].id === id) return features[i];
    }
    return features[0] || null;
  }

  function updateNav(id) {
    var links = nav.querySelectorAll("a");
    for (var i = 0; i < links.length; i++) {
      if (links[i].dataset.id === id) links[i].setAttribute("aria-current", "page");
      else links[i].removeAttribute("aria-current");
    }
  }

  function ensurePanel(feature) {
    panels.forEach(function (panel, id) {
      panel.hidden = id !== feature.id;
    });
    if (panels.has(feature.id)) return;
    var panel = document.createElement("div");
    panel.className = "feature-panel";
    panel.dataset.feature = feature.id;
    main.appendChild(panel);
    panels.set(feature.id, panel);
    feature.mount(panel);
  }

  function showFromHash() {
    var feature = resolve(location.hash.replace(/^#/, ""));
    if (!feature) {
      main.innerHTML = "<p class=\"feature-lead\">Nenhuma ferramenta registrada.</p>";
      return;
    }
    if (currentId === feature.id && panels.has(feature.id)) {
      updateNav(feature.id);
      return;
    }
    currentId = feature.id;
    if (location.hash !== "#" + feature.id) {
      history.replaceState(null, "", "#" + feature.id);
    }
    updateNav(feature.id);
    ensurePanel(feature);
    document.title = feature.label + " — Dicas de design";
  }

  Oficina.all().forEach(function (feature) {
    var link = document.createElement("a");
    link.className = "nav-btn";
    link.href = "#" + feature.id;
    link.dataset.id = feature.id;
    link.textContent = feature.label;
    nav.appendChild(link);
  });

  window.addEventListener("hashchange", showFromHash);
  showFromHash();
})();
