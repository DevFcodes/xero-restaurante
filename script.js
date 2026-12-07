// Preencha os campos vazios com os dados confirmados pelo Xero.
const CONFIG = {
  nome: 'Xero Restaurante e Bar',
  nomeCurto: 'Xero',
  introducao: 'Veja o cardápio, encontre o Xero no mapa e tire dúvidas pelo WhatsApp.',
  sobre: 'O Xero é um restaurante e bar.',
  cardapioIntroducao: 'Consulte o que tem na casa pelo WhatsApp.',
  contatoTitulo: 'Fale com o Xero',
  contatoTexto: 'Tire suas dúvidas e pergunte o que tem na casa.',
  logo: 'img/logo.jpg',
  endereco: '', // Endereço completo
  horarios: [
    { dia: "Domingo", horas: "12:00–22:00" },
    { dia: "Segunda-feira", horas: "Fechado" },
    { dia: "Terça-feira", horas: "12:00–22:00" },
    { dia: "Quarta-feira", horas: "12:00–22:00" },
    { dia: "Quinta-feira", horas: "12:00–22:00" },
    { dia: "Sexta-feira", horas: "12:00–02:00" },
    { dia: "Sábado", horas: "12:00–02:00" },
  ],
  whatsapp: '5511963832401', // Código do país, DDD e número, só dígitos
  mensagemWhatsApp: 'Olá! Vim pelo site do Xero Restaurante e Bar e gostaria de mais informações.',
  pedidoSaudacao: 'Olá! Gostaria de fazer um pedido:',
  pedidoFechamento: 'Pode confirmar a disponibilidade e o valor?',
  pedidoAtencaoAlcool: 'Atenção: o pedido tem bebida alcoólica. Declaro ter 18 anos ou mais e estou ciente de que será pedido documento com foto no pagamento.',
  latitude: -23.590621,
  longitude: -46.7968179,
  fotoCasa: { arquivo: "img/ambiente-xero.jpg", alt: "Salão do Xero com mesas e cadeiras de madeira", largura: 742, altura: 742 },
  fatos: [
    { texto: 'Restaurante' },
    { texto: 'Bar' },
    { texto: 'Localização no mapa', link: '#localizacao' },
  ],
};

document.querySelector('#fontes-web').media = 'all';

document.querySelectorAll('[data-copy]').forEach((elemento) => {
  const texto = CONFIG[elemento.dataset.copy];
  if (texto) elemento.textContent = texto;
});
document.querySelectorAll('[data-logo]').forEach((imagem) => { imagem.src = CONFIG.logo; });
document.querySelector('link[rel="icon"]').href = CONFIG.logo;
document.querySelector('meta[property="og:image"]').content = CONFIG.logo;
document.querySelector('meta[property="og:title"]').content = CONFIG.nome;
document.title = CONFIG.nome;
document.querySelector('.brand').setAttribute('aria-label', CONFIG.nome);

const hoje = new Date().getDay();
const horarios = CONFIG.horarios.map(({ dia, horas }, indice) => {
  const linha = document.createElement('div');
  const nomeDia = document.createElement('dt');
  const valor = document.createElement('dd');
  nomeDia.textContent = dia;
  valor.textContent = horas;
  if (horas === 'Fechado') valor.className = 'hours-closed';
  if (indice === hoje) {
    nomeDia.setAttribute('aria-current', 'date');
    linha.className = 'hours-today';
  }
  linha.append(nomeDia, valor);
  return linha;
});
document.querySelector('#horarios').replaceChildren(...horarios);


const coordenadas = CONFIG.latitude + ',' + CONFIG.longitude;
document.querySelector('.map iframe').src = 'https://maps.google.com/maps?q=' + coordenadas + '&z=17&output=embed';
document.querySelector('[data-maps]').href = 'https://www.google.com/maps/search/?api=1&query=' + coordenadas;
document.querySelector('#fatos').replaceChildren(...CONFIG.fatos.map(({ texto, link }) => {
  const item = document.createElement('li');
  if (link) {
    const ancora = document.createElement('a');
    ancora.href = link;
    ancora.textContent = texto;
    item.append(ancora);
  } else {
    item.textContent = texto;
  }
  return item;
}));

const contatoStatus = document.querySelector('#status-whatsapp');
const numero = CONFIG.whatsapp.trim();
const whatsappBase = /^[1-9][0-9]{7,14}$/.test(numero) ? 'https://wa.me/' + numero : '';
if (whatsappBase) {
  const url = whatsappBase + '?text=' + encodeURIComponent(CONFIG.mensagemWhatsApp);
  document.querySelectorAll('[data-whatsapp]').forEach((link) => { link.href = url; });
  const contatoLocal = document.createElement('a');
  contatoLocal.href = url;
  contatoLocal.textContent = 'Falar no WhatsApp';
  document.querySelector('#contato-local').replaceChildren(contatoLocal);
  contatoStatus.hidden = true;
} else {
  document.querySelector('#contato .button').href = '#status-whatsapp';
}

function criarFoto({ arquivo, alt, largura, altura }) {
  const imagem = document.createElement('img');
  imagem.src = arquivo;
  imagem.alt = alt;
  imagem.width = largura;
  imagem.height = altura;
  imagem.loading = 'lazy';
  return imagem;
}

