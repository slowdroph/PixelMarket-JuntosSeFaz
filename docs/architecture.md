# Arquitetura

## Visão geral

O PixelMarket é um monorepo com duas aplicações executáveis de forma independente:

- `client/` — loja no navegador construída com React 19, TypeScript, Vite, React Router e Tailwind CSS.
- `server/` — API HTTP em Node.js construída com Express, TypeScript, Zod, Mongoose/MongoDB e Swagger UI, incluindo um módulo de pagamentos baseado em provedores (adaptador local `mock` e adaptador de staging Juntos Se Faz).

Os npm workspaces oferecem uma única instalação e um conjunto de comandos na raiz sem acoplar as aplicações em tempo de execução. Não existe pacote compartilhado entre elas; cada aplicação é responsável por suas dependências, configuração, arquivos de ambiente e saída de compilação. O cliente fala com o servidor somente pela API HTTP pública configurada em `VITE_API_URL`.

## Estrutura do frontend

```text
client/src/
├── components/
│   ├── BrandMark.tsx            # Marca usada no cabeçalho e no rodapé
│   ├── SiteHeader.tsx           # Cabeçalho responsivo e navegação
│   ├── SiteFooter.tsx           # Navegação do rodapé
│   ├── SiteLayout.tsx           # Estrutura com link de salto, cabeçalho, conteúdo principal e rodapé
│   ├── ProductCard.tsx          # Cartão do catálogo com imagem, nome, descrição e preço formatado
│   ├── ProductGridSkeleton.tsx  # Esqueleto de carregamento do catálogo
│   ├── FeedbackPanel.tsx        # Painel compartilhado de vazio/erro com ações
│   ├── StatusBadge.tsx          # Pílula de status do pedido/pagamento
│   ├── PaymentStatusPanel.tsx   # Status do pagamento, provedor/ambiente, aviso de simulação e PIX
│   └── Spinner.tsx              # Indicador de carregamento inline
├── hooks/
│   ├── useProducts.ts           # Busca do catálogo com carregamento/erro/recarga
│   ├── useProduct.ts            # Busca de um produto com carregamento/erro/recarga
│   ├── useCheckoutSubmission.ts # Criação de pedido, início de pagamento, nova tentativa e bloqueio de duplicidade
│   └── useOrderStatus.ts        # Busca paralela de pedido + pagamentos com erros independentes
├── pages/
│   ├── StorefrontPage.tsx       # /
│   ├── ProductDetailPage.tsx    # /products/:id
│   ├── CheckoutPage.tsx         # /checkout/:productId
│   ├── OrderStatusPage.tsx      # /orders/:orderId
│   └── NotFoundPage.tsx         # *
├── services/
│   ├── apiClient.ts             # Envoltório central de fetch, URL base e ApiError
│   ├── productsApi.ts           # GET /api/products, GET /api/products/:id
│   ├── ordersApi.ts             # POST /api/orders, GET /api/orders/:id
│   └── paymentsApi.ts           # POST /api/payments, GET /api/payments?orderId=
├── types/                       # Envelope da API, Product, Order, PublicOrder e Payment
├── utilities/
│   ├── errors.ts                # Mensagens de erro e detecção de indisponibilidade
│   ├── formatCurrency.ts        # Formatação de centavos com Intl.NumberFormat
│   ├── formatDate.ts            # Formatação de data e referência curta
│   ├── validation.ts            # Validação do formulário de checkout
│   ├── status.ts                # Metadados de apresentação para todos os status
│   └── styles.ts                # Classes compartilhadas de botões e links
├── App.tsx                      # Tabela de rotas do React Router
├── main.tsx                     # Inicialização com BrowserRouter
└── index.css                    # Tokens de tema do Tailwind v4, fontes e estilos base
```

### Estado e fluxo de dados

- O roteamento usa React Router com uma única rota de layout (`SiteLayout`) e rotas no cliente para catálogo, detalhe do produto, checkout, status do pedido e não encontrado.
- Não há Redux/Zustand nem estado global compartilhado. O estado vive em componentes e hooks locais. Páginas com parâmetro de rota montam uma visão interna com `key` para reiniciar o estado quando o ID da rota muda.
- Todas as chamadas HTTP passam por `request<T>()` em `services/apiClient.ts`, que resolve `VITE_API_URL` (com `http://localhost:5000` como valor padrão), desembrulha o envelope `{ data }`, converte envelopes de erro da API em `ApiError` (`status`, `code`, `message`, `details`) e transforma erros de rede ou respostas malformadas em erros tipados. Nenhuma página chama `fetch` diretamente.
- Os hooks controlam carregamento, erro e recarga. `useOrderStatus` busca o pedido e seus pagamentos em paralelo e mantém estados de erro independentes, para que os detalhes do pedido continuem visíveis se a consulta de pagamentos falhar.
- Painéis específicos de rota usam `role="status"` para carregamento e `role="alert"` para erros. Erros de formulário usam `aria-invalid`, `aria-describedby` e gerenciamento de foco; os controles têm rótulos associados.
- A interface do usuário está em pt-BR. Valores monetários usam `Intl.NumberFormat('pt-BR')` e datas usam `Intl.DateTimeFormat('pt-BR')`; os códigos, contratos, nomes de campos e valores de status da API permanecem técnicos e estáveis.

