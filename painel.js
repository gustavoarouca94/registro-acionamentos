(function () {
  "use strict";
  var C = window.REGISTRO_CONFIG;
  var KEY = "painel_chave_v1";
  var todos = [];
  var filtrados = [];
  var $ = function (id) { return document.getElementById(id); };
  var tip = $("tip");

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function msg(type, text) {
    $("msg").innerHTML = "";
    if (text) $("msg").appendChild(el("div", { "class": "alert " + type }, text));
  }
  function chave() { return sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || ""; }

  // ---------- dados ----------
  function carregar(k) {
    msg("", "");
    return fetch(C.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "dados", chave: k })
    }).then(function (r) { return r.json(); }).then(function (res) {
      if (!res.ok) throw new Error(res.error || "Erro");
      todos = res.registros.map(function (r) { r._d = new Date(r.dataHora); return r; })
        .sort(function (a, b) { return b._d - a._d; });
      $("sub").textContent = todos.length + " registros no total · atualizado às " +
        new Date(res.atualizadoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      opcoesFiltro();
      render();
    });
  }

  function opcoesFiltro() {
    [["fHospital", "hospital"], ["fCarater", "carater"]].forEach(function (p) {
      var sel = $(p[0]), atual = sel.value;
      var vals = Array.from(new Set(todos.map(function (r) { return r[p[1]]; }))).filter(Boolean).sort();
      sel.length = 1;
      vals.forEach(function (v) { sel.appendChild(el("option", { value: v }, v)); });
      sel.value = vals.indexOf(atual) >= 0 ? atual : "";
    });
  }

  function aplicarFiltros() {
    var dias = +$("fPeriodo").value, h = $("fHospital").value, c = $("fCarater").value;
    var desde = dias ? new Date(Date.now() - dias * 864e5) : null;
    filtrados = todos.filter(function (r) {
      return (!desde || r._d >= desde) && (!h || r.hospital === h) && (!c || r.carater === c);
    });
  }

  function contar(lista, fn) {
    var m = {};
    lista.forEach(function (r) {
      var v = fn(r);
      (Array.isArray(v) ? v : [v]).forEach(function (x) { x = x || "Não informado"; m[x] = (m[x] || 0) + 1; });
    });
    return Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
  }
  function pct(n, d) { return d ? Math.round(100 * n / d) + "%" : "–"; }

  // ---------- gráficos ----------
  function hbar(id, pares, total, max) {
    var box = $(id); box.innerHTML = "";
    if (!pares.length) { box.appendChild(el("p", { "class": "empty" }, "Sem dados no filtro.")); return; }
    if (max && pares.length > max) {
      var resto = pares.slice(max - 1).reduce(function (s, p) { return s + p[1]; }, 0);
      pares = pares.slice(0, max - 1).concat([["Demais", resto]]);
    }
    var top = Math.max.apply(null, pares.map(function (p) { return p[1]; }));
    var g = el("div", { "class": "hbar" });
    pares.forEach(function (p) {
      g.appendChild(el("div", { "class": "lab", title: p[0] }, p[0]));
      var t = el("div", { "class": "track" });
      var b = el("div", { "class": "bar" });
      b.style.width = (100 * p[1] / top * 0.82) + "%";
      t.appendChild(b);
      t.appendChild(el("span", { "class": "num" }, p[1] + (total ? " · " + pct(p[1], total) : "")));
      g.appendChild(t);
    });
    box.appendChild(g);
  }

  function cols(id, pontos, rotuloIni, rotuloFim) {
    var box = $(id); box.innerHTML = "";
    var top = Math.max(1, Math.max.apply(null, pontos.map(function (p) { return p[1]; })));
    var w = el("div", { "class": "cols" });
    pontos.forEach(function (p) {
      var c = el("div", { "class": "c", tabindex: "0", "aria-label": p[0] + ": " + p[1] });
      var i = el("i");
      i.style.height = (100 * p[1] / top) + "%";
      c.appendChild(i);
      c.addEventListener("mousemove", function (ev) { showTip(ev.clientX, ev.clientY, p[0] + ": " + p[1]); });
      c.addEventListener("mouseleave", hideTip);
      c.addEventListener("focus", function () { var r = c.getBoundingClientRect(); showTip(r.left, r.top, p[0] + ": " + p[1]); });
      c.addEventListener("blur", hideTip);
      c.addEventListener("touchstart", function (ev) { var t = ev.touches[0]; showTip(t.clientX, t.clientY - 30, p[0] + ": " + p[1]); }, { passive: true });
      w.appendChild(c);
    });
    box.appendChild(w);
    var ax = el("div", { "class": "axis" });
    ax.appendChild(el("span", {}, rotuloIni));
    ax.appendChild(el("span", {}, "máx. " + top));
    ax.appendChild(el("span", {}, rotuloFim));
    box.appendChild(ax);
  }
  function showTip(x, y, t) {
    tip.textContent = t; tip.style.display = "block";
    var w = tip.offsetWidth;
    tip.style.left = Math.min(window.innerWidth - w - 8, Math.max(8, x - w / 2)) + "px";
    tip.style.top = Math.max(8, y - 40) + "px";
  }
  function hideTip() { tip.style.display = "none"; }
  document.addEventListener("touchend", function () { setTimeout(hideTip, 1200); });

  function fmtDia(d) { return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }); }

  function render() {
    aplicarFiltros();
    var R = filtrados, n = R.length;

    // KPIs
    var urg = R.filter(function (r) { return r.carater !== "Eletiva"; }).length;
    var noite = R.filter(function (r) { return /Noturno|fim de semana/.test(r.turno); }).length;
    var respOri = R.filter(function (r) { return r.orientacaoCirurgiao === "Sim" || r.orientacaoCirurgiao === "Não"; });
    var simOri = respOri.filter(function (r) { return r.orientacaoCirurgiao === "Sim"; }).length;
    var ausencia = R.filter(function (r) { return r.motivos.some(function (m) { return /equipe do hospital|simultâneos/.test(m); }); }).length;
    var k = $("kpis"); k.innerHTML = "";
    [
      [n, "acionamentos no período"],
      [pct(urg, n), "urgência ou emergência"],
      [pct(ausencia, n), "por indisponibilidade da equipe do hospital ou demanda simultânea"],
      [pct(noite, n), "à noite ou no fim de semana"],
      [respOri.length ? simOri + " de " + respOri.length : "–", "cirurgiões relataram orientação de preferência (entre os que responderam)"]
    ].forEach(function (x) {
      var d = el("div", { "class": "kpi" });
      d.appendChild(el("div", { "class": "v" }, String(x[0])));
      d.appendChild(el("div", { "class": "l" }, x[1]));
      k.appendChild(d);
    });

    // Por dia
    var dias = +$("fPeriodo").value || Math.max(7, Math.ceil((Date.now() - (R.length ? R[R.length - 1]._d : Date.now())) / 864e5) + 1);
    dias = Math.min(dias, 180);
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var mapa = {};
    R.forEach(function (r) { var d = new Date(r._d); d.setHours(0, 0, 0, 0); mapa[d.getTime()] = (mapa[d.getTime()] || 0) + 1; });
    var pts = [];
    for (var i = dias - 1; i >= 0; i--) {
      var d = new Date(hoje.getTime() - i * 864e5);
      pts.push([d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }), mapa[d.getTime()] || 0]);
    }
    cols("porDia", pts, fmtDia(new Date(hoje.getTime() - (dias - 1) * 864e5)), "hoje");

    // Por hora
    var horas = [];
    for (var h = 0; h < 24; h++) horas.push([h + "h", 0]);
    R.forEach(function (r) { horas[r._d.getHours()][1]++; });
    cols("porHora", horas, "0h", "23h");

    hbar("porHospital", contar(R, function (r) { return r.hospital; }), n);
    hbar("porMotivo", contar(R, function (r) { return r.motivos; }), n);
    hbar("porSetor", contar(R, function (r) { return r.setor; }), n);
    hbar("porEspecialidade", contar(R, function (r) { return r.especialidade; }), n, 8);
    hbar("porQuem", contar(R, function (r) { return r.quemAcionou; }), n);
    hbar("porOrientacao", contar(R, function (r) { return r.orientacaoCirurgiao; }), n);
    hbar("porAtendimento", contar(R, function (r) { return r.atendimento; }), n);
    hbar("porConvenio", contar(R, function (r) { return r.convenio; }), n, 8);

    tabela(R);
  }

  var COLS = [
    ["protocolo", "Protocolo"], ["dataHora", "Data/hora"], ["hospital", "Hospital"], ["carater", "Caráter"],
    ["setor", "Setor"], ["especialidade", "Especialidade"], ["quemAcionou", "Quem acionou"], ["motivos", "Motivos"],
    ["motivoDetalhe", "Detalhe"], ["orientacaoCirurgiao", "Orientação"], ["atendimento", "Atendimento"],
    ["convenio", "Convênio"], ["registrante", "Registrante"], ["observacoes", "Observações"]
  ];
  function cel(r, k) {
    var v = r[k];
    if (k === "dataHora") return r._d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
    return Array.isArray(v) ? v.join("; ") : (v == null ? "" : String(v));
  }
  function tabela(R) {
    var t = $("tabela"); t.innerHTML = "";
    var tr = el("tr");
    COLS.forEach(function (c) { tr.appendChild(el("th", {}, c[1])); });
    var th = el("thead"); th.appendChild(tr); t.appendChild(th);
    var tb = el("tbody");
    R.slice(0, 300).forEach(function (r) {
      var row = el("tr");
      COLS.forEach(function (c) { row.appendChild(el("td", {}, cel(r, c[0]))); });
      tb.appendChild(row);
    });
    t.appendChild(tb);
  }

  function csv() {
    var linhas = [COLS.map(function (c) { return c[1]; })].concat(filtrados.map(function (r) {
      return COLS.map(function (c) { return cel(r, c[0]); });
    }));
    var txt = linhas.map(function (l) {
      return l.map(function (v) {
        v = String(v);
        if (/^[=+\-@]/.test(v)) v = "'" + v;
        return '"' + v.replace(/"/g, '""') + '"';
      }).join(";");
    }).join("\r\n");
    var blob = new Blob(["﻿" + txt], { type: "text/csv;charset=utf-8" });
    var a = el("a", { href: URL.createObjectURL(blob), download: "acionamentos.csv" });
    document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------- eventos ----------
  function entrar(k, lembrar) {
    $("entrar").disabled = true;
    carregar(k).then(function () {
      sessionStorage.setItem(KEY, k);
      if (lembrar) localStorage.setItem(KEY, k);
      $("login").classList.add("hidden");
      $("painel").classList.remove("hidden");
    }).catch(function (e) {
      sessionStorage.removeItem(KEY); localStorage.removeItem(KEY);
      $("login").classList.remove("hidden");
      msg("err", e.message === "Chave inválida" ? "Chave inválida." : "Não foi possível carregar: " + e.message);
    }).then(function () { $("entrar").disabled = false; });
  }
  $("loginForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    entrar($("chave").value.trim(), $("lembrar").checked);
  });
  ["fPeriodo", "fHospital", "fCarater"].forEach(function (id) { $(id).addEventListener("change", render); });
  $("csv").addEventListener("click", csv);
  $("atualizar").addEventListener("click", function () { carregar(chave()).catch(function (e) { msg("err", e.message); }); });
  $("sair").addEventListener("click", function () {
    sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); location.reload();
  });

  if (chave()) entrar(chave(), !!localStorage.getItem(KEY));
})();
