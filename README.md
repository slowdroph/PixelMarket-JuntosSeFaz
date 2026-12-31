# PixelMarket

PixelMarket é uma aplicação de e-commerce de produtos digitais criada como desafio técnico Full Stack Júnior (Juntos Se Faz). O repositório é um monorepo com npm workspaces e duas aplicações independentes: um frontend React em `client/` e uma API REST Express em `server/`.

> **Etapa atual: Etapa 5 — revisão final e preparação para entrega.** A integração de pagamentos da Etapa 4 está concluída: o checkout cria o pedido na API própria e inicia um pagamento pelo provedor configurado no servidor. O projeto inclui um provedor `mock` local (padrão, sem credenciais) e um adaptador para o gateway de staging da Juntos Se Faz. **Os pagamentos de staging e mock são simulados, não confirmam pagamento real e não movimentam dinheiro.** O PIX retornado por esses ambientes é explicitamente não pagável.

## Apresentação e escopo

O fluxo principal implementado é:

1. O catálogo lista os produtos digitais ativos vindos da API.
2. A página de detalhes exibe descrição, categoria, preço formatado e disponibilidade do produto.
3. O checkout valida nome e e-mail no cliente, cria o pedido na API com preço e total calculados pelo servidor e inicia o pagamento.
4. A página de status do pedido consulta o pedido público (sem nome/e-mail do cliente) e as tentativas de pagamento, exibindo o status mais recente, o provedor, o ambiente, o aviso de simulação e as instruções PIX quando aplicáveis.

Não fazem parte do escopo implementado: autenticação, painel administrativo, carrinho com múltiplos produtos, download de arquivos, webhooks, polling automático do gateway, movimentação de dinheiro real, aprovação manual pelo cliente ou qualquer endpoint público para alterar o status de um pagamento. Essas limitações estão detalhadas ao final deste documento e em [docs/FINAL-REVIEW.md](docs/FINAL-REVIEW.md).

## Tecnologias utilizadas

| Área | Tecnologia |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, Tailwind CSS (plugin do Vite) |
| Backend | Node.js, Express, TypeScript |
| Banco de dados | MongoDB com Mongoose |
| Validação | Zod |
| Documentação da API | OpenAPI 3.0 + Swagger UI |
| Pagamentos | Abstração `PaymentProvider` com provedor local `mock` e adaptador de staging Juntos Se Faz (PIX) |
| Testes | Vitest + Testing Library/jsdom no frontend; Vitest + Supertest no backend |
| Lint e tipos | ESLint (flat config com regras type-aware) e TypeScript estrito |
| Gerenciamento de pacotes | npm workspaces |

## Arquitetura e fluxo de dados

```text
pixelmarket/
├── client/                  # Aplicação React (Vite + TypeScript + Tailwind CSS)
│   ├── public/              # Ativos estáticos
│   ├── src/
│   │   ├── components/      # Layout, produtos, feedback, status e painel de pagamento
│   │   ├── hooks/           # Busca de dados, checkout e consulta de status
│   │   ├── pages/           # Catálogo, produto, checkout, status do pedido e 404
│   │   ├── services/        # Cliente HTTP central e módulos tipados da API
│   │   ├── test/            # Configuração, fixtures e API mockada dos testes
│   │   ├── types/           # Tipos TypeScript da API, produtos, pedidos e pagamentos
│   │   ├── utilities/       # Formatação, validação, status e erros
│   │   ├── App.tsx          # Tabela de rotas
│   │   ├── main.tsx         # Bootstrap com BrowserRouter
│   │   └── index.css        # Tokens de tema Tailwind e estilos base
│   ├── .env.example         # Exemplo público de configuração do navegador
│   └── ...
├── server/                  # API Node.js (Express + TypeScript)
│   ├── src/
│   │   ├── app.ts           # App Express, CORS, rotas, documentação e erros
│   │   ├── index.ts         # Inicialização: conectar MongoDB, inicializar models, ouvir
│   │   ├── common/          # AppError, validação e middleware de erros
│   │   ├── config/          # Ambiente validado, banco e inicialização de models
│   │   ├── docs/            # Documento OpenAPI
│   │   ├── modules/
│   │   │   ├── health/      # Liveness e prontidão do banco
│   │   │   ├── products/    # Model, serviço, rotas e seed de produtos
│   │   │   ├── orders/      # Model, schemas Zod, serviço e rotas de pedidos
│   │   │   └── payments/    # Model, serviço, rotas e provedores de pagamento
│   │   └── scripts/         # Script de seed
│   ├── tests/               # Testes de integração com Vitest + Supertest
│   ├── .env.example         # Exemplo de configuração exclusiva do servidor
│   └── ...
├── docs/
│   ├── architecture.md      # Arquitetura, modelo de dados e decisões técnicas
│   └── FINAL-REVIEW.md      # Matriz de requisitos e evidências da revisão final
├── eslint.config.mjs        # Configuração compartilhada do ESLint
├── package.json             # Scripts raiz e ferramentas compartilhadas
└── README.md
```