### Fluxo de checkout e fronteiras de confiança no cliente

1. `/checkout/:productId` carrega o produto para exibir o resumo do pedido. O valor exibido é apenas informativo; ele nunca é enviado.
2. A validação no cliente verifica o nome (após `trim`, pelo menos 2 caracteres) e o formato do e-mail antes de qualquer requisição. Envios inválidos não geram requisição à API.
3. `POST /api/orders` é enviado somente com `customerName`, `customerEmail`, `productId` e `quantity: 1`. Nenhum campo de preço, total, moeda ou status é enviado.
4. Depois que a API retorna o pedido criado, a interface de checkout substitui os preços de pré-visualização por `unitPrice`, `totalAmount`, `currency` e `quantity` retornados pelo servidor e chama `POST /api/payments` apenas com `orderId`.
5. Um bloqueio por `ref` enquanto a requisição está em voo impede envios duplicados. Se a criação do pedido falhar, os valores do formulário e o resumo permanecem para nova tentativa.
6. Se a criação do pedido funcionar mas o início do pagamento falhar (por exemplo, erro de provedor `502`/`503`/`504` ou falha de rede), o pedido criado e seu resumo confirmado pelo servidor são preservados e a interface mostra a mensagem segura da API. O backend já moveu qualquer tentativa interna criada para `failed`, então a nova tentativa chama apenas `POST /api/payments` para o pedido existente; nenhum segundo pedido é criado.
7. `409 PAYMENT_ALREADY_EXISTS` significa que já existe um pagamento ativo para o pedido, então o cliente navega para a página de status em vez de tratar isso como erro fatal de checkout.
8. No sucesso do início do pagamento (`201`, inclusive quando o provedor informa imediatamente pending, processing, approved, rejected ou failed), a página navega para `/orders/:orderId`. O ID do pedido vem da resposta da API; nenhum dado de pedido ou cliente é armazenado no navegador.

O frontend nunca calcula nem confia em um preço de checkout, nunca simula pagamento bem-sucedido, nunca exibe dados de staging/mock como confirmação de pagamento real e nunca marca pedido ou pagamento como aprovado. A página de status apenas reflete status e metadados seguros do provedor retornados pela API e oferece uma ação de atualização manual; não existe controle de alteração de status nem consulta automática periódica ao staging.

### Sistema visual

- Tokens de tema do Tailwind CSS v4 em `client/src/index.css`: neutros creme `paper`, `surface` e `paper-deep`; texto `ink` e `ink-soft`; bordas `line`; laranja queimado `accent`/`accent-strong`; e tons `success`/`info`/`warning`/`danger` com variantes suaves.
- Tipografia combina Instrument Serif (títulos de destaque) com DM Sans (corpo e interface), carregadas em `client/index.html` com fontes alternativas do sistema.
- Tokens compartilhados de botão e link em `utilities/styles.ts` e componentes reutilizáveis `StatusBadge`, `FeedbackPanel` e esqueletos mantêm espaçamento, anéis de foco e estados desabilitados consistentes.
- `PaymentStatusPanel` mostra valor, provedor, ambiente e referência do pagamento, um aviso de simulação com `role="note"` para pagamentos de staging/mock e uma seção PIX para pagamentos em andamento. Códigos PIX são exibidos como simulados e não pagáveis quando o pagamento/ambiente é simulado ou `instructions.payable` é falso; instruções ausentes exibem uma mensagem alternativa discreta, e pagamentos terminais nunca exibem PIX. Descrições de status simulado evitam afirmar confirmação de pagamento real.
- Os layouts são mobile-first (primeiro para dispositivos móveis), com grades responsivas, resumos de checkout e pedido fixos em telas grandes, alternativas de movimento reduzido para animações de pulso, giro e transformação, e marcos semânticos de acessibilidade.

## Estrutura do backend