if (CONFIG.fotoCasa) {
  document.querySelector('#foto-casa').replaceChildren(criarFoto(CONFIG.fotoCasa));
}

function renderizarItem({ nome, descricao, preco, aPartirDe, foto, alcool }, categoria) {
  const item = document.createElement('li');
  const corpo = document.createElement('div');
  const titulo = document.createElement('h4');
  const valores = document.createElement('div');
  const valor = document.createElement('span');

  titulo.textContent = nome;
  if (alcool === true) {
    const selo = document.createElement('span');
    selo.className = 'menu-age';
    selo.textContent = '+18';
    titulo.append(' ', selo);
  }
  corpo.append(titulo);
  if (descricao) {
    const texto = document.createElement('p');
    texto.textContent = descricao;
    corpo.append(texto);
  }

  valores.className = 'menu-price';
  if (aPartirDe) {
    const rotulo = document.createElement('span');
    rotulo.className = 'menu-from';
    rotulo.textContent = 'a partir de';
    valores.append(rotulo);
  }
  valor.textContent = preco;
  valores.append(valor);

  if (foto) corpo.prepend(criarFoto(foto));
  item.dataset.pedidoId = JSON.stringify([categoria, nome]);
  item.append(corpo, valores);
  return item;
}

function renderizarCardapio(id, categorias) {
  const faixa = document.getElementById(id + '-nav');
  const bloco = document.getElementById(id);
  const links = new Map();
  const visiveis = new Set();

  categorias.forEach(({ categoria, itens }, indice) => {
    const secao = document.createElement('section');
    const titulo = document.createElement('h3');
    const lista = document.createElement('ul');
    const link = document.createElement('a');

    secao.id = id + '-categoria-' + (indice + 1);
    secao.className = 'menu-category';
    secao.dataset.reveal = '';
    titulo.id = secao.id + '-titulo';
    titulo.textContent = categoria;
    secao.setAttribute('aria-labelledby', titulo.id);

    link.href = '#' + secao.id;
    link.textContent = categoria;
    links.set(secao, link);
    faixa.append(link);

    lista.className = 'menu-list';
    lista.replaceChildren(...itens.map((item) => renderizarItem(item, categoria)));
    secao.append(titulo);
    if (itens.some(({ alcool }) => alcool === true)) {
      const aviso = document.createElement('p');
      aviso.className = 'menu-alcohol-note';
      aviso.textContent = 'Venda proibida para menores de 18 anos. Beba com moderação.';
      secao.append(aviso);
    }
    secao.append(lista);
    bloco.append(secao);
  });

  faixa.hidden = links.size === 0;
  if (faixa.hidden || !('IntersectionObserver' in window)) return;

  let ativo;
  function destacar(link) {
    if (link === ativo) return;
    ativo?.removeAttribute('aria-current');
    link.setAttribute('aria-current', 'location');
    ativo = link;

    const limite = faixa.getBoundingClientRect();
    const posicao = link.getBoundingClientRect();
    if (posicao.left < limite.left || posicao.right > limite.right) {
      faixa.scrollLeft += posicao.left - limite.left - 8;
    }
  }

  destacar(links.values().next().value);
  const observador = new IntersectionObserver((entradas) => {
    entradas.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) visiveis.add(target);
      else visiveis.delete(target);
    });
    for (const [secao, link] of links) {
      if (visiveis.has(secao)) {
        destacar(link);
        break;
      }
    }
  }, { rootMargin: '-170px 0px 0px' });

  links.forEach((link, secao) => observador.observe(secao));
}

renderizarCardapio('comidas', CARDAPIO.comidas);
renderizarCardapio('bebidas', CARDAPIO.bebidas);


const botaoMenu = document.querySelector('.menu-toggle');
const navegacao = document.querySelector('#navegacao');
const desktop = matchMedia('(min-width: 52rem)');

function mostrarMenu(aberto) {
  botaoMenu.setAttribute('aria-expanded', String(aberto));
  navegacao.hidden = !aberto && !desktop.matches;
}

function ajustarMenu() {
  botaoMenu.hidden = desktop.matches;
  mostrarMenu(false);
}

ajustarMenu();
desktop.addEventListener('change', ajustarMenu);
botaoMenu.addEventListener('click', () => mostrarMenu(navegacao.hidden));
navegacao.addEventListener('click', (evento) => {
  if (!desktop.matches && evento.target.closest('a')) {
    mostrarMenu(false);
    botaoMenu.focus({ preventScroll: true });
  }
});
document.querySelector('.top').addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape' && !desktop.matches && !navegacao.hidden) {
    mostrarMenu(false);
    botaoMenu.focus();
  }
});

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.body.classList.add('motion');
  if ('IntersectionObserver' in window) {
    const observador = new IntersectionObserver((entradas) => {
      entradas.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        target.classList.replace('reveal-pending', 'reveal-shown');
        observador.unobserve(target);
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('[data-reveal]').forEach((elemento) => {
      elemento.classList.add('reveal-pending');
      observador.observe(elemento);
    });
  }
}