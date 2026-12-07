const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js');

/* ===== EDITE AQUI ===== */
const CONFIG = { nome: 'Seu Nome', email: 'seuemail@exemplo.com' };

/* Vídeos que todos vão ver depois de publicar o site.
   Coloque os arquivos numa pasta "videos" ao lado deste arquivo e liste aqui:
   { titulo: 'Meu vídeo', categoria: 'Vídeo curto', arquivo: 'videos/meu-video.mp4' } */
const VIDEOS_FIXOS = [
];
/* ====================== */

document.getElementById('logo').textContent = CONFIG.nome;
document.getElementById('rodape').textContent = '© ' + new Date().getFullYear() + ' ' + CONFIG.nome;
document.getElementById('email').textContent = CONFIG.email;
document.getElementById('copiar').onclick = async e => {
  const b = e.target;
  try { await navigator.clipboard.writeText(CONFIG.email); b.textContent = 'E-mail copiado'; }
  catch { b.textContent = 'Selecione e copie o e-mail'; }
  setTimeout(() => b.textContent = 'Copiar e-mail', 2200);
};

/* ---- armazenamento local (IndexedDB) ---- */
const abrirDB = () => new Promise((ok, erro) => {
  const r = indexedDB.open('portfolio-editor', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('videos', { keyPath: 'id', autoIncrement: true });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => erro(r.error);
});
const tx = async (modo, fn) => {
  const db = await abrirDB();
  return new Promise((ok, erro) => {
    const t = db.transaction('videos', modo), req = fn(t.objectStore('videos'));
    t.oncomplete = () => ok(req && req.result);
    t.onerror = () => erro(t.error);
  });
};
const listarSalvos = () => tx('readonly', s => s.getAll()).catch(() => []);

/* ---- tela ---- */
let filtro = 'Todos', urls = [];
const grade = document.getElementById('grade');

async function carregar() {
  urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
  const salvos = await listarSalvos();
  const itens = [
    ...VIDEOS_FIXOS.map(v => ({ ...v, src: v.arquivo, fixo: true })),
    ...salvos.map(v => { const u = URL.createObjectURL(v.blob); urls.push(u); return { id: v.id, titulo: v.titulo, categoria: v.categoria, src: u }; })
  ];
  desenhar(itens);
}

function desenhar(itens) {
  const cats = ['Todos', ...new Set(itens.map(i => i.categoria))];
  if (!cats.includes(filtro)) filtro = 'Todos';
  const f = document.getElementById('filtros');
  f.innerHTML = '';
  if (cats.length > 2) cats.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = c; b.setAttribute('aria-pressed', c === filtro);
    b.onclick = () => { filtro = c; desenhar(itens); };
    f.appendChild(b);
  });
  grade.innerHTML = '';
  const mostrar = itens.filter(i => filtro === 'Todos' || i.categoria === filtro);
  if (!mostrar.length) {
    grade.innerHTML = '<div class="vazio" style="grid-column:1/-1"><p>Os primeiros trabalhos estão sendo preparados. Volte em breve.</p></div>';
    return;
  }
  mostrar.forEach((i, n) => {
    const card = document.createElement('article');
    card.className = 'card';
    card.style.setProperty('--i', n);
    card.innerHTML = '<video class="thumb" preload="metadata" muted playsinline></video><div class="play"></div><div class="info"><h3></h3><span></span></div>';
    const v = card.querySelector('video');
    v.src = i.src + '#t=0.5';
    v.tabIndex = 0; v.setAttribute('role', 'button'); v.setAttribute('aria-label', 'Assistir ' + i.titulo);
    card.querySelector('h3').textContent = i.titulo;
    card.querySelector('span').textContent = i.categoria;
    const abrir = () => abrirModal(i);
    v.onclick = abrir;
    v.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } };
    if (!i.fixo) {
      const d = document.createElement('button');
      d.className = 'del'; d.type = 'button'; d.textContent = 'Remover';
      d.onclick = async () => { if (confirm('Remover "' + i.titulo + '" do portfólio?')) { await tx('readwrite', s => s.delete(i.id)); carregar(); } };
      card.appendChild(d);
    }
    interativo(card, v);
    grade.appendChild(card);
  });
}

/* ---- reprodutor ---- */
const modal = document.getElementById('modal'), player = document.getElementById('player');
function abrirModal(i) {
  player.src = i.src;
  document.getElementById('mtitulo').textContent = i.titulo;
  modal.showModal(); player.play().catch(() => {});
}
function fecharModal() { player.pause(); player.removeAttribute('src'); player.load(); modal.close(); }
document.getElementById('fechar').onclick = fecharModal;
modal.addEventListener('click', e => { if (e.target === modal) fecharModal(); });
modal.addEventListener('cancel', () => { player.pause(); });