```text
server/
├── src/
│   ├── app.ts                         # Montagem do Express, CORS, documentação, 404 e middleware de erros
│   ├── index.ts                       # Conectar ao banco -> inicializar modelos -> ouvir; encerramento gracioso
│   ├── common/
│   │   ├── errors.ts                  # AppError e contrato de resposta de erro
│   │   ├── validation.ts              # Schemas de ObjectId/moeda e validação Zod de corpo/parâmetros/consulta
│   │   └── middleware/error-handler.ts
│   ├── config/
│   │   ├── env.ts                     # Carregamento com dotenv + validação Zod
│   │   ├── database.ts                # Funções isoladas de conectar/desconectar/ping
│   │   └── model-initialization.ts    # Inicialização explícita de coleções + índices
│   ├── docs/openapi.ts                # Documento OpenAPI 3.0 em pt-BR
│   ├── modules/
│   │   ├── health/health.routes.ts
│   │   ├── products/                  # model, serviço, rotas e dados iniciais (seed)
│   │   ├── orders/                    # model, schemas Zod, serviço, rotas
│   │   └── payments/                  # model, schemas, serviço, rotas
│   │       └── providers/             # Contrato PaymentProvider, adaptadores mock e Juntos Se Faz, fábrica
│   └── scripts/seed-products.ts
├── tests/                             # Configuração do Vitest, suítes Supertest e schemas de resposta
├── tsconfig.json                      # Verificação de tipos de src + tests + configuração do vitest (noEmit)
├── tsconfig.build.json                # Compilação de produção apenas de src -> dist/
└── vitest.config.ts
```

O `app` Express fica separado do ponto de entrada que inicia o servidor HTTP para que o Supertest possa exercitá-lo sem abrir porta. Os controladores permanecem como manipuladores finos; cada módulo é responsável pelo seu modelo Mongoose, schemas Zod de entrada, lógica de serviço e serializadores DTO explícitos (`_id` -> `id`, `Date` -> string ISO).

## Ciclo de vida do banco de dados

- `src/config/env.ts` é a única fonte de configuração validada (`NODE_ENV`, `PORT`, `MONGODB_URI`, `CORS_ORIGIN`, `PAYMENT_PROVIDER`, `JUNTOS_SEFAZ_API_TOKEN` opcional e `JUNTOS_SEFAZ_TIMEOUT_MS`). `PAYMENT_PROVIDER` tem padrão `mock`; selecionar `juntos-se-faz` sem token não vazio falha a validação no carregamento do módulo, antes de o servidor conectar ou ouvir. O token é exclusivo do servidor e nunca é registrado em log nem exposto ao navegador.
- `src/config/database.ts` isola toda a lógica de conexão:
  - `connectDatabase(uri)` abre a conexão Mongoose padrão com tempo limite de seleção de servidor de 5 segundos.
  - `disconnectDatabase()` fecha a conexão com segurança, inclusive em chamadas repetidas.
  - `pingDatabase()` executa `admin().ping()` apenas quando conectado e retorna `false` em falha.
  - `bufferCommands` é desativado para que consultas falhem rapidamente em vez de ficar penduradas enquanto desconectado.
- Os modelos definem `autoCreate: false` e `autoIndex: false`, então importar um modelo nunca acessa o banco. `initializeModels()` cria coleções e garante índices explicitamente após uma conexão bem-sucedida.
- `src/index.ts` conecta e inicializa os modelos **antes** de `app.listen()`. Falhas de inicialização registram uma mensagem concisa e encerram com código 1; o servidor nunca inicia silenciosamente desconectado. `SIGINT`/`SIGTERM` fecham o servidor HTTP e depois desconectam o MongoDB.
- `npm run seed` usa o mesmo caminho de conexão e inicialização de modelos antes de inserir os produtos.

### Endpoints de saúde

- `GET /api/health` — somente verificação de atividade (liveness) do processo; sempre `200` enquanto o processo está rodando, mesmo com o MongoDB fora.
- `GET /api/health/ready` — prontidão do banco; `200` quando conectado e o ping funciona, `503` caso contrário.

```json
// GET /api/health (200)
{ "status": "ok", "service": "pixelmarket-api", "timestamp": "<ISO-8601>" }

// GET /api/health/ready (200 ou 503)
{ "status": "ready", "service": "pixelmarket-api", "database": "connected", "timestamp": "<ISO-8601>" }
```

## Modelo de dados e índices

Todas as coleções usam registros de data e hora (timestamps) do Mongoose (`createdAt`, `updatedAt`), desativam a chave de versão e serializam documentos em DTOs explícitos.

### Produtos (`products`)

Campos: `name`, `slug`, `description`, `price` (centavos inteiros), `currency` (código ISO de 3 letras maiúsculas), `imageUrl`, `category`, `isActive`, timestamps.

Índices:

- `unique_product_slug` — único `{ slug: 1 }`
- `active_products_by_created_at` — `{ isActive: 1, createdAt: -1, _id: -1 }` para a listagem ativa do catálogo

### Pedidos (`orders`)

Campos: `customerName`, `customerEmail`, `product` (ObjectId ref `Product`), `quantity` (inteiro 1–1000), `unitPrice` (centavos inteiros), `totalAmount` (centavos inteiros), `currency`, `status` (`pending`), timestamps.

Índices:

- `orders_by_product_created_at` — `{ product: 1, createdAt: -1 }`
- `orders_by_status_created_at` — `{ status: 1, createdAt: -1 }`

Um pedido contém exatamente um produto; não há carrinho nem coleção de itens de pedido.

### Pagamentos (`payments`)

