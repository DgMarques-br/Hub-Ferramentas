# Especificação Técnica: Formatador de Anúncios (`formatador-anuncios_2.html`)

## Idioma
- Sempre responda em Português do Brasil (pt-BR).

## 1. Visão Geral, Hospedagem e Restrições Arquiteturais

O **Formatador de Anúncios** é uma ferramenta operacional web **100% estática e client-side**, hospedada no **GitHub Pages** como parte de uma central de ferramentas internas (`index.html`).

### Por que HTML, CSS e JavaScript Puro?
* **Hospedagem no GitHub Pages:** Como o GitHub Pages serve apenas arquivos estáticos e não executa código back-end, toda a aplicação foi construída em um **arquivo único autocontido** (`formatador-anuncios_2.html`) usando **HTML5, CSS3 e Vanilla JavaScript**.
* **Zero Dependências Externas:** Não utiliza servidores, bancos de dados, APIs externas, frameworks (React, Vue, Tailwind) ou etapas de build. Todo o processamento de texto e geração de HTML ocorre localmente no navegador do operador.
* **Caminhos Relativos:** Todos os vínculos internos (`index.html` e `img/Logotipo.png`) utilizam caminhos relativos para funcionar corretamente sob o subdiretório do repositório no GitHub Pages.
* **Escopo Estrito:** Este documento descreve **exclusivamente** o que já está implementado e funcionando. Não devem ser adicionadas integrações com APIs, chamadas de rede ou funcionalidades fora deste escopo.

---

## 2. Tudo o que o Usuário Pode Fazer no Projeto (Funcionalidades)

Dentro da interface, o operador consegue executar as seguintes ações:

1. **Voltar ao Hub Principal:** Clicar no botão `← Hub` no canto superior esquerdo para retornar à página inicial (`index.html`).
2. **Alternar Tema (Claro / Escuro):** Clicar no botão `🌙 Modo escuro` / `☀️ Modo claro` no canto superior direito. A preferência é salva no `localStorage` e compartilhada automaticamente com as demais páginas do Hub.
3. **Navegar entre as 2 Etapas do Formulário (Sem Rolagem):** Clicar no botão `Complementos & SKU →` / `← Dados Principais` (ou nos pontos indicadores `1/2` e `2/2`) para deslizar horizontalmente entre as duas páginas de preenchimento dentro de uma tela travada em `100vh`.
4. **Preencher Dados Principais (Página 1):**
   * **Título do Produto:** Digitar ou colar o título bruto (campo obrigatório). O sistema converte automaticamente para *Title Case*, mantendo preposições em minúsculo e preservando siglas técnicas em caixa alta.
   * **Condição do Produto:** Alternar entre **Novo** e **Recond.** (Recondicionado). Escolher *Recondicionado* adiciona `" - Recondicionado"` ao título, desabilita o campo de garantia e troca o rodapé legal do anúncio para a regra de garantia de 3 meses.
   * **Descrição:** Colar o texto comercial livre do produto (quebras de linha são convertidas automaticamente em `<br>`).
   * **Especificações:** Colar especificações técnicas. Linhas no formato `Chave: Valor` recebem negrito (`<strong>`) automaticamente na chave antes dos dois-pontos.
5. **Preencher Complementos, Kits e Identificação (Página 2):**
   * **Dimensões e Peso (Opcional):** Preencher `Altura`, `Comprimento`, `Largura` e `Peso`. O sistema remove unidades repetidas digitadas pelo usuário (`cm`, `kg`, `g`) e padroniza a formatação automaticamente.
   * **Adicionar ou Remover Itens de Kits (`+ Item (Kit)` / `Remover`):** Clicar em `+ Item (Kit)` para criar múltiplos blocos de dimensões e peso (ex.: Teclado + Mouse). Quando há 2 ou mais itens, um campo extra de **Nome do Item** aparece em cada bloco para identificá-los separadamente no HTML.
   * **Itens Inclusos:** Listar os itens da embalagem (um por linha). Marcadores colados de PDFs/sites (`-`, `*`, `•`) são removidos automaticamente.
   * **Garantia:** Definir o prazo de garantia (padrão `"1 ano"`, bloqueado automaticamente se a condição for *Recondicionado*).
   * **EAN, Anatel e SKU:** Preencher código de barras EAN, homologação Anatel e o **código SKU completo** (ex.: `NAC013738`), que é inserido exatamente como digitado, sem adição automática de prefixo.
