(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ColorMath = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Destaque: matiz − 137,5° e brilho em 95%. Saturação igual à principal.
  // Claro: saturação × 0,382 (menos 61,8%) e brilho em 81%. Matiz igual.
  // Escuro: brilho × 0,382. Matiz e saturação iguais.
  var HUE_SHIFT = 137.5;
  var SAT_FACTOR = 0.382;
  var DESTAQUE_V = 0.95;
  var CLARO_V = 0.81;
  var ESCURO_V = 0.382;
  var LOCK_EPS = 0.015;

  function clamp01(value) {
    var n = Number(value);
    if (!isFinite(n)) return 0;
    if (n < 0) return 0;
    if (n > 1) return 1;
    return n;
  }

  function mod360(value) {
    var n = Number(value);
    if (!isFinite(n)) return 0;
    return ((n % 360) + 360) % 360;
  }

  function normalize(hsv) {
    return {
      h: mod360(hsv && hsv.h),
      s: clamp01(hsv && hsv.s),
      v: clamp01(hsv && hsv.v)
    };
  }

  function hsvToRgbInto(h, s, v, out) {
    var hue = mod360(h);
    var sat = clamp01(s);
    var val = clamp01(v);
    var c = val * sat;
    var hp = hue / 60;
    var x = c * (1 - Math.abs((hp % 2) - 1));
    var r = 0;
    var g = 0;
    var b = 0;
    if (hp < 1) {
      r = c;
      g = x;
    } else if (hp < 2) {
      r = x;
      g = c;
    } else if (hp < 3) {
      g = c;
      b = x;
    } else if (hp < 4) {
      g = x;
      b = c;
    } else if (hp < 5) {
      r = x;
      b = c;
    } else {
      r = c;
      b = x;
    }
    var m = val - c;
    out.r = Math.round((r + m) * 255);
    out.g = Math.round((g + m) * 255);
    out.b = Math.round((b + m) * 255);
    return out;
  }

  function hsvToRgb(h, s, v) {
    return hsvToRgbInto(h, s, v, { r: 0, g: 0, b: 0 });
  }

  function clampByte(value) {
    var n = Math.round(Number(value) || 0);
    if (n < 0) return 0;
    if (n > 255) return 255;
    return n;
  }

  function rgbToHsv(r, g, b, fallbackHue) {
    var rn = clampByte(r) / 255;
    var gn = clampByte(g) / 255;
    var bn = clampByte(b) / 255;
    var max = Math.max(rn, gn, bn);
    var min = Math.min(rn, gn, bn);
    var d = max - min;
    var v = max;
    var s = max === 0 ? 0 : d / max;
    var h = mod360(fallbackHue || 0);
    if (d !== 0) {
      if (max === rn) h = ((gn - bn) / d) % 6;
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    return { h: mod360(h), s: s, v: v };
  }

  function rgbToHex(r, g, b) {
    return (
      "#" +
      [clampByte(r), clampByte(g), clampByte(b)]
        .map(function (n) {
          return n.toString(16).padStart(2, "0");
        })
        .join("")
        .toUpperCase()
    );
  }

  function hsvToHex(hsv) {
    var color = normalize(hsv);
    var rgb = hsvToRgb(color.h, color.s, color.v);
    return rgbToHex(rgb.r, rgb.g, rgb.b);
  }

  function hsvToCss(h, s, v) {
    var rgb = hsvToRgb(h, s, v);
    return "rgb(" + rgb.r + ", " + rgb.g + ", " + rgb.b + ")";
  }

  function parseHex(input) {
    if (input == null) return null;
    var text = String(input).trim();
    if (text.charAt(0) === "#") text = text.slice(1);
    if (!/^[0-9a-f]{3}$/i.test(text) && !/^[0-9a-f]{6}$/i.test(text)) return null;
    if (text.length === 3) {
      text = text.charAt(0) + text.charAt(0) + text.charAt(1) + text.charAt(1) + text.charAt(2) + text.charAt(2);
    }
    return {
      r: parseInt(text.slice(0, 2), 16),
      g: parseInt(text.slice(2, 4), 16),
      b: parseInt(text.slice(4, 6), 16)
    };
  }

  function parseRgbText(input) {
    if (input == null) return null;
    var text = String(input).trim();
    var match =
      text.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i) ||
      text.match(/^(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})$/);
    if (!match) return null;
    var r = Number(match[1]);
    var g = Number(match[2]);
    var b = Number(match[3]);
    if (r > 255 || g > 255 || b > 255) return null;
    return { r: r, g: g, b: b };
  }

  function parseColorInput(input, fallbackHue, allowShort) {
    var raw = input == null ? "" : String(input).trim();
    if (!raw) return null;
    var body = raw.charAt(0) === "#" ? raw.slice(1) : raw;
    if (/^[0-9a-f]{3}$/i.test(body) && !allowShort) return null;
    var hex = parseHex(raw);
    if (hex) return rgbToHsv(hex.r, hex.g, hex.b, fallbackHue);
    var rgb = parseRgbText(raw);
    if (rgb) return rgbToHsv(rgb.r, rgb.g, rgb.b, fallbackHue);
    return null;
  }

  function derive(principal) {
    var p = normalize(principal);
    return {
      principal: p,
      destaque: normalize({ h: p.h - HUE_SHIFT, s: p.s, v: DESTAQUE_V }),
      claro: normalize({ h: p.h, s: p.s * SAT_FACTOR, v: CLARO_V }),
      escuro: normalize({ h: p.h, s: p.s, v: p.v * ESCURO_V })
    };
  }

  // Canais com brilho fixo só alteram o brilho principal quando o valor
  // sai da trava. Assim um arrasto na horizontal não derruba o brilho.
  function invert(role, edited, principal) {
    var e = normalize(edited);
    var p = normalize(principal);
    if (role === "principal") return e;
    if (role === "destaque") {
      return normalize({
        h: e.h + HUE_SHIFT,
        s: e.s,
        v: Math.abs(e.v - DESTAQUE_V) > LOCK_EPS ? e.v : p.v
      });
    }
    if (role === "claro") {
      return normalize({
        h: e.h,
        s: e.s / SAT_FACTOR,
        v: Math.abs(e.v - CLARO_V) > LOCK_EPS ? e.v : p.v
      });
    }
    if (role === "escuro") {
      return normalize({
        h: e.h,
        s: e.s,
        v: e.v / ESCURO_V
      });
    }
    return e;
  }

  function formatPlain(value, maxDigits) {
    var factor = Math.pow(10, maxDigits);
    var n = Math.round(value * factor) / factor;
    if (Object.is(n, -0)) n = 0;
    if (Number.isInteger(n)) return String(n);
    return n
      .toFixed(maxDigits)
      .replace(/0+$/, "")
      .replace(/\.$/, "")
      .replace(".", ",");
  }

  function formatHue(h) {
    return formatPlain(mod360(h), 1) + "°";
  }

  function formatPercent(unit) {
    return formatPlain(clamp01(unit) * 100, 1) + "%";
  }

  var SCHEMES = [
    { id: "mono", label: "Monocromático", offsets: [0] },
    { id: "analogas", label: "Análogas", offsets: [-30, 0, 30] },
    { id: "complementar", label: "Complementar", offsets: [0, 180], names: { 180: "Oposta" } },
    { id: "dividida", label: "Compl. dividida", offsets: [0, 150, 210], names: { 150: "Oposta −30°", 210: "Oposta +30°" } },
    { id: "triangulo", label: "Triângulo", offsets: [0, 120, 240] },
    { id: "retangulo", label: "Retângulo", offsets: [0, 60, 180, 240] },
    { id: "quadrado", label: "Quadrado", offsets: [0, 90, 180, 270] },
    { id: "sugestao", label: "Sugestão" }
  ];

  function schemeList() {
    return SCHEMES;
  }

  function schemeSwatchId(offset, tone) {
    if (offset === 0 && tone === "base") return "principal";
    if (offset === 0 && tone === "claro") return "claro";
    if (offset === 0 && tone === "escuro") return "escuro";
    return "o" + offset + "-" + tone;
  }

  function schemeLabel(offset, tone, names) {
    if (offset === 0) {
      if (tone === "base") return "Principal";
      if (tone === "claro") return "Clara";
      return "Escura";
    }
    var name = names && names[offset];
    if (!name) name = (offset > 0 ? "+" : "−") + Math.abs(offset) + "°";
    if (tone === "base") return name;
    if (tone === "claro") return name + " clara";
    return name + " escura";
  }

  function schemeSwatches(mode) {
    var scheme = null;
    for (var i = 0; i < SCHEMES.length; i++) {
      if (SCHEMES[i].id === mode) scheme = SCHEMES[i];
    }
    if (!scheme || !scheme.offsets) return [];
    if (scheme.swatches) return scheme.swatches;
    var tones = ["base", "claro", "escuro"];
    var list = [];
    scheme.offsets.forEach(function (offset) {
      tones.forEach(function (tone) {
        list.push({
          id: schemeSwatchId(offset, tone),
          label: schemeLabel(offset, tone, scheme.names),
          offset: offset,
          tone: tone
        });
      });
    });
    scheme.swatches = list;
    return list;
  }

  function schemeSwatch(mode, id) {
    var list = schemeSwatches(mode);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function schemeColor(principal, swatch) {
    var p = normalize(principal);
    var h = mod360(p.h + swatch.offset);
    if (swatch.tone === "claro") return normalize({ h: h, s: p.s * SAT_FACTOR, v: CLARO_V });
    if (swatch.tone === "escuro") return normalize({ h: h, s: p.s, v: p.v * ESCURO_V });
    return normalize({ h: h, s: p.s, v: p.v });
  }

  function invertScheme(swatch, edited, principal) {
    var e = normalize(edited);
    var p = normalize(principal);
    var h = mod360(e.h - swatch.offset);
    if (swatch.tone === "base") return normalize({ h: h, s: e.s, v: e.v });
    if (swatch.tone === "claro") {
      return normalize({
        h: h,
        s: e.s / SAT_FACTOR,
        v: Math.abs(e.v - CLARO_V) > LOCK_EPS ? e.v : p.v
      });
    }
    return normalize({ h: h, s: e.s, v: e.v / ESCURO_V });
  }

  function sameColor(a, b) {
    if (!a || !b) return false;
    var dh = Math.abs(mod360(a.h) - mod360(b.h));
    dh = Math.min(dh, 360 - dh);
    return dh < 0.05 && Math.abs(a.s - b.s) < 0.0008 && Math.abs(a.v - b.v) < 0.0008;
  }

  return {
    HUE_SHIFT: HUE_SHIFT,
    SAT_FACTOR: SAT_FACTOR,
    DESTAQUE_V: DESTAQUE_V,
    CLARO_V: CLARO_V,
    ESCURO_V: ESCURO_V,
    LOCK_EPS: LOCK_EPS,
    clamp01: clamp01,
    mod360: mod360,
    normalize: normalize,
    hsvToRgb: hsvToRgb,
    hsvToRgbInto: hsvToRgbInto,
    rgbToHsv: rgbToHsv,
    rgbToHex: rgbToHex,
    hsvToHex: hsvToHex,
    hsvToCss: hsvToCss,
    parseHex: parseHex,
    parseColorInput: parseColorInput,
    derive: derive,
    invert: invert,
    schemeList: schemeList,
    schemeSwatches: schemeSwatches,
    schemeSwatch: schemeSwatch,
    schemeColor: schemeColor,
    invertScheme: invertScheme,
    formatPlain: formatPlain,
    formatHue: formatHue,
    formatPercent: formatPercent,
    sameColor: sameColor
  };
});