Campos: `order` (ObjectId ref `Order`), `provider` (`mock`, `juntos-se-faz` ou `manual` legado), `providerTransactionId` opcional, `providerEnvironment` opcional (`staging` ou `mock`), `simulated` booleano opcional, `instructions` subdocumento opcional (`method: "pix"`, `code`, `payable`), `amount` (centavos inteiros), `currency`, `status`, timestamps.

Metadados de provedor ficam ausentes em registros legados `manual` e em pagamentos cujo início no provedor falhou antes de um resultado ser armazenado; o DTO serializa esses casos com segurança como `providerTransactionId: null`, `providerEnvironment: null`, `simulated: false` e `instructions: null`. Novos pagamentos recebem metadados normalizados do adaptador de provedor. Instruções são persistidas apenas para resultados pendentes e toda instrução de staging/mock é armazenada com `payable: false`.

Índices:

- `one_active_payment_per_order` — único `{ order: 1 }` com `partialFilterExpression: { status: { $in: ["pending", "processing", "approved"] } }`
- `unique_provider_transaction` — único `{ provider: 1, providerTransactionId: 1 }` quando `providerTransactionId` é string
- `payments_by_order_created_at` — `{ order: 1, createdAt: -1 }`

O índice único parcial é a proteção autoritativa contra pagamento duplicado: o serviço também verifica primeiro a existência de um pagamento ativo para oferecer um erro claro, e requisições concorrentes são resolvidas pelo MongoDB e mapeadas para `409 PAYMENT_ALREADY_EXISTS` antes de qualquer chamada ao provedor. Quando um pagamento chega a um status terminal (`rejected`, `cancelled`, `failed`), uma nova tentativa de pagamento para o pedido é permitida. O índice `unique_provider_transaction` impede que o mesmo ID de transação do provedor seja vinculado a dois pagamentos; um conflito após a criação interna marca a nova tentativa como `failed` e retorna o erro seguro `409 PAYMENT_PROVIDER_TRANSACTION_CONFLICT`.

## Convenções da API

- Respostas de sucesso: `{ "data": ... }` (objeto único ou lista); criação retorna `201`.
- Respostas de erro: `{ "error": { "code": "...", "message": "...", "details"?: [{ "path": "body.field", "message": "..." }] } }`.
- A validação de entrada usa Zod. IDs de caminho devem ser ObjectIds hexadecimais de 24 caracteres (`400 VALIDATION_ERROR` caso contrário). Campos desconhecidos no corpo são rejeitados por schemas `.strict()`, evitando atribuição em massa.
- A criação de pedido aceita apenas `customerName`, `customerEmail`, `productId` e `quantity`. O serviço carrega o produto no MongoDB, rejeita produtos ausentes (`404 PRODUCT_NOT_FOUND`) e inativos (`409 PRODUCT_INACTIVE`), copia `price`/`currency`, calcula `totalAmount` no servidor e verifica o intervalo de inteiro seguro.
- A criação de pagamento aceita apenas `orderId`; `provider`, `status`, `amount`, `currency`, `instructions` e outros campos são rejeitados. O provedor é selecionado no servidor por `PAYMENT_PROVIDER`, e valor e moeda são copiados do pedido persistido. O pagamento criado começa internamente como `pending` antes do início no provedor e é retornado com o resultado normalizado do provedor.
- Falhas inesperadas retornam `500 INTERNAL_SERVER_ERROR` com mensagem genérica; detalhes são registrados apenas no servidor. JSON malformado e corpos de requisição grandes demais são mapeados para respostas seguras `400`/`413`. `x-powered-by` é desativado.
- Não há autenticação nem autorização implementadas, conforme o escopo definido.
- **CORS para a origem do navegador:** `src/config/env.ts` valida `CORS_ORIGIN` (padrão `http://localhost:5173`, barras finais removidas). `src/app.ts` aplica `cors` com uma função de verificação de origem que permite apenas requisições sem cabeçalho `Origin` ou cuja origem seja igual a `CORS_ORIGIN`. Os métodos são limitados a `GET`, `POST`, `OPTIONS` e os cabeçalhos a `Content-Type`, `Accept`. Isso é necessário porque o servidor Vite (`:5173`) e a API (`:5000`) têm origens diferentes.
- **Consulta somente leitura de pagamentos por pedido:** `GET /api/payments?orderId=<ObjectId>` valida a consulta com um schema Zod estrito e retorna os pagamentos do pedido do mais recente para o mais antigo via `listPaymentsByOrderId()`. Isso permite à página pública de status buscar o estado do pagamento diretamente na API sem armazenar IDs de pagamento no navegador. Nenhuma rota de escrita ou alteração de status foi adicionada.
- **Redação do DTO público de pedido:** `GET /api/orders/:id` serializa `toPublicOrderDto()` (`PublicOrderDto = Omit<OrderDto, 'customerName' | 'customerEmail'>`) porque o endpoint alimenta uma página pública de status. `POST /api/orders` continua retornando o `OrderDto` completo para o chamador do checkout que acabou de enviar esses dados. O OpenAPI documenta os schemas `PublicOrder`/`PublicOrderResponse` e `PaymentListResponse`, e os testes do servidor verificam que os campos do cliente estão ausentes de `GET /api/orders/:id`.