- O frontend e o backend não compartilham pacote em tempo de execução; a comunicação ocorre apenas pela API HTTP pública configurada em `VITE_API_URL`.
- Todo acesso HTTP do navegador passa por `client/src/services/apiClient.ts`. O cliente desembrulha o envelope `{ data }`, converte erros da API em `ApiError` e não envia preços, totais, moeda ou status.
- O servidor calcula `unitPrice`, `totalAmount` e `currency` a partir do produto persistido no MongoDB. A criação de pagamento aceita apenas `orderId`; o provedor é escolhido exclusivamente no servidor por `PAYMENT_PROVIDER`.
- O módulo de pagamentos isola o contrato `PaymentProvider` dos adaptadores `mock` e `juntos-se-faz`. Nenhum componente do frontend conhece o token do gateway.
- O isolamento entre frontend, backend e gateway, o modelo de dados, os índices e as transições de pagamento estão descritos em [docs/architecture.md](docs/architecture.md).

## Pré-requisitos reais

- Node.js `>= 22.12.0` (validado com Node.js 22.18.0).
- npm (validado com npm 11).
- Uma instância do MongoDB acessível pela `MONGODB_URI` (MongoDB local 7+ ou MongoDB Atlas). O servidor não começa a ouvir se não conseguir conectar ao banco.
- Portas livres para a API (`5000` por padrão) e para o frontend (`5173` por padrão).
- Nenhuma credencial de gateway é necessária para o fluxo local com `PAYMENT_PROVIDER=mock`.

## Instalação e execução

Execute os comandos a partir da raiz do repositório. Para uma instalação limpa e reproduzível, use `npm ci` (o `package-lock.json` é versionado):

```bash
npm ci
cp server/.env.example server/.env
cp client/.env.example client/.env
npm run seed
npm run dev
```

