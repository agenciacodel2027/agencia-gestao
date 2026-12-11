// Robô da nota fiscal (08/12/2026). Conversa com o robô do PC (Meu Contador, porta 8831).
// Regra da agência: a NFS-e só sai depois que o cliente DEVOLVE O CONTRATO ASSINADO e o PIX CAI NA CONTA ASAAS.
// O painel manda ao robô as faturas dos contratos assinados pelos dois; o robô confere o extrato do Asaas,
// emite a nota no Emissor Nacional (o login é do Marcão) e devolve: "caiu o PIX" e "nota gerada".
// Fora do PC da agência (celular), o robô não responde e nada acontece.
(function () {
  const P = window.AGP; if (!P) return;
  const { toast, esc } = P;
  const ROBO = "http://127.0.0.1:8831";
  const brl = v => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  let online = false, ultimo = {};

  function avisar(titulo, texto) {
    toast(titulo + ": " + texto);
    if ("Notification" in window && Notification.permission === "granted") try { new Notification(titulo, { body: texto, icon: "icone-192.png" }); } catch (e) {}
  }

  function faturasProntas() {
    const D = P.D, saida = [];
    (D.pedidos || []).filter(p => p.contratoEtapa === "cliente").forEach(p => {
      (D.faturas || []).filter(f => f.pedidoId === p.id && !f.cancelada && !f.nf && Number(f.valor) > 0).forEach(f => {
        const c = P.cli(f.clienteId) || {};
        saida.push({ fatura_id: f.id, fatura: f.numero, cliente: c.empresa || c.nome || "", doc: c.doc || "", razao: c.razao || c.empresa || c.nome || "",
          email: c.email || "", endereco: c.endereco || "", codigo: f.codigo || "", desc: f.desc || "", valor: Number(f.valor), venc: f.venc || "", contrato_ok: true });
      });
    });
    return saida;
  }

  async function sincronizar() {
    try {
      for (const n of faturasProntas()) {
        const chave = JSON.stringify(n);
        if (ultimo[n.fatura_id] === chave) continue;
        await fetch(ROBO + "/nota", { method: "POST", headers: { "Content-Type": "application/json" }, body: chave });
        ultimo[n.fatura_id] = chave;
      }
      const j = await fetch(ROBO + "/fila").then(r => r.json());
      online = true;
      let mudou = false;
      (j.notas || []).forEach(n => {
        const f = (P.D.faturas || []).find(x => x.id === n.chave); if (!f) return;
        f.robo = { situacao: n.situacao, falta: n.falta || "", msg: n.msg || "", numero: n.numero || "" };
        const c = P.cli(f.clienteId) || {}, nome = c.empresa || c.nome || "Cliente";
        if (n.asaas_ok && !f.paga) {
          f.paga = n.pago; f.forma = "PIX"; mudou = true;
          avisar("💰 Caiu o PIX", nome + " pagou " + brl(f.valor) + " (fatura " + f.numero + ") na conta Asaas.");
        }
        if (n.situacao === "emitida" && !f.nf) {
          f.nf = n.numero || "emitida"; f.nfData = n.emitida || P.hoje(); mudou = true;
          avisar("🧾 Nota fiscal gerada", "Nota " + (n.numero || "") + " de " + nome + " (" + brl(f.valor) + ") emitida e guardada na pasta do cliente.");
        }
      });
      window.AGNF.asaas = j.tem_chave ? j.asaas : "falta a chave do Asaas";
      if (mudou) P.salvar();
    } catch (e) { online = false; }
  }

  // Quadro dentro da tela "Emitir a nota" da fatura
  function mostrar(f, g) {
    const box = g.querySelector("#nf-robo"); if (!box) return;
    if (!online) { box.innerHTML = '<p class="sub">🤖 Robô da nota: desligado ou fora do PC da agência. Use os campos abaixo para emitir à mão.</p>'; return; }
    const r = f.robo || {}, p = (P.D.pedidos || []).find(x => x.id === f.pedidoId) || {};
    let txt;
    if (f.nf) txt = "Nota " + esc(f.nf) + " já emitida.";
    else if (p.contratoEtapa !== "cliente") txt = "Esperando o cliente devolver o contrato assinado. Depois disso o robô cuida da nota sozinho.";
    else if (r.situacao === "emitindo") txt = esc(r.msg || "Emitindo…");
    else if (r.falta) txt = "Esperando " + esc(r.falta) + ". Quando cair, o robô abre o emissor sozinho.";
    else txt = esc(r.msg || "Pronta para emitir.");
    box.innerHTML = '<div class="msg-pronta"><span class="rot">ROBÔ DA NOTA</span><span>' + txt + (window.AGNF.asaas ? " · Asaas: " + esc(window.AGNF.asaas) : "") + "</span></div>";
  }

  window.AGNF = { sincronizar, mostrar, asaas: "" };
  setTimeout(sincronizar, 2500);
  setInterval(sincronizar, 60000);
})();
