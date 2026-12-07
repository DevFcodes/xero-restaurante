(() => {
  const chave = 'xero-pedido';
  const validade = 24 * 60 * 60 * 1000;
  const limite = 1500;
  const catalogo = new Map();

  for (const { categoria, itens } of [...CARDAPIO.comidas, ...CARDAPIO.bebidas]) {
    for (const { nome, alcool } of itens) {
      catalogo.set(JSON.stringify([categoria, nome]), { nome, categoria, alcool: alcool === true });
    }
  }


  function textoSeguro(valor, maximo) {
    if (typeof valor !== 'string') return '';
    return Array.from(valor
      .replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, ' ')
      .replace(/[\uD800-\uDFFF]/gu, '')
      .trim()).slice(0, maximo).join('');
  }

  function restaurar() {
    const vazio = { itens: new Map(), nome: '', observacoes: '' };
    try {
      const salvo = JSON.parse(localStorage.getItem(chave));
      if (!salvo) return vazio;
      const idade = Date.now() - salvo.atualizado;
      if (!Number.isFinite(salvo.atualizado) || idade < 0 || idade >= validade || !Array.isArray(salvo.itens)) {
        localStorage.removeItem(chave);
        return vazio;
      }

      for (const entrada of salvo.itens) {
        if (!entrada || !catalogo.has(entrada.id) || !Number.isInteger(entrada.quantidade) ||
            entrada.quantidade < 1 || entrada.quantidade > 20) continue;
        vazio.itens.set(entrada.id, {
          quantidade: entrada.quantidade,
          observacao: textoSeguro(entrada.observacao, 80),
        });
      }
      if (vazio.itens.size) {
        vazio.nome = textoSeguro(salvo.nome, 80);
        vazio.observacoes = textoSeguro(salvo.observacoes, 200);
      }
    } catch {
      // O pedido continua disponível nesta página.
    }
    return vazio;
  }

  const estado = restaurar();
  const painel = document.querySelector('#pedido-painel');
  const lista = document.querySelector('#pedido-itens');
  const barra = document.querySelector('#pedido-barra');
  const resumo = document.querySelector('#pedido-resumo');
  const abrir = document.querySelector('#pedido-abrir');
  const fechar = document.querySelector('#pedido-fechar');
  const enviar = document.querySelector('#pedido-enviar');
  const limpar = document.querySelector('#pedido-limpar');
  const confirmacao = document.querySelector('#pedido-confirmacao');
  const cancelar = document.querySelector('#pedido-cancelar');
  const aviso = document.querySelector('#pedido-aviso');
  const campoNome = document.querySelector('#pedido-nome');
  const campoObservacoes = document.querySelector('#pedido-observacoes');
  const blocoAlcool = document.querySelector('#pedido-alcool');
  const maioridade = document.querySelector('#pedido-maioridade');
  const controles = new Map();
  const quantidadesPainel = new Map();
  const anuncioInterno = document.createElement('div');
  anuncioInterno.className = 'order-sr';
  anuncioInterno.setAttribute('aria-live', 'polite');
  anuncioInterno.setAttribute('aria-atomic', 'true');
  painel.append(anuncioInterno);
  let ultimoItem;
  let urlPedido = '';

  function salvar() {
    try {
      if (!estado.itens.size) {
        localStorage.removeItem(chave);
        return;
      }
      localStorage.setItem(chave, JSON.stringify({
        atualizado: Date.now(),
        nome: textoSeguro(estado.nome, 80),
        observacoes: textoSeguro(estado.observacoes, 200),
        itens: [...estado.itens].map(([id, dados]) => ({ id, ...dados })),
      }));
    } catch {
      // O pedido continua disponível nesta página.
    }
  }

  function temAlcool() {
    return [...estado.itens.keys()].some((id) => catalogo.get(id).alcool);
  }

  function criarMensagem() {
    const linhas = [...estado.itens].map(([id, { quantidade, observacao }]) => {
      const { nome, categoria, alcool } = catalogo.get(id);
      return quantidade + 'x ' + nome + ' (' + categoria + ')' + (alcool ? ' [+18]' : '') +
        (observacao ? ' - Obs.: ' + observacao : '');
    });
    const nome = textoSeguro(estado.nome, 80);
    const observacoes = textoSeguro(estado.observacoes, 200);
    const extras = [
      nome && 'Nome: ' + nome,
      observacoes && 'Observações: ' + observacoes,
    ].filter(Boolean);
    return [CONFIG.pedidoSaudacao, linhas.join('\n'), temAlcool() && CONFIG.pedidoAtencaoAlcool, extras.join('\n'), CONFIG.pedidoFechamento]
      .filter(Boolean).join('\n\n');
  }

  function atualizarResumo() {
    const total = [...estado.itens.values()].reduce((soma, { quantidade }) => soma + quantidade, 0);
    const mensagem = criarMensagem();
    const longa = mensagem.length > limite;
    const alcool = temAlcool();
    blocoAlcool.hidden = !alcool;
    if (!alcool) maioridade.checked = false;
    const faltaDeclaracao = alcool && !maioridade.checked;
    resumo.textContent = 'Meu pedido (' + total + (total === 1 ? ' item)' : ' itens)');
    barra.hidden = total === 0;
    document.body.classList.toggle('order-active', total > 0);
    document.querySelector('#pedido-vazio').hidden = total > 0;
    campoNome.disabled = campoObservacoes.disabled = limpar.disabled = total === 0;
    urlPedido = total && !longa && !faltaDeclaracao && whatsappBase
      ? whatsappBase + '?text=' + encodeURIComponent(mensagem)
      : '';
    enviar.disabled = !urlPedido;
    enviar.setAttribute('aria-disabled', String(!urlPedido));
    const alerta = longa
      ? 'Seu pedido ultrapassou 1.500 caracteres. Divida os itens em dois pedidos e envie uma parte por vez.'
      : '';
    const contatoPendente = whatsappBase ? '' : 'WhatsApp a confirmar';
    const declaracao = faltaDeclaracao ? 'Marque a declaração de maioridade para enviar o pedido.' : '';
    aviso.textContent = [alerta, declaracao, contatoPendente].filter(Boolean).join(' ');
    aviso.hidden = !aviso.textContent;
  }

  function botao(rotulo, nomeAcessivel = rotulo) {
    const elemento = document.createElement('button');
    elemento.type = 'button';
    elemento.className = 'button outline';
    elemento.textContent = rotulo;
    if (nomeAcessivel !== rotulo) elemento.setAttribute('aria-label', nomeAcessivel);
    return elemento;
  }

  function seletor(id) {
    const { nome, categoria } = catalogo.get(id);
    const rotulo = nome + ' (' + categoria + ')';
    const grupo = document.createElement('div');
    const menos = botao('−', 'Diminuir quantidade de ' + rotulo);
    const mais = botao('+', 'Aumentar quantidade de ' + rotulo);
    const numeroVisivel = document.createElement('span');
    grupo.className = 'order-quantity';
    grupo.setAttribute('role', 'group');
    grupo.setAttribute('aria-label', 'Quantidade de ' + rotulo);
    menos.addEventListener('click', () => alterar(id, quantidade(id) - 1, menos));
    mais.addEventListener('click', () => alterar(id, quantidade(id) + 1, mais));
    grupo.append(menos, numeroVisivel, mais);
    return { grupo, menos, mais, numeroVisivel };
  }

  function quantidade(id) {
    return estado.itens.get(id)?.quantidade ?? 0;
  }

  function atualizarSeletor(controle, total) {
    controle.numeroVisivel.textContent = total;
    controle.mais.disabled = total >= 20;
  }

  function atualizarLinha(id) {
    const total = quantidade(id);
    const controle = controles.get(id);
    controle.pedir.hidden = total > 0;
    controle.grupo.hidden = total === 0;
    atualizarSeletor(controle, total);
    const noPainel = quantidadesPainel.get(id);
    if (noPainel) atualizarSeletor(noPainel, total);
  }

  function alterar(id, unidades, origem) {
    const anterior = quantidade(id);
    if (unidades < 0 || unidades > 20 || unidades === anterior) return;
    ultimoItem = id;
    if (unidades) {
      estado.itens.set(id, { quantidade: unidades, observacao: estado.itens.get(id)?.observacao ?? '' });
    } else {
      estado.itens.delete(id);
    }
    atualizarLinha(id);
    if (painel.open && !unidades) {
      renderizarPainel();
      fechar.focus();
    } else if (origem && !painel.open && !unidades) {
      controles.get(id).pedir.focus();
    } else if (origem && !anterior) {
      controles.get(id).mais.focus();
    } else if (origem?.disabled) {
      (painel.open ? quantidadesPainel : controles).get(id).menos.focus();
    }

    const anuncio = painel.open ? anuncioInterno : document.querySelector('#pedido-live');
    const { nome } = catalogo.get(id);
    anuncio.textContent = unidades
      ? nome + ' no pedido, ' + unidades + (unidades === 1 ? ' unidade.' : ' unidades.')
      : nome + ' removido do pedido.';
    salvar();
    atualizarResumo();
  }

  document.querySelectorAll('#cardapio [data-pedido-id]').forEach((linha) => {
    const id = linha.dataset.pedidoId;
    if (!catalogo.has(id)) return;
    const { nome, categoria } = catalogo.get(id);
    const area = document.createElement('div');
    const pedir = botao('Pedir', 'Pedir ' + nome + ' (' + categoria + ')');
    const controle = { pedir, ...seletor(id) };
    area.className = 'order-menu-control';
    pedir.addEventListener('click', () => alterar(id, 1, pedir));
    controles.set(id, controle);
    area.append(pedir, controle.grupo);
    linha.append(area);
    atualizarLinha(id);
  });

  function renderizarPainel() {
    quantidadesPainel.clear();
    lista.replaceChildren(...[...estado.itens].map(([id, dados], indice) => {
      const { nome, categoria } = catalogo.get(id);
      const item = document.createElement('li');
      const titulo = document.createElement('h3');
      const acoes = document.createElement('div');
      const controle = seletor(id);
      const remover = botao('Remover', 'Remover ' + nome + ' (' + categoria + ')');
      const rotulo = document.createElement('label');
      const campo = document.createElement('input');
      titulo.className = 'order-item-name';
      titulo.textContent = nome;
      const subtitulo = document.createElement('p');
      subtitulo.className = 'order-item-category';
      subtitulo.textContent = categoria;
      acoes.className = 'order-item-actions';
      campo.id = 'pedido-item-obs-' + indice;
      campo.maxLength = 80;
      campo.value = dados.observacao;
      rotulo.htmlFor = campo.id;
      rotulo.textContent = 'Observação do item';
      remover.addEventListener('click', () => alterar(id, 0, remover));
      campo.addEventListener('input', () => {
        const atual = estado.itens.get(id);
        atual.observacao = textoSeguro(campo.value, 80);
        salvar();
        atualizarResumo();
      });
      quantidadesPainel.set(id, controle);
      atualizarSeletor(controle, dados.quantidade);
      acoes.append(controle.grupo, remover);
      item.append(titulo, subtitulo, acoes, rotulo, campo);
      return item;
    }));
    campoNome.value = estado.nome;
    campoObservacoes.value = estado.observacoes;
  }

  function mostrarConfirmacao(mostrar) {
    confirmacao.hidden = !mostrar;
    limpar.setAttribute('aria-expanded', String(mostrar));
  }

  abrir.addEventListener('click', () => {
    maioridade.checked = false;
    renderizarPainel();
    mostrarConfirmacao(false);
    atualizarResumo();
    painel.scrollTop = 0;
    painel.showModal();
    fechar.focus();
  });
  fechar.addEventListener('click', () => painel.close());
  painel.addEventListener('click', (evento) => {
    if (evento.target !== painel) return;
    const limites = painel.getBoundingClientRect();
    if (evento.clientX < limites.left || evento.clientX >= limites.right ||
        evento.clientY < limites.top || evento.clientY >= limites.bottom) painel.close();
  });
  painel.addEventListener('close', () => {
    if (!barra.hidden) abrir.focus();
    else controles.get(ultimoItem)?.pedir.focus();
  });

  campoNome.addEventListener('input', () => {
    estado.nome = campoNome.value;
    salvar();
    atualizarResumo();
  });
  campoObservacoes.addEventListener('input', () => {
    estado.observacoes = campoObservacoes.value;
    salvar();
    atualizarResumo();
  });
  maioridade.addEventListener('change', () => {
    atualizarResumo();
    anuncioInterno.textContent = enviar.disabled
      ? 'Declaração desmarcada. Envio bloqueado.'
      : 'Declaração marcada. Pedido liberado para envio.';
  });
  enviar.addEventListener('click', () => {
    if (!urlPedido) return;
    window.open(urlPedido, '_blank', 'noopener,noreferrer');
    if (!maioridade.checked) return;
    maioridade.checked = false;
    atualizarResumo();
    maioridade.focus();
    anuncioInterno.textContent = 'Pedido enviado. Para enviar de novo, marque a declaração outra vez.';
  });

  limpar.addEventListener('click', () => {
    mostrarConfirmacao(true);
    cancelar.focus();
  });
  cancelar.addEventListener('click', () => {
    mostrarConfirmacao(false);
    limpar.focus();
  });
  document.querySelector('#pedido-confirmar').addEventListener('click', () => {
    const ids = [...estado.itens.keys()];
    ultimoItem = ids[0];
    estado.itens.clear();
    estado.nome = '';
    estado.observacoes = '';
    ids.forEach(atualizarLinha);
    renderizarPainel();
    mostrarConfirmacao(false);
    anuncioInterno.textContent = 'Pedido limpo.';
    salvar();
    atualizarResumo();
    fechar.focus();
  });

  atualizarResumo();
})();