// consumidor.js - Agenda de Bloquinhos 2026

const ITENS_POR_PAGINA = 20;
let eventosCache = [];
let paginaAtual = 1;
let tabAtual = 'todos';
let favoritos = JSON.parse(localStorage.getItem('favoritosBloquinhos') || '[]');
let eventosFiltrados = [];

const container = document.getElementById("eventosContainer");
const citySelect = document.getElementById("citySelect");
const searchInput = document.getElementById("searchInput");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const pageInfo = document.getElementById("pageInfo");

// Mapa de arquivos JSON
const arquivosPorCidade = {
  "São Paulo":        "sao-paulo.json",
  "Rio de Janeiro":   "rio-de-janeiro.json",
  "Belo Horizonte":   "belo-horizonte.json",
  "Salvador":         "salvador.json",
  "Recife e Olinda":  "recife-olinda.json",
  "Brasília":         "brasilia.json",
  "Fortaleza":        "fortaleza.json",
  "Porto Alegre":     "porto-alegre.json",
  "Aracaju":          "aracaju.json"
};

let cacheCidades = {}; // cache por cidade

async function carregarEventosDaCidade(cidade) {
  const arquivo = arquivosPorCidade[cidade];
  if (!arquivo) {
    container.innerHTML = "<p>Cidade não encontrada.</p>";
    return;
  }

  try {
    container.innerHTML = "<p class='loading'>Carregando bloquinhos de " + cidade + "...</p>";

    let dados;
    if (cacheCidades[cidade]) {
      dados = cacheCidades[cidade];
    } else {
      const resposta = await fetch(`data/${arquivo}`);
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      dados = await resposta.json();
      cacheCidades[cidade] = dados;
    }

    eventosCache = ordenarPorData(dados);
    eventosFiltrados = eventosCache; // inicial

    paginaAtual = 1;
    atualizarFiltroDias();
    atualizarContadorHojeAmanha();
    atualizarFavoritosVisual();

    if (tabAtual === 'agenda') {
      renderizarMinhaAgenda();
    } else {
      renderizar(eventosCache);
    }

  } catch (err) {
    console.error("Erro ao carregar:", err);
    container.innerHTML = "<p style='color:red'>Erro ao carregar os bloquinhos. Verifique o console.</p>";
  }
}

// ── Funções de ordenação e renderização ──
function ordenarPorData(lista) {
  return [...lista].sort((a, b) => new Date(a.date_time) - new Date(b.date_time));
}

function renderizar(lista) {
  container.innerHTML = "";

  if (!lista?.length) {
    container.innerHTML = "<p class='no-results'>Nenhum bloquinho encontrado 😴</p>";
    atualizarPaginacao(0);
    return;
  }

  const inicio = (paginaAtual - 1) * ITENS_POR_PAGINA;
  const pagina = lista.slice(inicio, inicio + ITENS_POR_PAGINA);

  pagina.forEach(ev => container.appendChild(criarCard(ev)));

  atualizarPaginacao(lista.length);
  atualizarFavoritosVisual(); // atualiza estrelas após render
}

function criarCard(evento) {
  const data = new Date(evento.date_time);
  const formatada = data.toLocaleString("pt-BR", {
    weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
  }).replace(",", " •");

  const enderecoCod = encodeURIComponent(evento.complete_address || '');
  const textoWhats = encodeURIComponent(
    `🎉 ${evento.title}\n📅 ${formatada}\n📍 ${evento.complete_address || 'Local não informado'}\n${window.location.href}`
  );

  const btnMapa = evento.complete_address?.trim() ?
    `<a href="https://www.google.com/maps/search/?api=1&query=${enderecoCod}" target="_blank" class="btn-mapa">📍 Ver no Mapa</a>` : '';

  const card = document.createElement("article");
  card.className = "evento-card";
  card.innerHTML = `
    <h3>
      ${evento.title}
      <button class="btn-favorito ${isFavorito(evento.title) ? 'active' : ''}" 
              data-titulo="${evento.title}"
              title="${isFavorito(evento.title) ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}">
        ${isFavorito(evento.title) ? '★' : '☆'}
      </button>
    </h3>
    <div class="meta">
      <time datetime="${evento.date_time}">${formatada}</time>
      <span class="local">📍 ${evento.complete_address || 'Endereço não informado'}</span>
    </div>
    <p class="descricao">${evento.description || ''}</p>
    <div style="display:flex; gap:1rem; flex-wrap:wrap; margin-top:1rem;">
      ${btnMapa}
      <a href="https://wa.me/?text=${textoWhats}" target="_blank" class="btn-whatsapp">
        Compartilhar no WhatsApp
      </a>
    </div>
  `;

  card.querySelector('.btn-favorito').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFavorito(evento.title);
  });

  return card;
}