6. **Formatar e Validar (`Formatar Descrição`):** Gerar o código HTML padronizado. Se o título estiver vazio, o sistema desliza automaticamente de volta para a Página 1, foca o campo de título e exibe um alerta de validação.
7. **Limpar Tudo (`Limpar`):** Resetar todos os campos, remover blocos extras de kits, restaurar a condição para *Novo*, limpar as saídas e retornar à Página 1.
8. **Alternar Visualização (`</> Código HTML` e `👁️ Visualização Real`):** Inspecionar tanto o código-fonte HTML bruto quanto a pré-visualização renderizada exatamente como aparecerá no marketplace/ERP.
9. **Copiar Resultados (`📋 Copiar HTML` e `📝 Copiar Texto s/ HTML`):**
   * Copiar o código HTML completo pronto para colar em ERPs e integradores (Linx, TikTok, Magalu, etc.).
   * Copiar apenas o texto simples renderizado (sem tags HTML) para plataformas que não aceitam HTML.
   * Receber confirmação visual imediata via notificação flutuante (*toast*) na base da tela.

---

## 3. Design System, Tokens CSS e Layout

### 3.1. Gestão de Tema e Acessibilidade
* **Temas (`light` / `dark`):** Controlados pelo atributo `data-theme` no `<html>` e persistidos em `localStorage` na chave `'sapCatalogTheme'`.
* **Script Anti-Flash:** Executado no `<head>` antes da renderização do `<body>` para ler `'sapCatalogTheme'` (com fallback para `prefers-color-scheme: dark`).
* **Redução de Movimento:** Se `localStorage.getItem('hubReducedMotion') === 'true'`, adiciona a classe `.reduced-motion` no `<html>` para desativar animações e transições.
* **Tema Festivo:** O `<head>` carrega o script compartilhado `festivo.js` (caminho relativo, local, sem rede). Ele lê `localStorage['hubFestivo']` (`'off'` | `'natal'` | `'carnaval'`, definido em Configurações no `index.html`), aplica o atributo `data-festivo` no `<html>` (que sobrescreve `--amber`, `--teal` e `--glow*`) e injeta decorações/partículas com `pointer-events: none`. Com redução de movimento, só aplica cores e decorações estáticas.
* **Paleta Personalizada:** O `<head>` carrega `paleta.js` (antes do `festivo.js`; local, sem rede; ausente apenas no `Dashboard_Marketplaces.html`). Lê `localStorage['hubPaleta']` (`{"primaria":"#RRGGBB","secundaria":"#RRGGBB"}`, definido na roda de cores em Configurações no `index.html`), aplica o atributo `data-paleta` no `<html>` e injeta `<style id="hubp-style">` que sobrescreve `--amber`/`--amber-wash`/`--glow1` (principal) e `--teal`/`--teal-dark`/`--teal-wash`/`--glow2` (secundária), com variações de claro/escuro ajustadas para contraste ≥ 4,5:1. Os seletores (`:root[data-paleta]`) têm especificidade menor que os do festivo, então o Tema Festivo sempre prevalece quando ativo.
* **Modos Claro/Escuro Personalizados:** O mesmo `paleta.js` lê `localStorage['hubModos']` (`{"claro"?:"#RRGGBB","escuro"?:"#RRGGBB"}`, cor de fundo de cada modo) e, via `data-modo-claro` / `data-modo-escuro` no `<html>`, sobrescreve `--bg`, `--paper`, `--ink`, `--ink-soft`, `--line`, `--line-soft` (e `--workbench` no escuro). O fundo é forçado para a faixa do modo (claro: luminosidade 84–98%; escuro: 3–16%), os textos são derivados com contraste ≥ 4,5:1 e as cores de destaque recalculam o contraste sobre os novos cartões. O festivo não altera os fundos.

