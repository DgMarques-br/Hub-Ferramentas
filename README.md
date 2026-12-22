# 🛠️ Hub de Ferramentas Operacionais

Uma suíte web leve, ágil e centralizada para otimização de processos de e-commerce, cadastro de produtos no ERP SAP, formatação padronizada de anúncios, geração de descrições com IA e gestão de fluxo de trabalho (Kanban).

🚀 **Acesse o projeto online:** [https://dgmarques-br.github.io/Hub-Ferramentas/](https://dgmarques-br.github.io/Hub-Ferramentas/)

---

## 📌 Sobre o Projeto

O **Hub de Ferramentas Operacionais** foi desenvolvido para resolver problemas recorrentes da rotina comercial e cadastral de e-commerce:

- Eliminar tarefas manuais repetitivas na criação de descrições HTML.
- Gerar descrições ricas e padronizadas automaticamente utilizando Inteligência Artificial e pesquisa em tempo real.
- Gerenciar o fluxo de aprovação de produtos (PIM) através de um painel Kanban visual e em tempo real.
- Agilizar a consulta de códigos de **Hierarquia de Grupo de Itens**, **Marcas** e **Categorias** no SAP sem depender do cruzamento manual de planilhas.
- Validar e organizar links de marketplaces de forma rápida.
- Centralizar o acompanhamento analítico e relatórios de desempenho da equipe.
- Oferecer uma experiência de uso fluida, com resposta instantânea e suporte a tema claro/escuro.

---

## 🧰 Ferramentas Integradas

### 1. 🏠 Hub Central (`index.html`)
Painel principal que serve como portal de entrada, permitindo navegar rapidamente entre todas as ferramentas da plataforma.

---

### 2. 🤖 Gerador de Descrições IA (`gerador-descricao-ia.html`)
Motor de criação avançado que utiliza IA para pesquisar e redigir descrições completas baseadas em regras de negócio rigorosas.

- **Pesquisa Inteligente (Tavily API):** Busca automatizada em modo avançado pelas especificações do produto, priorizando o site oficial do fabricante.
- **Geração Restrita (Groq API):** Utiliza LLMs ultrarrápidos com instruções rígidas (anti-alucinação) para não inventar dados e seguir o padrão exato da empresa.
- **Exportação Otimizada:** Gera o código HTML renderizado e permite a exportação automática para Word (`.doc`) com fonte Arial e nomenclatura inteligente (ex: `NAC011068 - Nome do Produto.doc`).
- **Proteção de Tokens:** Lógica interna que corta textos excessivos da web para garantir economia e estabilidade nas requisições da API.

---

### 3. 📝 Formatador de Anúncios (`formatador-anuncios.html`)
Gerador automático de código HTML padronizado estruturalmente.

- **Título Dinâmico:** Formatação inteligente em *Title Case* com preservação de siglas técnicas (ex: `USB`, `HDMI`, `SSD`, `NVME`, `DDR4`, `AM4`).
- **Condição do Produto:** Seleção entre produto *Novo* ou *Recondicionado* (com ajuste automático das regras de garantia e avisos de rodapé).
- **Campos Estruturados:** Separação lógica de Comercial, Especificações, Dimensões, Itens Inclusos, EAN e NAC.

---

### 4. 🔍 Catálogo SAP — Busca de Tabelas (`catalogo-busca-sap.html`)
Buscador unificado local de tabelas estruturais do SAP.

- **Consulta Unificada:** Pesquisa simultânea em **Hierarquia**, **Marca** e **Categoria**.
- **Filtros Avançados:** Filtragem por Nível de Hierarquia (N1 a N6) e ordenação (`A-Z` ou por `ID`).
- **Opções Flexíveis de Cópia e Destaque Visual:** Realce em tempo real e extração automatizada de IDs ou Caminhos.

---

### 4.1. 🛡️ Produtos Homologados Anatel (`consulta-anatel.html`)
Consulta local e instantânea da planilha oficial de produtos homologados da Anatel.

- **Carregamento automático:** procura `Produtos_Homologados_Anatel.csv` (ou `.xlsx`/`.xls`) na raiz do projeto ou em `dados/`. Os caminhos ficam em `CONFIG.candidates`, no início do script da página.
- **Atualização pelo navegador:** botão *Atualizar planilha* ou arrastar e soltar um `.csv`/`.xlsx`/`.xls`; os dados ficam salvos no **IndexedDB**, e as visitas seguintes abrem sem baixar de novo. Se o arquivo da pasta do projeto mudar, ele é baixado e processado de novo automaticamente.
- **Desempenho:** leitura, indexação e busca rodam em um **Web Worker** (PapaParse / SheetJS), com barra de progresso. Detecta o separador (`;`, `,`, tab) e a codificação (UTF-8 ou ISO-8859-1/Windows-1252).
- **Busca inteligente:** ignora maiúsculas, acentos, traços e pontuação (`123452600001` encontra `12345-26-00001`), aceita vários termos e ordena primeiro os resultados que batem exatamente com o nº de homologação, o modelo ou o nome comercial.
- **Filtros rápidos:** detectados automaticamente nas colunas categóricas (Situação, Categoria, Tipo, País…).
- **Ficha completa:** mostra **todas** as colunas da planilha com os nomes e valores originais, com botão de cópia por campo e cópia do registro completo (texto ou JSON). Também permite exportar os resultados filtrados em CSV.
- **Rodar localmente:** a leitura automática da pasta exige um servidor (ex.: `python -m http.server` e acessar `http://localhost:8000/consulta-anatel.html`). Abrindo via `file://`, use a importação manual.

---

### 4.2. 📦 Planilha de Compras (`leitor-planilha-compras.html`)
Lê a planilha de compras do fornecedor e mostra uma ficha de cadastro por produto (uma linha da planilha = um produto).

- **Formatos:** `.xlsx`, `.xls`, `.xlsm`, `.ods` (via SheetJS, carregado do CDN só quando necessário) e `.csv` (leitor próprio, funciona offline; detecta `;`, `,` ou tab e UTF-8 ou Windows-1252).
- **Detecção do cabeçalho:** encontra sozinho a linha de títulos (PARTNUMBER, DESCRIÇÃO DO PRODUTO, EAN, NCM…), mesmo com linhas de título acima, e ignora linhas vazias ou de exemplo. Colunas não reconhecidas aparecem em *Outras colunas da planilha*.
- **Medidas:** os três blocos repetidos de ALT/LARG/PROF/PESO no fim da planilha são separados em **Caixa Master** (com QTD), **Caixa do Produto** e **Produto (sem caixa)**.
- **Cadastro:** ficha no formato do cadastro de item do SAP (cabeçalho, *Geral*, *Dados de compra* e *Observações*); cópia por campo (medidas no formato `73cm` / `4,7kg`) ou da ficha completa; aviso dos campos essenciais não preenchidos; filtro e navegação com as setas do teclado.
- **Painel lateral (`Ctrl + Shift + U`):** demais dados da planilha e o bloco **Catálogo SAP**, que busca Marca, Categoria e Hierarquia nas listas de `catalogo-busca-sap.html` (lidas em tempo de execução, sem duplicar dados). Marca e Categoria são só consulta; *Id Hierarquia* e *Hierarquia* são copiáveis. Exige servidor (GitHub Pages ou `python -m http.server`); via `file://` o navegador bloqueia a leitura do catálogo.

---

### 4.3. 📣 Pedidos de Anúncios (`pedidos-anuncios.html`)
Solicitação de anúncios com login Google e banco de dados (o mesmo projeto Firebase do Hub).

- **Quem pede:** informa produto, SKU, etiqueta (Amazon, Mercado Livre, Shopee e Magalu SP/MG, TikTok, Site InPower) e observação; acompanha o andamento dos próprios pedidos. Várias etiquetas no mesmo envio ficam em um só card, com botões para trocar de loja; cada loja tem situação e conversa próprias.
- **Quem anuncia:** vê todos os pedidos em um checklist em tempo real, marca como concluído ou devolve para pendente.
- **Catálogo (Mercado Livre):** em vez de um anúncio novo, dá para pedir que o produto seja adicionado ao catálogo de um anúncio existente (informando o link ou o código MLB).
- **Imagens e links:** imagens podem ir no pedido e no chat (botão, Ctrl + V ou arrastar). Ficam comprimidas dentro do próprio Firestore (até 3 por envio, cerca de 220 KB cada), porque o Storage do Firebase exige plano pago. O pedido tem um campo próprio de *Links de referência* (até 5, um por linha).
- **Links compactos:** em vez do endereço inteiro, cada link aparece como um atalho curto com a loja e o código do produto (ex.: `Mercado Livre · MLBU1736100682`, `Amazon · B08XYZ1234`); em outros sites, `site › página`. O endereço completo aparece ao passar o mouse.
- **Conversa:** clicar em um pedido abre um chat entre quem pediu e a equipe; a lista mostra a última mensagem e avisa quando há uma nova. Cada pessoa pode editar (fica marcada como "editada") e excluir as próprias mensagens, inclusive a observação do pedido.
- **Equipe:** o administrador define quem anuncia em *Gerenciar equipe*, pelo e-mail Google da pessoa.
- **Configuração obrigatória:** publicar `firestore-pedidos-anuncios.rules` (regras completas do Hub) no Firebase Console, em Firestore Database > Regras. Sem isso, o banco recusa os pedidos.

---

### 5. 🔗 Validador / Buscador de Links (`buscador-links.html`)
Ferramenta para validação, organização e gerenciamento rápido de URLs e links úteis da operação.

---

### 6. 📊 Dashboard de Métricas (`dashboard-metricas.html`)
Painel analítico para acompanhamento de dados operacionais e de e-commerce (KPIs, relatórios e gráficos de produtividade).

---

## ⚡ Destaques Técnicos

- **Arquitetura Front-End + BaaS:** Desenvolvido em HTML5, CSS3 e JavaScript Vanilla.
- **Integrações de API:** Consome as APIs da Groq (LLM) e Tavily (Search) diretamente pelo cliente de forma otimizada.
- **Processamento de Arquivos Locais:** Utiliza a biblioteca `mammoth.js` e a File API nativa do navegador para ler e extrair metadados de arquivos `.docx` arrastados pelo usuário.
- **Privacidade & Armazenamento:** Uso estratégico do `localStorage` para guardar preferências de Tema (Dark/Light Mode) e chaves de API com segurança no navegador do usuário.
- **Design System Responsivo:** Layout limpo, padronizado e otimizado para qualquer resolução de tela.

---

## 📂 Estrutura de Arquivos

```text
Hub-Ferramentas/
├── index.html               # Página principal / Portal do Hub
├── gerador-descricao-ia.html# Motor IA de descrições (Groq + Tavily)
├── PADRÃO-DE-DESCRIÇÃO.txt  # Regras de negócio restritas consumidas pela IA
├── formatador-anuncios.html # Gerador e formatador manual de anúncios HTML
├── catalogo-busca-sap.html  # Buscador de tabelas e hierarquias do SAP
├── consulta-anatel.html     # Consulta de produtos homologados Anatel
├── leitor-planilha-compras.html # Leitor da planilha de compras para cadastro
├── Produtos_Homologados_Anatel.csv # Planilha oficial da Anatel (lida automaticamente)
├── pedidos-anuncios.html    # Pedidos de anúncios e checklist da equipe
├── firestore-pedidos-anuncios.rules # Regras completas do banco (sugestões, mural e pedidos)
├── buscador-links.html      # Validador e gerenciador de links
├── dashboard-metricas.html  # Dashboard de métricas e KPIs operacionais
└── README.md                # Documentação do repositório