## Arquitetura de pagamentos

### Status e transições

Status suportados: `pending`, `processing`, `approved`, `rejected`, `cancelled`, `failed`.

```text
pending    -> processing | cancelled | failed
processing -> approved | rejected | cancelled | failed
approved   -> (terminal)
rejected   -> (terminal)
cancelled  -> (terminal)
failed     -> (terminal)
```

A máquina de estados vive em `payment.types.ts` (`canTransitionPaymentStatus`). Mudanças de estado são realizadas apenas por `transitionPaymentStatus()` em `payment.service.ts`, um serviço confiável do backend que valida a transição e usa atualização atômica condicionada ao status para evitar transições duplas concorrentes. Não existe intencionalmente **nenhuma rota HTTP** que altere o status de pagamento, então requisições públicas não podem aprovar um pagamento. Tentativas como `PATCH /api/payments/:id`, `POST /api/payments/:id/approve` ou enviar `status: "approved"` na criação são rejeitadas (`404` ou `400`).

O frontend renderiza cada status de pagamento suportado com rótulos, tons e descrições distintos, além de um estado “Não iniciado” quando o pedido não tem pagamentos. Pagamentos simulados usam texto que evita afirmar confirmação de pagamento real. A interface apenas lê o status da API; atualizar a página refaz a busca, sem consulta automática periódica nem controle de alteração de status.

### Abstração de provedor

`modules/payments/providers/payment-provider.ts` define:

- `PaymentProvider` — os adaptadores implementam `name` (`mock` ou `juntos-se-faz`) e `initiatePayment(input)`.
- `InitiatePaymentInput` — `paymentId` normalizado, `orderId`, `amount` inteiro em centavos e `currency`. Nome e e-mail do cliente deliberadamente não são passados aos adaptadores.
- `ProviderPaymentResult` — `providerTransactionId` normalizado (`string | null`), `PaymentStatus` interno, `providerEnvironment` (`staging` ou `mock`), indicador `simulated` e `instructions` (`method`, `code`, `payable`) ou `null`.
- `PaymentProviderError` — chave do provedor, `code` de erro normalizado, indicador de possibilidade de nova tentativa e causa opcional. Sua mensagem é segura para mapeamento interno e nunca contém corpos brutos do gateway ou credenciais.

`providers/payment-provider-factory.ts` (fábrica de provedores) constrói o provedor a partir da configuração validada do servidor, e `providers/configured-payment-provider.ts` o resolve e o mantém em cache para `createPayment`. Corpos de requisição não podem selecionar nem influenciar o provedor. Não há alternativa silenciosa para o mock: uma configuração `juntos-se-faz` sem token falha na inicialização, e falhas de execução do gateway aparecem como erros seguros depois que o pagamento interno é marcado como `failed`.

#### Provedor mock

`providers/mock-payment-provider.ts` não faz requisição de rede. Retorna `providerTransactionId: "mock_<paymentId>"`, `status: "pending"`, `providerEnvironment: "mock"`, `simulated: true` e uma instrução PIX de espaço reservado (`MOCK_PIX_NOT_PAYABLE_<paymentId>`, `payable: false`). Nunca aprova automaticamente e é sempre explicitamente identificável como mock nas respostas da API e na interface.

#### Adaptador de staging Juntos Se Faz

`providers/juntos-se-faz-payment-provider.ts` implementa o contrato oficial de staging (`https://www.juntosefaz.com.br/gateway/docs`, base `https://www.juntosefaz.com.br/gateway/api/v1`):