### 3.2. Variáveis CSS (`:root`)
* **Superfícies e Tipografia:** `--bg`, `--paper`, `--ink`, `--ink-soft`, `--line`, `--line-soft`, `--radius: 12px`, `--sans`, `--serif`, `--mono`.
* **Cores Semânticas:** `--amber` / `--amber-wash` (ação principal e destaques), `--teal` / `--teal-wash` (condição *Novo*), `--red` / `--red-wash` (remoção de blocos), além de `--plum`, `--blue`, `--rose`, `--cyan` e seus respectivos `-wash`.
* **Animações e Física:** `--spring: cubic-bezier(0.34, 1.56, 0.64, 1)`, `--bounce: cubic-bezier(0.68, -0.55, 0.265, 1.55)`, `--glow1`, `--glow2` (gradientes radiais em `body::before`), `.a-down` (`fadeDown`) e `.a-up` (`slideSpring` com atraso via `--d`).

### 3.3. Layout Acoplado à Viewport (`100vh`)
* `body` utiliza `height: 100vh; display: flex; flex-direction: column; overflow: hidden;` em desktop para eliminar a barra de rolagem externa.
* `main` > `.split-view` divide a tela em `grid-template-columns: 1fr 1fr; gap: 20px`. Abaixo de `850px`, colapsa para 1 coluna com rolagem vertical liberada.

---

## 4. Estrutura DOM, Classes e IDs Implementados

### 4.1. Cabeçalho, Rodapé e Notificação
* `header.top` > `.top-inner` > `.header-left` (`a.nav-back` para `index.html`, `.title-block` com `span.brand-eyebrow`, `h1`, `span.subtitle`) + `button#themeToggle.btn-sm`.
* `footer.footer-bar` > `.footer-inner` > `.footer-right` (rodapé fixo na base).
* `div#toast.toast`: Banner flutuante de feedback ao copiar.

### 4.2. Coluna 1: Card de Entrada de Dados (`.card`)
* **Barra Superior (`.card-top-bar`):**
  * `.step-indicator`: `.step-dots` (`span#dotPage1.step-dot.active`, `span#dotPage2.step-dot`) + `span#stepLabel.step-label`.
  * `button#btnSwitchPage.btn-page-switch`: Alterna entre `"Complementos & SKU →"` e `"← Dados Principais"`.
* **Carrossel de 2 Páginas (`.pages-viewport` > `div#pagesTrack.pages-track`):**
  * Largura de `200%`; aplica `transform: translateX(-50%)` quando recebe a classe `.show-page-2`.
  * **Página 1 (`div#page1.form-page`):**
    * `.row-inline`: `input#tituloOrig` + `div#condicaoSeg.segmented` (`button.seg-btn[data-val="novo"]` e `button.seg-btn[data-val="recondicionado"]`).
    * `.form-group.grow` > `textarea#descOrig`.
    * `.form-group.grow` > `textarea#specsOrig`.
  * **Página 2 (`div#page2.form-page`):**
    * `.dims-header` (`button.btn-add-dim`) + `div#containerDims` contendo blocos `div.dim-bloco[data-index]`. Cada bloco possui: `.dim-bloco-topo` (`.dim-bloco-titulo` e `button.btn-remover-bloco`), `input.dim-nome` e `.input-grid` (4 colunas) com `input.dim-altura`, `input.dim-comprimento`, `input.dim-largura` e `input.dim-peso`.
    * `.form-group.grow` > `textarea#itensOrig`.
    * Grid de 3 colunas (`#garantiaWrap`): `input#garantiaOrig` (valor inicial `"1 ano"`), `input#eanOrig` e `input#anatelOrig`.
    * `input#nacOrig`: Campo de identificação SKU.
* **Alerta e Botões:**
  * `div#avisoValidacao.aviso-validacao`
  * `.actions`: `button.btn-primary` (`onclick="processarHTML()"`) e `button.btn-secondary` (`onclick="limparCampos()"`).

### 4.3. Coluna 2: Card de Resultados (`.card`)
* `.tabs`: Botões `button.tab-btn` para `switchTab('html')` e `switchTab('preview')`.
* `div#tab-html.tab-content.active` > `textarea#htmlOutput` (`readonly`, fonte `--mono`).
* `div#tab-preview.tab-content` > `div#previewOutput.preview-box`.
* `.actions`: `button.btn-primary` (`copiarTexto('htmlOutput', 'HTML')`) e `button.btn-secondary` (`copiarRenderizado()`).

---

## 5. Lógica JavaScript e Regras de Geração do HTML

