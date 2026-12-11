// Módulo financeiro da plataforma da agência: serviços, pedidos, faturas e nota fiscal (NFS-e).
// Funciona sem internet (dados no aparelho) e vai para a nuvem junto com o resto, se ela estiver ligada.
(function () {
  const P = window.AGP; if (!P) return;
  const { $, $$, esc, id, hoje, dataBR, opt, toast } = P;
  const D = () => P.D;
  const brl = v => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const num = v => Number(String(v == null ? "" : v).replace(/\./g, "").replace(",", ".")) || 0;
  const somaMes = (iso, m) => { const [a, b, c] = iso.split("-").map(Number); const d = new Date(a, b - 1 + m, 1); const ult = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(Math.min(c, ult)).padStart(2, "0"); };
  const ST_PED = [["orcamento", "Orçamento"], ["aprovado", "Aprovado"], ["andamento", "Em andamento"], ["concluido", "Concluído"], ["cancelado", "Cancelado"]];
  const FORMAS = ["PIX", "Transferência", "Dinheiro", "Cartão", "Boleto"];

  // ---------- Dados ----------
  function garantir() {
    const d = D();
    d.servicos = d.servicos || [
      { id: "s1", nome: "Site com painel de controle", valor: 1500, tipo: "unico", codigo: "01.07", desc: "Desenvolvimento de site com painel de controle, domínio e publicação." },
      { id: "s2", nome: "Assessoria mensal", valor: 300, tipo: "mensal", codigo: "17.01", desc: "Assessoria mensal: site no ar, ajustes, suporte e orientação de divulgação." },
      { id: "s3", nome: "Sistema de gestão", valor: 0, tipo: "unico", codigo: "01.01", desc: "Desenvolvimento de sistema de gestão sob medida." },
      { id: "s4", nome: "Robô de automação", valor: 0, tipo: "unico", codigo: "01.01", desc: "Desenvolvimento de robô de automação." },
      { id: "s5", nome: "Atendimento com IA", valor: 0, tipo: "mensal", codigo: "01.07", desc: "Atendimento automático com IA." },
      { id: "s6", nome: "Gestão de redes sociais", valor: 0, tipo: "mensal", codigo: "17.06", desc: "Planejamento e publicação nas redes sociais." }
    ];
    d.pedidos = d.pedidos || [];
    d.faturas = d.faturas || [];
    // Agência Gestão e Tecnologia Ltda (10/12/2026). CNPJ, Pix e conta ficam vazios até a empresa ter CNPJ e conta própria:
    // preencha em Pedidos → "Dados da agência nos documentos". Nunca usar aqui o CNPJ ou a conta da Agência Coro.
    d.empresa = Object.assign({ razao: "Agência Gestão e Tecnologia Ltda", fantasia: "Agência Gestão e Tecnologia", cnpj: "", endereco: "Rua Ilma Rita Rodrigues, 1526 · Jardim Vitória II · Coromandel - MG · CEP 38553-112", whats: "(34) 99721-1050", site: "", pix: "", banco: "", agencia: "", conta: "", tipoConta: "", diaNf: "5", emissor: "", municipio: "Coromandel", uf: "MG", representante: "Marcos Antônio Pereira de Oliveira", cpfRep: "", foro: "Coromandel - MG" }, d.empresa || {});
    // Os clientes e contratos da Agência Coro (ex.: Nova Kasa) ficam na plataforma da Agência Coro, não são copiados para cá.
    return d;
  }

  const UNICO_NK = "Site, painel, integração com as redes e robôs (pagamento único)";
  // Nova Kasa: o contrato de 07/12/2026 já entra pronto (uma vez só)
  function semearNovaKasa(d) {
    if (d.semNovaKasa) return; d.semNovaKasa = 1;
    let c = d.clientes.find(x => /nova\s*kasa|dayana/i.test((x.nome || "") + " " + (x.empresa || "")));
    if (!c) { c = { id: id(), nome: "Dayana Caetano de Souza", criado: hoje() }; d.clientes.push(c); }
    Object.assign(c, { empresa: c.empresa || "Nova Kasa Imobiliária", telefone: c.telefone || "(34) 99960-5131", email: c.email || "imobiliarianokasa@gmail.com", cidade: "Coromandel", doc: c.doc || "55.729.406/0001-00", razao: c.razao || "NovaKasa Administração e Empreendimentos Imobiliários Ltda", endereco: c.endereco || "Rua Juvêncio Machado, 95, São Domingos, Coromandel - MG, CEP 38552-008" });
    const p = { id: id(), numero: "001/2026", clienteId: c.id, data: "2026-12-09", status: "aprovado", entrega: "2026-12-09", contratoInfo: { assinatura: "2026-12-09" }, obs: "Contrato de prestação de serviços assinado em 09/12/2026 (quarta). Domínio novakasaimobiliaria.com.br (1º ano pago pela agência).",
      itens: [{ servico: "Site com painel de controle", desc: "Site, painel de controle, integração com as redes sociais e robôs de automação", qtd: 1, valor: 1500, codigo: "01.07" },
        { servico: "Assessoria mensal", desc: "Assessoria mensal por 6 meses", qtd: 6, valor: 300, codigo: "17.01" }],
      parcelas: [{ desc: UNICO_NK, venc: "2026-12-09", valor: 1500, codigo: "01.07" }] };
    for (let i = 0; i < 6; i++) p.parcelas.push({ desc: "Assessoria mensal · " + (i + 1) + " de 6", venc: somaMes("2027-01-08", i), valor: 300, codigo: "17.01" });
    d.pedidos.push(p);
    gerarFaturas(p, true);
    const f1 = d.faturas.find(f => f.pedidoId === p.id); if (f1) { f1.numero = "001/2026"; f1.emissao = "2026-12-09"; }
  }

  // 08/12/2026: a Dayana assina e paga a entrada na quarta, 09/12 (não está atrasada)
  function ajustarNovaKasa0912(d) {
    if (d.nk0912) return;
    const p = d.pedidos.find(x => x.numero === "001/2026" && /nova\s*kasa|dayana/i.test((P.cli(x.clienteId).nome || "") + " " + (P.cli(x.clienteId).empresa || "")));
    if (!p) return;
    d.nk0912 = 1;
    p.data = "2026-12-09";
    p.contratoInfo = Object.assign({}, p.contratoInfo || {}, { assinatura: "2026-12-09" });
    p.obs = (p.obs || "").replace("Contrato de prestação de serviços de 07/12/2026.", "Contrato de prestação de serviços assinado em 09/12/2026 (quarta).");
    if (p.parcelas[0] && p.parcelas[0].venc === "2026-12-07") p.parcelas[0].venc = "2026-12-09";
    const f = d.faturas.find(x => x.pedidoId === p.id && x.parcela === 0);
    if (f && !f.paga && f.venc === "2026-12-07") { f.venc = "2026-12-09"; f.emissao = "2026-12-09"; }
    if (p.contratoHtml) p.contratoHtml = p.contratoHtml.split("07/12/2026").join("09/12/2026").split("7 de dezembro de 2026").join("9 de dezembro de 2026");
    setTimeout(() => P.salvar(), 0);
  }

  // 08/12/2026 (pedido dele): o pagamento único da Dayana passa a ser "hoje ou até amanhã"
  // (08/12 ou até 09/12/2026) e o contrato é assinado hoje, 08/12, pelo gov.br.
  const UNICO_NK_HOJE = "Site, painel, integração com as redes e robôs (pagamento único, à vista: de 08/12 até 09/12/2026)";
  // 08/12/2026: WhatsApp da Dayana (Nova Kasa), passado pelo Marcão: +55 34 9166-9197
  function ajustarNovaKasaZap(d) {
    if (d.nkZap) return;
    const c = (d.clientes || []).find(x => /nova\s*kasa|dayana/i.test((x.nome || "") + " " + (x.empresa || "")));
    if (!c) return;
    d.nkZap = 1; if (c.telefone && P.soNumeros(c.telefone) !== "3491669197") c.telefone2 = c.telefone; c.telefone = "(34) 9166-9197";
    setTimeout(() => P.salvar(), 0);
  }

  function ajustarNovaKasaHoje(d) {
    if (d.nkHoje) return;
    const p = d.pedidos.find(x => x.numero === "001/2026" && /nova\s*kasa|dayana/i.test((P.cli(x.clienteId).nome || "") + " " + (P.cli(x.clienteId).empresa || "")));
    if (!p) return;
    d.nkHoje = 1;
    const x = p.parcelas[0]; if (!x || x.valor !== 1500) return;
    x.desc = UNICO_NK_HOJE; x.venc = "2026-12-09";
    const f = d.faturas.find(y => y.pedidoId === p.id && y.parcela === 0);
    if (f && !f.paga) Object.assign(f, { desc: UNICO_NK_HOJE, venc: "2026-12-09", emissao: "2026-12-08" });
    p.contratoInfo = Object.assign({}, p.contratoInfo || {}, { assinatura: "2026-12-08" });
    p.obs = (p.obs || "").replace("assinado em 09/12/2026 (quarta)", "assinado em 08/12/2026 pelo gov.br; pagamento hoje ou até 09/12/2026");
    if (p.contratoHtml) { p.contratoHtmlAntigo = p.contratoHtml; p.contratoHtml = montarContrato(p); }
    setTimeout(() => P.salvar(), 0);
  }

  // 08/12/2026: o site da Nova Kasa é pagamento único de R$ 1.500 da Dayana na quarta, 09/12
  // (não mais entrada de R$ 1.000 + R$ 500 na entrega). As mensalidades seguem iguais.
  function ajustarNovaKasaUnico(d) {
    if (d.nkUnico) return;
    const p = d.pedidos.find(x => x.numero === "001/2026" && /nova\s*kasa|dayana/i.test((P.cli(x.clienteId).nome || "") + " " + (P.cli(x.clienteId).empresa || "")));
    if (!p) return;
    d.nkUnico = 1;
    if (p.parcelas[0] && p.parcelas[0].valor === 1500) return; // já está certo
    const fs = d.faturas.filter(f => f.pedidoId === p.id);
    const f0 = fs.find(f => f.parcela === 0), f1 = fs.find(f => f.parcela === 1);
    if ((f0 && f0.paga) || (f1 && f1.paga)) { d.nkUnico = 0; return; } // já tem pagamento anotado: não mexe sozinho
    p.parcelas.splice(0, 2, { desc: UNICO_NK, venc: "2026-12-09", valor: 1500, codigo: "01.07" });
    if (f0) Object.assign(f0, { desc: UNICO_NK, valor: 1500, venc: "2026-12-09", emissao: "2026-12-09" });
    if (f1) {
      d.faturas = d.faturas.filter(f => f !== f1);
      // as mensalidades sobem uma posição e um número (003 vira 002...), se a numeração for só deste pedido
      const resto = d.faturas.filter(f => f.pedidoId === p.id && f.parcela > 1).sort((x, y) => x.parcela - y.parcela);
      const soDeste = d.faturas.every(f => f.pedidoId === p.id || !/\/2026$/.test(f.numero || ""));
      resto.forEach(f => { f.parcela -= 1; if (soDeste) f.numero = String(parseInt(f.numero, 10) - 1).padStart(3, "0") + "/2026"; });
    }
    if (p.contratoHtml) { p.contratoHtmlAntigo = p.contratoHtml; p.contratoHtml = montarContrato(p); }
    setTimeout(() => P.salvar(), 0);
  }

  function proximoNumero(tipo, ano) {
    const lista = tipo === "pedido" ? D().pedidos : D().faturas;
    const n = lista.filter(x => (x.numero || "").endsWith("/" + ano)).map(x => parseInt(x.numero, 10) || 0);
    return String((n.length ? Math.max(...n) : 0) + 1).padStart(3, "0") + "/" + ano;
  }
  const situacao = f => f.paga ? "paga" : f.cancelada ? "cancelada" : f.venc < hoje() ? "vencida" : "aberta";
  const ROT = { paga: "Paga", aberta: "Em aberto", vencida: "Vencida", cancelada: "Cancelada" };
  const totalPedido = p => p.itens.reduce((s, i) => s + num(i.qtd) * num(i.valor), 0);

  function gerarFaturas(p, quieto) {
    const d = D(); let n = 0;
    p.parcelas.forEach((pc, k) => {
      if (d.faturas.some(f => f.pedidoId === p.id && f.parcela === k)) return;
      d.faturas.push({ id: id(), numero: proximoNumero("fatura", hoje().slice(0, 4)), pedidoId: p.id, parcela: k, clienteId: p.clienteId, desc: pc.desc, venc: pc.venc, valor: num(pc.valor), codigo: pc.codigo || "", emissao: hoje(), paga: "", forma: "", nf: "", nfData: "" });
      n++;
    });
    if (!quieto) toast(n ? n + " fatura(s) gerada(s)." : "As faturas deste pedido já existem.");
    return n;
  }

  // ---------- Telas ----------
  function desenhar() {
    const d = garantir();
    if (!$("#fin-kpis")) return;
    const fs = d.faturas.filter(f => !f.cancelada), mes = hoje().slice(0, 7);
    const vencidas = fs.filter(f => situacao(f) === "vencida");
    $("#fin-kpis").innerHTML = [
      [brl(fs.filter(f => !f.paga && f.venc.startsWith(mes)).reduce((s, f) => s + f.valor, 0)), "a receber este mês"],
      [brl(vencidas.reduce((s, f) => s + f.valor, 0)), vencidas.length + " vencida(s)"],
      [brl(fs.filter(f => (f.paga || "").startsWith(mes)).reduce((s, f) => s + f.valor, 0)), "recebido este mês"],
      [fs.filter(f => f.paga && !f.nf).length, "nota(s) para emitir"]
    ].map((k, i) => '<div class="kpi' + (i === 1 && vencidas.length ? " alerta" : "") + '"><b>' + k[0] + "</b><span>" + k[1] + "</span></div>").join("");
    if ($("#resumo-fin")) $("#resumo-fin").innerHTML = $("#fin-kpis").innerHTML;

    // Pedidos
    const qp = ($("#busca-ped").value || "").toLowerCase();
    const ps = d.pedidos.filter(p => !qp || (p.numero + " " + P.cli(p.clienteId).nome + " " + (P.cli(p.clienteId).empresa || "")).toLowerCase().includes(qp)).sort((a, b) => b.data.localeCompare(a.data) || b.numero.localeCompare(a.numero));
    $("#tab-ped").innerHTML = ps.length ? ps.map(p => {
      const fsP = d.faturas.filter(f => f.pedidoId === p.id && !f.cancelada), pagas = fsP.filter(f => f.paga).length;
      return '<tr data-ped="' + p.id + '"><td><b>' + esc(p.numero) + "</b><br><small>" + dataBR(p.data) + "</small></td><td><strong>" + esc(P.cli(p.clienteId).empresa || P.cli(p.clienteId).nome) + "</strong><br><small>" + esc(p.itens.map(i => i.servico).join(" + ")) + "</small></td><td>" + brl(totalPedido(p)) + '</td><td><span class="pill st-' + p.status + '">' + (ST_PED.find(s => s[0] === p.status) || [, ""])[1] + "</span></td><td>" + (fsP.length ? pagas + " de " + fsP.length + " pagas" : '<small class="vazio">sem faturas</small>') + "</td></tr>";
    }).join("") : '<tr><td colspan="5" class="vazio">Nenhum pedido ainda. Toque em "+ Novo pedido".</td></tr>';
    $$("[data-ped]").forEach(tr => tr.onclick = () => editarPedido(d.pedidos.find(p => p.id === tr.dataset.ped)));

    // Faturas
    const filtro = ($(".fat-filtros .ativo") || {}).dataset ? $(".fat-filtros .ativo").dataset.f : "pendentes";
    const qf = ($("#busca-fat").value || "").toLowerCase();
    const lista = d.faturas.filter(f => {
      const s = situacao(f);
      if (filtro === "pendentes" && !(s === "aberta" || s === "vencida")) return false;
      if (filtro === "vencidas" && s !== "vencida") return false;
      if (filtro === "pagas" && s !== "paga") return false;
      if (filtro === "notas" && !(f.paga && !f.nf)) return false;
      return !qf || (f.numero + " " + f.desc + " " + P.cli(f.clienteId).nome + " " + (P.cli(f.clienteId).empresa || "")).toLowerCase().includes(qf);
    }).sort((a, b) => a.venc.localeCompare(b.venc));
    $("#tab-fat").innerHTML = lista.length ? lista.map(f => {
      const s = situacao(f);
      return '<tr data-fat="' + f.id + '"><td><b>' + esc(f.numero) + "</b></td><td><strong>" + esc(P.cli(f.clienteId).empresa || P.cli(f.clienteId).nome) + "</strong><br><small>" + esc(f.desc) + "</small></td><td>" + dataBR(f.venc) + "</td><td>" + brl(f.valor) + '</td><td><span class="pill fs-' + s + '">' + ROT[s] + "</span>" + (f.paga ? '<br><small>' + (f.nf ? "NF " + esc(f.nf) : '<span class="atrasado">emitir nota</span>') + "</small>" : "") + "</td></tr>";
    }).join("") : '<tr><td colspan="5" class="vazio">Nada aqui.</td></tr>';
    $$("[data-fat]").forEach(tr => tr.onclick = () => abrirFatura(d.faturas.find(f => f.id === tr.dataset.fat)));

    // Serviços
    $("#tab-serv").innerHTML = d.servicos.map(s => '<tr data-serv="' + s.id + '"><td><strong>' + esc(s.nome) + "</strong><br><small>" + esc(s.desc) + "</small></td><td>" + (s.valor ? brl(s.valor) : "a combinar") + "</td><td>" + (s.tipo === "mensal" ? "Mensal" : "Único") + "</td><td>" + esc(s.codigo || "") + "</td></tr>").join("");
    $$("[data-serv]").forEach(tr => tr.onclick = () => editarServico(d.servicos.find(s => s.id === tr.dataset.serv)));

    // Dados da agência
    const e = d.empresa;
    $$("[data-emp]").forEach(inp => { if (document.activeElement !== inp) inp.value = e[inp.dataset.emp] || ""; });
  }

  // ---------- Pedido ----------
  function editarPedido(p) {
    const d = garantir(), novo = !p;
    p = p ? JSON.parse(JSON.stringify(p)) : { id: id(), numero: proximoNumero("pedido", hoje().slice(0, 4)), clienteId: "", data: hoje(), status: "orcamento", entrega: "", obs: "", itens: [{ servico: d.servicos[0].nome, desc: d.servicos[0].desc, qtd: 1, valor: d.servicos[0].valor, codigo: d.servicos[0].codigo }], parcelas: [] };
    const temFat = !novo && d.faturas.some(f => f.pedidoId === p.id);
    const linhaItem = (i, k) => '<div class="it" data-k="' + k + '"><select class="it-serv">' + opt(d.servicos.map(s => s.nome).concat(["Outro"]), i.servico) + '</select><input class="it-desc" value="' + esc(i.desc) + '" placeholder="Descrição"><input class="it-qtd" type="number" min="1" value="' + esc(i.qtd) + '" title="Quantidade"><input class="it-val" value="' + esc(i.valor) + '" inputmode="decimal" title="Valor unitário"><button type="button" class="x it-x" title="Tirar">×</button></div>';
    const linhaParc = (pc, k) => '<div class="pc" data-k="' + k + '"><input class="pc-desc" value="' + esc(pc.desc) + '"><input class="pc-venc" type="date" value="' + esc(pc.venc) + '"><input class="pc-val" value="' + esc(pc.valor) + '" inputmode="decimal"><button type="button" class="x pc-x" title="Tirar">×</button></div>';
    P.abrir("<h2>" + (novo ? "Novo pedido" : "Pedido " + esc(p.numero)) + "</h2>" +
      '<label>Cliente<select id="p-cli"><option value="">— escolha —</option>' + opt(d.clientes.slice().sort((x, y) => x.nome.localeCompare(y.nome)).map(c => [c.id, (c.empresa ? c.empresa + " · " : "") + c.nome]), p.clienteId) + "</select></label>" +
      '<div class="tres"><label>Número<input id="p-num" value="' + esc(p.numero) + '"></label><label>Data<input id="p-data" type="date" value="' + esc(p.data) + '"></label><label>Situação<select id="p-st">' + opt(ST_PED, p.status) + "</select></label></div>" +
      '<label>Entrega prevista<input id="p-ent" type="date" value="' + esc(p.entrega) + '"></label>' +
      '<h3 class="sub-t">Serviços <small>(quantidade × valor)</small></h3><div id="p-itens">' + p.itens.map(linhaItem).join("") + '</div><button type="button" class="btn claro mini" id="p-add-it">+ Serviço</button>' +
      '<p class="total-ped">Total do pedido: <b id="p-total"></b></p>' +
      '<h3 class="sub-t">Como vai pagar</h3>' +
      '<div class="gerador"><label>Entrada<input id="g-ent" inputmode="decimal" placeholder="0"></label><label>Restante na entrega<input id="g-rest" inputmode="decimal" placeholder="0"></label><label>Mensalidades<input id="g-nm" type="number" min="0" placeholder="0"></label><label>de R$<input id="g-vm" inputmode="decimal" placeholder="0"></label><label>1ª mensalidade em<input id="g-dm" type="date"></label><button type="button" class="btn claro mini" id="g-montar">Montar parcelas</button></div>' +
      '<div id="p-parc">' + p.parcelas.map(linhaParc).join("") + '</div><button type="button" class="btn claro mini" id="p-add-pc">+ Parcela</button><p class="sub" id="p-conf"></p>' +
      '<label>Observações<textarea id="p-obs" rows="2">' + esc(p.obs) + "</textarea></label>" +
      '<div class="acoes"><button class="btn" id="p-salvar">Salvar</button>' + (novo ? "" : '<button class="btn claro" id="p-contrato">Gerar contrato</button><button class="btn claro" id="p-rel">Relação de pagamentos</button><button class="btn claro" id="p-imp">Imprimir pedido</button><button class="btn claro" id="p-fat">' + (temFat ? "Gerar faturas que faltam" : "Gerar as faturas") + '</button><button class="btn perigo" id="p-apagar">Apagar</button>') + "</div>",
      g => {
        const ler = () => {
          p.itens = $$(".it", g).map(el => ({ servico: $(".it-serv", el).value, desc: $(".it-desc", el).value.trim(), qtd: num($(".it-qtd", el).value) || 1, valor: num($(".it-val", el).value), codigo: (d.servicos.find(s => s.nome === $(".it-serv", el).value) || {}).codigo || "" }));
          p.parcelas = $$(".pc", g).map(el => ({ desc: $(".pc-desc", el).value.trim(), venc: $(".pc-venc", el).value, valor: num($(".pc-val", el).value), codigo: p.itens[0] ? p.itens[0].codigo : "" }));
        };
        const conferir = () => {
          ler(); const t = totalPedido(p), sp = p.parcelas.reduce((s, x) => s + x.valor, 0);
          $("#p-total", g).textContent = brl(t);
          $("#p-conf", g).innerHTML = p.parcelas.length ? (Math.abs(t - sp) < 0.01 ? "✔ As parcelas fecham com o total." : '<span class="atrasado">As parcelas somam ' + brl(sp) + " e o total é " + brl(t) + ".</span>") : "Monte as parcelas para gerar as faturas.";
        };
        const ligar = () => {
          $$(".it-serv", g).forEach(s => s.onchange = () => { const sv = d.servicos.find(x => x.nome === s.value); const el = s.closest(".it"); if (sv) { $(".it-desc", el).value = sv.desc; if (sv.valor) $(".it-val", el).value = sv.valor; } conferir(); });
          $$(".it-x", g).forEach(b => b.onclick = () => { b.closest(".it").remove(); conferir(); });
          $$(".pc-x", g).forEach(b => b.onclick = () => { b.closest(".pc").remove(); conferir(); });
          $$("input", g).forEach(i => i.oninput = conferir);
        };
        $("#p-add-it", g).onclick = () => { $("#p-itens", g).insertAdjacentHTML("beforeend", linhaItem({ servico: d.servicos[0].nome, desc: d.servicos[0].desc, qtd: 1, valor: d.servicos[0].valor }, 0)); ligar(); conferir(); };
        $("#p-add-pc", g).onclick = () => { $("#p-parc", g).insertAdjacentHTML("beforeend", linhaParc({ desc: "Parcela", venc: hoje(), valor: "" }, 0)); ligar(); conferir(); };
        $("#g-montar", g).onclick = () => {
          ler(); const ent = num($("#g-ent", g).value), rest = num($("#g-rest", g).value), nm = parseInt($("#g-nm", g).value) || 0, vm = num($("#g-vm", g).value), dm = $("#g-dm", g).value || somaMes($("#p-ent", g).value || hoje(), 1);
          const nome = (p.itens[0] || {}).servico || "Serviço", L = [];
          if (ent) L.push({ desc: "Entrada: " + nome + (rest ? " (1 de 2)" : ""), venc: $("#p-data", g).value || hoje(), valor: ent });
          if (rest) L.push({ desc: "Restante: " + nome + " (2 de 2), na entrega", venc: $("#p-ent", g).value || hoje(), valor: rest });
          for (let i = 0; i < nm; i++) L.push({ desc: "Mensalidade · " + (i + 1) + " de " + nm, venc: somaMes(dm, i), valor: vm });
          if (!L.length) { const t = totalPedido(p); if (t) L.push({ desc: "Pagamento único", venc: $("#p-data", g).value || hoje(), valor: t }); }
          $("#p-parc", g).innerHTML = L.map(linhaParc).join(""); ligar(); conferir();
        };
        ligar(); conferir();
        const gravar = () => {
          ler(); const cid = $("#p-cli", g).value; if (!cid) { toast("Escolha o cliente."); return false; }
          Object.assign(p, { clienteId: cid, numero: $("#p-num", g).value.trim() || p.numero, data: $("#p-data", g).value, status: $("#p-st", g).value, entrega: $("#p-ent", g).value, obs: $("#p-obs", g).value });
          const i = d.pedidos.findIndex(x => x.id === p.id); if (i >= 0) d.pedidos[i] = p; else d.pedidos.push(p);
          if (p.status === "cancelado") d.faturas.filter(f => f.pedidoId === p.id && !f.paga).forEach(f => f.cancelada = 1);
          return true;
        };
        $("#p-salvar", g).onclick = () => { if (gravar()) { P.salvar(); P.fechar(); toast("Pedido salvo."); } };
        if (!novo) {
          $("#p-rel", g).onclick = () => { if (gravar()) { P.salvar(); imprimirRelacao(p); } };
          $("#p-imp", g).onclick = () => { if (gravar()) { P.salvar(); imprimirPedido(p); } };
          $("#p-contrato", g).onclick = () => { if (gravar()) { P.salvar(); escolherContrato(p); } };
          $("#p-fat", g).onclick = () => { if (!gravar()) return; if (!p.parcelas.length) return toast("Monte as parcelas primeiro."); if (p.status === "orcamento") p.status = "aprovado"; gerarFaturas(p); P.salvar(); P.fechar(); irPara("faturas"); };
          $("#p-apagar", g).onclick = () => { if (d.faturas.some(f => f.pedidoId === p.id && f.paga)) return toast("Este pedido tem faturas pagas: mude a situação para Cancelado."); if (confirm("Apagar o pedido " + p.numero + " e as faturas dele?")) { d.pedidos = d.pedidos.filter(x => x.id !== p.id); d.faturas = d.faturas.filter(f => f.pedidoId !== p.id); P.salvar(); P.fechar(); } };
        }
      });
  }

  // ---------- Fatura ----------
  function cobranca(f) {
    const c = P.cli(f.clienteId), e = D().empresa, s = situacao(f);
    return "Olá, " + (c.nome || "").split(" ")[0] + "! Aqui é da " + e.fantasia + ". " + (s === "vencida" ? "A fatura " + f.numero + " (" + f.desc + ") venceu em " + dataBR(f.venc) : "Segue a fatura " + f.numero + " (" + f.desc + "), com vencimento em " + dataBR(f.venc)) + ", no valor de " + brl(f.valor) + "." + (e.pix ? " PIX: " + e.pix + " (" + e.razao + ")." : "") + " Depois é só mandar o comprovante por aqui. Obrigado!";
  }
  function abrirFatura(f) {
    const d = D(), c = P.cli(f.clienteId), s = situacao(f);
    P.abrir("<h2>Fatura " + esc(f.numero) + ' <span class="pill fs-' + s + '">' + ROT[s] + "</span></h2>" +
      '<p class="sub"><b>' + esc(c.razao || c.empresa || c.nome) + "</b>" + (c.doc ? " · " + esc(c.doc) : "") + "</p>" +
      '<div class="duas"><label>Descrição<input id="fa-desc" value="' + esc(f.desc) + '"></label><label>Valor<input id="fa-val" inputmode="decimal" value="' + esc(f.valor) + '"></label></div>' +
      '<div class="duas"><label>Vencimento<input id="fa-venc" type="date" value="' + esc(f.venc) + '"></label><label>Emissão<input id="fa-emi" type="date" value="' + esc(f.emissao) + '"></label></div>' +
      '<div class="bloco-int"><h3 class="sub-t">Pagamento</h3><div class="duas"><label>Pago em<input id="fa-pago" type="date" value="' + esc(f.paga) + '"></label><label>Forma<select id="fa-forma">' + opt([""].concat(FORMAS), f.forma) + "</select></label></div>" + (f.paga ? "" : '<button class="btn claro mini" id="fa-pagou">Recebi hoje</button>') + "</div>" +
      '<div class="bloco-int"><h3 class="sub-t">Nota fiscal (NFS-e da Prefeitura)</h3><div class="duas"><label>Número da nota<input id="fa-nf" value="' + esc(f.nf) + '" placeholder="Depois de emitir"></label><label>Emitida em<input id="fa-nfd" type="date" value="' + esc(f.nfData) + '"></label></div><button class="btn claro mini" id="fa-emitir">Emitir na Prefeitura (dados prontos)</button></div>' +
      '<div class="msg-pronta"><span class="rot">COBRANÇA PRONTA</span><span>' + esc(cobranca(f)) + "</span></div>" +
      '<div class="acoes"><button class="btn" id="fa-salvar">Salvar</button><button class="btn claro" id="fa-imp">Fatura em PDF</button><button class="btn claro" id="fa-zap">Cobrar no WhatsApp</button>' + (f.paga ? '<button class="btn claro" id="fa-rec">Recibo</button>' : "") + '<button class="btn perigo" id="fa-canc">' + (f.cancelada ? "Reativar" : "Cancelar") + "</button></div>",
      g => {
        const gravar = () => Object.assign(f, { desc: $("#fa-desc", g).value.trim(), valor: num($("#fa-val", g).value), venc: $("#fa-venc", g).value, emissao: $("#fa-emi", g).value, paga: $("#fa-pago", g).value, forma: $("#fa-forma", g).value, nf: $("#fa-nf", g).value.trim(), nfData: $("#fa-nfd", g).value || ($("#fa-nf", g).value.trim() && !f.nfData ? hoje() : f.nfData) });
        $("#fa-salvar", g).onclick = () => { gravar(); P.salvar(); P.fechar(); toast("Fatura salva."); };
        if ($("#fa-pagou", g)) $("#fa-pagou", g).onclick = () => { $("#fa-pago", g).value = hoje(); if (!$("#fa-forma", g).value) $("#fa-forma", g).value = "PIX"; gravar(); P.salvar(); toast("Pagamento anotado. Agora emita a nota."); abrirFatura(f); };
        $("#fa-imp", g).onclick = () => { gravar(); P.salvar(); imprimirFatura(f); };
        $("#fa-zap", g).onclick = () => { const t = P.soNumeros(c.telefone); if (!t) return toast("Cliente sem WhatsApp no cadastro."); window.open("https://wa.me/" + t + "?text=" + encodeURIComponent(cobranca(f)), "_blank", "noopener"); };
        if ($("#fa-rec", g)) $("#fa-rec", g).onclick = () => imprimirRecibo(f);
        $("#fa-emitir", g).onclick = () => { gravar(); P.salvar(); emitirNota(f); };
        $("#fa-canc", g).onclick = () => { if (!f.cancelada && f.paga) return toast("Fatura paga não pode ser cancelada."); f.cancelada = f.cancelada ? 0 : 1; P.salvar(); P.fechar(); };
      });
  }

  function emitirNota(f) {
    const c = P.cli(f.clienteId), e = D().empresa;
    const campos = [["Tomador (CNPJ/CPF)", c.doc || "PENDENTE: cadastre o CNPJ do cliente"], ["Razão social do tomador", c.razao || c.empresa || c.nome], ["Endereço do tomador", c.endereco || "PENDENTE"], ["E-mail do tomador", c.email || ""], ["Código do serviço (LC 116)", f.codigo || "confira na lista da Prefeitura"], ["Descrição do serviço", f.desc + ". Ref. fatura " + f.numero + (f.paga ? ", paga em " + dataBR(f.paga) : "") + "."], ["Valor do serviço", brl(f.valor).replace("R$", "").trim()], ["Município da prestação", e.municipio]];
    P.abrir("<h2>Emitir a nota da fatura " + esc(f.numero) + "</h2><div id=\"nf-robo\"></div><p class=\"sub\">Sem o robô: abra o emissor e copie cada campo. Depois volte, escreva o número da nota na fatura e salve.</p>" +
      campos.map((k, i) => '<div class="copia"><small>' + esc(k[0]) + "</small><div><span>" + esc(k[1]) + '</span><button class="btn claro mini" data-cp="' + i + '">Copiar</button></div></div>').join("") +
      '<p class="sub">Os códigos de serviço são sugestões: confirme na lista do emissor da Prefeitura de ' + esc(e.municipio) + ".</p>" +
      '<div class="acoes">' + (e.emissor ? '<a class="btn" href="' + esc(e.emissor) + '" target="_blank" rel="noopener">Abrir o emissor da Prefeitura</a>' : '<span class="sub">Cadastre o endereço do emissor em "Pedidos › Dados da agência".</span>') + '<button class="btn claro" id="nf-voltar">Voltar para a fatura</button></div>',
      g => {
        $$("[data-cp]", g).forEach(b => b.onclick = () => navigator.clipboard.writeText(campos[b.dataset.cp][1]).then(() => toast("Copiado.")));
        $("#nf-voltar", g).onclick = () => abrirFatura(f);
        if (window.AGNF) { AGNF.mostrar(f, g); AGNF.sincronizar().then(() => AGNF.mostrar(f, g)); }
      });
  }

  // ---------- Documentos para imprimir / PDF ----------
  const CSS_DOC = "@page{size:A4;margin:14mm 17mm}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;font-size:9.5pt;color:#1d2033;margin:0;line-height:1.45}.topo{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #1d2033;padding-bottom:5mm;margin-bottom:6mm}.marca b{font-size:17pt}.marca small{display:block;color:#5b6075;font-size:8.5pt;margin-top:1mm}.num{text-align:right}.num h1{margin:0;font-size:19pt;letter-spacing:.08em}.num div{font-size:9pt;color:#5b6075}.cols{display:flex;gap:8mm;margin-bottom:5mm}.cols>div{flex:1;background:#f5f6fa;border-radius:3mm;padding:4mm 5mm}h3{margin:0 0 1.5mm;font-size:7.5pt;text-transform:uppercase;letter-spacing:.08em;color:#5b6075}table{width:100%;border-collapse:collapse;margin:2mm 0 4mm}th{font-size:7.5pt;text-transform:uppercase;letter-spacing:.06em;color:#5b6075;text-align:left;border-bottom:1px solid #c9ccd8;padding:2mm}td{padding:1.8mm 2mm;border-bottom:1px solid #e6e8ef;vertical-align:top}.v{text-align:right;white-space:nowrap}.tot td{border:0;font-weight:bold;font-size:12pt}h2{font-size:10.5pt;margin:5mm 0 1mm}.caixa{border:1px dashed #9aa0b5;border-radius:3mm;padding:4mm 5mm;margin-top:3mm}.sel{display:inline-block;padding:1mm 3mm;border-radius:2mm;background:#e8f6ee;color:#137a3e;font-weight:bold}.ass{margin-top:22mm;display:flex;gap:14mm}.ass div{flex:1;border-top:1px solid #1d2033;text-align:center;padding-top:2mm;font-size:8.5pt}.pe{margin-top:6mm;font-size:8pt;color:#5b6075}";
  function cab(titulo, linhas) { const e = D().empresa; return '<div class="topo"><div class="marca" style="display:flex;gap:4mm;align-items:center">' + LOGO.replace('class="logo"', 'style="width:18mm;height:18mm;flex:none"') + '<div><b>' + esc(e.fantasia.toUpperCase()) + "</b><small>" + esc(e.razao) + "<br>CNPJ " + esc(e.cnpj) + " · " + esc(e.endereco) + "<br>" + esc(e.whats) + " · " + esc(e.site) + '</small></div></div><div class="num"><h1>' + titulo + "</h1><div>" + linhas.join("<br>") + "</div></div></div>"; }
  function blocoCliente(c, ref) { return '<div class="cols"><div><h3>Cliente</h3><b>' + esc(c.razao || c.empresa || c.nome) + "</b><br>" + (c.empresa && c.razao ? esc(c.empresa) + " · " : "") + (c.doc ? (String(c.doc).replace(/\D/g, "").length > 11 ? "CNPJ " : "CPF ") + esc(c.doc) : "") + "<br>" + esc(c.endereco || c.cidade || "") + "</div><div><h3>Referência</h3>" + ref + "</div></div>"; }
  // Nome do arquivo de todo documento: "AGENCIA - Cliente - Tipo número". O robô arquivista do PC
  // (FluxoViral/robo-arquivista) lê esse nome e guarda o PDF sozinho na pasta do cliente (08/12/2026).
  const limpaNome = s => String(s || "").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim();
  function arq(c, tipo, numero) {
    return "AGENCIA - " + limpaNome((c && (c.empresa || c.nome)) || "Cliente") + " - " + tipo + (numero ? " " + limpaNome(String(numero).replace(/\//g, "-")) : "");
  }
  const avisoArquivo = c => toast("Escolha \"Salvar como PDF\" e salve em Downloads: o robô arquivista guarda na pasta de " + ((typeof c === "string" ? c : c && (c.empresa || c.nome)) || "cliente") + ".");
  // Abre a impressão (no celular e no computador dá para "Salvar como PDF") sem abrir janela nova
  function janela(titulo, corpo) {
    let f = $("#doc-impressao");
    if (f) f.remove();
    f = document.createElement("iframe"); f.id = "doc-impressao"; f.title = titulo;
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(f);
    const doc = f.contentWindow.document;
    doc.open(); doc.write('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + esc(titulo) + "</title><style>" + CSS_DOC + "</style></head><body>" + corpo + "</body></html>"); doc.close();
    const tituloAntes = document.title; document.title = titulo; // vira o nome do arquivo PDF
    setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => document.title = tituloAntes, 1500); }, 250);
    if (titulo.startsWith("AGENCIA - ")) avisoArquivo(titulo.split(" - ")[1]);
  }
  // Relação de pagamentos do contrato, para mandar ao cliente (PIX ou depósito na conta da agência)
  function imprimirRelacao(p) {
    const c = P.cli(p.clienteId), e = D().empresa, fs = D().faturas.filter(f => f.pedidoId === p.id);
    const branco = '<span style="display:inline-block;min-width:40mm;border-bottom:1px solid #000">&nbsp;</span>';
    const linhas = p.parcelas.map((x, k) => {
      const f = fs.find(y => y.parcela === k) || {};
      const st = f.paga ? "Paga em " + dataBR(f.paga) : f.cancelada ? "Cancelada" : "A pagar";
      return "<tr><td>" + (k + 1) + "</td><td>" + esc(x.desc) + (f.numero ? "<br><small>Fatura " + esc(f.numero) + "</small>" : "") + "</td><td>" + dataBR(x.venc) + "</td><td class=v>" + brl(x.valor) + "</td><td>" + st + "</td></tr>";
    }).join("");
    const aPagar = p.parcelas.reduce((t, x, k) => { const f = fs.find(y => y.parcela === k) || {}; return t + (f.paga || f.cancelada ? 0 : num(x.valor)); }, 0);
    janela(arq(c, "Relação de pagamentos", p.numero),
      cab("RELAÇÃO DE PAGAMENTOS", ["Contrato / pedido nº " + esc(p.numero), "Emitida em " + dataBR(hoje())]) +
      blocoCliente(c, "Total do contrato: <b>" + brl(totalPedido(p)) + "</b><br>Em aberto: <b>" + brl(aPagar) + "</b>") +
      "<table><tr><th>Nº</th><th>Parcela</th><th>Vencimento</th><th class=v>Valor</th><th>Situação</th></tr>" + linhas + '<tr class="tot"><td colspan=3 class=v>TOTAL</td><td class=v>' + brl(totalPedido(p)) + "</td><td></td></tr></table>" +
      "<h2>Como pagar</h2>" +
      '<div class="caixa"><b>1) PIX</b> (cai na hora)<br>Chave PIX (CNPJ): <b>' + (esc(e.pix) || branco) + "</b><br>Favorecido: " + esc(e.razao) + "</div>" +
      '<div class="caixa"><b>2) Depósito ou transferência (TED)</b><br>Banco: <b>' + (esc(e.banco) || branco) + "</b><br>Agência: <b>" + (esc(e.agencia) || branco) + "</b> · Conta: <b>" + (esc(e.conta) || branco) + "</b>" + (e.tipoConta ? " (" + esc(e.tipoConta) + ")" : "") + "<br>Favorecido: " + esc(e.razao) + " · CNPJ " + esc(e.cnpj) + "</div>" +
      '<p style="font-size:10pt">Depois de pagar, envie o comprovante pelo WhatsApp ' + esc(e.whats) + ". Para cada pagamento emitimos o recibo e a Nota Fiscal de Serviço eletrônica (NFS-e) pela Prefeitura de " + esc(e.municipio) + ". Confira sempre se o favorecido é <b>" + esc(e.razao) + "</b> antes de confirmar o pagamento.</p>");
  }
  function imprimirPedido(p) {
    const c = P.cli(p.clienteId), e = D().empresa;
    janela(arq(c, "Pedido", p.numero), cab("PEDIDO", ["Nº " + esc(p.numero), "Data: " + dataBR(p.data), p.entrega ? "Entrega: " + dataBR(p.entrega) : ""]) +
      blocoCliente(c, "Situação: <b>" + (ST_PED.find(s => s[0] === p.status) || [, ""])[1] + "</b><br>Total: <b>" + brl(totalPedido(p)) + "</b>") +
      "<table><tr><th>Serviço</th><th>Qtd.</th><th class=v>Valor unit.</th><th class=v>Total</th></tr>" + p.itens.map(i => "<tr><td><b>" + esc(i.servico) + "</b><br>" + esc(i.desc) + "</td><td>" + i.qtd + "</td><td class=v>" + brl(i.valor) + "</td><td class=v>" + brl(i.qtd * i.valor) + "</td></tr>").join("") + '<tr class="tot"><td colspan=3 class=v>TOTAL</td><td class=v>' + brl(totalPedido(p)) + "</td></tr></table>" +
      (p.parcelas.length ? "<h2>Pagamento</h2><table><tr><th>Parcela</th><th>Vencimento</th><th class=v>Valor</th></tr>" + p.parcelas.map(x => "<tr><td>" + esc(x.desc) + "</td><td>" + dataBR(x.venc) + "</td><td class=v>" + brl(x.valor) + "</td></tr>").join("") + "</table>" : "") +
      (p.obs ? '<div class="caixa">' + esc(p.obs) + "</div>" : "") +
      '<div class="ass"><div>' + esc(e.fantasia) + "</div><div>" + esc(c.razao || c.empresa || c.nome) + "<br>De acordo</div></div>");
  }
  function imprimirFatura(f) {
    const c = P.cli(f.clienteId), e = D().empresa, p = D().pedidos.find(x => x.id === f.pedidoId);
    const prox = D().faturas.filter(x => x.pedidoId === f.pedidoId && x.id !== f.id && !x.paga && !x.cancelada).sort((a, b) => a.venc.localeCompare(b.venc));
    janela(arq(c, "Fatura", f.numero), cab("FATURA", ["Nº " + esc(f.numero), "Emissão: " + dataBR(f.emissao), "Vencimento: " + dataBR(f.venc)]) +
      blocoCliente(c, p ? "Pedido " + esc(p.numero) + " de " + dataBR(p.data) + "<br>Valor total do pedido: <b>" + brl(totalPedido(p)) + "</b>" : "") +
      "<table><tr><th>Descrição</th><th>Vencimento</th><th class=v>Valor</th></tr><tr><td><b>" + esc(f.desc) + "</b></td><td>" + dataBR(f.venc) + "</td><td class=v><b>" + brl(f.valor) + '</b></td></tr><tr class="tot"><td colspan=2 class=v>VALOR DESTA FATURA</td><td class=v>' + brl(f.valor) + "</td></tr></table>" +
      (f.paga ? '<p><span class="sel">PAGA em ' + dataBR(f.paga) + (f.forma ? " · " + esc(f.forma) : "") + "</span></p>" : "") +
      (prox.length ? "<h2>Próximas cobranças</h2><table><tr><th>Descrição</th><th>Vencimento</th><th class=v>Valor</th></tr>" + prox.map(x => "<tr><td>" + esc(x.desc) + "</td><td>" + dataBR(x.venc) + "</td><td class=v>" + brl(x.valor) + "</td></tr>").join("") + "</table>" : "") +
      (f.paga ? "" : '<h2>Como pagar</h2><div class="caixa">PIX · chave: <b>' + (esc(e.pix) || "________________________") + "</b><br>Favorecido: " + esc(e.razao) + " · CNPJ " + esc(e.cnpj) + "<br>Envie o comprovante pelo WhatsApp " + esc(e.whats) + ". A Nota Fiscal de Serviço eletrônica (NFS-e) é emitida pela Prefeitura de " + esc(e.municipio) + " após o pagamento.</div>") +
      '<p class="pe">Atraso: multa de 2%, juros de 1% ao mês e correção pelo IPCA, conforme o contrato. Esta fatura não substitui a nota fiscal.</p>');
  }
  function imprimirRecibo(f) {
    const c = P.cli(f.clienteId), e = D().empresa;
    janela(arq(c, "Recibo", f.numero), cab("RECIBO", ["Fatura " + esc(f.numero), "Pago em " + dataBR(f.paga)]) +
      '<p style="font-size:11pt;line-height:1.8">Recebemos de <b>' + esc(c.razao || c.empresa || c.nome) + "</b>" + (c.doc ? ", inscrita sob o nº " + esc(c.doc) : "") + ", a importância de <b>" + brl(f.valor) + "</b>, referente a <b>" + esc(f.desc) + "</b>, paga em " + dataBR(f.paga) + (f.forma ? " por " + esc(f.forma) : "") + ", dando plena quitação desta parcela." + (f.nf ? " Nota fiscal nº " + esc(f.nf) + "." : "") + "</p>" +
      '<p style="text-align:right">' + esc(e.municipio) + " - MG, " + new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }) + '.</p><div class="ass"><div>' + esc(e.razao) + "<br>CNPJ " + esc(e.cnpj) + "</div></div>");
  }

  // ---------- Contrato: sai montado com os dados do cliente e do pedido ----------
  function extenso(v) {
    const U = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
    const D = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
    const C = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
    const ate999 = n => { if (n === 100) return "cem"; const c = Math.floor(n / 100), r = n % 100, p = []; if (c) p.push(C[c]); if (r) p.push(r < 20 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? " e " + U[r % 10] : "")); return p.join(" e "); };
    const inteiro = n => { if (!n) return "zero"; const mi = Math.floor(n / 1e6), mil = Math.floor(n % 1e6 / 1000), r = n % 1000, p = []; if (mi) p.push(ate999(mi) + (mi > 1 ? " milhões" : " milhão")); if (mil) p.push((mil === 1 ? "" : ate999(mil) + " ") + "mil"); if (r) p.push(ate999(r)); return p.length > 1 && (r < 100 || r % 100 === 0) && r ? p.slice(0, -1).join(" ") + " e " + p[p.length - 1] : p.join(" "); };
    const reais = Math.floor(v + 1e-6), cent = Math.round((v - reais) * 100);
    return (reais ? inteiro(reais) + (reais === 1 ? " real" : (reais % 1e6 === 0 ? " de reais" : " reais")) : "") + (cent ? (reais ? " e " : "") + inteiro(cent) + (cent === 1 ? " centavo" : " centavos") : "") || "zero reais";
  }
  const valorTxt = v => brl(v) + " (" + extenso(v) + ")";
  const CLAUSULAS = [
    ["dominio", "Domínio e hospedagem (sites)"],
    ["semnet", "Sistema que funciona sem internet e robôs de automação"],
    ["redes", "Integração com as redes sociais e divulgação"],
    ["bonus", "Módulos bônus por um tempo"],
    ["assessoria", "Assessoria mensal"],
    ["lgpd", "Proteção de dados (LGPD)"],
    ["portfolio", "Pode mostrar o trabalho no portfólio"]
  ];
  function sugestao(p) {
    const nomes = p.itens.map(i => (i.servico + " " + i.desc).toLowerCase()).join(" ");
    const temMensal = p.itens.some(i => (D().servicos.find(s => s.nome === i.servico) || {}).tipo === "mensal" || /mensal|assessoria/.test(i.servico.toLowerCase()));
    return { dominio: /site|portal|painel/.test(nomes), semnet: /sistema|robô|robo|painel|gestão/.test(nomes), redes: /rede|instagram|site|portal|postagem/.test(nomes), bonus: false, assessoria: temMensal, lgpd: true, portfolio: true };
  }
  function escolherContrato(p) {
    const s = Object.assign(sugestao(p), p.contratoOpc || {}), o = p.contratoInfo || {};
    P.abrir("<h2>Contrato do pedido " + esc(p.numero) + "</h2><p class=\"sub\">O contrato sai com os dados do cliente, dos serviços e das parcelas deste pedido. Marque o que entra.</p>" +
      CLAUSULAS.map(([k, n]) => '<label class="ck"><input type="checkbox" data-cl="' + k + '"' + (s[k] ? " checked" : "") + "> " + n + "</label>").join("") +
      '<div class="duas"><label>Domínio do site (se tiver)<input id="ct-dom" value="' + esc(o.dominio || "") + '" placeholder="exemplo.com.br"></label><label>Domínio: 1º ano pago por<select id="ct-dpago">' + opt([["agencia", "Agência"], ["cliente", "Cliente"], ["nao", "Não tem domínio"]], o.dpago || "agencia") + "</select></label></div>" +
      '<div class="duas"><label>Meses de bônus<input id="ct-bm" type="number" min="1" value="' + esc(o.bonusMeses || 6) + '"></label><label>O que é bônus<input id="ct-bt" value="' + esc(o.bonusTxt || "gestão de clientes, agenda e financeiro") + '"></label></div>' +
      '<label>Data da assinatura<input id="ct-ass" type="date" value="' + esc(o.assinatura || p.data || hoje()) + '"></label>' +
      '<label>Condições especiais (opcional)<textarea id="ct-extra" rows="2" placeholder="Algo combinado só com este cliente">' + esc(o.extra || "") + "</textarea></label>" +
      (p.contratoHtml ? '<p class="sub">Este pedido já tem um contrato editado. "Montar de novo" troca o texto pelo modelo.</p>' : "") +
      '<div class="acoes"><button class="btn" id="ct-montar">' + (p.contratoHtml ? "Montar de novo" : "Montar o contrato") + "</button>" + (p.contratoHtml ? '<button class="btn claro" id="ct-abrir">Abrir o que já editei</button>' : "") + "</div>",
      g => {
        const ler = () => { p.contratoOpc = {}; $$("[data-cl]", g).forEach(c => p.contratoOpc[c.dataset.cl] = c.checked); p.contratoInfo = { dominio: $("#ct-dom", g).value.trim(), dpago: $("#ct-dpago", g).value, bonusMeses: parseInt($("#ct-bm", g).value) || 6, bonusTxt: $("#ct-bt", g).value.trim(), extra: $("#ct-extra", g).value.trim(), assinatura: $("#ct-ass", g).value }; };
        $("#ct-montar", g).onclick = () => { ler(); p.contratoHtml = montarContrato(p); p.contratoEm = p.contratoEm || hoje(); p.contratoEtapa = p.contratoEtapa || "gerado"; P.salvar(); P.fechar(); editorContrato(p); };
        if ($("#ct-abrir", g)) $("#ct-abrir", g).onclick = () => { ler(); P.salvar(); P.fechar(); editorContrato(p); };
      });
  }
  function montarContrato(p) {
    const c = P.cli(p.clienteId), e = D().empresa, o = p.contratoOpc || sugestao(p), inf = p.contratoInfo || {};
    const docC = String(c.doc || "").replace(/\D/g, ""), pj = docC.length > 11;
    const total = totalPedido(p), mensais = p.itens.filter(i => (D().servicos.find(s => s.nome === i.servico) || {}).tipo === "mensal");
    const meses = mensais.length ? Math.max(...mensais.map(i => num(i.qtd))) : 0;
    let n = 0; const cl = (titulo, corpo) => "<h2>Cláusula " + (++n) + "ª · " + titulo + "</h2>" + corpo;
    const P_ = t => "<p>" + t + "</p>";
    const contratante = pj
      ? "<b>CONTRATANTE:</b> " + esc((c.razao || c.empresa || c.nome).toUpperCase()) + (c.empresa && c.razao ? " (nome fantasia: " + esc(c.empresa) + ")" : "") + ", pessoa jurídica inscrita no CNPJ sob o nº " + esc(c.doc) + ", com sede em " + esc(c.endereco || "<span class=campo>&nbsp;</span>") + ", neste ato representada por " + esc(c.nome) + "."
      : "<b>CONTRATANTE:</b> " + esc((c.nome || "").toUpperCase()) + ", inscrito(a) no CPF sob o nº " + (c.doc ? esc(c.doc) : "<span class=campo>&nbsp;</span>") + ", residente em " + esc(c.endereco || "<span class=campo>&nbsp;</span>") + ".";
    const ob = p.itens.map((i, k) => P_(String.fromCharCode(97 + k) + ") <b>" + esc(i.servico) + "</b>" + (i.desc ? ": " + esc(i.desc) : "") + (num(i.qtd) > 1 ? " (" + num(i.qtd) + " × " + brl(i.valor) + ")" : "") + ";")).join("");
    let h = "<h1>CONTRATO DE PRESTAÇÃO DE SERVIÇOS</h1><p class=\"sub\">" + esc(p.itens.map(i => i.servico).join(" · ")) + "</p>" +
      "<h2>Das partes</h2>" + P_("<b>CONTRATADA:</b> " + esc(e.razao.toUpperCase()) + " (nome fantasia: " + esc(e.fantasia) + "), inscrita no CNPJ sob o nº " + esc(e.cnpj) + ", com sede em " + esc(e.endereco.replace(/ · /g, ", ")) + ", neste ato representada por " + esc(e.representante) + (e.cpfRep ? ", CPF nº " + esc(e.cpfRep) : "") + ".") +
      P_(contratante) + P_("As partes têm, entre si, justo e contratado o presente Contrato de Prestação de Serviços, que se regerá pelas cláusulas seguintes, pelo Código Civil (Lei nº 10.406/2002)" + (o.lgpd ? ", pela Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018)" : "") + " e pelo Marco Civil da Internet (Lei nº 12.965/2014).");
    h += cl("Do objeto", P_("O presente contrato tem por objeto a prestação, pela CONTRATADA à CONTRATANTE, dos seguintes serviços:") + ob + P_("Funções ou serviços não descritos neste contrato poderão ser orçados à parte."));
    h += cl("Do prazo de entrega", P_(p.entrega ? "Os serviços serão entregues em <b>" + dataBR(p.entrega) + "</b>, com a apresentação e o treinamento necessários. A entrega se considera aceita na data da apresentação, ressalvados os ajustes apontados por escrito pela CONTRATANTE em até 5 (cinco) dias úteis." : "O prazo de entrega será combinado entre as partes por escrito, contado do pagamento da entrada e do envio, pela CONTRATANTE, das informações e materiais necessários.") + P_("Atrasos no envio de informações e materiais pela CONTRATANTE prorrogam o prazo pelo mesmo número de dias."));
    h += cl("Do valor e da forma de pagamento", P_("Pelos serviços, a CONTRATANTE pagará à CONTRATADA o valor total de <b>" + valorTxt(total) + "</b>, da seguinte forma:") +
      '<div class="ct-pag" data-auto="pag" contenteditable="false">' + quadroPagamento(p) + "</div>" +
      P_("Os pagamentos serão feitos por PIX ou transferência para a conta da CONTRATADA" + (e.pix ? " (chave PIX " + esc(e.pix) + ")" : ", informada na fatura") + ". Para cada pagamento a CONTRATADA emite a fatura e a Nota Fiscal de Serviço eletrônica (NFS-e) pela Prefeitura de " + esc(e.municipio) + "."));
    if (o.dominio) {
      const dom = inf.dominio ? "<b>" + esc(inf.dominio) + "</b>" : "do site";
      h += cl("Do domínio e da hospedagem", (inf.dpago === "nao" ? "" : P_("O domínio " + dom + " pertence à CONTRATANTE e deve estar registrado em seu nome ou CNPJ; se for registrado provisoriamente em nome da CONTRATADA, esta o transferirá à CONTRATANTE em até 30 (trinta) dias, sem custo. " + (inf.dpago === "agencia" ? "O primeiro ano do registro é pago pela CONTRATADA; a partir do segundo ano a renovação é de responsabilidade da CONTRATANTE, pago à parte." : "O registro e as renovações do domínio são pagos pela CONTRATANTE."))) +
        P_("O site é publicado em hospedagem gratuita adequada ao formato contratado, sem mensalidade de hospedagem para a CONTRATANTE enquanto o site mantiver esse formato.") +
        P_("<b>Caso a CONTRATANTE pretenda, no futuro, ampliar o site</b> (banco de dados on-line, área de login, e-mails com o domínio, armazenamento de vídeos, sistemas de terceiros ou volume de acesso acima do que a hospedagem gratuita permite), <b>a contratação e o pagamento da hospedagem, servidor ou nuvem necessários serão de inteira responsabilidade da CONTRATANTE</b>, diretamente com o fornecedor escolhido.") +
        P_("A CONTRATADA não responde por indisponibilidade, mudança de regras, preços ou encerramento de serviços de terceiros (registro.br, GitHub, Meta, provedores de internet), mas orientará a CONTRATANTE na busca de alternativa."));
    }
    if (o.semnet) h += cl("Do sistema e dos robôs de automação", P_("O sistema funciona <b>também sem internet</b>: os dados de gestão ficam guardados no próprio aparelho da CONTRATANTE. Publicações on-line e envios às redes exigem conexão no momento do envio.") + P_("Os robôs de automação <b>foram criados pela CONTRATADA com auxílio de ferramentas de inteligência artificial, mas funcionam sem inteligência artificial</b>, sem assinatura de software e sem depender da CONTRATADA para rodar.") + P_("A CONTRATANTE é responsável por manter a cópia de segurança (backup) ativa, conforme orientação do treinamento. A perda de dados por defeito, furto, formatação ou troca do aparelho sem backup não é de responsabilidade da CONTRATADA."));
    if (o.redes) h += cl("Das redes sociais e da divulgação", P_("Os serviços se interligam às redes sociais da CONTRATANTE e incluem ferramentas de divulgação (artes, legendas, links de compartilhamento e mensagens prontas). A publicação automática depende de autorização de acesso gerada pela própria CONTRATANTE nas plataformas, guardada somente em seu aparelho; a CONTRATADA não publica em nome da CONTRATANTE sem a sua autorização.") + P_("O conteúdo publicado é de responsabilidade da CONTRATANTE. Impulsionamento pago não está incluído e, se houver, é pago pela CONTRATANTE diretamente à plataforma."));
    if (o.bonus) h += cl("Dos módulos bônus", P_("A CONTRATADA cede à CONTRATANTE, <b>sem custo, por " + (inf.bonusMeses || 6) + " meses</b> contados da entrega: " + esc(inf.bonusTxt || "módulos extras") + ". Ao fim do período, a continuidade será combinada entre as partes. Os dados lançados pela CONTRATANTE são dela e podem ser exportados a qualquer momento."));
    if (o.assessoria) h += cl("Da assessoria mensal", P_("Pelo período de " + (meses || "<span class=campo>&nbsp;</span>") + " meses, a CONTRATADA prestará assessoria que compreende: manter os serviços no ar, ajustes básicos, suporte à equipe da CONTRATANTE por WhatsApp em dias úteis e horário comercial e orientação de divulgação.") + P_("Não estão incluídos: produção de vídeos e fotografias, gestão diária das redes sociais, impulsionamento pago e sistemas novos não descritos neste contrato. Ao fim do período, a assessoria poderá ser renovada por acordo escrito."));
    if (o.lgpd) h += cl("Da proteção de dados pessoais (LGPD)", P_("Para os fins da LGPD, a CONTRATANTE é a <b>controladora</b> dos dados pessoais de seus clientes e visitantes, e a CONTRATADA atua como <b>operadora</b>, tratando dados somente quando necessário e conforme as instruções da CONTRATANTE (arts. 5º, VI e VII, e 39).") + P_("A CONTRATADA se obriga a: (a) não usar os dados para finalidade própria nem compartilhá-los, salvo por ordem da CONTRATANTE ou obrigação legal; (b) manter sigilo, mesmo após o fim do contrato; (c) adotar medidas de segurança aptas a proteger os dados (art. 46); (d) comunicar à CONTRATANTE, em até 48 (quarenta e oito) horas, qualquer incidente de segurança com dados pessoais (art. 48); (e) auxiliar no atendimento aos direitos dos titulares (art. 18); e (f) ao fim do contrato, devolver ou eliminar os dados a que tiver tido acesso, salvo os que a lei mandar guardar (art. 16).") + P_("A CONTRATANTE se obriga a tratar os dados com base legal adequada (art. 7º), manter política de privacidade atualizada e indicar o encarregado pelo tratamento de dados (art. 41)."));
    h += cl("Das obrigações gerais", P_("<b>Da CONTRATANTE:</b> fornecer as informações e materiais; responder pela veracidade e pela autorização de uso do que publica; guardar com segurança senhas e chaves de acesso; e pagar nas datas combinadas.") + P_("<b>Da CONTRATADA:</b> entregar os serviços no prazo; treinar a equipe da CONTRATANTE; e entregar os acessos aos serviços entregues."));
    h += cl("Da propriedade e do uso", P_("A marca, os textos, as fotos e os dados da CONTRATANTE pertencem a ela. Quitado o valor dos serviços, a CONTRATANTE tem o direito de uso do que foi entregue por tempo indeterminado, para o seu próprio negócio. O código-fonte e a estrutura técnica, de autoria da CONTRATADA (Lei nº 9.609/1998), não podem ser revendidos, cedidos ou copiados para terceiros sem autorização escrita.") + (o.portfolio ? P_("A CONTRATADA poderá citar a CONTRATANTE como cliente e mostrar o trabalho em seu portfólio, sem expor dados pessoais ou informações internas.") : ""));
    h += cl("Do atraso, da rescisão e da vigência", P_("O atraso no pagamento sujeita a parcela a multa de 2% (dois por cento), juros de 1% (um por cento) ao mês e correção pelo IPCA. Atraso superior a 30 (trinta) dias permite à CONTRATADA suspender os serviços mensais até a regularização.") + P_("Qualquer das partes pode encerrar os serviços mensais mediante aviso por escrito com 30 (trinta) dias de antecedência, ficando devidas as parcelas até o encerramento. A entrada não é devolvida se o trabalho já tiver sido iniciado.") + P_("Este contrato vigora da assinatura até a conclusão dos serviços e o pagamento da última parcela."));
    if (inf.extra) h += cl("Das condições especiais", P_(esc(inf.extra).replace(/\n/g, "<br>")));
    h += cl("Do foro", P_("Fica eleito o foro da Comarca de " + esc(e.foro || e.municipio) + " para resolver qualquer questão deste contrato."));
    const dAss = (inf.assinatura || p.data || hoje()).split("-").map(Number);
    const hojeTxt = new Date(dAss[0], dAss[1] - 1, dAss[2]).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
    h += P_("E, por estarem de acordo, as partes assinam este contrato em 2 (duas) vias de igual teor, ou eletronicamente, nos termos da MP nº 2.200-2/2001 e da Lei nº 14.063/2020.") +
      '<p style="text-align:right;margin-top:4mm">' + esc(e.municipio) + " - " + esc(e.uf || "MG") + ", " + hojeTxt + ".</p>" +
      '<div class="ass-bloco"><div class="ass"><div>CONTRATADA<br>' + esc(e.representante) + "<br>" + esc(e.fantasia) + " · CNPJ " + esc(e.cnpj) + "</div><div>CONTRATANTE<br>" + esc(c.nome) + "<br>" + esc(pj ? (c.empresa || c.razao) + " · CNPJ " + c.doc : (c.doc ? "CPF " + c.doc : "")) + '</div></div><div class="ass"><div>Testemunha 1 · Nome e CPF</div><div>Testemunha 2 · Nome e CPF</div></div></div>';
    return h;
  }
  // Logo da agência (a mesma do logo.svg), embutida para sair no PDF mesmo sem internet
  const LOGO = '<svg class="logo" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" aria-label="Agência"><defs><clipPath id="lgc"><circle cx="200" cy="200" r="200"/></clipPath><linearGradient id="lgo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1D4ED8"/><stop offset="1" stop-color="#2F8BFF"/></linearGradient></defs><g clip-path="url(#lgc)"><rect width="400" height="400" fill="#0B1E3F"/><path d="M0 232 C90 200 190 214 260 236 C320 255 370 250 400 238 V400 H0 Z" fill="url(#lgo)"/><path d="M0 232 C90 200 190 214 260 236 C320 255 370 250 400 238" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3"/></g><text x="200" y="210" text-anchor="middle" font-family="Poppins, Montserrat, Sora, Arial, sans-serif" font-weight="800" font-size="92" letter-spacing="-3" fill="#fff">agência</text><text x="200" y="300" text-anchor="middle" font-family="Poppins, Montserrat, Sora, Arial, sans-serif" font-style="italic" font-weight="500" font-size="34" fill="#fff">Desde 2019</text></svg>';
  function topoContrato() { const e = D().empresa; return '<div class="ct-topo" contenteditable="false">' + LOGO + "<div><b>" + esc(e.fantasia) + "</b><small>" + esc(e.razao) + " · CNPJ " + esc(e.cnpj) + "<br>" + esc(e.endereco) + "<br>" + esc(e.whats) + " · " + esc(e.site) + "</small></div></div>"; }
  // Quadro de pagamento do contrato: valores, PIX e conta em destaque. É refeito toda vez que o contrato abre,
  // então mudar a chave PIX ou a conta em "Dados da agência" já atualiza os contratos salvos.
  function quadroPagamento(p) {
    const e = D().empresa, total = totalPedido(p);
    const falta = '<span class="cp-falta">preencher em Pedidos › Dados da agência</span>';
    const linhas = p.parcelas.map((x, k) => '<tr><td class="cp-n">' + (k + 1) + "</td><td>" + esc(x.desc) + '</td><td class="cp-d">' + dataBR(x.venc) + '</td><td class="cp-v">' + brl(x.valor) + "</td></tr>").join("");
    return '<div class="cp-tit">PAGAMENTO</div>' +
      '<div class="cp-total"><span>Valor total do contrato</span><b>' + brl(total) + "</b><small>(" + extenso(total) + ")</small></div>" +
      '<table class="cp-tab"><tr><th>Nº</th><th>Parcela</th><th>Vence em</th><th class="cp-v">Valor</th></tr>' + linhas + "</table>" +
      '<div class="cp-como"><div class="cp-forma"><span class="cp-rot">PIX · cai na hora</span><span class="cp-mini">Chave (CNPJ)</span><b class="cp-chave">' + (esc(e.pix) || falta) + "</b></div>" +
      '<div class="cp-forma"><span class="cp-rot">Depósito ou TED</span><span class="cp-mini">Banco</span><b>' + (esc(e.banco) || falta) + '</b><span class="cp-mini">Agência · Conta</span><b>' + (esc(e.agencia) || "—") + " · " + (esc(e.conta) || falta) + "</b></div></div>" +
      '<div class="cp-fav">Favorecido: <b>' + esc(e.razao) + "</b> · CNPJ <b>" + esc(e.cnpj) + "</b><br>Confira o favorecido antes de confirmar e envie o comprovante pelo WhatsApp " + esc(e.whats) + "." + "<br>Nota fiscal (NFS-e): emitida assim que o pagamento for confirmado e enviada pelo WhatsApp." + "</div>";
  }
  const CSS_PAG = ".ct-pag{border:2px solid #0B1E3F;border-radius:3mm;margin:3mm 0 4mm;font-family:Arial,Helvetica,sans-serif;break-inside:avoid;overflow:hidden}.cp-tit{background:#0B1E3F;color:#fff;font-weight:700;letter-spacing:.12em;font-size:9.5pt;padding:2mm 4mm}.cp-total{display:flex;flex-wrap:wrap;align-items:baseline;gap:1mm 4mm;padding:3mm 4mm;background:#EAF1FF}.cp-total span{font-size:10pt;color:#333}.cp-total b{font-size:17pt;color:#0B1E3F}.cp-total small{flex-basis:100%;font-size:8.5pt;color:#555}.ct-pag table.cp-tab{margin:0;border:0;font-size:10pt}.cp-tab th{background:#fff;border:0;border-bottom:1.5px solid #0B1E3F;font-size:8.5pt;text-transform:uppercase;color:#555;padding:2mm 4mm}.cp-tab td{border:0;border-bottom:1px solid #DDE3EE;padding:2mm 4mm}.cp-n{width:8mm;color:#777}.cp-d{white-space:nowrap}.cp-v{text-align:right!important;white-space:nowrap}td.cp-v{font-weight:700;font-size:11pt}.cp-como{display:flex;gap:3mm;padding:3mm 4mm}.cp-forma{flex:1;border:1.5px solid #1D4ED8;border-radius:2mm;padding:2.5mm 3mm;display:flex;flex-direction:column;gap:.6mm;background:#F7FAFF}.cp-rot{font-weight:700;color:#1D4ED8;font-size:9.5pt;text-transform:uppercase;margin-bottom:1mm}.cp-mini{font-size:8pt;color:#666}.cp-forma b{font-size:11pt;color:#111}.cp-chave{font-size:14pt!important;letter-spacing:.02em}.cp-falta{font-weight:400;font-size:8.5pt;color:#C62828;border-bottom:1px solid #C62828}.cp-fav{padding:0 4mm 3mm;font-size:9pt;color:#333;line-height:1.5}";
  const CSS_CONTRATO = "@page{size:A4;margin:18mm 20mm}body{font-family:Georgia,'Times New Roman',serif;font-size:10.5pt;line-height:1.5;color:#111;margin:0}h1{font-size:13.5pt;text-align:center;margin:0 0 2mm}.sub{text-align:center;font-size:9.5pt;color:#444;margin-bottom:7mm}h2{font-size:10.5pt;margin:5mm 0 1.8mm;text-transform:uppercase;break-after:avoid}p{margin:0 0 2.2mm;text-align:justify}table{border-collapse:collapse;width:100%;margin:2mm 0 3mm;font-size:10pt;break-inside:avoid}td,th{border:1px solid #999;padding:1.6mm 2.6mm;text-align:left}th{background:#f1f1f1}.campo{display:inline-block;min-width:34mm;border-bottom:1px solid #000}.ass-bloco{break-inside:avoid}.ass{display:flex;gap:12mm;margin-top:16mm}.ass div{flex:1;border-top:1px solid #000;padding-top:2mm;text-align:center;font-size:9.5pt}.ct-topo{display:flex;align-items:center;gap:5mm;border-bottom:2.5px solid #0B1E3F;padding-bottom:4mm;margin-bottom:7mm;font-family:Arial,sans-serif}.ct-topo .logo{width:22mm;height:22mm;flex:none}.ct-topo b{font-size:15pt;color:#0B1E3F;display:block}.ct-topo small{display:block;color:#555;font-size:8.5pt;line-height:1.45;margin-top:1mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}#txt{outline:none}";
  function editorContrato(p, abrirGov) {
    const c = P.cli(p.clienteId);
    let tela = $("#contrato-tela"); if (tela) tela.remove();
    tela = document.createElement("div"); tela.id = "contrato-tela";
    tela.innerHTML = '<div class="ct-barra"><b>Contrato · ' + esc(c.empresa || c.nome) + ' · pedido ' + esc(p.numero) + '</b><span class="sub">Clique no texto para mudar o que quiser.</span><button class="btn gov" id="ct-gov">Assinar no gov.br</button><button class="btn claro" id="ct-pdf">Imprimir / PDF</button><button class="btn claro" id="ct-salvar">Salvar o texto</button><button class="btn claro" id="ct-fechar">Fechar</button></div><iframe id="ct-doc" title="Contrato"></iframe>';
    document.body.appendChild(tela);
    const f = $("#ct-doc"), doc = f.contentWindow.document;
    doc.open(); doc.write('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Contrato</title><style>' + CSS_CONTRATO + CSS_PAG + "@media screen{body{max-width:180mm;margin:12mm auto;padding:16mm 18mm;background:#fff;box-shadow:0 6px 30px rgba(0,0,0,.12)}html{background:#eef0f4}}</style></head><body>" + topoContrato() + "<main id=\"txt\" contenteditable=\"true\" spellcheck=\"true\">" + (p.contratoHtml || montarContrato(p)) + "</main></body></html>"); doc.close();
    (function () {
      const txt = doc.getElementById("txt");
      let q = txt.querySelector('[data-auto="pag"]');
      if (!q) { const t = [...txt.querySelectorAll("table")].find(x => /Parcela/.test(x.textContent) && /Vencimento/.test(x.textContent)); if (t) { q = doc.createElement("div"); q.className = "ct-pag"; q.dataset.auto = "pag"; q.setAttribute("contenteditable", "false"); t.replaceWith(q); } }
      if (q) q.innerHTML = quadroPagamento(p);
    })();
    const guardar = () => { p.contratoHtml = doc.getElementById("txt").innerHTML; const i = D().pedidos.findIndex(x => x.id === p.id); if (i >= 0) D().pedidos[i] = p; P.salvar(); };
    $("#ct-salvar").onclick = () => { guardar(); toast("Contrato salvo neste pedido."); };
    $("#ct-pdf").onclick = () => { guardar(); const ant = document.title; document.title = doc.title = arq(c, "Contrato", p.numero); f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => document.title = ant, 1500); avisoArquivo(c); };
    $("#ct-fechar").onclick = () => { guardar(); tela.remove(); };
    // Assinar no gov.br: 1) salva o PDF com o nome certo; 2) abre o assinador oficial (o login e o código são da pessoa)
    const nomePdf = arq(c, "Contrato", p.numero);
    const salvarPdf = () => { guardar(); const ant = document.title; document.title = doc.title = nomePdf; f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => document.title = ant, 1500); };
    $("#ct-gov").onclick = () => {
      guardar();
      let g = $("#ct-gov-passos", tela); if (g) g.remove();
      g = document.createElement("div"); g.id = "ct-gov-passos";
      g.innerHTML = '<div class="gp-caixa" role="dialog" aria-label="Assinar no gov.br"><button class="x" id="gp-x" title="Fechar">×</button><h3>Assinar no gov.br</h3>' +
        '<div id="gp-robo" class="gp-robo">Procurando o robô de assinatura neste computador…</div>' +
        '<details id="gp-mao" open><summary>Fazer à mão</summary><ol><li><b>Salve o PDF.</b> Na janela que abrir, escolha <b>"Salvar como PDF"</b>. O nome já vem pronto: <i>' + esc(nomePdf) + '.pdf</i><br><button class="btn" id="gp-pdf">1. Salvar o PDF</button></li>' +
        '<li><b>Abra o assinador</b> e entre com a sua conta gov.br (prata ou ouro).<br><a class="btn" id="gp-abrir" href="https://assinador.iti.br/" target="_blank" rel="noopener">2. Abrir o assinador gov.br ↗</a></li>' +
        '<li>Envie o PDF que você salvou, <b>clique na linha da CONTRATADA</b> para pôr a assinatura e confirme o código que chega no celular.</li>' +
        '<li>Baixe o PDF assinado e mande para o cliente. Ele assina pelo gov.br dele, na linha da CONTRATANTE, e devolve.</li></ol></details>' +
        '<p class="sub">O login e o código são só seus: o painel não guarda nem vê a sua senha do gov.br.</p></div>';
      tela.appendChild(g);
      $("#gp-x", g).onclick = () => g.remove();
      g.onclick = ev => { if (ev.target === g) g.remove(); };
      $("#gp-pdf", g).onclick = salvarPdf;
      $("#gp-abrir", g).onclick = () => { p.contratoGov = hoje(); P.salvar(); };
      roboAssinatura(g);
    };
    // Robô de assinatura do PC (robo-assinatura/assinador.py, porta 8830): monta o PDF, abre o assinador,
    // põe a assinatura e guarda o PDF assinado na pasta do cliente. O login e o código do gov.br são da pessoa.
    const ROBO = "http://127.0.0.1:8830";
    function roboAssinatura(g) {
      const caixa = $("#gp-robo", g);
      const espera = (ms, pr) => Promise.race([pr, new Promise((_, n) => setTimeout(() => n(new Error("tempo")), ms))]);
      espera(1500, fetch(ROBO + "/ping").then(r => r.json())).then(() => {
        $("#gp-mao", g).open = false;
        caixa.classList.add("ligado");
        caixa.innerHTML = '<b>🤖 Robô de assinatura ligado</b><p>Ele monta o PDF, abre o gov.br, põe a sua assinatura na linha da CONTRATADA e guarda o contrato assinado na pasta do cliente. Você só entra no gov.br e digita o código.</p><button class="btn gov" id="gp-robo-ir">Assinar com o robô</button><p class="gp-msg" id="gp-robo-msg"></p>';
        $("#gp-robo-ir", g).onclick = ev => {
          guardar();
          const bt = ev.currentTarget, msg = $("#gp-robo-msg", g);
          bt.disabled = true; msg.textContent = "Mandando o contrato para o robô…";
          const html = "<!DOCTYPE html>" + doc.documentElement.outerHTML.replace(/ contenteditable="true"/g, "");
          fetch(ROBO + "/assinar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome: nomePdf, cliente: c.empresa || c.nome, html }) })
            .then(r => r.json()).then(j => {
              if (!j.id) throw new Error(j.erro || "o robô recusou");
              const ver = () => fetch(ROBO + "/status?id=" + j.id).then(r => r.json()).then(s => {
                msg.textContent = s.msg || "";
                if (!s.fim) return setTimeout(ver, 2000);
                bt.disabled = false;
                if (s.ok) {
                  msg.innerHTML = "✅ O assinador abriu no seu navegador e o PDF está selecionado na pasta" + (s.pagina ? " (a linha da CONTRATADA fica na página " + s.pagina + ")" : "") + ".<br>Entre no gov.br, arraste o PDF, assine e clique em <b>Baixar arquivo</b>. Quando o PDF assinado chegar, o painel marca sozinho e abre o envio para o cliente.";
                  bt.textContent = "Abrir de novo";
                  if (window.AGCtr && window.AGCtr.vigiar) window.AGCtr.vigiar(p);
                }
              }).catch(() => setTimeout(ver, 3000));
              ver();
            }).catch(e => { bt.disabled = false; msg.textContent = "Não deu: " + e.message + ". Faça à mão pelos passos abaixo."; $("#gp-mao", g).open = true; });
        };
      }).catch(() => {
        caixa.innerHTML = "O robô de assinatura não está ligado neste aparelho (ele só roda no computador da agência). Siga os passos abaixo.";
      });
    }
    if (abrirGov) setTimeout(() => $("#ct-gov").click(), 200);
  }

  // ---------- Serviços ----------
  function editarServico(s) {
    const d = D(), novo = !s;
    s = s || { id: id(), nome: "", valor: "", tipo: "unico", codigo: "", desc: "" };
    P.abrir("<h2>" + (novo ? "Novo serviço" : esc(s.nome)) + "</h2>" +
      '<label>Nome<input id="sv-nome" value="' + esc(s.nome) + '"></label><label>Descrição (vai no pedido e na nota)<textarea id="sv-desc" rows="2">' + esc(s.desc) + "</textarea></label>" +
      '<div class="tres"><label>Valor padrão<input id="sv-val" inputmode="decimal" value="' + esc(s.valor) + '"></label><label>Cobrança<select id="sv-tipo">' + opt([["unico", "Única"], ["mensal", "Mensal"]], s.tipo) + '</select></label><label>Código do serviço (NFS-e)<input id="sv-cod" value="' + esc(s.codigo) + '" placeholder="01.07"></label></div>' +
      '<div class="acoes"><button class="btn" id="sv-salvar">Salvar</button>' + (novo ? "" : '<button class="btn perigo" id="sv-apagar">Apagar</button>') + "</div>",
      g => {
        $("#sv-salvar", g).onclick = () => { s.nome = $("#sv-nome", g).value.trim(); if (!s.nome) return toast("Escreva o nome."); Object.assign(s, { desc: $("#sv-desc", g).value.trim(), valor: num($("#sv-val", g).value), tipo: $("#sv-tipo", g).value, codigo: $("#sv-cod", g).value.trim() }); if (novo) d.servicos.push(s); P.salvar(); P.fechar(); toast("Serviço salvo."); };
        if (!novo) $("#sv-apagar", g).onclick = () => { if (confirm("Apagar o serviço " + s.nome + "?")) { d.servicos = d.servicos.filter(x => x !== s); P.salvar(); P.fechar(); } };
      });
  }

  // ---------- Ligações ----------
  function irPara(aba) { const b = $('#menu button[data-aba="' + aba + '"]'); if (b) b.click(); }
  $$("[data-fin]").forEach(b => b.onclick = () => ({ pedido: () => editarPedido(), servico: () => editarServico() })[b.dataset.fin]());
  $$(".fat-filtros button").forEach(b => b.onclick = () => { $$(".fat-filtros button").forEach(x => x.classList.toggle("ativo", x === b)); desenhar(); });
  $("#busca-ped").oninput = desenhar; $("#busca-fat").oninput = desenhar;
  $$("[data-emp]").forEach(inp => inp.onchange = () => { garantir().empresa[inp.dataset.emp] = inp.value.trim(); P.salvar(); toast("Dados da agência salvos."); });
  $$("[data-ir]").forEach(b => b.onclick = () => irPara(b.dataset.ir));

  window.AGF = { desenhar, abrirFatura, editarPedido, escolherContrato, editorContrato, imprimirRelacao, totalPedido };
  desenhar();
})();
