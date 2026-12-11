(function () {
  const AG = window.AG || {};
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const hoje = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }; // data do Brasil, não a de Londres
  const real = v => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const dataBR = d => d ? d.split("-").reverse().join("/") : "";
  $$("[data-ag=nome]").forEach(el => el.textContent = AG.nome || "Agência");

  const ILU = { t1: "ilustracoes/prefeitura.svg", t2: "ilustracoes/imobiliaria.svg", t3: "ilustracoes/portal-radio.svg", t4: "ilustracoes/painel-dados.svg", t5: "ilustracoes/transmissao.svg", t6: "ilustracoes/natal.svg", t7: "ilustracoes/radio-fm.svg", t8: "ilustracoes/marca.svg", t9: "ilustracoes/identidade.svg", t10: "ilustracoes/marketing.svg", t11: "ilustracoes/vestibular.svg", t12: "ilustracoes/agro.svg", t13: "ilustracoes/filmagem.svg", t14: "ilustracoes/expo.svg" };
  const CH = { dados: "ag_dados", senha: "ag_senha", gh: "ag_github" };
  const ETAPAS = [["novo", "Novo"], ["conversa", "Em conversa"], ["proposta", "Proposta"], ["fechado", "Fechado"], ["perdido", "Perdido"]];
  const SERVICOS = ["Site com painel", "Atendimento com IA", "Sistema de gestão", "Robô de automação", "Redes sociais e Google", "Aplicativo", "Rádio, portal ou painel de dados", "Outro"];

  // ---------- Dados ----------
  function vazio() { return { clientes: [], atendimentos: [], trabalhos: JSON.parse(JSON.stringify((window.AG_TRABALHOS || {}).trabalhos || [])).map(t => Object.assign({ site: true }, t)), em: 0 }; }
  let D;
  try { D = JSON.parse(localStorage.getItem(CH.dados)) || vazio(); } catch (e) { D = vazio(); }
  function salvar(semNuvem) { D.em = Date.now(); localStorage.setItem(CH.dados, JSON.stringify(D)); if (!semNuvem) agendarNuvem(); desenhar(); }
  const cli = cid => D.clientes.find(c => c.id === cid) || { nome: "(sem cliente)" };

  function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 2200); }

  // ---------- Trava por senha (deste aparelho) ----------
  async function hash(t) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ag::" + t)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join(""); }
  const temSenha = () => !!localStorage.getItem(CH.senha);
  function prepararTrava(trocar) {
    $("#trava").hidden = false; $("#app").hidden = true;
    const nova = trocar || !temSenha();
    $("#trava-texto").textContent = nova ? "Crie uma senha para abrir a plataforma neste aparelho." : "Digite a senha deste aparelho.";
    $("#trava-senha2").hidden = !nova; $("#trava-senha2").required = nova;
    $("#trava-senha").value = ""; $("#trava-senha2").value = ""; $("#trava-aviso").textContent = "";
    $("#trava-senha").focus();
    $("#trava-form").onsubmit = async e => {
      e.preventDefault();
      const s = $("#trava-senha").value;
      if (nova) {
        if (s.length < 4) return $("#trava-aviso").textContent = "Use pelo menos 4 caracteres.";
        if (s !== $("#trava-senha2").value) return $("#trava-aviso").textContent = "As duas senhas não são iguais.";
        localStorage.setItem(CH.senha, await hash(s));
      } else if (await hash(s) !== localStorage.getItem(CH.senha)) return $("#trava-aviso").textContent = "Senha errada.";
      sessionStorage.setItem("ag_aberto", "1");
      $("#trava").hidden = true; $("#app").hidden = false; desenhar(); puxarNuvem(true);
    };
  }

  // ---------- Navegação ----------
  let aba = "resumo";
  $$("#menu button").forEach(b => b.onclick = () => { aba = b.dataset.aba; $$("#menu button").forEach(x => x.classList.toggle("ativo", x === b)); $$("[data-tela]").forEach(s => s.hidden = s.dataset.tela !== aba); desenhar(); });
  $$("[data-novo]").forEach(b => b.onclick = () => ({ atendimento: editarAtendimento, cliente: editarCliente, trabalho: editarTrabalho })[b.dataset.novo]());

  // ---------- Desenho ----------
  function desenhar() {
    const h = new Date().getHours();
    $("[data-tela=resumo] h1").textContent = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
    const abertos = D.atendimentos.filter(a => !["fechado", "perdido"].includes(a.etapa));
    const fechados = D.atendimentos.filter(a => a.etapa === "fechado");
    const mes = hoje().slice(0, 7);
    $("#kpis").innerHTML = [
      [abertos.length, "atendimentos em aberto"],
      [real(abertos.filter(a => a.etapa === "proposta").reduce((s, a) => s + (+a.valor || 0), 0)), "em propostas"],
      [real(fechados.filter(a => (a.fechadoEm || "").startsWith(mes)).reduce((s, a) => s + (+a.valor || 0), 0)), "fechado este mês"],
      [D.clientes.length, "clientes"]
    ].map(k => '<div class="kpi"><b>' + k[0] + "</b><span>" + k[1] + "</span></div>").join("");

    const ret = abertos.filter(a => a.proximo && a.proximo <= hoje()).sort((a, b) => a.proximo.localeCompare(b.proximo));
    $("#retornar").innerHTML = ret.length ? ret.map(itemLinha).join("") : '<p class="vazio">Ninguém para retornar hoje.</p>';
    const ult = D.atendimentos.slice().sort((a, b) => (b.mexido || 0) - (a.mexido || 0)).slice(0, 6);
    $("#ultimos").innerHTML = ult.length ? ult.map(itemLinha).join("") : '<p class="vazio">Nenhum atendimento ainda. Toque em "+ Novo atendimento".</p>';
    $$("[data-at]").forEach(el => el.onclick = () => editarAtendimento(D.atendimentos.find(a => a.id === el.dataset.at)));

    // Funil
    const q = ($("#busca-funil").value || "").toLowerCase();
    $("#funil").innerHTML = ETAPAS.map(([k, nome]) => {
      const itens = D.atendimentos.filter(a => a.etapa === k && (!q || (a.titulo + " " + cli(a.clienteId).nome + " " + a.servico).toLowerCase().includes(q)));
      return '<div class="coluna" data-etapa="' + k + '"><h3>' + nome + "<span>" + itens.length + "</span></h3>" + itens.map(a =>
        '<div class="card e-' + k + '" draggable="true" data-at="' + a.id + '"><strong>' + esc(cli(a.clienteId).nome) + "</strong><small>" + esc(a.titulo || a.servico) + '</small><div class="rod"><span>' + (a.valor ? real(a.valor) : "") + "</span><span" + (a.proximo && a.proximo < hoje() && !["fechado", "perdido"].includes(k) ? ' class="atrasado"' : "") + ">" + (a.proximo ? "↻ " + dataBR(a.proximo) : "") + "</span></div></div>").join("") + "</div>";
    }).join("");
    $$("#funil [data-at]").forEach(el => {
      el.onclick = () => editarAtendimento(D.atendimentos.find(a => a.id === el.dataset.at));
      el.ondragstart = e => e.dataTransfer.setData("text", el.dataset.at);
    });
    $$("#funil .coluna").forEach(col => {
      col.ondragover = e => { e.preventDefault(); col.classList.add("sobre"); };
      col.ondragleave = () => col.classList.remove("sobre");
      col.ondrop = e => { e.preventDefault(); col.classList.remove("sobre"); const a = D.atendimentos.find(x => x.id === e.dataTransfer.getData("text")); if (a) { mudarEtapa(a, col.dataset.etapa); salvar(); } };
    });

    // Clientes
    const qc = ($("#busca-cli").value || "").toLowerCase();
    const cs = D.clientes.filter(c => !qc || JSON.stringify(c).toLowerCase().includes(qc)).sort((a, b) => a.nome.localeCompare(b.nome));
    $("#tab-cli").innerHTML = cs.length ? cs.map(c => {
      const ats = D.atendimentos.filter(a => a.clienteId === c.id);
      return '<tr data-cli="' + c.id + '"><td><strong>' + esc(c.nome) + "</strong>" + (c.empresa ? "<br><small>" + esc(c.empresa) + "</small>" : "") + "</td><td>" + esc(c.telefone) + (c.email ? "<br><small>" + esc(c.email) + "</small>" : "") + "</td><td>" + esc(c.cidade) + "</td><td>" + ats.length + "</td><td>" + real(ats.filter(a => a.etapa === "fechado").reduce((s, a) => s + (+a.valor || 0), 0)) + "</td></tr>";
    }).join("") : '<tr><td colspan="5" class="vazio">Nenhum cliente ainda.</td></tr>';
    $$("[data-cli]").forEach(tr => tr.onclick = () => editarCliente(D.clientes.find(c => c.id === tr.dataset.cli)));

    // Trabalhos
    $("#cards-trab").innerHTML = D.trabalhos.map(t => '<div class="ct" data-tr="' + t.id + '"><div class="capa" style="background-color:' + esc(t.cor || "#0B1324") + ((t.foto || ILU[t.id]) ? ";background-image:url(" + esc(t.foto || ILU[t.id]) + ")" : "") + '">' + esc(t.titulo) + '</div><div class="i"><small>' + esc(t.tipo) + " · " + esc(t.ano) + '</small><br><span class="pill' + (t.site === false ? " off" : "") + '">' + (t.site === false ? "fora do site" : "no site") + "</span></div></div>").join("");
    $$("[data-tr]").forEach(el => el.onclick = () => editarTrabalho(D.trabalhos.find(t => t.id === el.dataset.tr)));
    if (window.AGF && window.AGF.desenhar) window.AGF.desenhar();
  }
  function itemLinha(a) {
    const atr = a.proximo && a.proximo < hoje();
    return '<div class="linha-item" data-at="' + a.id + '"><div><strong>' + esc(cli(a.clienteId).nome) + "</strong><br><small>" + esc(a.titulo || a.servico) + " · " + (ETAPAS.find(e => e[0] === a.etapa) || [, ""])[1] + "</small></div><small" + (atr ? ' class="atrasado"' : "") + ">" + (a.proximo ? dataBR(a.proximo) : "") + "</small></div>";
  }
  $("#busca-funil").oninput = desenhar; $("#busca-cli").oninput = desenhar;
  function mudarEtapa(a, e) { a.etapa = e; a.mexido = Date.now(); if (e === "fechado" && !a.fechadoEm) a.fechadoEm = hoje(); if (e !== "fechado") a.fechadoEm = ""; }

  // ---------- Gaveta ----------
  function abrir(html, montar) {
    $("#gaveta-corpo").innerHTML = '<button class="fechar-x" type="button" aria-label="Fechar">×</button>' + html; $("#gaveta").hidden = false; $("#gaveta-corpo .fechar-x").onclick = fechar;
    $("#gaveta .fundo").onclick = fechar; montar && montar($("#gaveta-corpo"));
    const p = $("#gaveta-corpo input"); p && p.focus();
  }
  function fechar() { $("#gaveta").hidden = true; }
  document.addEventListener("keydown", e => { if (e.key === "Escape") fechar(); });
  const opt = (lista, v) => lista.map(o => { const [k, n] = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(k) + '"' + (k === v ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("");

  // Mensagem pronta para o WhatsApp, conforme a etapa
  function mensagem(a) {
    const n = (cli(a.clienteId).nome || "").split(" ")[0] || "tudo bem";
    const s = (a.titulo || a.servico || "o projeto").toLowerCase();
    return {
      novo: "Oi, " + n + "! Aqui é da " + AG.nome + ". Vi que você tem interesse em " + s + ". Posso te fazer 3 perguntas rápidas para montar a melhor solução para o seu negócio?",
      conversa: "Oi, " + n + "! Com o que você me contou, já dá para montar uma amostra de " + s + " funcionando para você ver antes de fechar. Posso preparar?",
      proposta: "Oi, " + n + "! Passando para saber se você conseguiu olhar a proposta de " + s + (a.valor ? " (" + real(a.valor) + ")" : "") + ". Ficou alguma dúvida? Se quiser, ajusto do seu jeito.",
      fechado: "Oi, " + n + "! Obrigado pela confiança. Já começamos o seu projeto de " + s + ". Qualquer coisa, é só chamar aqui.",
      perdido: "Oi, " + n + "! Tudo certo por aí? Se em algum momento quiser retomar o projeto de " + s + ", conta com a gente."
    }[a.etapa];
  }
  const soNumeros = t => { let d = String(t || "").replace(/\D/g, ""); if (d && d.length <= 11) d = "55" + d; return d; };

  function editarAtendimento(a) {
    const novo = !a;
    a = a || { id: id(), clienteId: "", titulo: "", servico: SERVICOS[0], etapa: "novo", valor: "", proximo: hoje(), notas: [], criado: hoje() };
    abrir(
      "<h2>" + (novo ? "Novo atendimento" : "Atendimento") + "</h2>" +
      '<label>Cliente<select id="f-cli"><option value="">— escolha —</option>' + opt(D.clientes.slice().sort((x, y) => x.nome.localeCompare(y.nome)).map(c => [c.id, c.nome + (c.empresa ? " · " + c.empresa : "")]), a.clienteId) + '<option value="__novo">+ Cadastrar cliente novo</option></select></label>' +
      '<div id="f-cli-novo" hidden class="duas"><label>Nome do cliente<input id="f-cn"></label><label>WhatsApp<input id="f-ct" inputmode="tel"></label></div>' +
      '<label>O que ele quer<input id="f-tit" value="' + esc(a.titulo) + '" placeholder="Ex.: site da loja com catálogo"></label>' +
      '<div class="duas"><label>Serviço<select id="f-serv">' + opt(SERVICOS, a.servico) + '</select></label><label>Etapa<select id="f-et">' + opt(ETAPAS, a.etapa) + "</select></label></div>" +
      '<div class="duas"><label>Valor (R$)<input id="f-val" type="number" min="0" step="50" value="' + esc(a.valor) + '"></label><label>Retornar em<input id="f-prox" type="date" value="' + esc(a.proximo) + '"></label></div>' +
      '<label>Nova anotação<textarea id="f-nota" rows="2" placeholder="O que foi conversado"></textarea></label>' +
      '<div class="notas">' + (a.notas || []).slice().reverse().map(n => '<div class="nota"><small>' + esc(n.em) + "</small>" + esc(n.texto) + "</div>").join("") + "</div>" +
      (novo ? "" : '<div class="msg-pronta"><span class="rot">MENSAGEM PRONTA</span><span id="f-msg">' + esc(mensagem(a)) + "</span></div>") +
      '<div class="acoes"><button class="btn" id="f-salvar">Salvar</button>' + (novo ? "" : '<button class="btn claro" id="f-zap">Mandar mensagem no WhatsApp</button><button class="btn claro" id="f-copiar">Copiar mensagem</button><button class="btn perigo" id="f-apagar">Apagar</button>') + "</div>",
      g => {
        $("#f-cli", g).onchange = e => $("#f-cli-novo", g).hidden = e.target.value !== "__novo";
        $("#f-salvar", g).onclick = () => {
          let cid = $("#f-cli", g).value;
          if (cid === "__novo") {
            const nome = $("#f-cn", g).value.trim(); if (!nome) return toast("Escreva o nome do cliente.");
            const c = { id: id(), nome, telefone: $("#f-ct", g).value.trim(), criado: hoje() }; D.clientes.push(c); cid = c.id;
          }
          if (!cid) return toast("Escolha o cliente.");
          a.clienteId = cid; a.titulo = $("#f-tit", g).value.trim(); a.servico = $("#f-serv", g).value;
          a.valor = $("#f-val", g).value; a.proximo = $("#f-prox", g).value;
          const nt = $("#f-nota", g).value.trim(); if (nt) (a.notas = a.notas || []).push({ em: new Date().toLocaleString("pt-BR").slice(0, 16), texto: nt });
          mudarEtapa(a, $("#f-et", g).value);
          if (novo) D.atendimentos.push(a);
          salvar(); fechar(); toast("Salvo.");
        };
        if (!novo) {
          $("#f-zap", g).onclick = () => { const t = soNumeros(cli(a.clienteId).telefone); if (!t) return toast("Esse cliente está sem WhatsApp no cadastro."); window.open("https://wa.me/" + t + "?text=" + encodeURIComponent(mensagem(a)), "_blank", "noopener"); };
          $("#f-copiar", g).onclick = () => navigator.clipboard.writeText(mensagem(a)).then(() => toast("Mensagem copiada."));
          $("#f-apagar", g).onclick = () => { if (confirm("Apagar este atendimento?")) { D.atendimentos = D.atendimentos.filter(x => x !== a); salvar(); fechar(); } };
        }
      });
  }

  function editarCliente(c) {
    const novo = !c;
    c = c || { id: id(), nome: "", empresa: "", telefone: "", email: "", cidade: "Coromandel", origem: "", obs: "", criado: hoje() };
    const ats = D.atendimentos.filter(a => a.clienteId === c.id);
    abrir("<h2>" + (novo ? "Novo cliente" : esc(c.nome)) + "</h2>" +
      '<div class="duas"><label>Nome<input id="c-nome" value="' + esc(c.nome) + '"></label><label>Empresa<input id="c-emp" value="' + esc(c.empresa) + '"></label></div>' +
      '<div class="duas"><label>WhatsApp<input id="c-tel" inputmode="tel" value="' + esc(c.telefone) + '"></label><label>E-mail<input id="c-mail" type="email" value="' + esc(c.email) + '"></label></div>' +
      '<div class="duas"><label>2º WhatsApp (opcional)<input id="c-tel2" inputmode="tel" value="' + esc(c.telefone2 || "") + '"></label><span></span></div>' +
      '<div class="duas"><label>CNPJ ou CPF<input id="c-doc" value="' + esc(c.doc) + '" placeholder="Para fatura e nota fiscal"></label><label>Razão social<input id="c-raz" value="' + esc(c.razao) + '" placeholder="Nome na Receita"></label></div>' +
      '<label>Endereço (rua, número, bairro, CEP)<input id="c-end" value="' + esc(c.endereco) + '"></label>' +
      '<div class="duas"><label>Cidade<input id="c-cid" value="' + esc(c.cidade) + '"></label><label>Como chegou<select id="c-or">' + opt(["", "Site", "Instagram", "Indicação", "WhatsApp", "Visita", "Outro"], c.origem) + "</select></label></div>" +
      '<label>Observações<textarea id="c-obs" rows="3">' + esc(c.obs) + "</textarea></label>" +
      (novo ? "" : '<div class="bloco"><h2>Atendimentos</h2>' + (ats.length ? ats.map(itemLinha).join("") : '<p class="vazio">Nenhum.</p>') + "</div>") +
      '<div class="acoes"><button class="btn" id="c-salvar">Salvar</button>' + (novo ? "" : '<button class="btn claro" id="c-novo-at">+ Atendimento</button><button class="btn perigo" id="c-apagar">Apagar</button>') + "</div>",
      g => {
        $$("[data-at]", g).forEach(el => el.onclick = () => editarAtendimento(D.atendimentos.find(a => a.id === el.dataset.at)));
        $("#c-salvar", g).onclick = () => {
          c.nome = $("#c-nome", g).value.trim(); if (!c.nome) return toast("Escreva o nome.");
          Object.assign(c, { empresa: $("#c-emp", g).value.trim(), telefone: $("#c-tel", g).value.trim(), telefone2: $("#c-tel2", g).value.trim(), email: $("#c-mail", g).value.trim(), doc: $("#c-doc", g).value.trim(), razao: $("#c-raz", g).value.trim(), endereco: $("#c-end", g).value.trim(), cidade: $("#c-cid", g).value.trim(), origem: $("#c-or", g).value, obs: $("#c-obs", g).value });
          if (novo) D.clientes.push(c); salvar(); fechar(); toast("Cliente salvo.");
        };
        if (!novo) {
          $("#c-novo-at", g).onclick = () => editarAtendimento({ id: id(), clienteId: c.id, titulo: "", servico: SERVICOS[0], etapa: "novo", valor: "", proximo: hoje(), notas: [], criado: hoje(), _novo: 1 });
          $("#c-apagar", g).onclick = () => { if ((D.pedidos || []).some(p => p.clienteId === c.id)) return toast("Esse cliente tem pedidos: apague os pedidos antes."); if (ats.length) return toast("Apague os atendimentos dele antes."); if (confirm("Apagar " + c.nome + "?")) { D.clientes = D.clientes.filter(x => x !== c); salvar(); fechar(); } };
        }
      });
  }
  // atendimento criado a partir do cliente: entra na lista ao salvar
  const _ed = editarAtendimento;
  editarAtendimento = function (a) {
    if (a && a._novo) { delete a._novo; _ed(a); const b = $("#f-salvar"); const orig = b.onclick; b.onclick = () => { if (!D.atendimentos.includes(a)) D.atendimentos.push(a); orig(); }; return; }
    _ed(a);
  };

  function editarTrabalho(t) {
    const novo = !t;
    t = t || { id: id(), titulo: "", tipo: "", ano: String(new Date().getFullYear()), texto: "", link: "", foto: "", cor: "#0B1324", site: true };
    abrir("<h2>" + (novo ? "Novo trabalho" : "Trabalho") + "</h2>" +
      '<label>Cliente ou projeto<input id="t-tit" value="' + esc(t.titulo) + '"></label>' +
      '<div class="duas"><label>Tipo<input id="t-tipo" value="' + esc(t.tipo) + '" placeholder="Site + painel"></label><label>Ano<input id="t-ano" value="' + esc(t.ano) + '"></label></div>' +
      '<label>Descrição curta<textarea id="t-txt" rows="3">' + esc(t.texto) + "</textarea></label>" +
      '<label>Link (se estiver no ar)<input id="t-link" value="' + esc(t.link) + '" placeholder="https://"></label>' +
      '<div class="duas"><label>Cor da capa<input id="t-cor" type="color" value="' + esc(t.cor || "#0B1324") + '"></label><label>Foto da capa<input id="t-foto" type="file" accept="image/*"></label></div>' +
      '<label style="display:flex;gap:8px;align-items:center"><input id="t-site" type="checkbox" style="width:auto"' + (t.site === false ? "" : " checked") + "> Mostrar no site</label>" +
      '<div class="acoes"><button class="btn" id="t-salvar">Salvar</button>' + (novo ? "" : '<button class="btn perigo" id="t-apagar">Apagar</button>') + "</div>",
      g => {
        let foto = t.foto;
        $("#t-foto", g).onchange = e => { const f = e.target.files[0]; if (!f) return; reduzir(f, 1200).then(d => { foto = d; toast("Foto pronta."); }); };
        $("#t-salvar", g).onclick = () => {
          Object.assign(t, { titulo: $("#t-tit", g).value.trim(), tipo: $("#t-tipo", g).value.trim(), ano: $("#t-ano", g).value.trim(), texto: $("#t-txt", g).value.trim(), link: $("#t-link", g).value.trim(), cor: $("#t-cor", g).value, foto, site: $("#t-site", g).checked });
          if (!t.titulo) return toast("Escreva o nome.");
          if (novo) D.trabalhos.push(t); salvar(); fechar(); toast("Salvo. Toque em \"Publicar no site\" para ir ao ar.");
        };
        if (!novo) $("#t-apagar", g).onclick = () => { if (confirm("Apagar este trabalho?")) { D.trabalhos = D.trabalhos.filter(x => x !== t); salvar(); fechar(); } };
      });
  }
  function reduzir(arquivo, max) {
    return new Promise(ok => { const img = new Image(); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement("canvas"); c.width = img.width * k; c.height = img.height * k; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL("image/jpeg", .82)); }; img.src = URL.createObjectURL(arquivo); });
  }

  // ---------- Nuvem (GitHub) ----------
  const ghConf = () => { try { return JSON.parse(localStorage.getItem(CH.gh)); } catch (e) { return null; } };
  function sync(t, tipo) { const s = $("#sync"); s.textContent = t; s.className = "sync " + (tipo || ""); }
  function ghStatus(t) { $("#gh-status").textContent = t; }
  async function ghApi(conf, repo, caminho, opcoes) {
    const r = await fetch("https://api.github.com/repos/" + conf.dono + "/" + repo + caminho, Object.assign({}, opcoes, { headers: { Authorization: "Bearer " + conf.chave, Accept: "application/vnd.github+json", "Content-Type": "application/json" }, cache: "no-store" }));
    if (r.status === 404 && (!opcoes || !opcoes.method)) return null;
    if (!r.ok) throw new Error(r.status === 401 ? "chave recusada" : r.status === 403 ? "a chave não tem permissão" : r.status === 404 ? "repositório não encontrado" : r.status === 409 ? "conflito, tente de novo" : "GitHub respondeu " + r.status);
    return r.json();
  }
  const b64 = t => { const by = new TextEncoder().encode(t); let s = ""; for (let i = 0; i < by.length; i += 0x8000) s += String.fromCharCode.apply(null, by.subarray(i, i + 0x8000)); return btoa(s); };
  const deB64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\n/g, "")), c => c.charCodeAt(0)));
  let fila = Promise.resolve();
  function gravar(conf, repo, arq, base64, msg) {
    const v = fila.then(async () => { const at = await ghApi(conf, repo, "/contents/" + arq); return ghApi(conf, repo, "/contents/" + arq, { method: "PUT", body: JSON.stringify({ message: msg, content: base64, sha: at ? at.sha : undefined }) }); });
    fila = v.catch(() => {}); return v;
  }
  let timer = null;
  function agendarNuvem() { if (!ghConf()) { sync("Só neste aparelho"); return; } sync("Guardando…"); clearTimeout(timer); timer = setTimeout(empurrarNuvem, 1200); }
  async function empurrarNuvem() {
    const c = ghConf(); if (!c) return;
    try {
      // fotos dos trabalhos ficam no site, não nos dados
      const copia = JSON.parse(JSON.stringify(D));
      await gravar(c, c.dados, "dados.json", b64(JSON.stringify(copia, null, 1)), "Dados da plataforma");
      sync("✔ Guardado na nuvem " + new Date().toLocaleTimeString("pt-BR").slice(0, 5), "ok");
    } catch (e) { sync("Não guardou: " + e.message, "erro"); }
  }
  async function puxarNuvem(silencioso) {
    const c = ghConf(); if (!c) return;
    sync("Buscando da nuvem…");
    try {
      const r = await ghApi(c, c.dados, "/contents/dados.json");
      if (!r) { sync("Nuvem vazia: enviando…"); return empurrarNuvem(); }
      const nuvem = JSON.parse(deB64(r.content));
      if ((nuvem.em || 0) > (D.em || 0)) { D = nuvem; localStorage.setItem(CH.dados, JSON.stringify(D)); desenhar(); sync("✔ Atualizado da nuvem", "ok"); if (!silencioso) toast("Dados trazidos da nuvem."); }
      else if ((nuvem.em || 0) < (D.em || 0)) empurrarNuvem();
      else sync("✔ Em dia com a nuvem", "ok");
    } catch (e) { sync("Nuvem: " + e.message, "erro"); }
  }
  $("#publicar-trab").onclick = async () => {
    const c = ghConf(); if (!c) { toast("Ligue o GitHub em Ajustes primeiro."); return; }
    toast("Publicando…");
    try {
      for (const t of D.trabalhos) {
        if (String(t.foto).startsWith("data:image")) { const nome = "fotos/t-" + t.id + "-" + Date.now().toString(36) + ".jpg"; await gravar(c, c.site, nome, t.foto.split(",")[1], "Foto de trabalho"); t.foto = nome; }
      }
      const pub = { em: Date.now(), trabalhos: D.trabalhos.filter(t => t.site !== false) };
      await gravar(c, c.site, "trabalhos-publicados.js", b64("// Escrito pela plataforma da Agência em " + new Date().toLocaleString("pt-BR") + ". Não edite à mão.\nwindow.AG_TRABALHOS = " + JSON.stringify(pub) + ";\n"), "Trabalhos atualizados pela plataforma");
      salvar(); toast("✔ No site em até 1 minuto.");
    } catch (e) { toast("Não publicou: " + e.message); }
  };
  (function ajustes() {
    const c = ghConf();
    $("#gh-dono").value = c ? c.dono : "agenciacodel2027"; $("#gh-site").value = c ? c.site : "agencia"; $("#gh-dados").value = c ? c.dados : "agencia-dados";
    if (c) { $("#gh-chave").value = "••••••••"; ghStatus("✔ Ligado: " + c.dono + "/" + c.dados + " (privado)."); sync("Nuvem ligada", "ok"); }
    $("#gh-ligar").onclick = async () => {
      const ant = ghConf(); let chave = $("#gh-chave").value.trim(); if (chave === "••••••••" && ant) chave = ant.chave;
      const conf = { dono: $("#gh-dono").value.trim(), site: $("#gh-site").value.trim(), dados: $("#gh-dados").value.trim(), chave };
      if (!conf.dono || !conf.site || !conf.dados || !conf.chave) return ghStatus("Preencha os 4 campos.");
      ghStatus("Conferindo…");
      try {
        const info = await ghApi(conf, conf.dados, "");
        if (!info) throw new Error("o repositório dos dados não existe");
        if (!info.private) throw new Error("o repositório dos dados está PÚBLICO. Ele precisa ser privado para guardar clientes");
        localStorage.setItem(CH.gh, JSON.stringify(conf)); $("#gh-chave").value = "••••••••";
        ghStatus("✔ Ligado. Os clientes vão para " + conf.dono + "/" + conf.dados + " (privado)."); puxarNuvem();
      } catch (e) { ghStatus("Não ligou: " + e.message + "."); }
    };
    $("#gh-baixar").onclick = () => puxarNuvem();
    $("#gh-desligar").onclick = () => { if (confirm("Tirar a chave deste aparelho? Os dados continuam na nuvem.")) { localStorage.removeItem(CH.gh); $("#gh-chave").value = ""; ghStatus("Desligado neste aparelho."); sync("Só neste aparelho"); } };
    $("#bk-baixar").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(D, null, 1)], { type: "application/json" })); a.download = "agencia-copia-" + hoje() + ".json"; a.click(); };
    $("#bk-carregar").onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const n = JSON.parse(t); if (!n.clientes) throw 0; if (confirm("Trocar os dados deste aparelho pelos da cópia?")) { D = n; salvar(); toast("Cópia carregada."); } } catch (x) { toast("Esse arquivo não é uma cópia da plataforma."); } }); e.target.value = ""; };
    $("#trocar-senha").onclick = () => prepararTrava(true);
  })();

  // ---------- Agenda e projetos (secretaria.json, o mesmo arquivo do robô do Telegram) ----------
  let SEC = null, SECsha = null, filtroAg = "todos";
  const reaisN = v => v == null || v === "" ? "valor a confirmar" : (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const momentoAg = q => q ? new Date(q.length > 10 ? q + ":00-03:00" : q + "T08:00:00-03:00") : null;
  function quandoAg(q) {
    if (!q) return "sem data";
    const d = momentoAg(q), h = new Date(); h.setHours(0, 0, 0, 0);
    const dias = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - h) / 864e5);
    const nome = dias === 0 ? "hoje" : dias === 1 ? "amanhã" : dias === -1 ? "ontem" : d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
    return nome + (q.length > 10 ? " às " + q.slice(11, 16) : "");
  }
  async function carregarSec() {
    const c = ghConf(); if (!c) return;
    try {
      const r = await ghApi(c, c.dados, "/contents/secretaria.json");
      if (!r) { $("#ag-lista").innerHTML = '<p class="vazio">A agenda ainda não foi criada.</p>'; return; }
      SEC = JSON.parse(deB64(r.content)); SECsha = r.sha; desenharSec();
    } catch (e) { $("#ag-lista").innerHTML = '<p class="vazio">Não abri a agenda: ' + esc(e.message) + "</p>"; }
  }
  async function guardarSec(mudar) {
    const c = ghConf(); if (!c) return toast("Ligue a nuvem em Ajustes primeiro.");
    for (let tent = 0; tent < 2; tent++) {
      const r = await ghApi(c, c.dados, "/contents/secretaria.json"); SEC = JSON.parse(deB64(r.content)); SECsha = r.sha;
      mudar(SEC); SEC.em = Date.now();
      try { await ghApi(c, c.dados, "/contents/secretaria.json", { method: "PUT", body: JSON.stringify({ message: "Agenda pela plataforma", content: b64(JSON.stringify(SEC, null, 1)), sha: SECsha }) }); break; }
      catch (e) { if (tent) { toast("Não guardou: " + e.message); return; } }
    }
    await carregarSec();
  }
  function desenharSec() {
    if (!SEC) return;
    const agora = new Date();
    let ts = (SEC.tarefas || []).slice();
    ts = filtroAg === "feitos" ? ts.filter(t => t.feito) : ts.filter(t => !t.feito && (filtroAg === "todos" || (t.tipo || "trabalho") === filtroAg));
    ts.sort((a, b) => (!a.quando) - (!b.quando) || (momentoAg(a.quando) || 0) - (momentoAg(b.quando) || 0) || a.n - b.n);
    $("#ag-lista").innerHTML = ts.length ? ts.map(t => {
      const atr = t.quando && !t.feito && momentoAg(t.quando) < agora;
      return '<div class="ag-item' + (t.feito ? " feito" : "") + (atr ? " atrasado" : "") + '"><input type="checkbox" data-agf="' + t.n + '"' + (t.feito ? " checked" : "") + '><div class="tx"><b>' + t.n + "</b> · " + (t.tipo === "pessoal" ? "👤 " : "") + esc(t.texto) + "<br><small>" + quandoAg(t.quando) + "</small></div>" + '<button class="x" title="Tirar da agenda" data-agx="' + t.n + '">×</button></div>';
    }).join("") : '<p class="vazio">Nada aqui.</p>';
    $$("[data-agf]").forEach(el => el.onchange = () => guardarSec(s => { const t = s.tarefas.find(x => x.n == el.dataset.agf); if (t) t.feito = el.checked ? new Date().toISOString() : ""; }));
    $$("[data-agx]").forEach(el => el.onclick = () => { if (confirm("Tirar da agenda?")) guardarSec(s => { s.tarefas = s.tarefas.filter(x => x.n != el.dataset.agx); }); });
    const dv = (SEC.dividas || []).filter(d => !d.quitada);
    $("#ag-dividas").innerHTML = dv.map(d => '<div class="ag-dv"><div>' + esc(d.credor) + (d.obs ? "<small>" + esc(d.obs) + "</small>" : "") + "</div><b>" + reaisN(d.valor) + "</b></div>").join("") + '<div class="ag-tot">Total conhecido: ' + reaisN(dv.reduce((s, d) => s + (+d.valor || 0), 0)) + "</div>";
    const fx = SEC.fixas || [];
    $("#ag-fixas").innerHTML = fx.map(f => '<div class="ag-dv"><div>' + esc(f.nome) + (f.obs ? "<small>" + esc(f.obs) + "</small>" : "") + "</div><b>" + reaisN(f.valor) + "</b></div>").join("") + '<div class="ag-tot">Total por mês: ' + reaisN(fx.reduce((s, f) => s + (+f.valor || 0), 0)) + "</div>";
    $("#pj-lista").innerHTML = (SEC.projetos || []).map((p, i) => '<div class="pj"><h3>' + esc(p.nome) + '</h3><small>' + esc(p.situacao || "") + '</small><span class="st ' + (p.no_ar === true ? "ok" : p.no_ar === false ? "fora" : "nd") + '" id="pj-st-' + i + '">' + (p.no_ar === true ? "● no ar" : p.no_ar === false ? "● fora do ar" : "● não conferido") + '</span><div class="lk">' + (p.site ? '<a href="' + esc(p.site) + '" target="_blank" rel="noopener">Abrir site</a>' : "") + (p.painel ? '<a href="' + esc(p.painel) + '" target="_blank" rel="noopener">Painel</a>' : "") + "</div></div>").join("");
  }
  $$("[data-tela=agenda] .ag-filtros button").forEach(b => b.onclick = () => { filtroAg = b.dataset.f; $$("[data-tela=agenda] .ag-filtros button").forEach(x => x.classList.toggle("ativo", x === b)); desenharSec(); });
  $("#ag-recarregar").onclick = carregarSec;
  $("#ag-add").onclick = () => {
    const texto = $("#ag-texto").value.trim(); if (!texto) return toast("Escreva o compromisso.");
    const q = $("#ag-quando").value || "", tipo = $("#ag-tipo").value;
    guardarSec(s => { s.seq = (s.seq || 0) + 1; s.tarefas.push({ n: s.seq, texto, quando: q.slice(0, 16), criado: new Date().toISOString(), feito: "", avisos: {}, origem: "plataforma", tipo }); }).then(() => { $("#ag-texto").value = ""; $("#ag-quando").value = ""; toast("Anotado. A secretária vai lembrar."); });
  };
  $("#pj-checar").onclick = () => (SEC && SEC.projetos || []).forEach((p, i) => {
    const el = $("#pj-st-" + i); if (!p.site || !el) return; el.className = "st nd"; el.textContent = "● conferindo…";
    fetch(p.site, { mode: "no-cors", cache: "no-store" }).then(() => { el.className = "st ok"; el.textContent = "● no ar"; }).catch(() => { el.className = "st fora"; el.textContent = "● fora do ar"; });
  });
  $$("#menu button").forEach(b => b.addEventListener("click", () => { if (["agenda", "projetos"].includes(b.dataset.aba)) carregarSec(); }));

  // Início
  if (sessionStorage.getItem("ag_aberto") && temSenha()) { $("#trava").hidden = true; $("#app").hidden = false; desenhar(); puxarNuvem(true); }
  else prepararTrava(false);
  // ---------- Ponte para o módulo financeiro (financeiro.js) ----------
  window.AGP = { get D() { return D; }, salvar, abrir, fechar, toast, cli, esc, id, hoje, dataBR, opt, soNumeros, $, $$, SERVICOS };
})();