No Windows PowerShell, copie os arquivos de ambiente com:

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
npm run seed
npm run dev
```

`npm run seed` insere o catálogo inicial de seis produtos digitais e é idempotente por `slug`: novas execuções não duplicam nem sobrescrevem documentos existentes. `npm run dev` inicia frontend e backend em modo de desenvolvimento.

| Aplicação | URL |
| --- | --- |
| Loja (frontend) | http://localhost:5173 |
| Liveness da API | http://localhost:5000/api/health |
| Prontidão do banco | http://localhost:5000/api/health/ready |
| Swagger UI | http://localhost:5000/api/docs/ |
| OpenAPI JSON | http://localhost:5000/api/openapi.json |

### Rotas do frontend

| Rota | Finalidade |
| --- | --- |
| `/` | Catálogo com estados de carregamento, vazio e erro, produto em destaque e seção “Como funciona” |
| `/products/:id` | Detalhes do produto, disponibilidade e ação de compra |
| `/checkout/:productId` | Resumo do pedido, validação do formulário, criação do pedido e início do pagamento |
| `/orders/:orderId` | Resumo público do pedido e acompanhamento do pagamento, com provedor, ambiente, aviso de simulação, PIX, atualização manual e tentativas anteriores |
| `*` | Página de não encontrado com retorno à loja |

Os arquivos `.env.example` contêm apenas valores locais e nenhum segredo. Copiar `server/.env.example` seleciona `PAYMENT_PROVIDER=mock`, portanto o fluxo completo de checkout e status funciona localmente sem credenciais de gateway. Para usar o adaptador de staging da Juntos Se Faz, defina `PAYMENT_PROVIDER=juntos-se-faz` e forneça um `JUNTOS_SEFAZ_API_TOKEN` real apenas no `server/.env`; o servidor se recusa a iniciar se o token estiver ausente ou em branco.

## Variáveis de ambiente

Cada aplicação tem seu próprio `.env`. Arquivos `.env` são ignorados pelo Git; apenas os arquivos `.env.example` são versionados.

### Servidor (`server/.env`)

| Variável | Obrigatória | Padrão | Finalidade |
| --- | --- | --- | --- |
| `NODE_ENV` | Não | `development` | Modo de execução: `development`, `test` ou `production` |
| `PORT` | Não | `5000` | Porta HTTP da API Express |
| `MONGODB_URI` | Sim | — | String de conexão MongoDB (`mongodb://` ou `mongodb+srv://`) |
| `CORS_ORIGIN` | Não | `http://localhost:5173` | Origem do navegador autorizada a chamar a API (barras finais são removidas) |
| `PAYMENT_PROVIDER` | Não | `mock` | Provedor selecionado pelo servidor: `mock` ou `juntos-se-faz` |
| `JUNTOS_SEFAZ_API_TOKEN` | Apenas quando `PAYMENT_PROVIDER=juntos-se-faz` | — | Token Bearer exclusivo do servidor para o gateway de staging; nunca é exposto ao navegador |
| `JUNTOS_SEFAZ_TIMEOUT_MS` | Não | `10000` | Tempo limite das chamadas ao gateway Juntos Se Faz, em milissegundos (1–60000) |

As variáveis do servidor são carregadas com `dotenv` e validadas com Zod antes de a API iniciar. Configuração inválida interrompe a inicialização com uma mensagem descritiva, incluindo selecionar `juntos-se-faz` sem um `JUNTOS_SEFAZ_API_TOKEN` não vazio. O token é enviado somente no cabeçalho `Authorization` a partir do servidor, não é gravado em logs nem persistido em registros de pagamento e nunca é retornado a clientes. Não há fallback silencioso para o provedor mock quando o gateway configurado falha. Esses valores são privados e nunca devem ser colocados no frontend ou em variáveis `VITE_`.

O CORS permite apenas requisições sem cabeçalho `Origin` (same-origin, curl, servidor para servidor) ou requisições cuja origem seja igual a `CORS_ORIGIN`, com métodos `GET`, `POST` e `OPTIONS` e cabeçalhos `Content-Type` e `Accept`. Atualize `CORS_ORIGIN` se o frontend for servido de outra origem.

### Cliente (`client/.env`)

| Variável | Obrigatória | Padrão | Finalidade |
| --- | --- | --- | --- |
| `VITE_API_URL` | Não | `http://localhost:5000` | URL base pública da API PixelMarket usada pelo cliente HTTP central |

O Vite expõe ao navegador apenas variáveis com prefixo `VITE_`. Trate tudo em `client/.env` como público e nunca coloque segredos ou credenciais do servidor ali. O frontend não armazena tokens nem dados de clientes em `localStorage` ou `sessionStorage`.

## Fluxo de pagamento