- `POST /payments` com `Authorization: Bearer <JUNTOS_SEFAZ_API_TOKEN>`, `Content-Type: application/json` e `Accept: application/json`.
- O JSON da requisição contém apenas `{ amount, currency, reference, method: "pix" }`. `amount` é convertido de centavos inteiros para decimal apenas nessa fronteira (`3990 -> 39.9`, `14990 -> 149.9`); nenhuma aritmética de ponto flutuante é usada nos totais internos. `reference` é `pixelmarket-<paymentId interno>`. Um campo `status`, nome/e-mail do cliente, valor vindo do cliente ou chamadas de aprovar/recusar nunca são enviados. Todas as chamadas do gateway usam a URL base configurada, embora o adaptador tenha `baseUrl`/`fetchImpl` injetáveis para testes; campos desconhecidos pelo gateway não são usados.
- O tempo limite é aplicado com `AbortController` usando `JUNTOS_SEFAZ_TIMEOUT_MS` (padrão 10000 ms). Tempos limite mapeiam para `PROVIDER_TIMEOUT` retentável; falhas de rede para `PROVIDER_UNAVAILABLE` retentável.
- A validação de resposta usa um schema Zod para os campos documentados (`id`, `type: "payments"`, `status`, `environment: "staging"`, `simulated: true`, eco correspondente de `reference`/`currency`/`amount`, `method: "pix"`, `pix_code` opcional/anulável); metadados extras documentados como `created_at` são ignorados. JSON inválido, campos ausentes/errados ou ecos divergentes viram `PROVIDER_INVALID_RESPONSE`; nenhum corpo bruto é incluído nos erros.
- Respostas HTTP não-2xx mapeiam para códigos seguros: `401/403 -> PROVIDER_AUTH_FAILED` (502), `400/404/413/422 -> PROVIDER_REQUEST_REJECTED` (502), `429 -> PROVIDER_RATE_LIMITED` (503, retentável), `5xx -> PROVIDER_UNAVAILABLE` (503, retentável). As requisições usam `redirect: "error"`, então um redirecionamento nunca é seguido com o cabeçalho Bearer e é normalizado como `PROVIDER_UNAVAILABLE` retentável; corpos de resposta nunca são propagados nos erros.
- O mapeamento de status do gateway falha de forma fechada:

| Status do gateway | Status interno |
| --- | --- |
| `pending` | `pending` |
| `approved` | `approved` (pending -> processing -> approved) |
| `declined` | `rejected` (pending -> processing -> rejected) |
| `failed` | `failed` |
| qualquer outro valor malformado | erro de provedor `PROVIDER_UNKNOWN_STATUS`; pagamento marcado como `failed`, nunca aprovado |

- `pix_code` é normalizado para instruções `{ method: "pix", code, payable: false }` somente para resultados pendentes. Respostas de staging são simuladas, não são persistidas pelo gateway e seus códigos PIX são explicitamente não pagáveis. Toda instrução retornada a clientes também força `payable` para `false` na etapa de normalização do serviço.

#### Ciclo de criação e tratamento de falhas do pagamento

1. Validar `orderId`; carregar o pedido persistido (`404 ORDER_NOT_FOUND` caso contrário).
2. Verificar elegibilidade (status do pedido `pending`, total positivo inteiro seguro) e rejeitar pagamentos ativos existentes (`409 PAYMENT_ALREADY_EXISTS`).
3. Criar o registro interno de pagamento em `pending` com nome do provedor, valor/moeda do pedido e apenas dados confiáveis. O índice único parcial resolve duplicatas concorrentes para `409 PAYMENT_ALREADY_EXISTS`; o início no provedor não é chamado para duplicatas.
4. Chamar o provedor configurado fora da chamada ao banco. Se ele lançar erro, rejeitar com erro de provedor normalizado, expirar ou retornar dados malformados/desconhecidos, mover o pagamento recém-criado para o estado terminal `failed` via serviço confiável `transitionPaymentStatus` e então lançar um `AppError` seguro (502/503/504) com código `PROVIDER_*` estável. Nenhum pagamento pendente enganoso permanece.
5. Em um resultado válido, persistir `providerTransactionId`, `providerEnvironment`, `simulated` e `instructions` apenas para pendentes enquanto o pagamento ainda está pendente (atualização condicionada ao status). Um conflito de unicidade do ID de transação marca a tentativa como `failed` e retorna `409 PAYMENT_PROVIDER_TRANSACTION_CONFLICT`.
6. Aplicar o status do provedor somente por `transitionPaymentStatus`: `pending` não precisa de transição; `processing` e `failed` são transições diretas válidas a partir de `pending`; `approved` e `rejected` passam pelo estado intermediário confiável `processing`. Erros de transição falham de forma fechada e nunca ignoram a máquina de estados.
7. Retornar o DTO atualizado com `201`. Erros de provedor (depois que o registro interno existe) retornam erros JSON seguros sem corpos brutos do gateway, tokens, rastros de pilha (stack traces) ou detalhes internos do banco. Qualquer exceção inesperada do provedor vira `502 PAYMENT_PROVIDER_FAILED` com mensagem genérica segura. Os registros de log do servidor nunca incluem o token nem o cabeçalho Authorization.

Nenhuma rota chama endpoints de aprovar/recusar do gateway, nenhuma rota pública altera status de pagamento e nenhum trabalho em segundo plano consulta o staging periodicamente.

### Configuração de ambiente de pagamento

| Variável | Obrigatória | Padrão | Observações |
| --- | --- | --- | --- |
| `PAYMENT_PROVIDER` | Não | `mock` | `mock` ou `juntos-se-faz`; validada na inicialização |
| `JUNTOS_SEFAZ_API_TOKEN` | Quando `PAYMENT_PROVIDER=juntos-se-faz` | — | Token Bearer exclusivo do servidor; ausente/em branco falha a inicialização; nunca colocar em variáveis `VITE_` |
| `JUNTOS_SEFAZ_TIMEOUT_MS` | Não | `10000` | Inteiro positivo de 1–60000 ms |

