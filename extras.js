// Extras da plataforma: avisos no menu, dinheiro mês a mês, próximos recebimentos,
// planilha para o contador e trava automática quando o aparelho fica parado.
(function () {
  const P = window.AGP, F = window.AGF; if (!P || !F) return;
  const { $, $$, esc, hoje, dataBR, toast } = P;
  const brl = v => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const situacao = f => f.paga ? "paga" : f.cancelada ? "cancelada" : f.venc < hoje() ? "vencida" : "aberta";
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const nomeCli = id => { const c = P.cli(id); return c.empresa || c.nome; };

  // Blocos novos no Resumo
  const resumo = $("[data-tela=resumo]");
  const caixa = document.createElement("div");
  caixa.className = "duas";
  caixa.innerHTML = '<div class="bloco"><h2>Dinheiro mês a mês <small class="leg"><i class="l-rec"></i>recebido <i class="l-prev"></i>a receber</small></h2><div id="ex-grafico"></div></div>' +
    '<div class="bloco"><h2>Próximos recebimentos <button class="link" data-ir2="faturas">todas →</button></h2><div id="ex-proximos"></div></div>';
  resumo.insertBefore(caixa, resumo.querySelector(".duas"));
  $$("[data-ir2]", caixa).forEach(b => b.onclick = () => $('#menu button[data-aba="' + b.dataset.ir2 + '"]').click());

  function selo(aba, n, alerta) {
    const b = $('#menu button[data-aba="' + aba + '"]'); if (!b) return;
    let s = $(".selo-n", b);
    if (!n) { if (s) s.remove(); return; }
    if (!s) { s = document.createElement("span"); b.appendChild(s); }
    s.className = "selo-n" + (alerta ? " alerta" : ""); s.textContent = n;
  }

  function desenharExtras() {
    const D = P.D, fs = (D.faturas || []).filter(f => !f.cancelada), h = hoje();

    // Avisos no menu
    const vencidas = fs.filter(f => situacao(f) === "vencida").length;
    const retornar = (D.atendimentos || []).filter(a => !["fechado", "perdido"].includes(a.etapa) && a.proximo && a.proximo <= h).length;
    const notas = fs.filter(f => f.paga && !f.nf).length;
    selo("faturas", vencidas || notas, !!vencidas);
    selo("funil", retornar, true);
    const bf = $('#menu button[data-aba="faturas"]');
    if (bf) bf.title = (vencidas ? vencidas + " fatura(s) vencida(s). " : "") + (notas ? notas + " nota(s) para emitir." : "");

    // Gráfico: 6 meses (4 para trás, este e o próximo)
    const base = new Date(+h.slice(0, 4), +h.slice(5, 7) - 1, 1), meses = [];
    for (let i = -4; i <= 1; i++) { const d = new Date(base.getFullYear(), base.getMonth() + i, 1); meses.push(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0")); }
    const dados = meses.map(m => ({
      m,
      rec: fs.filter(f => (f.paga || "").startsWith(m)).reduce((s, f) => s + f.valor, 0),
      prev: fs.filter(f => !f.paga && f.venc.startsWith(m)).reduce((s, f) => s + f.valor, 0)
    }));
    const max = Math.max(1, ...dados.map(d => d.rec + d.prev));
    $("#ex-grafico").innerHTML = '<div class="graf">' + dados.map(d => {
      const tot = d.rec + d.prev, este = d.m === h.slice(0, 7);
      return '<div class="gcol' + (este ? " este" : "") + '" title="' + MESES[+d.m.slice(5) - 1] + "/" + d.m.slice(0, 4) + ": recebido " + brl(d.rec) + ", a receber " + brl(d.prev) + '">' +
        '<small class="gval">' + (tot ? brl(tot).replace("R$", "").trim() : "") + "</small>" +
        '<div class="gbar"><i class="prev" style="height:' + (d.prev / max * 100) + '%"></i><i class="rec" style="height:' + (d.rec / max * 100) + '%"></i></div>' +
        "<span>" + MESES[+d.m.slice(5) - 1] + "</span></div>";
    }).join("") + "</div>";

    // Próximos recebimentos (vencidas primeiro)
    const prox = fs.filter(f => !f.paga).sort((a, b) => a.venc.localeCompare(b.venc)).slice(0, 6);
    $("#ex-proximos").innerHTML = prox.length ? prox.map(f => {
      const venc = f.venc < h, dias = Math.round((new Date(f.venc + "T12:00") - new Date(h + "T12:00")) / 864e5);
      const quando = venc ? "venceu há " + -dias + " dia(s)" : dias === 0 ? "vence hoje" : dias === 1 ? "vence amanhã" : "vence em " + dataBR(f.venc);
      return '<div class="linha-item" data-exf="' + f.id + '"><div><strong>' + esc(nomeCli(f.clienteId)) + "</strong><br><small>" + esc(f.numero) + " · " + esc(f.desc) + '</small></div><div class="dir"><b>' + brl(f.valor) + "</b><br><small" + (venc || dias === 0 ? ' class="atrasado"' : "") + ">" + quando + "</small></div></div>";
    }).join("") : '<p class="vazio">Nenhuma fatura em aberto.</p>';
    $$("[data-exf]").forEach(el => el.onclick = () => F.abrirFatura(P.D.faturas.find(f => f.id === el.dataset.exf)));
  }

  // Liga no redesenho da plataforma
  const orig = F.desenhar;
  F.desenhar = function () { orig.apply(this, arguments); try { desenharExtras(); } catch (e) { console.error(e); } };

  // Planilha para o contador (abre no Excel)
  const btnCsv = document.createElement("button");
  btnCsv.className = "btn claro"; btnCsv.textContent = "Planilha (Excel)";
  btnCsv.title = "Baixa as faturas numa planilha para o contador";
  $("[data-tela=faturas] .th-acoes").prepend(btnCsv);
  btnCsv.onclick = () => {
    const D = P.D, cel = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const linhas = [["Fatura", "Cliente", "CNPJ/CPF", "Descrição", "Emissão", "Vencimento", "Valor", "Situação", "Pago em", "Forma", "Nota fiscal", "Código do serviço"]];
    (D.faturas || []).slice().sort((a, b) => a.venc.localeCompare(b.venc)).forEach(f => {
      const c = P.cli(f.clienteId);
      linhas.push([f.numero, c.razao || c.empresa || c.nome, c.doc || "", f.desc, dataBR(f.emissao), dataBR(f.venc), (Number(f.valor) || 0).toFixed(2).replace(".", ","), { paga: "Paga", aberta: "Em aberto", vencida: "Vencida", cancelada: "Cancelada" }[situacao(f)], dataBR(f.paga), f.forma || "", f.nf || "", f.codigo || ""]);
    });
    const csv = "﻿" + linhas.map(l => l.map(cel).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "faturas-agencia-" + hoje() + ".csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast("Planilha baixada.");
  };

  // Trava sozinha depois de 30 minutos parado
  const LIMITE = 30 * 60 * 1000; let ultimo = Date.now();
  ["click", "keydown", "touchstart", "scroll"].forEach(ev => addEventListener(ev, () => { ultimo = Date.now(); }, { passive: true, capture: true }));
  setInterval(() => {
    if ($("#app").hidden || Date.now() - ultimo < LIMITE) return;
    sessionStorage.removeItem("ag_aberto"); location.reload();
  }, 30000);

  // Sem internet: avisa e continua salvando no aparelho
  const faixa = document.createElement("div");
  faixa.id = "sem-net"; faixa.hidden = navigator.onLine;
  faixa.textContent = "Sem internet. Pode continuar usando: tudo fica salvo neste aparelho.";
  document.body.prepend(faixa);
  addEventListener("offline", () => { faixa.hidden = false; });
  addEventListener("online", () => { faixa.hidden = true; toast("Internet de volta."); });

  desenharExtras();
})();
