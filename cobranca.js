// Robô de cobrança da plataforma: todo dia monta a fila de quem cobrar (lembrete antes de vencer,
// no dia e depois de vencer), com a mensagem pronta para o WhatsApp do cliente.
// Não repete o que já foi mandado, respeita "combinou outra data" e funciona sem internet.
(function () {
  const P = window.AGP, F = window.AGF; if (!P || !F) return;
  const { $, $$, esc, hoje, dataBR, toast } = P;
  const brl = v => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const diasEntre = (a, b) => Math.round((new Date(b + "T12:00") - new Date(a + "T12:00")) / 864e5);
  const somaDias = (iso, n) => { const d = new Date(iso + "T12:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

  const PADRAO = {
    ligado: true, antes: 3, depois: [1, 3, 7, 15, 30],
    msgs: {
      antes: "Olá, {nome}! Tudo bem? Aqui é da {agencia}. Passando para lembrar que a fatura {numero} ({desc}), de {valor}, vence em {venc}.{pix} Qualquer dúvida, é só chamar. Obrigado!",
      dia: "Olá, {nome}! Aqui é da {agencia}. A fatura {numero} ({desc}), de {valor}, vence hoje.{pix} Depois é só mandar o comprovante por aqui. Obrigado!",
      depois: "Olá, {nome}! Aqui é da {agencia}. Não localizamos o pagamento da fatura {numero} ({desc}), de {valor}, que venceu em {venc}. Se já pagou, pode desconsiderar e mandar o comprovante por aqui.{pix} Obrigado!"
    }
  };
  function regras() {
    const D = P.D;
    D.cobranca = Object.assign({}, PADRAO, D.cobranca || {});
    D.cobranca.msgs = Object.assign({}, PADRAO.msgs, D.cobranca.msgs || {});
    return D.cobranca;
  }

  // Etapas de uma fatura, na ordem: antes, dia, d1, d3, d7...
  function etapas(R) { return ["antes", "dia"].concat(R.depois.map(n => "d" + n)); }
  const ROT = k => k === "antes" ? "Lembrete" : k === "dia" ? "Vence hoje" : "Vencida há " + k.slice(1) + " dia(s)";
  function etapaValida(k, dias, R) {
    if (k === "antes") return dias > 0 && dias <= R.antes;
    if (k === "dia") return dias === 0;
    return -dias >= +k.slice(1);
  }
  // A etapa mais avançada que já chegou; se ela já foi mandada (ou pulada), não há nada a fazer.
  function pendente(f, R, h) {
    if (f.paga || f.cancelada || !f.venc) return null;
    if (f.pausaAte && f.pausaAte > h) return null;
    const dias = diasEntre(h, f.venc);
    const ks = etapas(R).filter(k => etapaValida(k, dias, R));
    if (!ks.length) return null;
    const k = ks[ks.length - 1];
    if ((f.cobrancas || []).some(c => c.etapa === k && (!f.pausaAte || c.em >= f.pausaAte))) return null;
    return { f, k, dias };
  }
  // Quando vai ser o próximo aviso desta fatura (para a lista "Próximos avisos")
  function proximoAviso(f, R, h) {
    if (f.paga || f.cancelada || !f.venc) return null;
    const jaHoje = (pendente(f, R, h) || {}).k;
    for (let i = 1; i <= 31; i++) {
      const dia = somaDias(h, i);
      const p = pendente(f, R, dia);
      if (p && p.k !== jaHoje) return { f, dia, k: p.k };
    }
    return null;
  }

  function mensagem(f, k) {
    const R = regras(), c = P.cli(f.clienteId), e = P.D.empresa || {};
    const modelo = k === "antes" ? R.msgs.antes : k === "dia" ? R.msgs.dia : R.msgs.depois;
    const vars = {
      nome: (c.nome || "").split(" ")[0] || "tudo bem", empresa: c.empresa || c.nome || "", agencia: e.fantasia || "Agência",
      numero: f.numero, desc: f.desc, valor: brl(f.valor), venc: dataBR(f.venc), dias: Math.abs(diasEntre(hoje(), f.venc)),
      pix: e.pix ? " PIX: " + e.pix + (e.razao ? " (" + e.razao + ")" : "") + "." : ""
    };
    return modelo.replace(/\{(\w+)\}/g, (m, v) => v in vars ? vars[v] : m);
  }
  function anotar(f, k, jeito) { f.cobrancas = f.cobrancas || []; f.cobrancas.push({ etapa: k, em: hoje(), hora: new Date().toTimeString().slice(0, 5), jeito }); }

  // ---------- Tela ----------
  const sec = document.createElement("section");
  sec.dataset.tela = "cobranca"; sec.hidden = true;
  sec.innerHTML = '<header class="th"><h1>Robô de cobrança</h1><div class="th-acoes"><button class="btn claro" id="cb-avisar">Avisar neste aparelho</button><button class="btn" id="cb-regras">Regras e mensagens</button></div></header>' +
    '<p class="sub">Todo dia o robô confere as faturas e separa quem cobrar: um lembrete antes de vencer, um aviso no dia e cobranças depois de vencer. A mensagem já vem pronta: toque em "Mandar no WhatsApp" e depois em enviar. Ele não repete o que já foi mandado.</p>' +
    '<div class="kpis" id="cb-kpis"></div>' +
    '<div class="bloco"><h2>Cobrar hoje</h2><div id="cb-fila"></div></div>' +
    '<div class="duas"><div class="bloco"><h2>Próximos avisos</h2><div id="cb-prox"></div></div><div class="bloco"><h2>Já mandados</h2><div id="cb-hist"></div></div></div>';
  $("main").appendChild(sec);

  const btn = document.createElement("button");
  btn.dataset.aba = "cobranca"; btn.textContent = "Robô de cobrança";
  const depoisDe = $('#menu button[data-aba="faturas"]');
  depoisDe.after(btn);
  btn.onclick = () => {
    $$("#menu button").forEach(x => x.classList.toggle("ativo", x === btn));
    $$("[data-tela]").forEach(s => s.hidden = s.dataset.tela !== "cobranca");
    desenhar();
  };

  function selo(n) {
    let s = $(".selo-n", btn);
    if (!n) { if (s) s.remove(); return; }
    if (!s) { s = document.createElement("span"); btn.appendChild(s); }
    s.className = "selo-n alerta"; s.textContent = n;
  }

  function fila() {
    const R = regras(), h = hoje();
    if (!R.ligado) return [];
    return (P.D.faturas || []).map(f => pendente(f, R, h)).filter(Boolean).sort((a, b) => a.dias - b.dias);
  }

  function desenhar() {
    const R = regras(), h = hoje(), q = fila();
    selo(q.length);
    if (sec.hidden) return;
    const fs = (P.D.faturas || []).filter(f => !f.paga && !f.cancelada);
    const venc = fs.filter(f => f.venc < h);
    $("#cb-kpis").innerHTML = [
      [q.length, "mensagens para mandar hoje"],
      [brl(q.reduce((s, x) => s + x.f.valor, 0)), "valor dessas cobranças"],
      [brl(venc.reduce((s, f) => s + f.valor, 0)), venc.length + " fatura(s) vencida(s)"],
      [R.ligado ? "Ligado" : "Desligado", "situação do robô"]
    ].map((k, i) => '<div class="kpi' + ((i === 2 && venc.length) || (i === 3 && !R.ligado) ? " alerta" : "") + '"><b>' + k[0] + "</b><span>" + k[1] + "</span></div>").join("");

    $("#cb-fila").innerHTML = !R.ligado ? '<p class="vazio">O robô está desligado. Ligue em "Regras e mensagens".</p>' : q.length ? q.map(x => {
      const c = P.cli(x.f.clienteId), tel = P.soNumeros(c.telefone);
      return '<div class="cb-item" data-cb="' + x.f.id + '" data-k="' + x.k + '">' +
        '<div class="cb-top"><div><strong>' + esc(c.empresa || c.nome) + "</strong> <span class=\"pill cb-" + (x.k === "antes" ? "antes" : x.k === "dia" ? "dia" : "depois") + '">' + ROT(x.k) + "</span><br><small>Fatura " + esc(x.f.numero) + " · " + esc(x.f.desc) + " · vence " + dataBR(x.f.venc) + '</small></div><b>' + brl(x.f.valor) + "</b></div>" +
        '<textarea class="cb-msg" rows="3">' + esc(mensagem(x.f, x.k)) + "</textarea>" +
        '<div class="acoes">' + (tel ? '<button class="btn" data-acao="zap">Mandar no WhatsApp</button>' : '<button class="btn claro" data-acao="cli">Cliente sem WhatsApp: cadastrar</button>') +
        '<button class="btn claro mini" data-acao="copiar">Copiar</button><button class="btn claro mini" data-acao="pagou">Já pagou</button><button class="btn claro mini" data-acao="data">Combinou outra data</button><button class="btn claro mini" data-acao="pular">Pular</button></div></div>';
    }).join("") : '<p class="vazio">Ninguém para cobrar hoje. 👍</p>';

    $$(".cb-item").forEach(el => {
      const f = P.D.faturas.find(x => x.id === el.dataset.cb), k = el.dataset.k, txt = () => $(".cb-msg", el).value;
      $$("[data-acao]", el).forEach(b => b.onclick = () => {
        const a = b.dataset.acao;
        if (a === "zap") { window.open("https://wa.me/" + P.soNumeros(P.cli(f.clienteId).telefone) + "?text=" + encodeURIComponent(txt()), "_blank", "noopener"); anotar(f, k, "whatsapp"); P.salvar(); toast("Anotado: cobrança mandada."); }
        if (a === "copiar") { navigator.clipboard.writeText(txt()).then(() => toast("Mensagem copiada.")); }
        if (a === "pular") { anotar(f, k, "pulou"); P.salvar(); toast("Pulado. O robô volta na próxima etapa."); }
        if (a === "pagou") { if (!confirm("Marcar a fatura " + f.numero + " como paga hoje?")) return; f.paga = hoje(); P.salvar(); toast("Fatura marcada como paga. Lembre de emitir a nota."); }
        if (a === "data") {
          const d = prompt("Até que dia o cliente combinou pagar? (dd/mm/aaaa)", dataBR(somaDias(hoje(), 2)));
          const m = (d || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (!m) return d && toast("Use o formato dd/mm/aaaa.");
          f.pausaAte = m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
          if (f.pausaAte < hoje()) { delete f.pausaAte; return toast("Essa data já passou."); }
          f.venc = f.venc < f.pausaAte ? f.pausaAte : f.venc;
          anotar(f, k, "combinou " + dataBR(f.pausaAte)); P.salvar(); toast("Combinado. O robô só volta a cobrar em " + dataBR(f.pausaAte) + ".");
        }
        if (a === "cli") { const c = P.D.clientes.find(x => x.id === f.clienteId); $('#menu button[data-aba="clientes"]').click(); if (c) document.querySelector('[data-cli="' + c.id + '"]')?.click(); }
      });
    });

    const prox = (P.D.faturas || []).map(f => proximoAviso(f, R, h)).filter(Boolean).filter(x => x.dia <= somaDias(h, 10)).sort((a, b) => a.dia.localeCompare(b.dia)).slice(0, 8);
    $("#cb-prox").innerHTML = prox.length ? prox.map(x => '<div class="linha-item"><div><strong>' + esc(P.cli(x.f.clienteId).empresa || P.cli(x.f.clienteId).nome) + "</strong><br><small>" + esc(x.f.numero) + " · " + ROT(x.k) + "</small></div><div class=\"dir\"><b>" + brl(x.f.valor) + "</b><br><small>" + dataBR(x.dia) + "</small></div></div>").join("") : '<p class="vazio">Nenhum aviso nos próximos 10 dias.</p>';

    const hist = [];
    (P.D.faturas || []).forEach(f => (f.cobrancas || []).forEach(c => hist.push({ f, c })));
    hist.sort((a, b) => (b.c.em + (b.c.hora || "")).localeCompare(a.c.em + (a.c.hora || "")));
    $("#cb-hist").innerHTML = hist.length ? hist.slice(0, 12).map(x => '<div class="linha-item"><div><strong>' + esc(P.cli(x.f.clienteId).empresa || P.cli(x.f.clienteId).nome) + "</strong><br><small>" + esc(x.f.numero) + " · " + ROT(x.c.etapa) + " · " + esc(x.c.jeito === "whatsapp" ? "mandou no WhatsApp" : x.c.jeito) + "</small></div><small>" + dataBR(x.c.em) + (x.c.hora ? " " + x.c.hora : "") + "</small></div>").join("") : '<p class="vazio">Nada mandado ainda.</p>';
  }

  // ---------- Regras e mensagens ----------
  $("#cb-regras").onclick = () => {
    const R = regras();
    P.abrir("<h2>Regras do robô de cobrança</h2>" +
      '<label class="ck"><input type="checkbox" id="cr-lig"' + (R.ligado ? " checked" : "") + "> Robô ligado</label>" +
      '<div class="duas"><label>Lembrete quantos dias antes de vencer<input id="cr-antes" type="number" min="0" max="15" value="' + R.antes + '"></label><label>Cobrar depois de vencer, nos dias<input id="cr-depois" value="' + R.depois.join(", ") + '" placeholder="1, 3, 7, 15, 30"></label></div>' +
      '<p class="sub">Use nas mensagens: {nome} {empresa} {numero} {desc} {valor} {venc} {dias} {pix} {agencia}. O {pix} só aparece se a chave PIX estiver em Pedidos › Dados da agência.</p>' +
      '<label>Lembrete antes de vencer<textarea id="cr-m1" rows="3">' + esc(R.msgs.antes) + "</textarea></label>" +
      '<label>No dia do vencimento<textarea id="cr-m2" rows="3">' + esc(R.msgs.dia) + "</textarea></label>" +
      '<label>Depois de vencer<textarea id="cr-m3" rows="3">' + esc(R.msgs.depois) + "</textarea></label>" +
      '<div class="acoes"><button class="btn" id="cr-salvar">Salvar</button><button class="btn claro" id="cr-padrao">Voltar às mensagens padrão</button></div>',
      g => {
        $("#cr-salvar", g).onclick = () => {
          const dep = $("#cr-depois", g).value.split(/[^\d]+/).map(Number).filter(n => n > 0).sort((a, b) => a - b);
          Object.assign(R, { ligado: $("#cr-lig", g).checked, antes: Math.max(0, parseInt($("#cr-antes", g).value) || 0), depois: dep.length ? Array.from(new Set(dep)) : PADRAO.depois.slice(),
            msgs: { antes: $("#cr-m1", g).value.trim() || PADRAO.msgs.antes, dia: $("#cr-m2", g).value.trim() || PADRAO.msgs.dia, depois: $("#cr-m3", g).value.trim() || PADRAO.msgs.depois } });
          P.salvar(); P.fechar(); toast("Regras salvas.");
        };
        $("#cr-padrao", g).onclick = () => { if (confirm("Voltar às mensagens padrão?")) { R.msgs = Object.assign({}, PADRAO.msgs); P.salvar(); P.fechar(); toast("Mensagens padrão de volta."); } };
      });
  };

  // ---------- Aviso no aparelho (notificação) ----------
  const btnAv = $("#cb-avisar");
  if (!("Notification" in window)) btnAv.hidden = true;
  else if (Notification.permission === "granted") btnAv.textContent = "Avisos ligados ✓";
  btnAv.onclick = () => Notification.requestPermission().then(p => { btnAv.textContent = p === "granted" ? "Avisos ligados ✓" : "Avisar neste aparelho"; if (p === "granted") toast("Pronto: ao abrir a plataforma, o robô avisa quem cobrar."); });
  function avisarHoje() {
    const q = fila(); if (!q.length || $("#app").hidden) return;
    if (localStorage.getItem("ag_cobranca_aviso") === hoje()) return;
    localStorage.setItem("ag_cobranca_aviso", hoje());
    const txt = q.length + " cobrança(s) para mandar hoje, " + brl(q.reduce((s, x) => s + x.f.valor, 0)) + ".";
    toast("Robô de cobrança: " + txt);
    if ("Notification" in window && Notification.permission === "granted") try { new Notification("Robô de cobrança", { body: txt, icon: "icone-192.png" }); } catch (e) {}
  }

  // Liga no redesenho da plataforma
  const orig = F.desenhar;
  F.desenhar = function () { orig.apply(this, arguments); try { desenhar(); } catch (e) { console.error(e); } };
  window.AGC = { fila, mensagem, pendente, proximoAviso, regras };

  desenhar();
  setTimeout(avisarHoje, 1500);
  // Virou o dia com a plataforma aberta: confere de novo
  let dia = hoje();
  setInterval(() => { if (hoje() !== dia) { dia = hoje(); desenhar(); avisarHoje(); } }, 60000);
})();