O desenvolvimento local e os testes rodam inteiramente com o provedor mock e não precisam de credenciais de staging. O adaptador de staging Juntos Se Faz está pronto para credenciais e é coberto por testes unitários/de integração com `fetch` mockado; a verificação ao vivo do staging exige um token real e não fez parte da suíte automatizada nem desta revisão. Operações de staging são simuladas e não são persistidas pelo gateway, e códigos PIX simulados não podem transferir dinheiro real.

O módulo de pedidos não importa nem depende de qualquer gateway ou provedor de pagamento; pagamentos referenciam pedidos por ObjectId e são uma coleção/módulo separado.

## Documentação da API

- `GET /api/openapi.json` serve o documento OpenAPI 3.0.3 de `src/docs/openapi.ts`.
- `GET /api/docs/` serve o Swagger UI alimentado pelo mesmo documento.
- Todo endpoint implementado documenta parâmetros, corpos de requisição (quando aplicável), schemas de resposta e códigos de status relevantes (`200`/`201`/`400`/`404`/`409`/`500`/`502`/`503`/`504`). Os schemas de pagamento documentam `providerEnvironment`, `simulated`, `instructions` PIX anuláveis, valores de `provider` incluindo `manual` legado e o comportamento de provedor selecionado no servidor.
- Os textos, descrições, categorias (tags), exemplos e títulos do documento OpenAPI estão em pt-BR; nomes técnicos de campos, rotas, valores de enum e códigos de erro permanecem inalterados.

## Dados iniciais (seed)

`src/modules/products/product.seed.ts` define seis produtos digitais com campos completos, nomes/descrições/categorias em pt-BR, slugs estáveis, preços inteiros positivos em centavos e `currency: "USD"`. `seedProducts()` usa `updateOne(..., { $setOnInsert: product }, { upsert: true })` com chave no `slug` único, então novas execuções não inserem nada e deixam documentos existentes intactos. `npm run seed` informa contagem de inseridos/ignorados.

## Estratégia de testes

### Frontend

- Vitest + Testing Library + jsdom, configurados em `client/vitest.config.ts` com configuração em `src/test/setup.ts` (correspondedores do jest-dom, limpeza e restauração global de stubs).
- `src/test/http.ts` fornece `MockApi`, um stub tipado de `fetch` que registra método/URL/corpo JSON e fornece envelopes de sucesso e erro (`apiSuccess`/`apiFailure`); `src/test/fixtures.ts` fornece dados de teste tipados de produto, pedido e pagamento.
- Testes de página renderizam o roteador real (`renderApp`) ou uma página isolada (`renderPage`) com respostas de API simuladas:
  - `StorefrontPage.test.tsx` — carregamento, cartões do catálogo e links de detalhe, estado vazio com atualização, erro de rede e nova tentativa.
  - `ProductDetailPage.test.tsx` — detalhes, link de checkout, produtos indisponíveis (404/ID inválido) e nova tentativa após erro de rede.
  - `CheckoutPage.test.tsx` — validação no cliente sem POST para entrada inválida, corpo exato do pedido sem campos de preço, bloqueio de envio duplicado, falha de pedido preservando o contexto, falha de pagamento preservando o pedido da API e repetindo apenas o pagamento, mensagens seguras de falha do provedor, navegação para status usando totais retornados pela API e nenhum dado pessoal (PII) exibido.
  - `OrderStatusPage.test.tsx` — todos os seis status de pagamento, estado não iniciado, tentativas anteriores, omissão de campos do cliente, falha nos detalhes de pagamento mantendo o pedido visível, pedido ausente, erro de rede, nova tentativa e atualização, rótulos e avisos de provedor/ambiente de staging e mock, instruções PIX simuladas, mensagem alternativa para PIX ausente, pagamentos terminais sem PIX, texto de aprovação simulada e serialização legada `manual`.
  - `apiClient.test.ts` — tratamento de URL base/envelope, mapeamento de erros e respostas de rede/malformadas.
- Resultado medido na revisão final: **5 arquivos, 36 testes aprovados**.

### Backend

