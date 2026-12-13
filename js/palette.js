(function (root) {
  "use strict";

  if (!root.ColorMath) throw new Error("Carregue js/color.js antes de js/palette.js");

  var C = root.ColorMath;
  var VIEW = 320;
  var ROLES = [
    { id: "principal", label: "Principal" },
    { id: "destaque", label: "Destaque" },
    { id: "claro", label: "Claro" },
    { id: "escuro", label: "Escuro" }
  ];
  var WHEEL = { cx: 160, cy: 160, inner: 104, outer: 152 };
  var TRI = {
    color: { x: 160, y: 36 },
    white: { x: 36, y: 268 },
    black: { x: 284, y: 268 }
  };
  var DEFAULT_PRINCIPAL = { h: 104, s: 0.86, v: 0.78 };
  var SCHEME_ICONS = {
    mono: '<circle cx="8" cy="3.2" r="1.35"/><circle cx="8" cy="8" r="1.35"/><circle cx="8" cy="12.8" r="1.35"/>',
    analogas: '<circle cx="3" cy="11.2" r="1.35"/><circle cx="8" cy="4.2" r="1.35"/><circle cx="13" cy="11.2" r="1.35"/>',
    complementar: '<circle cx="8" cy="3" r="1.45"/><circle cx="8" cy="13" r="1.45"/>',
    dividida: '<circle cx="8" cy="3" r="1.35"/><circle cx="3.4" cy="12.6" r="1.35"/><circle cx="12.6" cy="12.6" r="1.35"/>',
    triangulo: '<circle cx="8" cy="2.8" r="1.3"/><circle cx="3" cy="12.8" r="1.3"/><circle cx="13" cy="12.8" r="1.3"/><path d="M8 4.4 4.2 11.6h7.6Z" fill="none" stroke="currentColor" stroke-width="1"/>',
    retangulo: '<circle cx="3.2" cy="4.2" r="1.25"/><circle cx="12.8" cy="4.2" r="1.25"/><circle cx="3.2" cy="11.8" r="1.25"/><circle cx="12.8" cy="11.8" r="1.25"/>',
    quadrado: '<circle cx="4.6" cy="4.6" r="1.25"/><circle cx="11.4" cy="4.6" r="1.25"/><circle cx="4.6" cy="11.4" r="1.25"/><circle cx="11.4" cy="11.4" r="1.25"/>',
    sugestao: '<path d="M8 1.6 9.1 6.2 13.8 8 9.1 9.8 8 14.4 6.9 9.8 2.2 8 6.9 6.2Z"/>'
  };
  var SCHEME_RULES = {
    sugestao: [
      "Destaque — tira 137,5° do matiz e deixa o brilho em 95%. A saturação permanece.",
      "Claro — tira 61,8% da saturação (fica com 38,2%) e deixa o brilho em 81%. O matiz permanece.",
      "Escuro — multiplica o brilho por 0,382. Matiz e saturação permanecem."
    ],
    mono: [
      "Só a versão clara e a escura da mesma matiz.",
      "Clara fica com 38,2% da saturação e brilho em 81%. Escura multiplica o brilho por 0,382."
    ],
    analogas: [
      "Duas matizes vizinhas: 30° a menos e 30° a mais que a principal.",
      "Cada uma, inclusive a principal, aparece com a cor, a clara e a escura — nove botões."
    ],
    complementar: [
      "A oposta fica a 180° da principal.",
      "A principal e a oposta aparecem com a cor, a clara e a escura."
    ],
    dividida: [
      "No lugar das vizinhas da principal, entram as vizinhas da cor oposta: 150° e 210°.",
      "A oposta em si fica de fora. Cada matiz aparece com a cor, a clara e a escura."
    ],
    triangulo: [
      "As outras duas pontas do triângulo ficam a 120° e a 240°.",
      "Cada ponta aparece com a cor, a clara e a escura."
    ],
    retangulo: [
      "Quatro matizes em retângulo: a principal, 60°, 180° e 240°.",
      "Cada uma aparece com a cor, a clara e a escura — doze botões."
    ],
    quadrado: [
      "Quatro matizes em quadrado: a principal, 90°, 180° e 270°.",
      "Cada uma aparece com a cor, a clara e a escura — doze botões."
    ]
  };

  function createFullPalette(container, options) {
    var opts = options || {};
    var title = opts.title || "Paleta";
    var selected = "principal";
    var mode = "sugestao";
    var auto = opts.auto !== false;
    var colors = C.derive(opts.principal || DEFAULT_PRINCIPAL);
    var onChange = function () {};
    var onLeaveExternal = function () {};
    var external = null;
    var pointerSV = null;
    var paintQueued = false;
    var cachedHue = null;
    var scratch = { r: 0, g: 0, b: 0 };
    var copyTimers = new Map();

    var rootEl = document.createElement("section");
    rootEl.className = "palette" + (opts.variant === "linked" ? " palette-linked" : "");
    if (opts.id) rootEl.id = opts.id;
    rootEl.innerHTML =
      '<header class="palette-head">' +
      '<div><h2></h2><p class="lede"></p></div>' +
      '<button type="button" class="switch" role="switch">' +
      '<span class="switch-track" aria-hidden="true"><span class="switch-knob"></span></span>' +
      '<span class="switch-copy"><span class="switch-label">Alteração automática</span><span class="switch-state"></span></span>' +
      "</button></header>" +
      '<div class="schemes" role="radiogroup" aria-label="Padrão da paleta"></div>' +
      '<div class="picker-row">' +
      '<div class="picker-col">' +
      '<div class="stage">' +
      '<canvas class="wheel" width="320" height="320" tabindex="0" aria-label="Círculo de matiz"></canvas>' +
      '<div class="wheel-readout" aria-hidden="true"><strong data-hue></strong><span data-sub></span></div>' +
      "</div>" +
      '<p class="wheel-caption" data-caption></p>' +
      "</div>" +
      '<div class="picker-col">' +
      '<div class="stage">' +
      '<canvas class="triangle" width="320" height="320" tabindex="0" aria-label="Triângulo de saturação e brilho"></canvas>' +
      '<span class="tri-tag tri-tag-cor">cor</span>' +
      '<span class="tri-tag tri-tag-branco">branco</span>' +
      '<span class="tri-tag tri-tag-preto">preto</span>' +
      "</div>" +
      '<p class="tri-meta"><span data-sat></span><span data-bri></span></p>' +
      "</div>" +
      '<form class="fields" autocomplete="off">' +
      '<p class="fields-title">Cor em edição: <strong data-role-name></strong></p>' +
      '<label class="field hex-field"><span>HEX ou RGB</span><span class="hex-line">' +
      '<input data-field="hex" spellcheck="false" autocapitalize="off" maxlength="32" placeholder="#AABBCC ou rgb(0, 0, 0)">' +
      '<button type="button" class="copy-hex" aria-label="Copiar HEX">' +
      '<svg class="icon-copy" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 15V5a2 2 0 0 1 2-2h10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' +
      '<svg class="icon-check" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5 9.2 17 19 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      "</button></span></label>" +
      '<div class="trio">' +
      '<label class="field"><span>R</span><input data-field="r" inputmode="numeric" maxlength="3"></label>' +
      '<label class="field"><span>G</span><input data-field="g" inputmode="numeric" maxlength="3"></label>' +
      '<label class="field"><span>B</span><input data-field="b" inputmode="numeric" maxlength="3"></label>' +
      "</div>" +
      '<div class="trio">' +
      '<label class="field"><span>Matiz</span><input data-field="h" inputmode="decimal" maxlength="6"></label>' +
      '<label class="field"><span>Saturação</span><input data-field="s" inputmode="decimal" maxlength="6"></label>' +
      '<label class="field"><span>Brilho</span><input data-field="v" inputmode="decimal" maxlength="6"></label>' +
      "</div></form></div>" +
      '<div class="roles" role="radiogroup" aria-label="Cor em edição"></div>' +
      '<div data-linked-host></div>' +
      '<div class="strip-wrap">' +
      '<div class="swatch-strip" data-strip></div>' +
      '<div class="swatch-strip" data-strip-linked hidden></div>' +
      '<p class="copy-toast" data-toast hidden aria-live="polite"></p>' +
      "</div>" +
      '<p class="hint" data-hint></p>' +
      '<ul class="rules" data-rules></ul>' +
      '<p class="sr-only" aria-live="polite" data-status></p>';

    container.appendChild(rootEl);
    rootEl.querySelector("h2").textContent = title;
    rootEl.querySelector(".lede").textContent = opts.lede || "";

    var switchBtn = rootEl.querySelector(".switch");
    var switchState = rootEl.querySelector(".switch-state");
    var wheelCanvas = rootEl.querySelector(".wheel");
    var triCanvas = rootEl.querySelector(".triangle");
    var hueNode = rootEl.querySelector("[data-hue]");
    var subNode = rootEl.querySelector("[data-sub]");
    var captionNode = rootEl.querySelector("[data-caption]");
    var satNode = rootEl.querySelector("[data-sat]");
    var briNode = rootEl.querySelector("[data-bri]");
    var roleNameNode = rootEl.querySelector("[data-role-name]");
    var hintNode = rootEl.querySelector("[data-hint]");
    var statusNode = rootEl.querySelector("[data-status]");
    var rolesEl = rootEl.querySelector(".roles");
    var stripEl = rootEl.querySelector("[data-strip]");
    var linkedStripEl = rootEl.querySelector("[data-strip-linked]");
    var toastEl = rootEl.querySelector("[data-toast]");
    var companionColors = function () { return null; };
    var schemesEl = rootEl.querySelector(".schemes");
    var rulesEl = rootEl.querySelector("[data-rules]");
    var linkedHost = rootEl.querySelector("[data-linked-host]");
    var copyHexBtn = rootEl.querySelector(".copy-hex");
    var fields = {
      hex: rootEl.querySelector('[data-field="hex"]'),
      r: rootEl.querySelector('[data-field="r"]'),
      g: rootEl.querySelector('[data-field="g"]'),
      b: rootEl.querySelector('[data-field="b"]'),
      h: rootEl.querySelector('[data-field="h"]'),
      s: rootEl.querySelector('[data-field="s"]'),
      v: rootEl.querySelector('[data-field="v"]')
    };
    var roleButtons = {};
    var schemeButtons = {};

    C.schemeList().forEach(function (scheme) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "scheme-btn";
      button.dataset.scheme = scheme.id;
      button.setAttribute("role", "radio");
      button.innerHTML =
        '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor">' +
        (SCHEME_ICONS[scheme.id] || "") +
        "</svg><span></span>";
      button.querySelector("span").textContent = scheme.label;
      schemesEl.appendChild(button);
      schemeButtons[scheme.id] = button;
    });

    schemesEl.addEventListener("click", function (event) {
      var button = event.target.closest("[data-scheme]");
      if (!button) return;
      setMode(button.dataset.scheme);
    });

    schemesEl.addEventListener("keydown", function (event) {
      var list = C.schemeList();
      var index = list.findIndex(function (scheme) { return scheme.id === mode; });
      var next = index;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % list.length;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + list.length) % list.length;
      else return;
      event.preventDefault();
      setMode(list[next].id);
      schemeButtons[list[next].id].focus();
    });

    rebuildRoles();
    writeRules();

    var wheel = fitCanvas(wheelCanvas);
    var tri = fitCanvas(triCanvas);
    var triCache = makeBuffer();

    switchBtn.addEventListener("click", function () {
      auto = !auto;
      if (auto) colors = buildColors(colors.principal);
      pointerSV = null;
      render();
      emit();
    });

    rolesEl.addEventListener("click", function (event) {
      var button = event.target.closest("[data-role]");
      if (!button) return;
      selectRole(button.dataset.role);
    });

    rootEl.querySelector(".strip-wrap").addEventListener("click", function (event) {
      var swatch = event.target.closest(".swatch");
      if (!swatch || !swatch.dataset.hex) return;
      copyHexNow(swatch.dataset.hex);
    });

    rolesEl.addEventListener("keydown", function (event) {
      var list = currentSwatches();
      var index = list.findIndex(function (role) { return role.id === selected; });
      if (index < 0) index = 0;
      var next = index;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % list.length;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + list.length) % list.length;
      else return;
      event.preventDefault();
      selectRole(list[next].id);
      roleButtons[list[next].id].focus();
    });

    copyHexBtn.addEventListener("click", function () {
      copyText(C.hsvToHex(activeColor()), copyHexBtn);
    });

    fields.hex.addEventListener("input", function () {
      var parsed = C.parseColorInput(fields.hex.value, activeColor().h, false);
      fields.hex.classList.toggle("is-invalid", !parsed && finishedAttempt(fields.hex.value));
      if (parsed) commit(selected, parsed);
    });
    fields.hex.addEventListener("blur", function () {
      var parsed = C.parseColorInput(fields.hex.value, activeColor().h, true);
      fields.hex.classList.remove("is-invalid");
      if (parsed) commit(selected, parsed);
      render();
    });
    ["r", "g", "b"].forEach(function (key) {
      fields[key].addEventListener("input", commitRgb);
      fields[key].addEventListener("blur", function () {
        commitRgb();
        render();
      });
      fields[key].addEventListener("keydown", blurOnEnter);
    });
    ["h", "s", "v"].forEach(function (key) {
      fields[key].addEventListener("input", commitHsv);
      fields[key].addEventListener("blur", function () {
        commitHsv();
        render();
      });
      fields[key].addEventListener("keydown", blurOnEnter);
    });
    fields.hex.addEventListener("keydown", blurOnEnter);
    rootEl.querySelector(".fields").addEventListener("submit", function (event) {
      event.preventDefault();
    });

    bindWheel();
    bindTriangle();
    render();

    function activeColors() {
      return external ? external.colors : colors;
    }

    function activeRole() {
      return external ? external.role : selected;
    }

    function activeAuto() {
      return external ? !!external.auto : auto;
    }

    function activeColor() {
      return activeColors()[activeRole()];
    }

    function selectRole(id) {
      if (!colors[id]) return;
      if (external) {
        external = null;
        onLeaveExternal();
      }
      selected = id;
      pointerSV = null;
      render();
    }

    function commit(role, hsv) {
      if (external) {
        external.onEdit(hsv);
        return;
      }
      applyEdit(role, hsv);
      scheduleRender();
      emit();
    }

    function applyEdit(role, hsv) {
      var next = C.normalize(hsv);
      if (!auto || role === "principal") {
        colors[role] = next;
        if (auto && role === "principal") colors = buildColors(colors.principal);
        return;
      }
      if (mode === "sugestao") {
        colors = C.derive(C.invert(role, next, colors.principal));
        return;
      }
      var swatch = C.schemeSwatch(mode, role);
      if (!swatch) {
        colors[role] = next;
        return;
      }
      colors = buildColors(C.invertScheme(swatch, next, colors.principal));
    }

    function emit() {
      onChange(cloneColors());
    }

    function setPrincipal(hsv) {
      var principal = C.normalize(hsv);
      if (auto) colors = buildColors(principal);
      else colors.principal = principal;
      scheduleRender();
    }

    function setColor(role, hsv) {
      applyEdit(role, hsv);
      scheduleRender();
    }

    function currentSwatches() {
      if (mode === "sugestao") return ROLES;
      return C.schemeSwatches(mode);
    }

    function swatchOf(id) {
      if (mode === "sugestao") return null;
      return C.schemeSwatch(mode, id);
    }

    function nameOf(id) {
      if (external || mode === "sugestao") {
        for (var i = 0; i < ROLES.length; i++) {
          if (ROLES[i].id === id) return ROLES[i].label;
        }
      }
      var swatch = swatchOf(id);
      return swatch ? swatch.label : id;
    }

    function buildColors(principal) {
      var source = C.normalize(principal);
      if (mode === "sugestao") return C.derive(source);
      var next = {};
      C.schemeSwatches(mode).forEach(function (swatch) {
        next[swatch.id] = C.schemeColor(source, swatch);
      });
      return next;
    }

    function setMode(next) {
      if (next === mode) return;
      var known = C.schemeList().some(function (scheme) { return scheme.id === next; });
      if (!known) return;
      var principal = colors.principal;
      mode = next;
      if (external) {
        external = null;
        onLeaveExternal();
      }
      selected = "principal";
      pointerSV = null;
      colors = buildColors(principal);
      linkedHost.hidden = mode !== "sugestao";
      rebuildRoles();
      writeRules();
      render();
      emit();
    }

    function rebuildRoles() {
      var list = currentSwatches();
      var stacked = mode !== "sugestao" && mode !== "mono";
      var cols = stacked ? list.length / 3 : list.length;
      rolesEl.innerHTML = "";
      roleButtons = {};
      rolesEl.style.setProperty("--cols", String(cols));
      rolesEl.classList.toggle("is-stacked", stacked);
      list.forEach(function (role) {
        var button = document.createElement("button");
        button.type = "button";
        button.className = "role-btn";
        button.dataset.role = role.id;
        button.setAttribute("role", "radio");
        button.textContent = role.label;
        rolesEl.appendChild(button);
        roleButtons[role.id] = button;
      });
    }

    function writeRules() {
      var lines = SCHEME_RULES[mode] || [];
      rulesEl.innerHTML = "";
      lines.forEach(function (line) {
        var item = document.createElement("li");
        item.textContent = line;
        rulesEl.appendChild(item);
      });
    }

    function paintSchemes() {
      C.schemeList().forEach(function (scheme) {
        var button = schemeButtons[scheme.id];
        var on = scheme.id === mode;
        button.classList.toggle("is-selected", on);
        button.setAttribute("aria-checked", on ? "true" : "false");
      });
    }

    function commitRgb() {
      var r = parseByte(fields.r.value);
      var g = parseByte(fields.g.value);
      var b = parseByte(fields.b.value);
      if (r == null || g == null || b == null) return;
      commit(activeRole(), C.rgbToHsv(r, g, b, activeColor().h));
    }

    function commitHsv() {
      var h = parseLocaleNumber(fields.h.value);
      var s = parseLocaleNumber(fields.s.value);
      var v = parseLocaleNumber(fields.v.value);
      if (h == null || s == null || v == null) return;
      commit(activeRole(), { h: h, s: s / 100, v: v / 100 });
    }

    function scheduleRender() {
      if (paintQueued) return;
      paintQueued = true;
      requestAnimationFrame(function () {
        paintQueued = false;
        render();
      });
    }

    function render() {
      var current = activeColor();
      var viewingRole = activeRole();
      rootEl.classList.toggle("is-manual", !auto);
      switchBtn.setAttribute("aria-checked", auto ? "true" : "false");
      switchState.textContent = auto ? "Ligada" : "Desligada";
      paintSchemes();
      hueNode.textContent = C.formatHue(current.h);
      subNode.textContent = centerSub();
      captionNode.textContent = caption();
      satNode.textContent = "S " + C.formatPercent(current.s);
      briNode.textContent = "B " + C.formatPercent(current.v);
      roleNameNode.textContent = external
        ? "Paleta do destaque · " + nameOf(viewingRole)
        : nameOf(selected);
      hintNode.textContent = hint();
      wheelCanvas.setAttribute("aria-valuenow", String(Math.round(current.h)));
      wheelCanvas.setAttribute("aria-valuetext", "Matiz " + C.formatHue(current.h));
      triCanvas.setAttribute(
        "aria-valuetext",
        "Saturação " + C.formatPercent(current.s) + ", brilho " + C.formatPercent(current.v)
      );

      paintRoleButtons(roleButtons, colors, external ? null : selected);
      paintStrip();

      setField(fields.hex, C.hsvToHex(current));
      var rgbNow = C.hsvToRgb(current.h, current.s, current.v);
      setField(fields.r, String(rgbNow.r));
      setField(fields.g, String(rgbNow.g));
      setField(fields.b, String(rgbNow.b));
      setField(fields.h, C.formatPlain(current.h, 1));
      setField(fields.s, C.formatPlain(current.s * 100, 1));
      setField(fields.v, C.formatPlain(current.v * 100, 1));

      paintWheel();
      paintTriangle();
    }

    function centerSub() {
      var role = activeRole();
      if (!activeAuto()) return nameOf(role).toLowerCase();
      if (external || mode === "sugestao") {
        if (role === "destaque") return "−137,5°";
        if (role === "claro") return "brilho 81%";
        if (role === "escuro") return "× 0,382";
        return "principal";
      }
      var swatch = swatchOf(role);
      if (!swatch || swatch.tone === "base" && swatch.offset === 0) return "principal";
      if (swatch.tone === "claro") return "brilho 81%";
      if (swatch.tone === "escuro") return "× 0,382";
      return swatch.offset > 0 ? "+" + swatch.offset + "°" : "−" + Math.abs(swatch.offset) + "°";
    }

    function caption() {
      var principal = activeColors().principal;
      var role = activeRole();
      if (!activeAuto()) return "Sem vínculo";
      if (external || mode === "sugestao") {
        if (role === "destaque") return C.formatHue(principal.h) + " − 137,5°";
        if (role === "claro") return "S " + C.formatPercent(principal.s) + " − 61,8%";
        if (role === "escuro") return "B " + C.formatPercent(principal.v) + " × 0,382";
        return "Matiz da cor em edição";
      }
      var swatch = swatchOf(role);
      if (!swatch || swatch.tone === "base" && swatch.offset === 0) return "Matiz da cor em edição";
      if (swatch.tone === "claro") return "S " + C.formatPercent(principal.s) + " − 61,8%";
      if (swatch.tone === "escuro") return "B " + C.formatPercent(principal.v) + " × 0,382";
      var sign = swatch.offset > 0 ? " + " : " − ";
      return C.formatHue(principal.h) + sign + Math.abs(swatch.offset) + "°";
    }

    function hint() {
      var palette = activeColors();
      var principal = palette.principal;
      var role = activeRole();
      if (!activeAuto()) return "Alteração automática desligada. Mexer nesta cor não muda as outras.";
      if (!external && mode !== "sugestao") return harmonyHint(role);
      if (role === "principal") return "Esta cor recalcula destaque, claro e escuro.";
      if (role === "destaque") {
        return (
          "Matiz volta +137,5° e a saturação é a mesma da principal. O brilho fica em 95%; se você sair dessa linha, o brilho vai para a principal (" +
          C.formatPercent(principal.v) +
          ") e o escuro acompanha (" +
          C.formatPercent(palette.escuro.v) +
          ")."
        );
      }
      if (role === "claro") {
        return (
          "O matiz é o da principal. A saturação chega no máximo a 38,2%. O brilho fica em 81%; se você sair dessa linha, o valor vai para a principal (" +
          C.formatPercent(principal.v) +
          ")."
        );
      }
      return (
        "Matiz e saturação são os da principal. O brilho é 38,2% do brilho principal (" +
        C.formatPercent(principal.v) +
        "), então aqui o teto é 38,2%."
      );
    }

    function paintWheel() {
      var ctx = wheel.ctx;
      ctx.clearRect(0, 0, VIEW, VIEW);
      var mid = (WHEEL.inner + WHEEL.outer) / 2;
      ctx.lineWidth = WHEEL.outer - WHEEL.inner;
      ctx.lineCap = "butt";
      for (var i = 0; i < 360; i++) {
        ctx.strokeStyle = C.hsvToCss(i, 1, 1);
        ctx.beginPath();
        ctx.arc(WHEEL.cx, WHEEL.cy, mid, hueToAngle(i) - 0.004, hueToAngle(i + 1) + 0.004);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(WHEEL.cx, WHEEL.cy, WHEEL.outer - 1, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(0,0,0,.35)";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(WHEEL.cx, WHEEL.cy, WHEEL.inner + 1, 0, Math.PI * 2);
      ctx.stroke();

      var shown = activeColors();
      var roleId = activeRole();
      var markers = hueMarkers(shown);
      if (activeAuto() && (external || mode === "sugestao") && shown.destaque) {
        drawArcDots(ctx, shown.principal.h, shown.destaque.h);
      }

      markers.forEach(function (marker) {
        if (marker.id === roleId) return;
        if (!shown[roleId] || hueDistance(marker.h, shown[roleId].h) < 1) return;
        var ghost = huePoint(marker.h, mid);
        ctx.beginPath();
        ctx.arc(ghost.x, ghost.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      });

      var active = huePoint(shown[roleId].h, mid);
      drawHandle(ctx, active.x, active.y, C.hsvToCss(shown[roleId].h, 1, 1));
    }

    function paintTriangle() {
      var hue = activeColor().h;
      if (cachedHue == null || hueDistance(cachedHue, hue) > 0.08) {
        renderTriangleCache(hue);
        cachedHue = hue;
      }
      var ctx = tri.ctx;
      ctx.clearRect(0, 0, VIEW, VIEW);
      ctx.drawImage(triCache.canvas, 0, 0, VIEW, VIEW);
      ctx.beginPath();
      ctx.moveTo(TRI.color.x, TRI.color.y);
      ctx.lineTo(TRI.white.x, TRI.white.y);
      ctx.lineTo(TRI.black.x, TRI.black.y);
      ctx.closePath();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(255,255,255,.4)";
      ctx.stroke();

      var guide = guideValue();
      if (guide != null) {
        var from = pointFromSv(0, guide);
        var to = pointFromSv(1, guide);
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = "rgba(8,10,9,.8)";
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.9)";
        ctx.stroke();
        ctx.setLineDash([]);
      }

      var current = activeColor();
      var marker = pointFromSv(current.s, current.v);
      if (pointerSV) {
        var ghost = pointFromSv(pointerSV.s, pointerSV.v);
        if (Math.hypot(ghost.x - marker.x, ghost.y - marker.y) > 8) {
          ctx.beginPath();
          ctx.arc(ghost.x, ghost.y, 8, 0, Math.PI * 2);
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = "#ffffff";
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      drawHandle(ctx, marker.x, marker.y, C.hsvToCss(current.h, current.s, current.v));
    }

    function guideValue() {
      var role = activeRole();
      if (!activeAuto()) return null;
      if (role === "destaque") return C.DESTAQUE_V;
      if (role === "claro") return C.CLARO_V;
      if (role === "escuro") return C.ESCURO_V;
      return null;
    }

    function renderTriangleCache(hue) {
      var canvas = triCache.canvas;
      var width = canvas.width;
      var height = canvas.height;
      var scale = triCache.dpr;
      var image = triCache.ctx.createImageData(width, height);
      var data = image.data;
      var ax = TRI.color.x;
      var ay = TRI.color.y;
      var bx = TRI.white.x;
      var by = TRI.white.y;
      var cx = TRI.black.x;
      var cy = TRI.black.y;
      var den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      for (var y = 0; y < height; y++) {
        var py = y / scale;
        for (var x = 0; x < width; x++) {
          var px = x / scale;
          var wA = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den;
          var wB = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den;
          var wC = 1 - wA - wB;
          var edge = wA < wB ? (wA < wC ? wA : wC) : wB < wC ? wB : wC;
          var i = (y * width + x) * 4;
          if (edge < -0.012) {
            data[i + 3] = 0;
            continue;
          }
          var a = wA < 0 ? 0 : wA;
          var b = wB < 0 ? 0 : wB;
          var c = wC < 0 ? 0 : wC;
          var sum = a + b + c || 1;
          a /= sum;
          b /= sum;
          var val = a + b;
          var sat = val > 1e-6 ? a / val : 0;
          C.hsvToRgbInto(hue, sat, val, scratch);
          data[i] = scratch.r;
          data[i + 1] = scratch.g;
          data[i + 2] = scratch.b;
          data[i + 3] = edge >= 0 ? 255 : Math.max(0, Math.round(255 * (1 + edge / 0.012)));
        }
      }
      triCache.ctx.putImageData(image, 0, 0);
    }

    function bindWheel() {
      var dragging = false;
      wheelCanvas.addEventListener("pointerdown", function (event) {
        var point = localPoint(event, wheelCanvas);
        if (hitHue(point) == null) return;
        dragging = true;
        capturePointer(wheelCanvas, event);
        wheelCanvas.focus({ preventScroll: true });
        applyHue(point);
      });
      wheelCanvas.addEventListener("pointermove", function (event) {
        if (!dragging) return;
        applyHue(localPoint(event, wheelCanvas));
      });
      function end() { dragging = false; }
      wheelCanvas.addEventListener("pointerup", end);
      wheelCanvas.addEventListener("pointercancel", end);
      wheelCanvas.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        var step = event.shiftKey ? 10 : 1;
        var dir = event.key === "ArrowRight" ? 1 : -1;
        var current = activeColor();
        commit(activeRole(), { h: current.h + dir * step, s: current.s, v: current.v });
      });
    }

    function applyHue(point) {
      var hue = pointToHue(point.x, point.y);
      var current = activeColor();
      commit(activeRole(), { h: hue, s: current.s, v: current.v });
    }

    function bindTriangle() {
      var dragging = false;
      triCanvas.addEventListener("pointerdown", function (event) {
        var point = localPoint(event, triCanvas);
        if (!insideTriangle(point.x, point.y)) return;
        dragging = true;
        capturePointer(triCanvas, event);
        triCanvas.focus({ preventScroll: true });
        applySv(point);
      });
      triCanvas.addEventListener("pointermove", function (event) {
        if (!dragging) return;
        applySv(localPoint(event, triCanvas));
      });
      function end() {
        dragging = false;
        pointerSV = null;
        scheduleRender();
      }
      triCanvas.addEventListener("pointerup", end);
      triCanvas.addEventListener("pointercancel", end);
      triCanvas.addEventListener("keydown", function (event) {
        var keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
        if (keys.indexOf(event.key) === -1) return;
        event.preventDefault();
        var step = event.shiftKey ? 0.05 : 0.01;
        var current = activeColor();
        var s = current.s;
        var v = current.v;
        if (event.key === "ArrowLeft") s -= step;
        if (event.key === "ArrowRight") s += step;
        if (event.key === "ArrowUp") v += step;
        if (event.key === "ArrowDown") v -= step;
        commit(activeRole(), { h: current.h, s: s, v: v });
      });
    }

    function applySv(point) {
      var sv = svFromPoint(point.x, point.y);
      pointerSV = sv;
      var current = activeColor();
      var sat = sv.v < 0.02 ? current.s : sv.s;
      commit(activeRole(), { h: current.h, s: sat, v: sv.v });
    }

    var toastTimer = 0;

    function showToast(message) {
      toastEl.textContent = message;
      toastEl.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toastEl.hidden = true;
      }, 1600);
    }

    function copyHexNow(text) {
      writeClipboard(text).then(function (ok) {
        if (!ok) {
          statusNode.textContent = "Não foi possível copiar.";
          showToast("Não foi possível copiar");
          return;
        }
        statusNode.textContent = "Cor copiada.";
        showToast("Copiado " + text);
      });
    }

    function fillStrip(container, list, palette, stacked) {
      container.classList.toggle("is-rows", stacked);
      if (container.childElementCount !== list.length) {
        container.innerHTML = "";
        list.forEach(function () {
          var button = document.createElement("button");
          button.type = "button";
          button.className = "swatch";
          var hex = document.createElement("span");
          hex.className = "swatch-hex";
          button.appendChild(hex);
          container.appendChild(button);
        });
      }
      var buttons = container.children;
      list.forEach(function (swatch, index) {
        var color = palette[swatch.id];
        var button = buttons[index];
        if (!color || !button) return;
        var hex = C.hsvToHex(color);
        button.dataset.hex = hex;
        button.style.background = C.hsvToCss(color.h, color.s, color.v);
        button.style.color = inkOn(color);
        button.querySelector(".swatch-hex").textContent = hex;
        button.setAttribute("aria-label", swatch.label + ", " + hex);
      });
    }

    function paintStrip() {
      var suggestion = mode === "sugestao";
      fillStrip(stripEl, currentSwatches(), colors, !suggestion);
      var extra = suggestion ? companionColors() : null;
      linkedStripEl.hidden = !extra;
      if (extra) fillStrip(linkedStripEl, ROLES, extra, false);
    }

    function copyText(text, button) {
      writeClipboard(text).then(function (ok) {
        if (!ok) {
          statusNode.textContent = "Não foi possível copiar.";
          return;
        }
        statusNode.textContent = "HEX copiado.";
        button.classList.add("is-copied");
        clearTimeout(copyTimers.get(button));
        copyTimers.set(
          button,
          setTimeout(function () {
            button.classList.remove("is-copied");
          }, 1200)
        );
      });
    }

    function hueMarkers(shown) {
      if (external || mode === "sugestao") {
        var marks = [{ id: "principal", h: shown.principal.h }];
        if (shown.destaque) marks.push({ id: "destaque", h: shown.destaque.h });
        return marks;
      }
      return C.schemeSwatches(mode).filter(function (swatch) {
        return swatch.tone === "base" && shown[swatch.id];
      }).map(function (swatch) {
        return { id: swatch.id, h: shown[swatch.id].h };
      });
    }

    function harmonyHint(role) {
      var swatch = swatchOf(role);
      if (!swatch || swatch.id === "principal") return "Esta cor recalcula as outras deste padrão.";
      if (swatch.tone === "base") {
        var sign = swatch.offset > 0 ? "+" : "−";
        return "Esta matiz fica a " + sign + Math.abs(swatch.offset) + "° da principal. Saturação e brilho são os da principal.";
      }
      if (swatch.tone === "claro") {
        return "Clara desta matiz: a saturação fica em 38,2% e o brilho em 81%. Se sair dessa linha de brilho, o valor vai para a principal.";
      }
      return "Escura desta matiz: o brilho é 38,2% do brilho da principal.";
    }

    function cloneColors() {
      var copy = {};
      Object.keys(colors).forEach(function (key) {
        copy[key] = copyHsv(colors[key]);
      });
      return copy;
    }

    return {
      getColors: cloneColors,
      getMode: function () { return mode; },
      setPrincipal: setPrincipal,
      setColor: setColor,
      linkedHost: function () {
        return linkedHost;
      },
      setCompanion: function (fn) {
        companionColors = typeof fn === "function" ? fn : function () { return null; };
        render();
      },
      showExternal: function (next) {
        external = next;
        pointerSV = null;
        scheduleRender();
      },
      setOnLeaveExternal: function (fn) {
        onLeaveExternal = typeof fn === "function" ? fn : function () {};
      },
      setOnChange: function (fn) {
        onChange = typeof fn === "function" ? fn : function () {};
      }
    };
  }

  function copyHsv(hsv) {
    return { h: hsv.h, s: hsv.s, v: hsv.v };
  }

  function labelOf(id) {
    for (var i = 0; i < ROLES.length; i++) {
      if (ROLES[i].id === id) return ROLES[i].label;
    }
    return id;
  }

  function channelLinear(value) {
    var x = value / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  }

  function luminance(rgb) {
    return 0.2126 * channelLinear(rgb.r) + 0.7152 * channelLinear(rgb.g) + 0.0722 * channelLinear(rgb.b);
  }

  function contrast(a, b) {
    var la = luminance(a);
    var lb = luminance(b);
    var light = Math.max(la, lb);
    var dark = Math.min(la, lb);
    return (light + 0.05) / (dark + 0.05);
  }

  function inkOn(hsv) {
    var light = luminance(C.hsvToRgb(hsv.h, hsv.s, hsv.v));
    return light > 0.45 ? "#000000" : "#ffffff";
  }

  function labelColor(hsv) {
    var bg = { r: 0, g: 0, b: 0 };
    var value = hsv.v;
    var guard = 0;
    while (contrast(C.hsvToRgb(hsv.h, hsv.s, value), bg) < 3 && value < 0.7 && guard < 10) {
      value += 0.06;
      guard += 1;
    }
    return C.hsvToCss(hsv.h, hsv.s, value);
  }

  function setField(input, value) {
    if (document.activeElement === input) return;
    if (input.value !== value) input.value = value;
  }

  function blurOnEnter(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    }
  }

  function parseLocaleNumber(value) {
    var raw = String(value == null ? "" : value).trim();
    if (!raw || /[.,]$/.test(raw)) return null;
    var n = Number(raw.replace(",", "."));
    return isFinite(n) ? n : null;
  }

  function parseByte(value) {
    var raw = String(value == null ? "" : value).trim();
    if (!/^\d{1,3}$/.test(raw)) return null;
    var n = Number(raw);
    if (n > 255) return null;
    return n;
  }

  function finishedAttempt(value) {
    var raw = String(value || "").trim();
    if (!raw) return false;
    if (/^#?[0-9a-f]{1,5}$/i.test(raw)) return false;
    if (/^rgba?\([^)]*$/i.test(raw)) return false;
    return C.parseColorInput(raw, 0, true) == null;
  }

  function hueToAngle(hue) {
    return ((hue - 90) * Math.PI) / 180;
  }

  function pointToHue(x, y) {
    var deg = (Math.atan2(y - WHEEL.cy, x - WHEEL.cx) * 180) / Math.PI;
    return (deg + 90 + 360) % 360;
  }

  function huePoint(hue, radius) {
    var angle = hueToAngle(hue);
    return {
      x: WHEEL.cx + Math.cos(angle) * radius,
      y: WHEEL.cy + Math.sin(angle) * radius
    };
  }

  function hueDistance(a, b) {
    var d = Math.abs(C.mod360(a) - C.mod360(b));
    return Math.min(d, 360 - d);
  }

  function hitHue(point) {
    var dist = Math.hypot(point.x - WHEEL.cx, point.y - WHEEL.cy);
    if (dist < WHEEL.inner - 4 || dist > WHEEL.outer + 12) return null;
    return pointToHue(point.x, point.y);
  }

  function barycentric(px, py) {
    var ax = TRI.color.x;
    var ay = TRI.color.y;
    var bx = TRI.white.x;
    var by = TRI.white.y;
    var cx = TRI.black.x;
    var cy = TRI.black.y;
    var den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    var wA = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den;
    var wB = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den;
    return { a: wA, b: wB, c: 1 - wA - wB };
  }

  function insideTriangle(x, y) {
    var w = barycentric(x, y);
    return w.a >= -0.02 && w.b >= -0.02 && w.c >= -0.02;
  }

  function svFromPoint(x, y) {
    var w = barycentric(x, y);
    var a = Math.max(0, w.a);
    var b = Math.max(0, w.b);
    var c = Math.max(0, w.c);
    var sum = a + b + c || 1;
    a /= sum;
    b /= sum;
    var v = a + b;
    var s = v > 1e-6 ? a / v : 0;
    return { s: s, v: v };
  }

  function pointFromSv(s, v) {
    var sat = C.clamp01(s);
    var val = C.clamp01(v);
    var a = sat * val;
    var b = (1 - sat) * val;
    var c = 1 - val;
    return {
      x: a * TRI.color.x + b * TRI.white.x + c * TRI.black.x,
      y: a * TRI.color.y + b * TRI.white.y + c * TRI.black.y
    };
  }

function drawHandle(ctx, x, y, fill) {
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,.72)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function capturePointer(canvas, event) {
  try {
    canvas.setPointerCapture(event.pointerId);
  } catch (error) {
    /* o arrasto segue pelos eventos do próprio canvas */
  }
}

  function drawArcDots(ctx, fromHue, toHue) {
    var delta = C.mod360(toHue - fromHue);
    if (delta > 180) delta -= 360;
    if (Math.abs(delta) < 2) return;
    var steps = Math.max(8, Math.round(Math.abs(delta) / 8));
    var radius = WHEEL.inner - 16;
    ctx.fillStyle = "rgba(255,255,255,.85)";
    for (var i = 0; i <= steps; i++) {
      var point = huePoint(fromHue + (delta * i) / steps, radius);
      ctx.beginPath();
      ctx.arc(point.x, point.y, i === 0 || i === steps ? 2.3 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function localPoint(event, canvas) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW,
      y: ((event.clientY - rect.top) / rect.height) * VIEW
    };
  }

  function fitCanvas(canvas) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(VIEW * dpr);
    canvas.height = Math.round(VIEW * dpr);
    var ctx = canvas.getContext("2d", { alpha: true });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { canvas: canvas, ctx: ctx, dpr: dpr };
  }

  function makeBuffer() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var canvas = document.createElement("canvas");
    canvas.width = Math.round(VIEW * dpr);
    canvas.height = Math.round(VIEW * dpr);
    return { canvas: canvas, ctx: canvas.getContext("2d", { alpha: true }), dpr: dpr };
  }

  function writeClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return writeClipboardFallback(text); }
      );
    }
    return Promise.resolve(writeClipboardFallback(text));
  }