/* ---- área do editor ---- */
document.getElementById('modo').onclick = () => {
  const ativo = document.body.classList.toggle('editor');
  document.getElementById('modo').textContent = ativo ? 'Sair da área do editor' : 'Área do editor';
};
document.getElementById('add').onclick = async () => {
  const arqs = [...document.getElementById('arq').files], msg = document.getElementById('msg');
  const tit = document.getElementById('tit').value.trim(), cat = document.getElementById('cat').value;
  if (!arqs.length) { msg.style.color = 'var(--pink)'; msg.textContent = 'Escolha pelo menos um vídeo.'; return; }
  try {
    for (const a of arqs) {
      const nome = (arqs.length === 1 && tit) ? tit : a.name.replace(/\.[^.]+$/, '');
      await tx('readwrite', s => s.add({ titulo: nome, categoria: cat, blob: a }));
    }
    msg.style.color = 'var(--teal)'; msg.textContent = arqs.length > 1 ? 'Vídeos adicionados.' : 'Vídeo adicionado.';
    document.getElementById('arq').value = ''; document.getElementById('tit').value = '';
    carregar();
  } catch { msg.style.color = 'var(--pink)'; msg.textContent = 'Não foi possível salvar. Tente um arquivo menor.'; }
  setTimeout(() => msg.textContent = '', 3500);
};

/* ===== animações e interações ===== */

/* título palavra por palavra */
const titulo = document.getElementById('titulo');
titulo.innerHTML = titulo.textContent.trim().split(' ')
  .map((p, n) => '<span class="palavra" style="--d:' + (n * 90) + 'ms">' + p + '</span>').join(' ');

/* trechos da linha do tempo crescem em sequência */
document.querySelectorAll('.clip').forEach((c, n) => c.style.setProperty('--k', n));

/* aparecer ao rolar */
const aparecer = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('visivel'); aparecer.unobserve(e.target); }
}), { threshold: .15 });
document.querySelectorAll('[data-reveal]').forEach(el => {
  el.style.transitionDelay = (el.dataset.delay || 0) + 'ms';
  aparecer.observe(el);
});

/* barra de progresso e topo */
const barra = document.getElementById('progresso'), topo = document.getElementById('topo');
function aoRolar() {
  const max = document.documentElement.scrollHeight - innerHeight;
  barra.style.transform = 'scaleX(' + (max > 0 ? scrollY / max : 0) + ')';
  topo.classList.toggle('rolou', scrollY > 20);
}
addEventListener('scroll', aoRolar, { passive: true });
aoRolar();

/* menu marca a seção atual */
const links = [...document.querySelectorAll('nav a')];
const secoes = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.forEach(a => a.classList.toggle('ativo', a.getAttribute('href') === '#' + e.target.id));
}), { rootMargin: '-45% 0px -50% 0px' });
document.querySelectorAll('main section').forEach(s => secoes.observe(s));

/* brilho que segue o mouse no topo */
const hero = document.querySelector('.hero');
hero.addEventListener('pointermove', e => {
  const r = hero.getBoundingClientRect();
  hero.style.setProperty('--mx', (e.clientX - r.left) + 'px');
  hero.style.setProperty('--my', (e.clientY - r.top) + 'px');
});

/* arrastar o cursor da linha do tempo com o mouse */
const tl = document.querySelector('.timeline'), cursor = tl.querySelector('.playhead');
tl.addEventListener('pointermove', e => {
  const r = tl.getBoundingClientRect();
  cursor.style.animation = 'none';
  cursor.style.left = Math.max(0, Math.min(r.width, e.clientX - r.left)) + 'px';
});

/* botões que seguem o mouse */
if (!reduz) document.querySelectorAll('.btn').forEach(b => {
  b.addEventListener('pointermove', e => {
    const r = b.getBoundingClientRect();
    b.style.transform = 'translate(' + (e.clientX - r.left - r.width / 2) * .18 + 'px,' + (e.clientY - r.top - r.height / 2) * .28 + 'px)';
  });
  b.addEventListener('pointerleave', () => b.style.transform = '');
});

/* cards: prévia ao passar o mouse e inclinação */
function interativo(card, v) {
  card.addEventListener('mouseenter', () => { v.currentTime = 0; v.play().catch(() => {}); });
  card.addEventListener('mouseleave', () => { v.pause(); v.currentTime = .5; card.style.transform = ''; });
  if (!reduz) card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    card.style.transform = 'perspective(800px) rotateY(' + x * 8 + 'deg) rotateX(' + (-y * 8) + 'deg) translateY(-4px)';
  });
}

carregar();