- Vitest + Supertest rodam testes de integração contra o app Express real e um banco MongoDB local isolado (`pixelmarket_test` por padrão).
- `tests/setup.ts` conecta uma vez, recusa rodar a menos que `NODE_ENV === "test"` e o nome do banco termine em `_test`, inicializa coleções e índices, limpa as coleções antes de cada teste e remove o banco de teste no encerramento.
- DTOs de resposta são validados com schemas Zod estritos nos testes para detectar campos extras acidentais ou divergência de contrato.
- A cobertura inclui saúde e prontidão (inclusive `503` desconectado), rotas OpenAPI/Swagger, comportamento de CORS (permitir e negar), JSON malformado e rotas desconhecidas, listagem e visibilidade de produtos, IDs inválidos e ausentes, criação de pedido e preço calculado no servidor, rejeição de campos financeiros e de status enviados pelo cliente, dados de cliente inválidos, produtos inexistentes e inativos, omissão de dados pessoais (PII) no pedido público, criação e tratamento de duplicidade de pagamento, listagem de pagamentos por pedido, tentativas públicas de aprovação, regras de transição confiável e definições de índice.
- `tests/payment-provider.test.ts` verifica o contrato normalizado de provedor e o tipo de erro.
- `tests/mock-payment-provider.test.ts` verifica o comportamento do mock local, status pendente obrigatório, dados PIX de espaço reservado não pagáveis e seleção e token pela fábrica de provedores.
- `tests/juntos-se-faz-payment-provider.test.ts` simula `fetch` para verificar URL e método, cabeçalho Bearer, corpo da requisição PIX documentado, conversão decimal do valor, referência e moeda, ausência de status e de campos do cliente, mapeamento de status, falha fechada para status desconhecido, respostas malformadas e JSON inválido, tratamento de PIX, tempos limite, falhas de rede, mapeamento de erros não-2xx e ausência de vazamento de token ou corpo bruto.
- `tests/payment-gateway.test.ts` simula `fetch` ou injeta implementações falsas de `PaymentProvider` para verificar persistência de ID de transação e PIX, serialização DTO e API, transições válidas (incluindo pending -> processing -> approved/rejected), falha do provedor após a criação interna marcando pagamentos como failed, mapeamento seguro de erros, falha fechada para status desconhecido, instruções forçadas como não pagáveis, conflitos de transação duplicada, não chamada ao provedor em caso de pagamento duplicado e nova tentativa após falha.
- `tests/env.test.ts` verifica padrões de ambiente, limites de tempo limite e falha de inicialização quando `juntos-se-faz` não tem token. Todos os testes rodam com `PAYMENT_PROVIDER=mock` e nunca chamam o gateway real de staging.
- Resultado medido na revisão final: **10 arquivos, 133 testes aprovados**.

## Decisões de ferramentas

- O `package.json` raiz mantém ferramentas de desenvolvimento compartilhadas (TypeScript `6.0.3`, ESLint 10, `typescript-eslint` 8.79, `concurrently`) e delega `test` aos dois workspaces (cliente primeiro, depois servidor).
- O cliente adiciona `react-router-dom` para roteamento e ferramentas de teste apenas de desenvolvimento (`vitest`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `@testing-library/dom`, `jsdom`). Os testes ficam separados das compilações de produção; `npm run build` continua executando `tsc -b && vite build` (os testes entram na verificação de tipos do `tsc -b`, mas não no pacote gerado pelo Vite porque não são importados pelo ponto de entrada).
- O servidor adiciona apenas dependências de execução justificadas (`swagger-ui-express`, `cors`) e dependências de desenvolvimento (`vitest`, `supertest`, `@types/supertest`, `@types/swagger-ui-express`, `@types/cors`).
- O `tsconfig.json` do servidor é uma configuração sem emissão cobrindo `src`, `tests` e `vitest.config.ts`; `tsconfig.build.json` compila apenas `src` para `dist/` com mapas de código-fonte, para que testes nunca sejam enviados em compilações de produção.
- O arquivo compartilhado de configuração do ESLint na raiz, no formato flat config com regras com reconhecimento de tipos, aplica-se a fontes e testes de servidor e cliente; `any`, `@ts-ignore`, `@ts-expect-error` e `eslint-disable` não são usados.
- O tratamento de ambiente continua usando `dotenv` + Zod; arquivos `.env` permanecem ignorados e somente `.env.example` é versionado.

## Fora de escopo

- Movimentação de dinheiro real, credenciais de produção do gateway e liquidação PIX real
- Callbacks/webhooks, consulta automática periódica ao provedor, endpoints públicos ou controles de interface para aprovar, recusar ou alterar status de pagamento
- Alternativa silenciosa para o provedor mock quando o gateway configurado falha
- Carrinho de compras, pedidos com múltiplos produtos, contas de cliente ou autenticação
- Administração de produtos e catálogo, download de arquivos, configuração de implantação, limitação de taxa de requisições e observabilidade além de registros básicos e verificações de saúde

## Uso de IA

O código, os testes e a documentação do projeto foram produzidos com assistência de IA (um agente de codificação OpenCode, com modelo DeepSeek) sob direção do desenvolvedor. O assistente leu a documentação oficial do gateway Juntos Se Faz, implementou a abstração de provedores, adaptadores, fluxo de serviço, apresentação no frontend, testes e documentação, traduziu a interface e os documentos para pt-BR e executou verificações locais. O desenvolvedor continua responsável por revisar e validar todas as mudanças; nenhuma credencial real de staging estava disponível ao assistente, então o comportamento ao vivo do staging não foi exercitado. Veja a seção de transparência sobre IA no README para o resumo.
