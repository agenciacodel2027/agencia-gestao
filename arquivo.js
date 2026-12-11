// Aba Arquivo (08/12/2026): todos os documentos de cada cliente, guardados na nuvem particular (repositório agencia-dados,
// pasta arquivos/) pelo robô arquivista do PC. Serve para baixar a 2ª via de qualquer aparelho, inclusive os contratos
// assinados no gov.br. Pedido, fatura, recibo e contrato também saem de novo pelos botões de imprimir de cada um.
(function () {
  const P = window.AGP; if (!P) return;
  const { $, $$, esc, toast } = P;
  const conf = () => { try { return JSON.parse(localStorage.getItem("ag_github")); } catch (e) { return null; } };
  const api = (c, caminho, accept) => fetch("https://api.github.com/repos/" + c.dono + "/" + c.dados + "/contents/" + caminho.split("/").map(encodeURIComponent).join("/"),
    { headers: { Authorization: "Bearer " + c.chave, Accept: accept || "application/vnd.github+json" }, cache: "no-store" });
  const CACHE = "ag_arquivo_indice"; // guarda a última lista para abrir sem internet

  const sec = document.createElement("section");
  sec.dataset.tela = "arquivo"; sec.hidden = true;
  sec.innerHTML = '<header class="th"><h1>Arquivo</h1></header>' +
    '<p class="sub">Os documentos de cada cliente, do jeito que estão nas pastas do PC: propostas, pedidos, contratos (também os assinados no gov.br), faturas, recibos e notas. O robô arquivista do PC manda uma cópia para cá sozinho. Toque no documento para baixar a 2ª via.</p>' +
    '<div class="bloco"><input id="arq-busca" type="search" placeholder="Procurar cliente ou documento" style="width:100%;margin-bottom:10px"><div id="arq-lista"></div><p class="sub" id="arq-info"></p></div>';
  $("main").appendChild(sec);

  const btn = document.createElement("button");
  btn.dataset.aba = "arquivo"; btn.innerHTML = "<span>🗂️ Arquivo</span>";
  ($('#menu button[data-aba="contratos"]') || $('#menu button[data-aba="pedidos"]')).after(btn);
  btn.onclick = () => {
    $$("#menu button").forEach(x => x.classList.toggle("ativo", x === btn));
    $$("[data-tela]").forEach(s => s.hidden = s.dataset.tela !== "arquivo");
    carregar();
  };

  let indice = (() => { try { return JSON.parse(localStorage.getItem(CACHE)) || null; } catch (e) { return null; } })();

  async function carregar() {
    desenhar();
    const c = conf();
    if (!c) { $("#arq-info").textContent = "Para ver o arquivo, ligue a nuvem em Ajustes (a mesma chave dos dados)."; return; }
    if (!navigator.onLine) { $("#arq-info").textContent = "Sem internet: mostrando a última lista guardada neste aparelho."; return; }
    $("#arq-info").textContent = "Buscando o arquivo…";
    try {
      const r = await api(c, "arquivos/indice.json", "application/vnd.github.raw");
      if (r.status === 404) { indice = { arquivos: [] }; $("#arq-info").textContent = "O robô arquivista ainda não mandou nenhum documento."; }
      else if (!r.ok) throw new Error("GitHub respondeu " + r.status);
      else { indice = await r.json(); localStorage.setItem(CACHE, JSON.stringify(indice)); $("#arq-info").textContent = "Atualizado " + (indice.em ? "pelo robô em " + new Date(indice.em).toLocaleString("pt-BR") : "agora") + "."; }
    } catch (e) { $("#arq-info").textContent = "Não deu para buscar o arquivo agora (" + e.message + "). Mostrando a última lista guardada."; }
    desenhar();
  }

  function desenhar() {
    const q = ($("#arq-busca").value || "").toLowerCase();
    const lista = ((indice && indice.arquivos) || []).filter(a => !q || (a.cliente + " " + a.nome + " " + a.pasta).toLowerCase().includes(q));
    if (!lista.length) { $("#arq-lista").innerHTML = '<p class="sub">' + (indice ? "Nenhum documento" + (q ? " com essa busca." : " ainda.") : "") + "</p>"; return; }
    const porCliente = {};
    lista.forEach(a => (porCliente[a.cliente] = porCliente[a.cliente] || []).push(a));
    $("#arq-lista").innerHTML = Object.keys(porCliente).sort().map(cli => {
      const docs = porCliente[cli].sort((a, b) => (a.pasta + a.nome).localeCompare(b.pasta + b.nome));
      return '<details class="arq-cli" open><summary><b>' + esc(cli) + "</b> <small>" + docs.length + " documento(s)</small></summary>" +
        docs.map(a => '<button class="arq-doc" data-c="' + esc(a.caminho) + '" data-n="' + esc(a.nome) + '"><span>' + (/assinado/i.test(a.nome) ? "✍️ " : "📄 ") + esc(a.nome) +
          "</span><small>" + esc(a.pasta) + " · " + new Date(a.data).toLocaleDateString("pt-BR") + "</small></button>").join("") + "</details>";
    }).join("");
  }

  sec.addEventListener("input", ev => { if (ev.target.id === "arq-busca") desenhar(); });
  sec.addEventListener("click", async ev => {
    const b = ev.target.closest(".arq-doc"); if (!b) return;
    const c = conf(); if (!c) return toast("Ligue a nuvem em Ajustes primeiro.");
    if (!navigator.onLine) return toast("Sem internet agora. No PC, o documento está na pasta do cliente.");
    toast("Baixando " + b.dataset.n + "…");
    try {
      const r = await api(c, b.dataset.c, "application/vnd.github.raw");
      if (!r.ok) throw new Error("GitHub respondeu " + r.status);
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a"); a.href = url; a.download = b.dataset.n; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) { toast("Não deu para baixar: " + e.message); }
  });

  const css = document.createElement("style");
  css.textContent = ".arq-cli{border:1px solid #0001;border-radius:14px;padding:6px 12px;margin:0 0 10px}.arq-cli summary{cursor:pointer;padding:8px 2px}.arq-cli summary small{color:#667;margin-left:6px}" +
    ".arq-doc{display:flex;width:100%;justify-content:space-between;gap:10px;align-items:center;text-align:left;background:none;border:0;border-top:1px solid #0000000d;padding:10px 4px;cursor:pointer;font:inherit;color:inherit}" +
    ".arq-doc:hover{background:#2f6bff0d}.arq-doc small{color:#667;white-space:nowrap}@media(max-width:600px){.arq-doc{flex-direction:column;align-items:flex-start}}";
  document.head.appendChild(css);
})();
