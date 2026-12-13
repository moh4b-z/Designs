(function () {
  "use strict";

  var INICIAL = { h: 104, s: 0.86, v: 0.78 };

  Oficina.register({
    id: "paleta",
    label: "Paleta",
    mount: function (panel) {
      panel.innerHTML =
        '<p class="feature-lead">Escolha o padrão da cor principal. Sugestão gera destaque, claro e escuro; os outros padrões espalham matizes no círculo, com a versão clara e a escura.</p>' +
        '<div data-slot="base"></div>';

      var base = createPaletteEditor(panel.querySelector('[data-slot="base"]'), {
        id: "paleta-principal",
        title: "Paleta",
        lede: "Informe a cor em HEX, RGB ou direto no círculo e no triângulo.",
        principal: INICIAL
      });

      var linked = createPaletteEditor(base.linkedHost(), {
        id: "paleta-do-destaque",
        title: "Paleta do destaque",
        variant: "embedded",
        principal: base.getColors().destaque
      });

      function pushView() {
        var role = linked.getSelected();
        if (!role) return;
        base.showExternal({
          role: role,
          colors: linked.getColors(),
          auto: linked.isAuto(),
          onEdit: function (hsv) {
            linked.edit(role, hsv);
          }
        });
      }

      linked.setOnSelect(pushView);
      linked.setOnRefresh(pushView);
      base.setCompanion(function () {
        return linked.getColors();
      });
      base.setOnLeaveExternal(function () {
        linked.clearSelection();
      });

      var lock = false;
      base.setOnChange(function (colors) {
        if (lock) return;
        if (base.getMode() !== "sugestao" || !colors.destaque) return;
        lock = true;
        linked.setPrincipal(colors.destaque);
        lock = false;
      });
      linked.setOnChange(function (colors) {
        if (lock) return;
        lock = true;
        base.setColor("destaque", colors.principal);
        linked.setPrincipal(base.getColors().destaque);
        lock = false;
      });
    }
  });
})();