O checkout envia somente dados do cliente, referência do produto e quantidade. O servidor busca o produto persistido, calcula o total e cria um pedido com status `pending`. Em seguida o frontend chama `POST /api/payments` apenas com `orderId`; o backend cria um registro interno de pagamento, chama o provedor configurado e persiste o resultado normalizado.

| Modo | Comportamento |
| --- | --- |
| `mock` (padrão) | Adaptador local que não faz requisição de rede. Sempre retorna um pagamento simulado pendente (`provider: "mock"`, `providerEnvironment: "mock"`, `simulated: true`) com um código PIX de espaço reservado claramente não pagável (`MOCK_PIX_NOT_PAYABLE_<paymentId>`). Nunca aprova automaticamente. |
| `juntos-se-faz` | Chama `POST https://www.juntosefaz.com.br/gateway/api/v1/payments` com `Authorization: Bearer <token>` e `{ amount, currency, reference, method: "pix" }`. Valores inteiros em centavos são convertidos para decimal somente nessa fronteira do provedor. O adaptador nunca envia `status`, nome/e-mail do cliente nem solicitações de aprovação/recusa, valida a resposta e mapeia os status do gateway para os status internos. |

O staging da Juntos Se Faz é um **sandbox**: as operações são simuladas e não são persistidas pelo gateway. Os códigos `pix_code` retornados (`SIMULATED_PIX_NOT_PAYABLE_...`) não podem ser pagos nem transferir dinheiro real. A interface rotula todo pagamento de staging/mock como simulado, exibe um aviso explícito e nunca trata uma resposta de staging como confirmação de pagamento real.

Status de pagamento suportados: `pending`, `processing`, `approved`, `rejected`, `cancelled` e `failed`. As transições só ocorrem pelo serviço confiável `transitionPaymentStatus` no backend; não existe rota HTTP pública para aprovar ou alterar o status de um pagamento. Tentativas como `PATCH /api/payments/:id`, `POST /api/payments/:id/approve` ou enviar `status: "approved"` na criação são rejeitadas (`404` ou `400`). Se o provedor falhar depois da criação do registro interno, o pagamento é marcado como `failed` e a API retorna um erro seguro (`502`, `503` ou `504`), sem corpo bruto do provedor, token ou stack trace. Uma nova tentativa para o mesmo pedido pode criar outro pagamento depois de uma falha terminal.

### Verificação do staging

O adaptador da Juntos Se Faz está pronto para receber credenciais e é coberto por testes com `fetch` mockado seguindo a documentação oficial do gateway. **Não havia um `JUNTOS_SEFAZ_API_TOKEN` real disponível nesta revisão, portanto uma chamada real ao staging não foi executada.** Nenhum resultado de pagamento real ou de staging ao vivo é afirmado neste repositório. Para testar manualmente com credenciais reais, configure `PAYMENT_PROVIDER=juntos-se-faz` e `JUNTOS_SEFAZ_API_TOKEN` em `server/.env` e execute o checkout; ainda assim, o ambiente é sandbox e o PIX retornado não é pagável.

## API REST

Todos os endpoints retornam JSON. Respostas de sucesso usam `{ "data": ... }`. Erros usam `{ "error": { "code", "message", "details?" } }`, com códigos estáveis legíveis por máquina e sem stack traces.

| Método | Endpoint | Descrição |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness do processo (não verifica o MongoDB) |
| `GET` | `/api/health/ready` | Prontidão do banco via ping no MongoDB (`200` ou `503`) |
| `GET` | `/api/products` | Lista produtos ativos, do mais recente para o mais antigo |
| `GET` | `/api/products/:id` | Obtém um produto ativo |
| `POST` | `/api/orders` | Cria um pedido pendente para um produto ativo |
| `GET` | `/api/orders/:id` | Obtém a visão pública de status do pedido (sem nome/e-mail do cliente) |
| `POST` | `/api/payments` | Inicia um pagamento para um pedido existente pelo provedor configurado no servidor |
| `GET` | `/api/payments?orderId=` | Lista tentativas de pagamento de um pedido, da mais recente para a mais antiga |
| `GET` | `/api/payments/:id` | Obtém um pagamento persistido com metadados de provedor e PIX |
| `GET` | `/api/openapi.json` | Documento OpenAPI 3.0 em JSON |
| `GET` | `/api/docs/` | Swagger UI interativo |

