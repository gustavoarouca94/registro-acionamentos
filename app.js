(function () {
  "use strict";
  var C = window.REGISTRO_CONFIG;
  var QUEUE_KEY = "registro_fila_v1";
  var LAST_KEY = "registro_ultimos_v1";
  var form = document.getElementById("form");
  var msg = document.getElementById("msg");

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }

  // ---------- Montagem das opções ----------
  document.querySelectorAll(".chips[data-group]").forEach(function (box) {
    var group = box.dataset.group, type = box.dataset.type;
    (C[box.dataset.list || group] || []).forEach(function (opt, i) {
      var id = group + "_" + i;
      var lab = el("label", { "class": "chip", "for": id });
      var inp = el("input", { type: type, id: id, name: group, value: opt });
      lab.appendChild(inp);
      lab.appendChild(el("span", {}, opt));
      box.appendChild(lab);
    });
  });
  function fillSelect(sel, list, placeholder) {
    sel.appendChild(el("option", { value: "" }, placeholder));
    list.forEach(function (o) { sel.appendChild(el("option", { value: o }, o)); });
  }
  fillSelect(document.getElementById("especialidade"), C.especialidades, "Selecione…");
  fillSelect(document.getElementById("convenio"), C.convenios, "Não informar");

  // Campo "Outro" aparece só quando necessário
  function isOther(v) { return /^outr[oa]$/i.test(v || ""); }
  function syncOthers() {
    document.querySelectorAll("[data-other-for]").forEach(function (inp) {
      var g = inp.dataset.otherFor;
      var v = getValue(g);
      var show = Array.isArray(v) ? v.some(isOther) : isOther(v);
      inp.classList.toggle("show", show);
      if (!show) inp.value = "";
    });
  }
  form.addEventListener("change", syncOthers);

  function getValue(group) {
    var sel = form.querySelector("select[name='" + group + "']");
    if (sel) return sel.value;
    var inputs = form.querySelectorAll("input[name='" + group + "']");
    if (!inputs.length) return "";
    if (inputs[0].type === "checkbox") {
      return Array.prototype.filter.call(inputs, function (i) { return i.checked; }).map(function (i) { return i.value; });
    }
    var c = form.querySelector("input[name='" + group + "']:checked");
    return c ? c.value : "";
  }
  function otherText(group) {
    var i = form.querySelector("[data-other-for='" + group + "']");
    return i ? i.value.trim() : "";
  }

  // ---------- Valores iniciais ----------
  function nowLocal() {
    var d = new Date(); d.setSeconds(0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
  function resetForm() {
    form.reset();
    document.getElementById("dataHora").value = nowLocal();
    document.getElementById("dataHora").max = nowLocal();
    try {
      var last = JSON.parse(localStorage.getItem(LAST_KEY) || "{}");
      if (last.registrante) document.getElementById("registrante").value = last.registrante;
      if (last.hospital) {
        var h = form.querySelector("input[name='hospital'][value='" + CSS.escape(last.hospital) + "']");
        if (h) h.checked = true;
      }
    } catch (e) {}
    syncOthers();
  }

  // ---------- Validação ----------
  function show(type, text) {
    msg.innerHTML = "";
    if (!text) return;
    msg.appendChild(el("div", { "class": "alert " + type }, text));
    msg.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function collect() {
    var data = {
      id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)),
      dataHora: document.getElementById("dataHora").value,
      fuso: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
      hospital: getValue("hospital"),
      hospitalOutro: otherText("hospital"),
      carater: getValue("carater"),
      setor: getValue("setor"),
      setorOutro: otherText("setor"),
      especialidade: getValue("especialidade"),
      especialidadeOutro: otherText("especialidade"),
      quemAcionou: getValue("quemAcionou"),
      quemAcionouOutro: otherText("quemAcionou"),
      motivos: getValue("motivos"),
      motivoDetalhe: document.getElementById("motivoDetalhe").value.trim(),
      orientacaoCirurgiao: getValue("orientacaoCirurgiao"),
      atendimento: getValue("atendimento"),
      convenio: getValue("convenio"),
      registrante: document.getElementById("registrante").value.trim(),
      observacoes: document.getElementById("observacoes").value.trim(),
      website: form.querySelector("[name=website]").value,
      enviadoEm: new Date().toISOString()
    };
    var faltando = [];
    if (!data.dataHora) faltando.push("data e hora");
    if (!data.hospital || (isOther(data.hospital) && !data.hospitalOutro)) faltando.push("hospital");
    if (!data.carater) faltando.push("caráter");
    if (!data.setor || (isOther(data.setor) && !data.setorOutro)) faltando.push("setor");
    if (!data.especialidade || (isOther(data.especialidade) && !data.especialidadeOutro)) faltando.push("especialidade");
    if (!data.quemAcionou) faltando.push("quem fez o acionamento");
    if (!data.motivos.length) faltando.push("motivo");
    if (!data.atendimento) faltando.push("se o atendimento foi realizado");
    if (!document.getElementById("declaracao").checked) faltando.push("a declaração final");
    if (data.dataHora && new Date(data.dataHora) > new Date(Date.now() + 5 * 60000)) faltando.push("data e hora (está no futuro)");
    return { data: data, faltando: faltando };
  }

  // ---------- Envio e fila offline ----------
  function getQueue() { try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); } catch (e) { return []; } }
  function setQueue(q) { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); renderQueue(); }
  function renderQueue() {
    var q = getQueue(), box = document.getElementById("pendentes");
    if (!q.length) { box.classList.add("hidden"); return; }
    box.classList.remove("hidden");
    box.textContent = q.length === 1
      ? "1 registro aguardando conexão para ser enviado. "
      : q.length + " registros aguardando conexão para serem enviados. ";
    var b = el("button", { type: "button", "class": "linkbtn" }, "Tentar agora");
    b.onclick = flushQueue;
    box.appendChild(b);
  }
  function post(data) {
    if (!C.API_URL || C.API_URL.indexOf("http") !== 0) return Promise.reject(new Error("API_URL não configurada em config.js"));
    return fetch(C.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" }, // evita preflight CORS no Apps Script
      body: JSON.stringify({ action: "registrar", data: data })
    }).then(function (r) { return r.json(); }).then(function (res) {
      if (!res.ok) { var e = new Error(res.error || "Erro no servidor"); e.server = true; throw e; }
      return res;
    });
  }
  var flushing = false;
  function flushQueue() {
    if (flushing) return; flushing = true;
    var q = getQueue();
    var chain = Promise.resolve();
    q.forEach(function (item) {
      chain = chain.then(function () {
        return post(item).then(function () {
          setQueue(getQueue().filter(function (x) { return x.id !== item.id; }));
        }, function (e) {
          if (e.server) setQueue(getQueue().filter(function (x) { return x.id !== item.id; })); // rejeitado: não insistir
        });
      });
    });
    chain.then(function () { flushing = false; });
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var r = collect();
    if (r.faltando.length) { show("err", "Falta preencher: " + r.faltando.join(", ") + "."); return; }
    var btn = document.getElementById("enviar");
    btn.disabled = true; btn.textContent = "Enviando…";
    try { localStorage.setItem(LAST_KEY, JSON.stringify({ registrante: r.data.registrante, hospital: r.data.hospital })); } catch (e) {}
    post(r.data).then(function (res) {
      done("Protocolo: " + res.protocolo);
    }).catch(function (e) {
      if (e.server) { show("err", "Não foi possível registrar: " + e.message); return; }
      var q = getQueue(); q.push(r.data); setQueue(q);
      done("Sem conexão agora. O registro ficou guardado neste aparelho e será enviado automaticamente.");
    }).then(function () {
      btn.disabled = false; btn.textContent = "Registrar acionamento";
    });
  });

  function done(text) {
    show("", "");
    form.classList.add("hidden");
    document.getElementById("protocolo").textContent = text;
    document.getElementById("sucesso").classList.remove("hidden");
    window.scrollTo(0, 0);
  }
  document.getElementById("novo").addEventListener("click", function () {
    resetForm();
    document.getElementById("sucesso").classList.add("hidden");
    form.classList.remove("hidden");
    window.scrollTo(0, 0);
  });

  window.addEventListener("online", flushQueue);
  resetForm();
  renderQueue();
  if (navigator.onLine) flushQueue();
})();
