// Página de notícias: filtro por empresa e "mostrar mais". Sem JS a página mostra tudo.
(function () {
  var lista = document.getElementById('noticias');
  var barra = document.getElementById('noticias-filtros');
  if (!lista || !barra) return;
  var itens = [].slice.call(lista.children);
  var botoes = [].slice.call(barra.querySelectorAll('button[data-empresa]'));
  var mais = document.getElementById('noticias-mais');
  var PAGINA = 24, limite = PAGINA, empresa = '';

  function aplicar() {
    var visiveis = 0, restantes = 0;
    itens.forEach(function (li) {
      var casa = !empresa || li.getAttribute('data-empresa') === empresa;
      var mostra = casa && visiveis < limite;
      if (casa && !mostra) restantes++;
      if (mostra) visiveis++;
      li.hidden = !mostra;
    });
    if (mais) mais.hidden = restantes === 0;
    botoes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-empresa') === empresa)); });
  }

  barra.hidden = false;
  botoes.forEach(function (b) {
    b.addEventListener('click', function () { empresa = b.getAttribute('data-empresa'); limite = PAGINA; aplicar(); });
  });
  if (mais) mais.addEventListener('click', function () { limite += PAGINA; aplicar(); });
  aplicar();
})();
