(function (root) {
  "use strict";

  // Para acrescentar uma ferramenta:
  // 1. Crie js/features/nome.js e chame Oficina.register({ id, label, mount }).
  // 2. Inclua o <script> em index.html antes de js/app.js.
  // 3. Se precisar de estilo, crie css/nome.css e o <link> no index.html.
  var features = [];

  root.Oficina = {
    register: function (feature) {
      if (!feature || !feature.id || typeof feature.mount !== "function") {
        throw new Error("Ferramenta inválida. Informe id, label e mount(root).");
      }
      features.push(feature);
    },
    all: function () {
      return features.slice();
    }
  };
})(window);