A documentação em `/api/docs/` e `/api/openapi.json` descreve parâmetros, corpos de requisição, schemas de resposta, exemplos e códigos HTTP de cada endpoint. O documento OpenAPI está em português e foi alinhado à implementação.

### Exemplo: criar um pedido

Somente dados do cliente, referência do produto e quantidade são aceitos. Preços, totais, moeda e status sempre vêm do servidor. A página de checkout envia apenas esses campos; os totais exibidos após a criação vêm da resposta da API.

```http
POST /api/orders
Content-Type: application/json

{
  "customerName": "Ada Lovelace",
  "customerEmail": "ada@example.com",
  "productId": "<ObjectId MongoDB com 24 caracteres hexadecimais>",
  "quantity": 2
}
```

`unitPrice` é lido do produto persistido, `totalAmount = unitPrice * quantity` e `status` começa como `pending`. Campos desconhecidos como `totalAmount`, `unitPrice`, `currency` ou `status` são rejeitados com `400 VALIDATION_ERROR`.

A resposta de `POST /api/orders` inclui os dados do cliente que o chamador acabou de enviar. O endpoint público `GET /api/orders/:id` retorna apenas `id`, `productId`, `quantity`, `unitPrice`, `totalAmount`, `currency`, `status`, `createdAt` e `updatedAt`, para que a página de status nunca exponha PII do cliente.

### Exemplo: iniciar um pagamento

```http
POST /api/payments
Content-Type: application/json

{
  "orderId": "<ObjectId MongoDB com 24 caracteres hexadecimais>"
}
```

Somente `orderId` é aceito; `provider`, `status`, `amount`, `currency`, `instructions` e outros campos são rejeitados com `400 VALIDATION_ERROR`. O provedor é selecionado no servidor por `PAYMENT_PROVIDER`, e valor e moeda são copiados do pedido persistido. A API cria um pagamento interno pendente, chama o provedor configurado, persiste o identificador da transação, o ambiente, a indicação de simulação e as instruções PIX normalizadas e retorna o DTO atualizado com `201`. O status retornado depende do resultado do provedor:

| Resultado do provedor | Status interno |
| --- | --- |
| `pending` | `pending` |
| `approved` | `approved` (via transição confiável `processing`) |
| `declined` | `rejected` (via transição confiável `processing`) |
| `failed` | `failed` |

Status de provedor desconhecidos ou malformados falham de forma fechada e nunca aprovam um pagamento. Um exemplo de resposta com o provedor mock local é:

```json
{
  "data": {
    "id": "64b7f0c2a1b2c3d4e5f6071a",
    "orderId": "64b7f0c2a1b2c3d4e5f60719",
    "provider": "mock",
    "providerTransactionId": "mock_64b7f0c2a1b2c3d4e5f6071a",
    "providerEnvironment": "mock",
    "simulated": true,
    "instructions": {
      "method": "pix",
      "code": "MOCK_PIX_NOT_PAYABLE_64b7f0c2a1b2c3d4e5f6071a",
      "payable": false
    },
    "amount": 4900,
    "currency": "USD",
    "status": "pending",
    "createdAt": "2026-01-01T12:06:00.000Z",
    "updatedAt": "2026-01-01T12:06:00.000Z"
  }
}
```

Respostas de staging usam `provider: "juntos-se-faz"`, `providerEnvironment: "staging"` e `simulated: true`; seus códigos PIX são simulados e nunca pagáveis. O adaptador persiste `instructions` apenas para resultados pendentes e marca toda instrução de staging/mock como `payable: false`.