// ── Favoritos ──
function toggleFavorito(titulo) {
  if (favoritos.includes(titulo)) {
    favoritos = favoritos.filter(t => t !== titulo);
  } else {
    favoritos.push(titulo);
  }
  localStorage.setItem('favoritosBloquinhos', JSON.stringify(favoritos));
  atualizarFavoritosVisual();

  if (tabAtual === 'agenda') {
    renderizarMinhaAgenda();
  }
}

function isFavorito(titulo) {
  return favoritos.includes(titulo);
}

function atualizarFavoritosVisual() {
  document.querySelectorAll('.btn-favorito').forEach(btn => {
    const titulo = btn.dataset.titulo;
    const ativo = isFavorito(titulo);
    btn.classList.toggle('active', ativo);
    btn.textContent = ativo ? '★' : '☆';
    btn.title = ativo ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
  });
}

function renderizarMinhaAgenda() {
  const lista = eventosCache.filter(ev => isFavorito(ev.title));
  renderizar(ordenarPorData(lista));
}

// ── Filtro por dia + contador ──
function atualizarFiltroDias() {
  const diasUnicos = [...new Set(eventosCache.map(ev => 
    new Date(ev.date_time).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  ))].sort();

  const select = document.getElementById('diaSelect');
  if (!select) return;

  select.innerHTML = '<option value="">Todos os dias</option>';
  diasUnicos.forEach(dia => {
    const opt = document.createElement('option');
    opt.value = dia;
    opt.textContent = `Dia ${dia}`;
    select.appendChild(opt);
  });
}

function atualizarContadorHojeAmanha() {
  const hoje = new Date();
  const amanha = new Date(hoje);
  amanha.setDate(hoje.getDate() + 1);

  const hojeStr = hoje.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const amanhaStr = amanha.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

  const qtdHoje = eventosCache.filter(ev => 
    new Date(ev.date_time).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) === hojeStr
  ).length;

  const qtdAmanha = eventosCache.filter(ev => 
    new Date(ev.date_time).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) === amanhaStr
  ).length;

  const el = document.getElementById('contadorHoje');
  if (el) {
    el.innerHTML = `Hoje (${hojeStr}): <strong>${qtdHoje}</strong> • Amanhã (${amanhaStr}): <strong>${qtdAmanha}</strong>`;
  }
}

// ── Paginação ──
function atualizarPaginacao(total) {
  const paginas = Math.ceil(total / ITENS_POR_PAGINA);
  pageInfo.textContent = total ? `pág. ${paginaAtual} / ${paginas}` : "";
  prevBtn.disabled = paginaAtual <= 1;
  nextBtn.disabled = paginaAtual >= paginas || paginas === 0;
}

// ── Eventos de interface ──
citySelect.addEventListener("change", () => {
  carregarEventosDaCidade(citySelect.value);
});

let timeoutBusca;
searchInput.addEventListener("input", () => {
  clearTimeout(timeoutBusca);
  timeoutBusca = setTimeout(() => {
    paginaAtual = 1;
    const termo = searchInput.value.trim().toLowerCase();
    const filtrados = eventosCache.filter(ev =>
      [ev.title, ev.description || '', ev.complete_address || '']
        .some(texto => texto.toLowerCase().includes(termo))
    );
    eventosFiltrados = filtrados;
    renderizar(filtrados);
  }, 300);
});

prevBtn.addEventListener("click", () => {
  if (paginaAtual > 1) {
    paginaAtual--;
    renderizar(tabAtual === 'agenda' ? eventosCache.filter(ev => isFavorito(ev.title)) : eventosFiltrados);
  }
});

nextBtn.addEventListener("click", () => {
  const listaAtual = tabAtual === 'agenda' 
    ? eventosCache.filter(ev => isFavorito(ev.title))
    : eventosFiltrados;
  if (paginaAtual < Math.ceil(listaAtual.length / ITENS_POR_PAGINA)) {
    paginaAtual++;
    renderizar(listaAtual);
  }
});

// Tabs
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    tabAtual = btn.dataset.tab;

    paginaAtual = 1;
    if (tabAtual === 'agenda') {
      renderizarMinhaAgenda();
    } else {
      renderizar(eventosFiltrados.length ? eventosFiltrados : eventosCache);
    }
  });
});

document.getElementById('diaSelect')?.addEventListener('change', (e) => {
  const dia = e.target.value;
  eventosFiltrados = dia 
    ? eventosCache.filter(ev => 
        new Date(ev.date_time).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) === dia
      )
    : eventosCache;
  paginaAtual = 1;
  renderizar(eventosFiltrados);
});

// Início
carregarEventosDaCidade(citySelect.value);