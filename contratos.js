// Aba Contratos: o caminho de cada contrato, dividido em etapas:
// 1) a gerar · 2) falta eu assinar · 3) mandar ao cliente · 4) esperando o cliente devolver · 5) assinados pelos dois (arquivados).
// No computador da agência, com o robô de assinatura ligado, o painel confere sozinho os PDFs da pasta do cliente:
// 1 assinatura digital = assinado por mim; 2 assinaturas = assinado pelos dois (o cliente devolveu).
(function () {
  const P = window.AGP, F = window.AGF; if (!P || !F || !F.editorContrato) return;
  const { $, $$, esc, hoje, dataBR, toast } = P;
  const brl = v => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const ETAPAS = [["gerado", "Gerado, falta assinar"], ["eu", "Assinado por mim"], ["cliente", "Assinado pelos dois"]];
  const ROT = Object.fromEntries(ETAPAS);
  const ROBO = "http://127.0.0.1:8830";
  const pedidos = () => (P.D.pedidos || []).filter(p => p.status !== "cancelado");
  const aGerar = () => pedidos().filter(p => !p.contratoHtml && p.status !== "orcamento");
  const gerados = () => pedidos().filter(p => p.contratoHtml).sort((a, b) => (b.contratoEm || b.data || "").localeCompare(a.contratoEm || a.data || ""));
  const etapa = p => p.contratoEtapa || "gerado";
  const fase = p => !p.contratoHtml ? "gerar" : etapa(p) === "gerado" ? "assinar" : etapa(p) === "cliente" ? "pronto" : p.contratoEnviado ? "esperando" : "mandar";
  const nome = p => { const c = P.cli(p.clienteId) || {}; return c.empresa || c.nome || "Cliente"; };
  const FASES = [
    ["gerar", "1 · Contratos a serem gerados", "Pedidos aprovados que ainda não têm contrato.", "Nenhum contrato para gerar."],
    ["assinar", "2 · Falta eu assinar", "Contrato pronto: assine pelo gov.br.", "Nada para você assinar."],
    ["mandar", "3 · Mandar ao cliente assinar", "Já assinados por você: mande por WhatsApp, e-mail ou imprima para assinar à mão.", "Nada para mandar."],
    ["esperando", "4 · Esperando o cliente devolver", "Quando o cliente mandar o PDF assinado, baixe para o computador: o robô arquivista guarda na pasta dele e o painel marca sozinho.", "Ninguém devendo assinatura."],
    ["pronto", "5 · Assinados pelos dois (arquivados)", "Contrato completo, guardado na pasta do cliente (03 CONTRATO).", "Nenhum contrato completo ainda."]
  ];

  const sec = document.createElement("section");
  sec.dataset.tela = "contratos"; sec.hidden = true;
  sec.innerHTML = '<header class="th"><h1>Contratos</h1></header>' +
    '<p class="sub">Cada contrato anda por 5 etapas: gerar, você assinar, mandar ao cliente, o cliente devolver assinado e ficar arquivado.</p>' +
    '<div class="kpis ctr-kpis" id="ctr-kpis"></div>' +
    FASES.map(([k, t, s]) => '<div class="bloco ctr-fase" data-fase="' + k + '"><h2>' + t + ' <span class="ctr-n" id="ctr-n-' + k + '"></span></h2><p class="sub">' + s + '</p><div id="ctr-' + k + '"></div></div>').join("");
  $("main").appendChild(sec);

  const btn = document.createElement("button");
  btn.dataset.aba = "contratos"; btn.className = "menu-destaque"; btn.innerHTML = "<span>📄 Contratos</span>";
  $('#menu button[data-aba="pedidos"]').after(btn);
  btn.onclick = () => {
    $$("#menu button").forEach(x => x.classList.toggle("ativo", x === btn));
    $$("[data-tela]").forEach(s => s.hidden = s.dataset.tela !== "contratos");
    desenhar(); conferirTodos();
  };

  function selo() {
    const n = pedidos().filter(p => ["gerar", "assinar", "mandar"].includes(fase(p)) && (p.contratoHtml || p.status !== "orcamento")).length;
    let s = $(".selo-n", btn);
    if (!n) { if (s) s.remove(); return; }
    if (!s) { s = document.createElement("span"); btn.appendChild(s); }
    s.className = "selo-n alerta"; s.textContent = n; s.title = "Contratos que dependem de você";
  }

  const B = (a, t, cls) => '<button class="btn mini ' + (cls || "claro") + '" data-a="' + a + '">' + t + "</button>";
  function cartao(p) {
    const f = fase(p), tot = F.totalPedido(p);
    const info = "Pedido " + esc(p.numero) + " · " + brl(tot) +
      (p.contratoHtml ? " · gerado em " + dataBR(p.contratoEm || p.data) : " · " + dataBR(p.data)) +
      (p.contratoAssinadoEu ? " · você assinou em " + dataBR(p.contratoAssinadoEu) : "") +
      (p.contratoEnviado ? " · mandado por " + esc(p.contratoEnviado.via) + " em " + dataBR(p.contratoEnviado.em) : "") +
      (p.contratoAssinado ? " · completo em " + dataBR(p.contratoAssinado) : "");
    const acoes = {
      gerar: B("gerar", "Gerar contrato", "") + B("pedido", "Ver pedido"),
      assinar: B("gov", "Assinar no gov.br", "gov") + B("abrir", "Abrir") + B("rel", "Pagamentos"),
      mandar: B("enviar", "Mandar ao cliente", "gov") + B("pasta", "Abrir a pasta") + B("abrir", "Abrir"),
      esperando: B("conferir", "O cliente devolveu? Conferir", "gov") + B("enviar", "Mandar de novo") + B("pasta", "Abrir a pasta") + B("feito", "Marcar como assinado pelos dois"),
      pronto: B("pasta", "Abrir o contrato assinado", "") + B("rel", "Pagamentos")
    }[f];
    const volta = f === "assinar" || f === "gerar" ? "" : '<select data-a="etapa" title="Corrigir a etapa">' + ETAPAS.map(([k, n]) => '<option value="' + k + '"' + (k === etapa(p) ? " selected" : "") + ">" + n + "</option>").join("") + "</select>";
    return '<div class="ctr-item et-' + f + '" data-p="' + esc(p.id) + '"><div class="ctr-info"><b>' + esc(nome(p)) + "</b><small>" + info + "</small></div>" +
      '<div class="ctr-acoes">' + acoes + volta + "</div></div>";
  }

  function desenhar() {
    const todos = aGerar().concat(gerados());
    const por = Object.fromEntries(FASES.map(([k]) => [k, todos.filter(p => fase(p) === k)]));
    $("#ctr-kpis").innerHTML = FASES.map(([k, t]) => '<div class="kpi' + (por[k].length && k !== "pronto" && k !== "esperando" ? " alerta" : "") + '"><b>' + por[k].length + "</b><span>" + t.replace(/^\d · /, "").replace("Contratos a serem gerados", "a gerar").toLowerCase() + "</span></div>").join("");
    FASES.forEach(([k, , , vazio]) => {
      $("#ctr-n-" + k).textContent = por[k].length ? "(" + por[k].length + ")" : "";
      $("#ctr-" + k).innerHTML = por[k].length ? por[k].map(cartao).join("") : '<p class="ctr-vazio">' + vazio + "</p>";
      sec.querySelector('[data-fase="' + k + '"]').classList.toggle("tem", por[k].length > 0);
    });
    selo();
  }

  const achar = el => (P.D.pedidos || []).find(x => x.id === el.closest("[data-p]").dataset.p);
  sec.addEventListener("click", ev => {
    const b = ev.target.closest("button[data-a]"); if (!b) return;
    const p = achar(b); if (!p) return;
    const a = b.dataset.a;
    if (a === "gerar") return F.escolherContrato(p);
    if (a === "pedido") return F.editarPedido(p);
    if (a === "abrir") return F.editorContrato(p);
    if (a === "gov") return F.editorContrato(p, true);
    if (a === "rel") return F.imprimirRelacao(p);
    if (a === "enviar") return enviar(p);
    if (a === "pasta") return abrirPasta(p);
    if (a === "conferir") return conferirAssinado(p, false).then(ok => { if (!ok) toast("Ainda não achei o PDF com as duas assinaturas na pasta do cliente. Baixe o arquivo que o cliente mandou para a pasta Downloads."); });
    if (a === "feito") { if (confirm("Marcar o contrato de " + nome(p) + " como assinado pelos dois?")) { p.contratoEtapa = "cliente"; p.contratoAssinado = hoje(); P.salvar(); desenhar(); } }
  });
  sec.addEventListener("change", ev => {
    const s = ev.target.closest("select[data-a=etapa]"); if (!s) return;
    const p = achar(s); if (!p) return;
    p.contratoEtapa = s.value; if (s.value === "cliente") p.contratoAssinado = p.contratoAssinado || hoje();
    if (s.value === "gerado") { delete p.contratoEnviado; delete p.contratoAssinado; }
    P.salvar(); desenhar(); toast("Contrato: " + ROT[s.value] + ".");
  });

  function abrirPasta(p) {
    const c = P.cli(p.clienteId) || {};
    fetch(ROBO + "/mostrar?cliente=" + encodeURIComponent(c.empresa || c.nome || "") + "&arquivo=" + encodeURIComponent(p.contratoArquivo || ""))
      .then(r => r.json()).then(j => toast(j.ok ? "Abri a pasta do cliente no computador." : "Não achei a pasta."))
      .catch(() => toast("A pasta só abre no computador da agência, com o robô ligado."));
  }

  // Mandar o contrato ao cliente: WhatsApp, e-mail ou impresso para assinar à mão (quem não tem nenhum dos dois)
  function enviar(p) {
    const c = P.cli(p.clienteId) || {}, e = P.D.empresa || {};
    const primeiro = (c.nome || "").split(" ")[0] || "tudo bem";
    const fone = String(c.telefone || c.whats || "").replace(/\D/g, "");
    const zap = fone ? (fone.length <= 11 ? "55" + fone : fone) : "";
    const fone2 = String(c.telefone2 || "").replace(/\D/g, ""), zap2 = fone2 ? (fone2.length <= 11 ? "55" + fone2 : fone2) : "";
    const assinadoPorMim = etapa(p) !== "gerado";
    const h = new Date().getHours(), saudacao = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
    const quem = (e.representante || "").split(" ")[0] || "equipe";
    const servicos = (p.itens || []).map(i => (i.servico || "").toLowerCase()).filter(Boolean);
    const objeto = servicos.length > 1 ? servicos.slice(0, -1).join(", ") + " e " + servicos[servicos.length - 1] : (servicos[0] || "serviços contratados");
    const prox = (p.parcelas || []).slice().sort((a, b) => (a.venc || "").localeCompare(b.venc || ""))[0];
    const texto = saudacao + ", " + primeiro + "! Tudo bem?\n\n" +
      "Aqui é o " + quem + ", da " + (e.fantasia || "Agência") + ". Conforme combinamos, segue em anexo o Contrato de Prestação de Serviços nº " + p.numero + ", referente aos serviços de " + objeto +(c.empresa ? " da " + c.empresa : "") + "." +
      (assinadoPorMim ? " O documento já está assinado digitalmente por nós, pelo gov.br." : "") + "\n\n" +
      "Para darmos andamento, precisamos que você assine o contrato e nos mande de volta. É simples e gratuito (leva cerca de 2 minutos):\n" +
      "1. Acesse assinador.iti.br e entre com a sua conta gov.br;\n" +
      "2. Envie o PDF do contrato e clique sobre a linha \"CONTRATANTE\" para posicionar a sua assinatura;\n" +
      "3. Confirme com o código que chega no seu celular;\n" +
      "4. Baixe o arquivo assinado e nos envie por aqui.\n\n" +
      "Se preferir, também pode imprimir, assinar à mão e nos enviar a foto ou o documento escaneado.\n\n" +
      (prox ? "Os dados para pagamento (PIX e conta) estão no quadro \"Pagamento\" do contrato. O primeiro vencimento é em " + dataBR(prox.venc) + ", no valor de " + brl(prox.valor) + ".\n\n" : "") +
      "Sobre a nota fiscal: assim que recebermos o contrato assinado de volta e o pagamento for confirmado, emitimos a nota e enviamos por aqui.\n\n" +
      "Aproveitando: me envie por aqui as alterações que você quer no site.\n\n" +
      "Fico à disposição para qualquer dúvida. Muito obrigado pela confiança!\n\n" +
      (e.representante || "") + "\n" + (e.fantasia || "Agência") + (e.whats ? " · " + e.whats : "");
    const assunto = "Contrato " + p.numero + " · " + (e.fantasia || "Agência");
    P.abrir('<h2>Mandar o contrato ao cliente</h2><p class="sub">' + esc(c.empresa || c.nome || "") + (assinadoPorMim ? " · já assinado por você" : " · ainda sem a sua assinatura") + "</p>" +
      '<div class="env-op' + (zap ? "" : " sem") + '"><b>💬 WhatsApp</b><span>' + (zap ? esc(c.telefone || c.whats) : "Cliente sem WhatsApp cadastrado") + "</span>" + (zap ? '<a class="btn" id="env-zap" target="_blank" rel="noopener" href="https://wa.me/' + zap + "?text=" + encodeURIComponent(texto) + '">Abrir o WhatsApp com a mensagem</a>' : "") +
        (zap2 ? '<span>2º número: ' + esc(c.telefone2) + '</span><a class="btn claro" target="_blank" rel="noopener" href="https://web.whatsapp.com/send?phone=' + zap2 + "&text=" + encodeURIComponent(texto) + '">Mandar também no 2º número</a>' : "") + "</div>" +
      '<div class="env-op' + (c.email ? "" : " sem") + '"><b>✉️ E-mail</b><span>' + (c.email ? esc(c.email) : "Cliente sem e-mail cadastrado") + "</span>" + (c.email ? '<a class="btn" id="env-mail" href="mailto:' + encodeURIComponent(c.email) + "?subject=" + encodeURIComponent(assunto) + "&body=" + encodeURIComponent(texto) + '">Abrir o e-mail com a mensagem</a>' : "") + "</div>" +
      '<div class="env-op"><b>🖊️ Assinatura à mão</b><span>Para quem não tem WhatsApp nem e-mail: imprime 2 vias, os dois assinam e cada um fica com uma.</span><button class="btn claro" id="env-imp">Imprimir as 2 vias</button></div>' +
      '<p class="sub">O PDF' + (assinadoPorMim ? " assinado" : "") + ' fica na pasta do cliente (03 CONTRATO): anexe na conversa. <button class="btn claro mini" id="env-pasta">Abrir a pasta</button></p>' +
      '<details><summary>Ver a mensagem</summary><textarea rows="9" id="env-txt" readonly>' + esc(texto) + "</textarea></details>",
      g => {
        const marcar = via => { p.contratoEnviado = { via, em: hoje() }; P.salvar(); desenhar(); };
        // Ao abrir o WhatsApp ou o e-mail, o robô também abre a pasta com o PDF assinado selecionado, para arrastar na conversa
        // No computador da agência o robô abre o WhatsApp do PC já com a mensagem e o PDF anexado (só falta clicar em enviar)
        if ($("#env-zap", g)) $("#env-zap", g).onclick = ev => {
          ev.preventDefault();
          const link = ev.currentTarget.href;
          fetch(ROBO + "/whatsapp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fone: zap, texto, arquivo: p.contratoArquivo || "" }) })
            .then(r => r.json()).then(j => {
              if (!j.ok) throw new Error();
              marcar("WhatsApp"); P.fechar();
              toast(j.anexo ? "WhatsApp Web abrindo no Chrome com a mensagem. Em uns 15 segundos o robô anexa o contrato sozinho: não mexa até aparecer o PDF, depois confira e clique em enviar." : "WhatsApp Web aberto com a mensagem. Não achei o PDF assinado: anexe pela pasta do cliente.");
            }).catch(() => { marcar("WhatsApp"); window.open(link, "_blank", "noopener"); abrirPasta(p); });
        };
        if ($("#env-mail", g)) $("#env-mail", g).onclick = () => { marcar("e-mail"); abrirPasta(p); };
        $("#env-imp", g).onclick = () => { marcar("impresso"); P.fechar(); F.editorContrato(p); setTimeout(() => { const b = $("#ct-pdf"); if (b) b.click(); }, 400); };
        $("#env-pasta", g).onclick = () => abrirPasta(p);
      });
  }

  // Confere os PDFs da pasta do cliente pelo robô: 1 assinatura = você assinou; 2 = o cliente devolveu assinado.
  function conferirAssinado(p, abrirEnvio) {
    const c = P.cli(p.clienteId) || {};
    return fetch(ROBO + "/assinado?cliente=" + encodeURIComponent(c.empresa || c.nome || "")).then(r => r.json()).then(j => {
      if (!j.ok || (p.contratoEm && (j.em || "") < p.contratoEm)) return false;
      const n = j.assinaturas || 1, antes = etapa(p);
      if (n >= 2 && antes !== "cliente") {
        p.contratoEtapa = "cliente"; p.contratoAssinado = j.em; p.contratoArquivo = j.arquivo;
        if (!p.contratoAssinadoEu) p.contratoAssinadoEu = j.em;
        P.salvar(); toast("O contrato de " + nome(p) + " voltou assinado pelos dois e está arquivado.");
      } else if (n === 1 && antes === "gerado") {
        p.contratoEtapa = "eu"; p.contratoAssinadoEu = j.em; p.contratoArquivo = j.arquivo;
        P.salvar(); toast("Contrato de " + nome(p) + " assinado por você. Agora é mandar ao cliente.");
        if (abrirEnvio) enviar(p);
      } else return false;
      if (!sec.hidden) desenhar(); else selo();
      return true;
    }).catch(() => false);
  }
  function vigiar(p) {
    const fim = Date.now() + 30 * 60 * 1000;
    const volta = () => conferirAssinado(p, true).then(ok => { if (!ok && Date.now() < fim) setTimeout(volta, 4000); });
    volta();
  }
  let ultimaConferida = 0;
  function conferirTodos() {
    if (Date.now() - ultimaConferida < 20000) return;
    ultimaConferida = Date.now();
    gerados().filter(p => ["assinar", "mandar", "esperando"].includes(fase(p))).forEach(p => conferirAssinado(p, false));
  }

  window.AGCtr = { desenhar: () => { if (!sec.hidden) desenhar(); else selo(); }, vigiar, enviar };
  // Atualiza quando o contrato é gerado ou fechado em outra parte do painel
  const antes = F.desenhar;
  F.desenhar = function () { const r = antes.apply(this, arguments); if (!sec.hidden) desenhar(); else selo(); return r; };
  document.addEventListener("click", ev => { if (ev.target.closest("#ct-fechar, #ct-montar")) setTimeout(() => { if (!sec.hidden) desenhar(); else selo(); }, 60); }, true);
  setInterval(() => { if (!sec.hidden) conferirTodos(); }, 30000);
  desenhar();
})();
