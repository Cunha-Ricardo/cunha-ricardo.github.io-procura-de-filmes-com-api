// Configuração da API do TMDB (https://www.themoviedb.org/)
const API_KEY = '3fd2be6f0c70a2a598f084ddfb75487c'
const API_BASE = 'https://api.themoviedb.org/3'
const IDIOMA = 'pt-BR'
const IMG_POSTER = 'https://image.tmdb.org/t/p/w500'
const IMG_FUNDO = 'https://image.tmdb.org/t/p/w1280'

const NOMES_LISTAS = {
  popular: 'Filmes populares',
  top_rated: 'Mais bem avaliados',
  now_playing: 'Em cartaz',
  upcoming: 'Em breve',
}

const main = document.getElementById('main')
const form = document.getElementById('form')
const search = document.getElementById('search')
const tituloSecao = document.getElementById('titulo-secao')
const mensagem = document.getElementById('mensagem')
const botaoMais = document.getElementById('carregar-mais')
const filtros = document.getElementById('filtros')
const logo = document.getElementById('logo')
const dialogo = document.getElementById('detalhes')
const conteudoDetalhes = document.getElementById('detalhes-conteudo')
const botaoFechar = document.getElementById('fechar')

// Estado atual: o que está sendo exibido e em qual página
const estado = {
  tipo: 'lista', // 'lista' ou 'busca'
  valor: 'popular', // nome da lista ou termo pesquisado
  pagina: 1,
  totalPaginas: 1,
  carregando: false,
  requisicao: 0, // usado para descartar respostas antigas
}

// ---------- Utilitários ----------

function montarUrl(caminho, params = {}) {
  const url = new URL(API_BASE + caminho)
  url.searchParams.set('api_key', API_KEY)
  url.searchParams.set('language', IDIOMA)
  for (const [chave, valor] of Object.entries(params)) {
    url.searchParams.set(chave, valor)
  }
  return url.toString()
}

async function buscarJson(url) {
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Erro ${res.status} ao consultar a API`)
  }
  return res.json()
}

// Evita que textos vindos da API sejam interpretados como HTML
function escapar(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatarNota(nota) {
  return typeof nota === 'number' && nota > 0 ? nota.toFixed(1).replace('.', ',') : '–'
}

function classePorNota(nota) {
  if (!nota) return 'sem-nota'
  if (nota >= 8) return 'green'
  if (nota >= 5) return 'orange'
  return 'red'
}

function formatarAno(data) {
  return data ? data.slice(0, 4) : ''
}

function formatarData(data) {
  if (!data) return 'Data desconhecida'
  const [ano, mes, dia] = data.split('-')
  return `${dia}/${mes}/${ano}`
}

function formatarDuracao(minutos) {
  if (!minutos) return ''
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`
}

function mostrarMensagem(texto) {
  mensagem.textContent = texto
  mensagem.hidden = !texto
}

// ---------- Carregamento de filmes ----------

function urlAtual() {
  if (estado.tipo === 'busca') {
    return montarUrl('/search/movie', {
      query: estado.valor,
      page: estado.pagina,
      include_adult: 'false',
    })
  }
  return montarUrl(`/movie/${estado.valor}`, { page: estado.pagina, region: 'BR' })
}

async function carregarFilmes({ acrescentar = false } = {}) {
  const id = ++estado.requisicao
  estado.carregando = true
  botaoMais.disabled = true
  botaoMais.textContent = 'Carregando…'

  if (!acrescentar) {
    main.innerHTML = ''
    mostrarMensagem('Carregando filmes…')
    main.setAttribute('aria-busy', 'true')
  }

  try {
    const dados = await buscarJson(urlAtual())
    if (id !== estado.requisicao) return // chegou uma resposta mais nova

    estado.totalPaginas = Math.min(dados.total_pages || 1, 500)
    const filmes = dados.results || []

    if (!acrescentar && filmes.length === 0) {
      mostrarMensagem(
        estado.tipo === 'busca'
          ? `Nenhum filme encontrado para "${estado.valor}".`
          : 'Nenhum filme disponível no momento.'
      )
    } else {
      mostrarMensagem('')
    }

    mostrarFilmes(filmes)
  } catch (erro) {
    if (id !== estado.requisicao) return
    console.error(erro)
    mostrarMensagem(
      'Não foi possível carregar os filmes. Verifique sua conexão e tente novamente.'
    )
  } finally {
    if (id === estado.requisicao) {
      estado.carregando = false
      main.removeAttribute('aria-busy')
      botaoMais.disabled = false
      botaoMais.textContent = 'Carregar mais'
      botaoMais.hidden = estado.pagina >= estado.totalPaginas || main.children.length === 0
    }
  }
}

function mostrarFilmes(filmes) {
  const fragmento = document.createDocumentFragment()

  filmes.forEach((filme) => {
    const { id, title, poster_path, vote_average, overview, release_date } = filme

    const card = document.createElement('article')
    card.className = 'movie'
    card.tabIndex = 0
    card.dataset.id = id
    card.setAttribute('aria-label', `${title}. Ver detalhes`)

    const poster = poster_path
      ? `<img src="${IMG_POSTER + poster_path}" alt="Pôster de ${escapar(title)}" loading="lazy">`
      : `<div class="sem-poster" aria-hidden="true"><span>🎬</span>Sem imagem</div>`

    card.innerHTML = `
      ${poster}
      <div class="movie-info">
        <h3>${escapar(title)}${release_date ? ` <small>(${formatarAno(release_date)})</small>` : ''}</h3>
        <span class="${classePorNota(vote_average)}" title="Nota média">${formatarNota(vote_average)}</span>
      </div>
      <div class="overview">
        <h3>Sinopse</h3>
        <p>${overview ? escapar(overview) : 'Sinopse não disponível em português.'}</p>
        <span class="ver-mais">Clique para ver detalhes</span>
      </div>
    `
    fragmento.appendChild(card)
  })

  main.appendChild(fragmento)
}

