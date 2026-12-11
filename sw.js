// Funciona sem internet: guarda uma cópia do site e do painel no aparelho.
// Com internet, busca sempre a versão nova (e atualiza a cópia); sem internet, usa a cópia.
// Ao mudar a lista de arquivos, suba o número da VERSAO.
const VERSAO = "agt-v3";
const ARQUIVOS = [
  "./", "index.html", "painel.html", "404.html",
  "painel.css", "painel.js", "financeiro.js", "extras.js", "cobranca.js", "contratos.js", "arquivo.js", "nota.js",
  "config.js", "trabalhos-publicados.js", "manifest.json",
  "marca/favicon.png", "marca/logo-branco.png", "marca/icone-192.png", "marca/icone-512.png"
];
const FONTES = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => Promise.all(ARQUIVOS.map(a => c.add(new Request(a, { cache: "reload" })).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const url = new URL(r.url);

  // Letras do Google: usa a cópia guardada (mudam quase nunca)
  if (FONTES.test(r.url)) {
    e.respondWith(caches.open(VERSAO).then(c => c.match(r).then(m => m || fetch(r).then(resp => { c.put(r, resp.clone()); return resp; }).catch(() => m))));
    return;
  }
  // Só os arquivos do próprio site (a nuvem do GitHub e o WhatsApp não passam por aqui)
  if (url.origin !== self.location.origin) return;

  e.respondWith(
    fetch(r).then(resp => {
      if (resp.ok) { const copia = resp.clone(); caches.open(VERSAO).then(c => c.put(r, copia)); }
      return resp;
    }).catch(() =>
      caches.match(r, { ignoreSearch: true }).then(m => m ||
        (r.mode === "navigate" ? caches.match(url.pathname.endsWith("painel.html") ? "painel.html" : "index.html", { ignoreSearch: true }) : undefined)
      ).then(m => m || new Response("Sem internet e sem cópia guardada deste arquivo.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }))
    )
  );
});