Se já existir um pagamento ativo (`pending`, `processing` ou `approved`) para o pedido, a API retorna `409 PAYMENT_ALREADY_EXISTS` antes de contatar o provedor, e o checkout trata o pedido como pronto para visualização na página de status. Se o provedor falhar após a criação do pagamento interno, o registro é movido para `failed` pelo serviço confiável de transição e a API retorna um erro seguro (`502`/`503`/`504`), sem corpo bruto do provedor, token ou stack trace. Não há endpoint público para aprovar ou alterar status de pagamento nem polling público do provedor.

### Exemplo: listar pagamentos de um pedido

```http
GET /api/payments?orderId=<ObjectId MongoDB com 24 caracteres hexadecimais>
```

Retorna um array de pagamentos do pedido, ordenados do mais recente para o mais antigo (`createdAt`, depois `_id`). Retorna um array vazio quando nenhum pagamento foi iniciado. Essa consulta somente leitura permite à página pública de status exibir o pagamento mais recente e as tentativas anteriores sem armazenar identificadores de pagamento no navegador.

### Códigos de erro principais

| Código | HTTP típico | Situação |
| --- | --- | --- |
| `VALIDATION_ERROR` | `400` | Corpo, parâmetro ou consulta inválidos, incluindo campos desconhecidos |
| `INVALID_JSON` | `400` | JSON malformado no corpo da requisição |
| `PAYLOAD_TOO_LARGE` | `413` | Corpo maior que o limite aceito |
| `ROUTE_NOT_FOUND` | `404` | Rota inexistente |
| `PRODUCT_NOT_FOUND` | `404` | Produto inexistente ou inativo em consulta pública |
| `PRODUCT_INACTIVE` | `409` | Produto existe, mas está inativo ao criar pedido |
| `ORDER_NOT_FOUND` | `404` | Pedido inexistente |
| `ORDER_TOTAL_OUT_OF_RANGE` | `400` | Total do pedido excede o intervalo seguro |
| `ORDER_NOT_ELIGIBLE` | `409` | Pedido não está pendente ou não tem total válido para pagamento |
| `PAYMENT_ALREADY_EXISTS` | `409` | Já existe pagamento ativo para o pedido |
| `PAYMENT_NOT_FOUND` | `404` | Pagamento inexistente |
| `PAYMENT_PROVIDER_TRANSACTION_CONFLICT` | `409` | Transação do provedor já vinculada a outro pagamento |
| `PROVIDER_*` | `502`/`503`/`504` | Falha normalizada e segura do provedor de pagamento |
| `INTERNAL_SERVER_ERROR` | `500` | Erro inesperado, com mensagem genérica e sem detalhes internos |

## Health checks

O liveness (`GET /api/health`) apenas confirma que o processo da API está em execução:

```json
{
  "status": "ok",
  "service": "pixelmarket-api",
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

A prontidão (`GET /api/health/ready`) executa um ping no MongoDB:

```json
{
  "status": "ready",
  "service": "pixelmarket-api",
  "database": "connected",
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

Quando o MongoDB está indisponível, a prontidão retorna `503` com `"status": "not_ready"` e `"database": "disconnected"`, enquanto o liveness continua retornando `200`. Na inicialização, a API conecta ao MongoDB e inicializa collections/índices antes de ouvir requisições; falha de conexão encerra o processo com erro.

No PowerShell, use `Invoke-RestMethod http://localhost:5000/api/health`.

## Scripts disponíveis

Execute a partir da raiz:

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia frontend e backend em modo watch |
| `npm run seed` | Insere os produtos digitais iniciais (idempotente) |
| `npm test` | Executa os testes do frontend e depois os testes de integração do backend |
| `npm run build` | Compila o frontend e depois o backend |
| `npm run lint` | Executa o ESLint em todo o repositório |
| `npm run typecheck` | Executa a verificação estrita de TypeScript nos dois workspaces |

Cada workspace também expõe scripts próprios:

```bash
# Frontend
npm run dev -w @pixelmarket/client
npm run build -w @pixelmarket/client
npm run preview -w @pixelmarket/client
npm run test -w @pixelmarket/client
npm run test:watch -w @pixelmarket/client
npm run lint -w @pixelmarket/client
npm run typecheck -w @pixelmarket/client

# Backend
npm run dev -w @pixelmarket/server
npm run build -w @pixelmarket/server
npm run start -w @pixelmarket/server
npm run seed -w @pixelmarket/server
npm run test -w @pixelmarket/server
npm run test:watch -w @pixelmarket/server
npm run lint -w @pixelmarket/server
npm run typecheck -w @pixelmarket/server
```

## Testes, lint, typecheck e build

Validação executada nesta revisão em 31/12/2026, a partir da raiz, após `npm ci`:

| Verificação | Resultado medido |
| --- | --- |
| `npm ci` | 456 pacotes instalados; 0 vulnerabilidades reportadas |
| `npm run lint` | Concluído sem erros |
| `npm run typecheck` | Concluído sem erros em cliente e servidor |
| `npm run build` | Frontend compilado (`dist/index.html`, CSS e JS) e backend compilado para `dist/` sem erros |
| `npm test` — frontend | 5 arquivos de teste, 36 testes aprovados |
| `npm test` — backend | 10 arquivos de teste, 133 testes aprovados (total de 169 testes) |
| Seed em banco limpo de validação | 6 produtos inseridos, 0 existentes |
| Smoke da API (`:5000`, MongoDB local) | `/api/health` = `ok`, `/api/health/ready` = `ready`, `/api/docs/` = `200`, `/api/openapi.json` = OpenAPI 3.0.3; pedido e pagamento mock criados com `201`; pagamento `pending`/`mock`/`simulated: true`/`payable: false`; `POST .../approve` e `PATCH /api/payments/:id` = `404` |
| Inicialização inválida | `PAYMENT_PROVIDER=juntos-se-faz` sem token encerrou com código `1` e mensagem de ambiente inválido |
| Fluxo manual em navegador | Catálogo → detalhes → checkout com validação sem POST → criação de pedido e pagamento mock → página de status pendente com aviso de simulação e PIX não pagável → “Atualizar status” manteve o status pendente; sem erros no console |

O fluxo de navegador foi executado em Chromium via OpenCode em viewport desktop, contra a API em `:5001` usando o banco isolado `pixelmarket_stage5_validation` com seed limpo, e frontend Vite em `:5173`. A responsividade foi implementada com breakpoints mobile-first e validada por inspeção de código e testes de UI em jsdom, mas não houve emulação manual de viewport móvel nesta revisão.

### Testes do frontend

Vitest com ambiente jsdom, Testing Library e `fetch` mockado por teste; não requer backend nem rede. A cobertura inclui:

- catálogo com listagem, carregamento, vazio, erro e nova tentativa;
- detalhes do produto, indisponibilidade/ID inválido, carregamento e erro;
- validação do formulário de checkout sem requisição de pedido para entrada inválida;
- payload de criação de pedido sem campos de preço calculados pelo cliente;
- bloqueio de envio duplicado enquanto a requisição está em andamento;
- falha na criação do pedido preservando o contexto do formulário e nova tentativa de pagamento sem criar segundo pedido;
- início e nova tentativa de pagamento, mensagens seguras de falha do provedor e todos os status de pagamento (`pending`, `processing`, `approved`, `rejected`, `cancelled`, `failed`);
- rótulos de provedor/ambiente, avisos de simulação de staging e mock, instruções PIX simuladas, ausência de instruções PIX, pagamentos terminais sem PIX e registros legados `manual`;
- pedido ausente na página de status, erros de rede e comportamento de atualização;
- URL, envelope, erros e respostas de rede/malformadas do cliente HTTP central.

### Testes do backend

Os testes de integração usam Vitest e Supertest contra um banco MongoDB real e isolado chamado `pixelmarket_test` em `127.0.0.1:27017`. A suíte se recusa a rodar contra banco cujo nome não termine em `_test`, limpa as collections entre os testes e remove o banco de teste ao final. Todos os testes de gateway usam `fetch` mockado ou um `PaymentProvider` falso; nenhum teste chama a API real de staging da Juntos Se Faz nem precisa de credenciais reais, e o ambiente de teste roda com `PAYMENT_PROVIDER=mock`.

A cobertura do backend inclui: validação de configuração de provedor (mock padrão, token ausente/em branco, limites de timeout), provedor mock permanecendo pendente, contrato do adaptador Juntos Se Faz (URL, método, Bearer, conversão de centavos, moeda, referência, PIX, ausência de `status` e dados de cliente), validação de resposta, mapeamento de status, falha fechada para status desconhecido, timeouts, falhas de rede, mapeamento de erros HTTP, persistência de PIX e transação, conflitos de transação, falhas do provedor após a criação interna, transições confiáveis válidas, proteção contra pagamento duplicado e serialização segura de erros do provedor.

Para usar outra string de conexão de teste com a mesma regra de segurança, defina `MONGODB_TEST_URI`:

```powershell
$env:MONGODB_TEST_URI = "mongodb://127.0.0.1:27017/pixelmarket_test"
npm test
```

## Limitações conhecidas e decisões de escopo

- **Sem confirmação de pagamento real:** o mock e o staging da Juntos Se Faz são simulados; nenhum pagamento real é aprovado, liquidado ou transferido. A interface e a API deixam isso explícito.
- **Staging ao vivo não verificado:** o adaptador está implementado e testado com respostas mockadas, mas não foi executado contra o gateway real porque não havia `JUNTOS_SEFAZ_API_TOKEN` disponível. Não há afirmação de sucesso em staging ao vivo.
- **Sem autenticação, admin, downloads ou carrinho:** o projeto tem um produto por pedido e não implementa contas, painel administrativo, entrega de arquivos, carrinho multi-item nem gestão de catálogo.
- **Sem webhooks, polling automático ou callbacks:** não há endpoint de callback, então o requisito condicional de callback seguro não se aplica. O status é atualizado manualmente na página de pedido, que relê os registros persistidos.
- **Sem endpoint público de aprovação:** não existe rota para aprovar, recusar ou alterar status de pagamento; transições ocorrem apenas em serviço interno confiável.
- **Moeda dos dados de exemplo:** os produtos de seed usam `currency: "USD"` e a interface formata valores com `Intl.NumberFormat('pt-BR')`; a semântica financeira da API não foi alterada nesta etapa.
- **Responsividade:** o layout é mobile-first, mas a validação manual desta revisão cobriu viewport desktop; não houve teste manual em dispositivo móvel real.
- **Produção:** não há configuração de deploy, rate limiting, observabilidade avançada, fila ou processamento assíncrono.

## Transparência sobre uso de IA

O código, os testes e a documentação deste repositório foram produzidos com assistência de IA (agente de codificação OpenCode, com modelo DeepSeek) sob direção do desenvolvedor. A IA auxiliou na leitura da documentação oficial do gateway Juntos Se Faz, na implementação do fluxo de pagamentos, na tradução da interface e da documentação para pt-BR e na execução de verificações locais. O desenvolvedor continua responsável por revisar, validar e aceitar todas as mudanças. Nenhuma credencial real de staging foi disponibilizada à IA, nenhum pagamento real foi realizado e nenhuma saída gerada por IA substitui revisão humana.

Consulte [docs/architecture.md](docs/architecture.md) para arquitetura do frontend, schemas, índices, fluxo de pagamento e decisões técnicas, e [docs/FINAL-REVIEW.md](docs/FINAL-REVIEW.md) para a matriz de requisitos, evidências e pendências da revisão final.