function writeClipboardFallback(text) {
  try {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "0";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    var ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch (error) {
    return false;
  }
}

  function paintRoleButtons(roleButtons, paletteColors, selectedId) {
    Object.keys(roleButtons).forEach(function (id) {
      var color = paletteColors[id];
      if (!color) return;
      var paint = C.hsvToCss(color.h, color.s, color.v);
      var button = roleButtons[id];
      var on = id === selectedId;
      button.classList.toggle("is-selected", on);
      button.setAttribute("aria-checked", on ? "true" : "false");
      button.dataset.hex = C.hsvToHex(color);
      button.style.background = on ? paint : "";
      button.style.color = on ? inkOn(color) : labelColor(color);
      button.style.borderColor = on ? paint : "";
    });
  }

  function createEmbeddedPalette(container, options) {
    var opts = options || {};
    var title = opts.title || "Paleta do destaque";
    var selected = null;
    var auto = opts.auto !== false;
    var colors = C.derive(opts.principal || DEFAULT_PRINCIPAL);
    var onChange = function () {};
    var onSelect = function () {};
    var onRefresh = function () {};

    var rootEl = document.createElement("div");
    rootEl.className = "linked-block";
    if (opts.id) rootEl.id = opts.id;
    rootEl.innerHTML =
      '<div class="linked-head">' +
      "<h3 class=\"linked-title\"></h3>" +
      '<button type="button" class="switch switch-mini" role="switch">' +
      '<span class="switch-track" aria-hidden="true"><span class="switch-knob"></span></span>' +
      '<span class="switch-copy"><span class="switch-label">Automática</span><span class="switch-state"></span></span>' +
      "</button></div>" +
      '<div class="roles" role="radiogroup" aria-label="Paleta do destaque"></div>';
    container.appendChild(rootEl);
    rootEl.querySelector(".linked-title").textContent = title;

    var switchBtn = rootEl.querySelector(".switch");
    var switchState = rootEl.querySelector(".switch-state");
    var rolesEl = rootEl.querySelector(".roles");
    var roleButtons = {};

    ROLES.forEach(function (role) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "role-btn";
      button.dataset.role = role.id;
      button.setAttribute("role", "radio");
      button.textContent = role.label;
      rolesEl.appendChild(button);
      roleButtons[role.id] = button;
    });

    switchBtn.addEventListener("click", function () {
      auto = !auto;
      if (auto) colors = C.derive(colors.principal);
      renderButtons();
      emit();
      notify();
    });

    rolesEl.addEventListener("click", function (event) {
      var button = event.target.closest("[data-role]");
      if (!button) return;
      choose(button.dataset.role);
    });

    rolesEl.addEventListener("keydown", function (event) {
      var index = ROLES.findIndex(function (role) { return role.id === selected; });
      if (index < 0) index = 0;
      var next = index;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % ROLES.length;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + ROLES.length) % ROLES.length;
      else return;
      event.preventDefault();
      choose(ROLES[next].id);
      roleButtons[ROLES[next].id].focus();
    });

    renderButtons();

    function choose(id) {
      if (!colors[id]) return;
      selected = id;
      renderButtons();
      onSelect();
    }

    function renderButtons() {
      switchBtn.setAttribute("aria-checked", auto ? "true" : "false");
      switchState.textContent = auto ? "Ligada" : "Desligada";
      paintRoleButtons(roleButtons, colors, selected);
    }

    function emit() {
      onChange(cloneColors());
    }

    function notify() {
      if (selected) onRefresh();
    }

    function applyEdit(role, hsv) {
      var next = C.normalize(hsv);
      if (!auto || role === "principal") {
        colors[role] = next;
        if (auto && role === "principal") colors = C.derive(colors.principal);
        return;
      }
      colors = C.derive(C.invert(role, next, colors.principal));
    }

    function cloneColors() {
      return {
        principal: { h: colors.principal.h, s: colors.principal.s, v: colors.principal.v },
        destaque: { h: colors.destaque.h, s: colors.destaque.s, v: colors.destaque.v },
        claro: { h: colors.claro.h, s: colors.claro.s, v: colors.claro.v },
        escuro: { h: colors.escuro.h, s: colors.escuro.s, v: colors.escuro.v }
      };
    }

    return {
      getColors: cloneColors,
      getSelected: function () { return selected; },
      isAuto: function () { return auto; },
      clearSelection: function () {
        selected = null;
        renderButtons();
      },
      edit: function (role, hsv) {
        if (!colors[role]) return;
        selected = role;
        applyEdit(role, hsv);
        renderButtons();
        emit();
        notify();
      },
      setPrincipal: function (hsv) {
        var principal = C.normalize(hsv);
        if (auto) colors = C.derive(principal);
        else colors = {
          principal: principal,
          destaque: colors.destaque,
          claro: colors.claro,
          escuro: colors.escuro
        };
        renderButtons();
        notify();
      },
      setColor: function (role, hsv) {
        applyEdit(role, hsv);
        renderButtons();
        notify();
      },
      setOnChange: function (fn) {
        onChange = typeof fn === "function" ? fn : function () {};
      },
      setOnSelect: function (fn) {
        onSelect = typeof fn === "function" ? fn : function () {};
      },
      setOnRefresh: function (fn) {
        onRefresh = typeof fn === "function" ? fn : function () {};
      }
    };
  }

  function createPaletteEditor(container, options) {
    if (options && options.variant === "embedded") return createEmbeddedPalette(container, options);
    return createFullPalette(container, options);
  }

  root.createPaletteEditor = createPaletteEditor;
})(window);