// ---------- Detalhes do filme ----------

async function abrirDetalhes(id) {
  conteudoDetalhes.innerHTML = '<p class="carregando">Carregando detalhes…</p>'
  if (!dialogo.open) dialogo.showModal()

  try {
    const filme = await buscarJson(
      montarUrl(`/movie/${id}`, { append_to_response: 'videos,credits' })
    )
    conteudoDetalhes.innerHTML = montarDetalhes(filme)
  } catch (erro) {
    console.error(erro)
    conteudoDetalhes.innerHTML =
      '<p class="carregando">Não foi possível carregar os detalhes deste filme.</p>'
  }
}

function montarDetalhes(filme) {
  const generos = (filme.genres || []).map((g) => escapar(g.name)).join(', ')
  const elenco = (filme.credits?.cast || [])
    .slice(0, 6)
    .map((p) => escapar(p.name))
    .join(', ')
  const direcao = (filme.credits?.crew || [])
    .filter((p) => p.job === 'Director')
    .map((p) => escapar(p.name))
    .join(', ')
  const trailer = (filme.videos?.results || []).find(
    (v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser')
  )

  const fundo = filme.backdrop_path
    ? `style="background-image: linear-gradient(to bottom, rgba(16,24,32,.35), #101820), url('${IMG_FUNDO + filme.backdrop_path}')"`
    : ''

  const poster = filme.poster_path
    ? `<img class="detalhes-poster" src="${IMG_POSTER + filme.poster_path}" alt="Pôster de ${escapar(filme.title)}">`
    : ''

  const linhas = [
    ['Lançamento', formatarData(filme.release_date)],
    ['Duração', formatarDuracao(filme.runtime)],
    ['Gêneros', generos],
    ['Direção', direcao],
    ['Elenco', elenco],
    ['Título original', filme.original_title !== filme.title ? escapar(filme.original_title) : ''],
  ]
    .filter(([, valor]) => valor)
    .map(([rotulo, valor]) => `<dt>${rotulo}</dt><dd>${valor}</dd>`)
    .join('')

  return `
    <div class="detalhes-topo" ${fundo}>
      ${poster}
      <div>
        <h2 id="detalhes-titulo">${escapar(filme.title)}</h2>
        ${filme.tagline ? `<p class="tagline">${escapar(filme.tagline)}</p>` : ''}
        <p class="nota-grande">
          <span class="${classePorNota(filme.vote_average)}">${formatarNota(filme.vote_average)}</span>
          <small>${filme.vote_count || 0} votos</small>
        </p>
      </div>
    </div>
    <div class="detalhes-corpo">
      <h3>Sinopse</h3>
      <p>${filme.overview ? escapar(filme.overview) : 'Sinopse não disponível em português.'}</p>
      <dl>${linhas}</dl>
      ${
        trailer
          ? `<a class="botao" href="https://www.youtube.com/watch?v=${encodeURIComponent(trailer.key)}" target="_blank" rel="noopener">▶ Assistir trailer</a>`
          : ''
      }
    </div>
  `
}

// ---------- Eventos ----------

function mudarPara(tipo, valor) {
  estado.tipo = tipo
  estado.valor = valor
  estado.pagina = 1
  estado.totalPaginas = 1

  tituloSecao.textContent =
    tipo === 'busca' ? `Resultados para "${valor}"` : NOMES_LISTAS[valor]

  filtros.querySelectorAll('.chip').forEach((chip) => {
    const ativo = tipo === 'lista' && chip.dataset.lista === valor
    chip.classList.toggle('ativo', ativo)
    chip.setAttribute('aria-pressed', String(ativo))
  })

  carregarFilmes()
}

form.addEventListener('submit', (e) => {
  e.preventDefault()
  const termo = search.value.trim()

  if (termo) {
    mudarPara('busca', termo)
    search.blur()
  } else {
    mudarPara('lista', 'popular')
  }
})

filtros.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip')
  if (!chip) return
  search.value = ''
  mudarPara('lista', chip.dataset.lista)
})

logo.addEventListener('click', (e) => {
  e.preventDefault()
  search.value = ''
  mudarPara('lista', 'popular')
  window.scrollTo({ top: 0, behavior: 'smooth' })
})

botaoMais.addEventListener('click', () => {
  if (estado.carregando || estado.pagina >= estado.totalPaginas) return
  estado.pagina++
  carregarFilmes({ acrescentar: true })
})

main.addEventListener('click', (e) => {
  const card = e.target.closest('.movie')
  if (card) abrirDetalhes(card.dataset.id)
})

main.addEventListener('keydown', (e) => {
  const card = e.target.closest('.movie')
  if (card && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault()
    abrirDetalhes(card.dataset.id)
  }
})

botaoFechar.addEventListener('click', () => dialogo.close())

// Fecha o diálogo ao clicar fora dele
dialogo.addEventListener('click', (e) => {
  if (e.target === dialogo) dialogo.close()
})

// Carrega os filmes populares ao abrir a página
mudarPara('lista', 'popular')