### 5.1. Funções Implementadas
* **Estado Global:** `paginaAtual` (`1` | `2`) e `condicaoAtual` (`'novo'` | `'recondicionado'`).
* `applyTheme(theme)`: Atualiza `data-theme` e o ícone SVG/texto do `#themeToggle`.
* `irParaPagina(num)` / `alternarPagina()`: Alterna `.show-page-2`, atualiza dots, `#stepLabel` e `#btnSwitchPage`.
* `switchTab(tab)`: Alterna exibição entre `#tab-html` e `#tab-preview`.
* `adicionarBlocoDimensao()`, `removerBlocoDimensao(btn)`, `atualizarVisibilidadeBlocosDims()`: Gerenciam blocos dinâmicos de dimensões. Com apenas 1 bloco, `.dim-bloco-topo` e `.dim-nome` ficam ocultos; com 2 ou mais blocos, tornam-se visíveis e reindexados (`Item 1`, `Item 2`, etc.).
* `formatarTituloCase(texto)`: Converte para *Title Case*, mantendo preposições em minúsculo (`['e', 'de', 'da', 'do', 'das', 'dos', 'a', 'o', 'em', 'para', 'com']`, exceto na primeira palavra) e preservando siglas em caixa alta (`['USB', 'HDMI', 'SSD', 'NVME', 'DDR4', 'DDR5', 'WIFI', 'WI-FI', 'PC', 'MATX', 'ATX', 'AM4', 'AM5', 'RGB', 'LED']`).
* `processarHTML()`: Valida `#tituloOrig` (redirecionando para a Página 1 e focando o campo se estiver vazio), formata todos os blocos e injeta o resultado em `#htmlOutput` e `#previewOutput`.
* `limparCampos()`: Reseta todos os inputs, restaura `#containerDims` para 1 bloco, volta condição para `'novo'` e retorna à Página 1.
* `showToast(msg)`, `copiarTexto(elementId, label)`, `copiarRenderizado()`: Exibem notificações e copiam o HTML ou texto simples usando `navigator.clipboard.writeText` (com fallback `document.execCommand('copy')`).

### 5.2. Estrutura Exata do HTML Gerado
1. **Título:** `<span style="font-size:14px;"><strong>${tituloFormatado}</strong></span><br><br>` (anexa `" - Recondicionado"` se `condicaoAtual === 'recondicionado'`).
2. **Descrição:** Envolta em `<span style="font-size:12px;">`, linhas não vazias separadas por `<br>`. Fallback: `(Descrição não fornecida)<br>`.
3. **Especificações:** Cabeçalho `<span style="font-size:14px;"><strong>ESPECIFICAÇÕES</strong></span><br>`. Linhas com `:` aplicam negrito apenas antes do primeiro dois-pontos (`<strong>${chave}:</strong> ${valor}<br>`). Fallback: `(Especificações não fornecidas)<br>`. 4. **Dimensões e Peso:** Bloco omitido caso nenhum campo de dimensão/peso/nome seja preenchido. Remove sufixos repetidos (`cm`, `kg`, `g`) e anexa `' cm'`, `' kg'` (ou `' g'` se o input continha `'g'` sem `'kg'`). Se houver múltiplos itens ou nome preenchido, prefixa com `<strong>${d.nome}</strong> - `.
5. **Itens Inclusos:** Cabeçalho `<strong>ITENS INCLUSOS</strong>`. Remove marcadores iniciais (`/^[-*•]\s*/`). Fallback: `O produto e seus acessórios padrão de fábrica.<br>`.
6. **Rodapé Condicional:**
   * *Recondicionado:* `#garantiaOrig` fica desabilitado (`opacity: 0.5`) e insere o aviso legal fixo de garantia de 3 meses.
   * *Novo:* Insere o texto padrão de produto novo lacrado com NF e garantia de `${gar}` (fallback `"prazo confirmado"`).
7. **Identificação (Final do HTML):** Exibida apenas se `eanInput`, `anatelInput` ou `nacInput` estiverem preenchidos:
   * `<strong>EAN:</strong> ${eanInput}<br>`
   * `<strong>ANATEL:</strong> ${anatelInput}<br>` * `<strong>${nacInput}</strong><br>` (exatamente como digitado, sem prefixo adicionado).