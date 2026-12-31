const errorResponseContent = {
  'application/json': {
    schema: { $ref: '#/components/schemas/ErrorResponse' },
  },
};

function errorResponse(description: string) {
  return {
    description,
    content: errorResponseContent,
  };
}

function jsonRequest(
  schemaRef: string,
  example: Record<string, unknown>,
) {
  return {
    required: true,
    content: {
      'application/json': {
        schema: { $ref: schemaRef },
        example,
      },
    },
  };
}

const productExample = {
  id: '64b7f0c2a1b2c3d4e5f60718',
  name: 'Kit de UI para Criadores',
  slug: 'creator-ui-kit',
  description:
    'Uma biblioteca completa para Figma com 120 componentes prontos para uso, tokens de design e templates de página para lançar uma marca de criador com acabamento profissional.',
  price: 4900,
  currency: 'BRL',
  imageUrl: 'https://picsum.photos/seed/pixelmarket-creator-ui-kit/1200/800',
  category: 'Kits de UI e Templates',
  isActive: true,
  createdAt: '2026-01-01T12:00:00.000Z',
  updatedAt: '2026-01-01T12:00:00.000Z',
};

const orderExample = {
  id: '64b7f0c2a1b2c3d4e5f60719',
  customerName: 'Ada Lovelace',
  customerEmail: 'ada@example.com',
  productId: '64b7f0c2a1b2c3d4e5f60718',
  quantity: 2,
  unitPrice: 4900,
  totalAmount: 9800,
  currency: 'BRL',
  status: 'pending',
  createdAt: '2026-01-01T12:05:00.000Z',
  updatedAt: '2026-01-01T12:05:00.000Z',
};

const publicOrderExample = {
  id: orderExample.id,
  productId: orderExample.productId,
  quantity: orderExample.quantity,
  unitPrice: orderExample.unitPrice,
  totalAmount: orderExample.totalAmount,
  currency: orderExample.currency,
  status: orderExample.status,
  createdAt: orderExample.createdAt,
  updatedAt: orderExample.updatedAt,
};

const paymentExample = {
  id: '64b7f0c2a1b2c3d4e5f6071a',
  orderId: '64b7f0c2a1b2c3d4e5f60719',
  provider: 'juntos-se-faz',
  providerTransactionId: 'payments_0123456789abcdef',
  providerEnvironment: 'staging',
  simulated: true,
  instructions: {
    method: 'pix',
    code: 'SIMULATED_PIX_NOT_PAYABLE_payments_0123456789abcdef',
    payable: false,
  },
  amount: 9800,
  currency: 'BRL',
  status: 'pending',
  createdAt: '2026-01-01T12:06:00.000Z',
  updatedAt: '2026-01-01T12:06:00.000Z',
};

const idParameter = {
  name: 'id',
  in: 'path',
  required: true,
  description: 'ObjectId do MongoDB em formato hexadecimal com 24 caracteres.',
  schema: {
    type: 'string',
    pattern: '^[0-9a-fA-F]{24}$',
  },
  example: '64b7f0c2a1b2c3d4e5f60718',
};

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'PixelMarket API',
    version: '0.1.0',
    description:
      'API REST da loja de produtos digitais PixelMarket. Cobre produtos, pedidos de um único produto e tentativas de pagamento iniciadas por um provedor configurado no servidor (mock local ou gateway de staging da Juntos Se Faz), incluindo a consulta de pagamentos por pedido para a página de status. Pagamentos de staging e mock são simulados e não podem transferir dinheiro real. Não há autenticação implementada e não existe endpoint público para alterar o status de pagamento.',
  },
  servers: [
    {
      url: 'http://localhost:5000',
      description: 'Servidor de desenvolvimento local',
    },
  ],
  tags: [
    {
      name: 'Saúde',
      description: 'Disponibilidade da aplicação e prontidão do banco de dados.',
    },
    {
      name: 'Produtos',
      description: 'Produtos digitais ativos disponíveis para compra.',
    },
    {
      name: 'Pedidos',
      description:
        'Pedidos de um único produto com totais calculados pelo servidor.',
    },
    {
      name: 'Pagamentos',
      description:
        'Tentativas de pagamento vinculadas a pedidos. Requisições públicas podem iniciar um pagamento pelo provedor configurado no servidor e ler tentativas persistidas; alterações de status são restritas a serviços confiáveis do backend. Pagamentos de staging e mock são simulados.',
    },
    {
      name: 'Documentação',
      description: 'Documento OpenAPI e referência interativa da API.',
    },
  ],
  paths: {
    '/api/health': {
      get: {
        tags: ['Saúde'],
        summary: 'Disponibilidade da aplicação',
        description:
          'Confirma que o processo da API está em execução. Este endpoint não verifica o MongoDB.',
        operationId: 'getLiveness',
        responses: {
          '200': {
            description: 'O processo da API está ativo.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/HealthResponse' },
              },
            },
          },
          '500': errorResponse('Erro inesperado no servidor.'),
        },
      },
    },
    '/api/health/ready': {
      get: {
        tags: ['Saúde'],
        summary: 'Prontidão do banco de dados',
        description:
          'Verifica a conexão com o MongoDB por meio de um ping. Retorna 503 quando o banco de dados está indisponível.',
        operationId: 'getReadiness',
        responses: {
          '200': {
            description:
              'A API está conectada ao MongoDB e pronta para atender requisições.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ReadinessResponse' },
                example: {
                  status: 'ready',
                  service: 'pixelmarket-api',
                  database: 'connected',
                  timestamp: '2026-01-01T12:00:00.000Z',
                },
              },
            },
          },
          '503': {
            description:
              'O processo da API está ativo, mas o MongoDB não está pronto.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ReadinessResponse' },
                example: {
                  status: 'not_ready',
                  service: 'pixelmarket-api',
                  database: 'disconnected',
                  timestamp: '2026-01-01T12:00:00.000Z',
                },
              },
            },
          },
        },
      },
    },
    '/api/products': {
      get: {
        tags: ['Produtos'],
        summary: 'Listar produtos ativos',
        description:
          'Retorna apenas produtos ativos, ordenados do mais recente para o mais antigo. Produtos inativos nunca são expostos.',
        operationId: 'listProducts',
        responses: {
          '200': {
            description: 'Uma lista de produtos ativos.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ProductListResponse' },
                example: { data: [productExample] },
              },
            },
          },
          '500': errorResponse('Erro inesperado no servidor.'),
        },
      },
    },
    '/api/products/{id}': {
      get: {
        tags: ['Produtos'],
        summary: 'Obter um produto ativo',
        description:
          'Retorna um produto ativo. Produtos inativos e inexistentes retornam 404.',
        operationId: 'getProductById',
        parameters: [{ $ref: '#/components/parameters/IdParameter' }],
        responses: {
          '200': {
            description: 'O produto ativo solicitado.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ProductResponse' },
                example: { data: productExample },
              },
            },
          },
          '400': errorResponse(
            'O identificador do produto não é um ObjectId válido.',
          ),
          '404': errorResponse('Produto não encontrado ou inativo.'),
          '500': errorResponse('Erro inesperado no servidor.'),
        },
      },
    },
    '/api/orders': {
      post: {
        tags: ['Pedidos'],
        summary: 'Criar um pedido',
        description:
          'Cria um pedido pendente para exatamente um produto ativo. Preço unitário, valor total e moeda são lidos do MongoDB e calculados no servidor. Campos financeiros ou de status enviados pelo cliente são rejeitados.',
        operationId: 'createOrder',
        requestBody: jsonRequest('#/components/schemas/CreateOrderRequest', {
          customerName: 'Ada Lovelace',
          customerEmail: 'ada@example.com',
          productId: '64b7f0c2a1b2c3d4e5f60718',
          quantity: 2,
        }),
        responses: {
          '201': {
            description: 'O pedido foi criado com o status pending.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrderResponse' },
                example: { data: orderExample },
              },
            },
          },
          '400': errorResponse(
            'Falha na validação, incluindo identificadores inválidos, dados do cliente, quantidade ou campos desconhecidos.',
          ),
          '404': errorResponse('O produto referenciado não foi encontrado.'),
          '409': errorResponse(
            'O produto referenciado existe, mas está inativo.',
          ),
          '500': errorResponse('Erro inesperado no servidor.'),
        },
      },
    },
    '/api/orders/{id}': {
      get: {
        tags: ['Pedidos'],
        summary: 'Obter o status público de um pedido',
        description:
          'Retorna a visão pública de status de um pedido persistido pelo seu identificador. Nome e e-mail do cliente são omitidos intencionalmente porque este endpoint alimenta a página pública de status do pedido.',
        operationId: 'getOrderById',
        parameters: [{ $ref: '#/components/parameters/IdParameter' }],
        responses: {
          '200': {
            description: 'A visão pública de status do pedido.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PublicOrderResponse' },
                example: { data: publicOrderExample },
              },
            },
          },
          '400': errorResponse(
            'O identificador do pedido não é um ObjectId válido.',
          ),
          '404': errorResponse('Pedido não encontrado.'),
          '500': errorResponse('Erro inesperado no servidor.'),
        },
      },
    },
    '/api/payments': {
      get: {
        tags: ['Pagamentos'],
        summary: 'Listar pagamentos de um pedido',
        description:
          'Retorna as tentativas de pagamento de um pedido, da mais recente para a mais antiga. Usado pela página pública de status do pedido para obter o estado do pagamento. Retorna um array vazio quando o pedido ainda não tem pagamentos. O status do pagamento não pode ser alterado por este endpoint.',
        operationId: 'listPaymentsByOrder',
        parameters: [
          {
            name: 'orderId',
            in: 'query',
            required: true,
            description:
              'Identificador do pedido cujos pagamentos devem ser retornados.',
            schema: {
              type: 'string',
              pattern: '^[0-9a-fA-F]{24}$',
            },
            example: '64b7f0c2a1b2c3d4e5f60719',
          },
        ],
        responses: {
          '200': {
            description:
              'Tentativas de pagamento do pedido, da mais recente para a mais antiga.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PaymentListResponse' },
                example: { data: [paymentExample] },
              },
            },
          },
          '400': errorResponse(
            'O parâmetro de consulta orderId está ausente ou não é um ObjectId válido.',
          ),
          '500': errorResponse('Erro inesperado no servidor.'),
        },
      },
      post: {
        tags: ['Pagamentos'],
        summary: 'Iniciar um pagamento para um pedido',
        description:
          'Cria um registro interno de pagamento para um pedido existente e o inicia com o provedor configurado no servidor (PAYMENT_PROVIDER: "mock" ou "juntos-se-faz"). Valor e moeda são copiados do pedido, e o identificador do pagamento é enviado ao gateway como referência. O identificador da transação no provedor, o ambiente, a indicação de simulação e, quando pendente, as instruções PIX são persistidos e retornados. Códigos PIX de staging e mock são simulados e não podem transferir dinheiro real. Pode existir apenas um pagamento ativo (pending, processing ou approved) por pedido. Nenhum status, provedor, campo financeiro ou dado do cliente enviado pelo cliente é aceito. Se o provedor falhar após a criação do registro interno, o pagamento passa ao estado terminal "failed" e um erro seguro do provedor é retornado.',
        operationId: 'createPayment',
        requestBody: jsonRequest('#/components/schemas/CreatePaymentRequest', {
          orderId: '64b7f0c2a1b2c3d4e5f60719',
        }),
        responses: {
          '201': {
            description:
              'O registro de pagamento foi criado e o resultado do provedor configurado foi persistido. O status retornado reflete o resultado normalizado do provedor (pending, processing, approved, rejected ou failed).',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PaymentResponse' },
                example: { data: paymentExample },
              },
            },
          },
          '400': errorResponse(
            'Falha na validação, incluindo identificador de pedido inválido ou campos desconhecidos como status, provider, amount ou currency.',
          ),
          '404': errorResponse('O pedido referenciado não foi encontrado.'),
          '409': errorResponse(
            'O pedido não é elegível, já existe um pagamento ativo para este pedido ou a transação do provedor já está registrada.',
          ),
          '502': errorResponse(
            'O provedor de pagamento rejeitou a solicitação, retornou dados malformados ou informou um status desconhecido. O pagamento interno é marcado como failed quando já havia sido criado.',
          ),
          '503': errorResponse(
            'O provedor de pagamento está indisponível ou com limite de requisições excedido. O pagamento interno é marcado como failed quando já havia sido criado.',
          ),
          '504': errorResponse(
            'O provedor de pagamento excedeu o tempo limite. O pagamento interno é marcado como failed quando já havia sido criado.',
          ),
          '500': errorResponse('Erro inesperado no servidor.'),
        },
      },
    },
    '/api/payments/{id}': {
      get: {
        tags: ['Pagamentos'],
        summary: 'Obter um pagamento',
        description:
          'Retorna um pagamento persistido. O status do pagamento não pode ser alterado por nenhum endpoint público.',
        operationId: 'getPaymentById',
        parameters: [{ $ref: '#/components/parameters/IdParameter' }],
        responses: {
          '200': {
            description: 'O pagamento solicitado.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PaymentResponse' },
                example: { data: paymentExample },
              },
            },
          },
          '400': errorResponse(
            'O identificador do pagamento não é um ObjectId válido.',
          ),
          '404': errorResponse('Pagamento não encontrado.'),
          '500': errorResponse('Erro inesperado no servidor.'),
        },
      },
    },
    '/api/openapi.json': {
      get: {
        tags: ['Documentação'],
        summary: 'Documento OpenAPI',
        description: 'Retorna este documento OpenAPI 3.0 em JSON.',
        operationId: 'getOpenApiDocument',
        responses: {
          '200': {
            description: 'O documento OpenAPI.',
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
            },
          },
        },
      },
    },
    '/api/docs/': {
      get: {
        tags: ['Documentação'],
        summary: 'Swagger UI interativo',
        description:
          'Serve o Swagger UI para explorar e testar a API.',
        operationId: 'getApiDocs',
        responses: {
          '200': {
            description: 'Página HTML do Swagger UI.',
            content: {
              'text/html': {
                schema: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
  components: {
    parameters: {
      IdParameter: idParameter,
    },
    schemas: {
      HealthResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['status', 'service', 'timestamp'],
        properties: {
          status: { type: 'string', enum: ['ok'] },
          service: { type: 'string', enum: ['pixelmarket-api'] },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
      ReadinessResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['status', 'service', 'database', 'timestamp'],
        properties: {
          status: { type: 'string', enum: ['ready', 'not_ready'] },
          service: { type: 'string', enum: ['pixelmarket-api'] },
          database: { type: 'string', enum: ['connected', 'disconnected'] },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
      ErrorDetail: {
        type: 'object',
        additionalProperties: false,
        required: ['path', 'message'],
        properties: {
          path: {
            type: 'string',
            description: 'Caminho separado por pontos até o campo inválido.',
            example: 'body.customerEmail',
          },
          message: { type: 'string' },
        },
      },
      ErrorResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['error'],
        properties: {
          error: {
            type: 'object',
            additionalProperties: false,
            required: ['code', 'message'],
            properties: {
              code: {
                type: 'string',
                description: 'Código de erro estável e legível por máquina.',
                example: 'VALIDATION_ERROR',
              },
              message: { type: 'string' },
              details: {
                type: 'array',
                items: { $ref: '#/components/schemas/ErrorDetail' },
              },
            },
          },
        },
      },
      Product: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'name',
          'slug',
          'description',
          'price',
          'currency',
          'imageUrl',
          'category',
          'isActive',
          'createdAt',
          'updatedAt',
        ],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-f]{24}$' },
          name: { type: 'string', maxLength: 160 },
          slug: { type: 'string', maxLength: 180 },
          description: { type: 'string', maxLength: 5000 },
          price: {
            type: 'integer',
            minimum: 0,
            description: 'Preço na menor unidade da moeda (centavos).',
            example: 4900,
          },
          currency: {
            type: 'string',
            pattern: '^[A-Z]{3}$',
            description: 'Código de moeda ISO 4217 com três letras.',
            example: 'BRL',
          },
          imageUrl: { type: 'string', maxLength: 2048 },
          category: { type: 'string', maxLength: 80 },
          isActive: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      ProductResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['data'],
        properties: {
          data: { $ref: '#/components/schemas/Product' },
        },
      },
      ProductListResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['data'],
        properties: {
          data: {
            type: 'array',
            items: { $ref: '#/components/schemas/Product' },
          },
        },
      },
      CreateOrderRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['customerName', 'customerEmail', 'productId', 'quantity'],
        description:
          'Apenas estes campos são aceitos. Preços, totais, moeda e status nunca são lidos da requisição.',
        properties: {
          customerName: {
            type: 'string',
            minLength: 2,
            maxLength: 120,
            example: 'Ada Lovelace',
          },
          customerEmail: {
            type: 'string',
            format: 'email',
            maxLength: 254,
            example: 'ada@example.com',
          },
          productId: {
            type: 'string',
            pattern: '^[0-9a-fA-F]{24}$',
            example: '64b7f0c2a1b2c3d4e5f60718',
          },
          quantity: {
            type: 'integer',
            minimum: 1,
            maximum: 1000,
            example: 2,
          },
        },
      },
      Order: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'customerName',
          'customerEmail',
          'productId',
          'quantity',
          'unitPrice',
          'totalAmount',
          'currency',
          'status',
          'createdAt',
          'updatedAt',
        ],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-f]{24}$' },
          customerName: { type: 'string', maxLength: 120 },
          customerEmail: { type: 'string', format: 'email', maxLength: 254 },
          productId: { type: 'string', pattern: '^[0-9a-f]{24}$' },
          quantity: { type: 'integer', minimum: 1, maximum: 1000 },
          unitPrice: {
            type: 'integer',
            minimum: 0,
            description:
              'Preço do produto em centavos, capturado quando o pedido é criado.',
          },
          totalAmount: {
            type: 'integer',
            minimum: 0,
            description: 'unitPrice multiplicado por quantity, em centavos.',
          },
          currency: { type: 'string', pattern: '^[A-Z]{3}$' },
          status: { type: 'string', enum: ['pending'] },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      OrderResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['data'],
        properties: {
          data: { $ref: '#/components/schemas/Order' },
        },
      },
      PublicOrder: {
        type: 'object',
        additionalProperties: false,
        description:
          'Visão pública de status do pedido. Os campos de contato do cliente são excluídos intencionalmente.',
        required: [
          'id',
          'productId',
          'quantity',
          'unitPrice',
          'totalAmount',
          'currency',
          'status',
          'createdAt',
          'updatedAt',
        ],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-f]{24}$' },
          productId: { type: 'string', pattern: '^[0-9a-f]{24}$' },
          quantity: { type: 'integer', minimum: 1, maximum: 1000 },
          unitPrice: {
            type: 'integer',
            minimum: 0,
            description:
              'Preço do produto em centavos, capturado quando o pedido é criado.',
          },
          totalAmount: {
            type: 'integer',
            minimum: 0,
            description: 'unitPrice multiplicado por quantity, em centavos.',
          },
          currency: { type: 'string', pattern: '^[A-Z]{3}$' },
          status: { type: 'string', enum: ['pending'] },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      PublicOrderResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['data'],
        properties: {
          data: { $ref: '#/components/schemas/PublicOrder' },
        },
      },
      CreatePaymentRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['orderId'],
        description:
          'Apenas orderId é aceito. O provedor é selecionado no servidor por meio de PAYMENT_PROVIDER, e valor, moeda, referência e status vêm de dados confiáveis do servidor.',
        properties: {
          orderId: {
            type: 'string',
            pattern: '^[0-9a-fA-F]{24}$',
            example: '64b7f0c2a1b2c3d4e5f60719',
          },
        },
      },
      PaymentInstructions: {
        type: 'object',
        additionalProperties: false,
        description:
          'Instruções de pagamento normalizadas retornadas pelo provedor. Nos ambientes de staging e mock, o código PIX é simulado e não pode transferir dinheiro real.',
        required: ['method', 'code', 'payable'],
        properties: {
          method: { type: 'string', enum: ['pix'] },
          code: {
            type: 'string',
            description:
              'Código PIX retornado pelo provedor. Códigos de staging e mock são simulados e não pagáveis.',
          },
          payable: {
            type: 'boolean',
            description:
              'Indica se as instruções podem ser usadas para transferir dinheiro real. Sempre false para os provedores staging e mock.',
          },
        },
      },
      Payment: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'orderId',
          'provider',
          'providerTransactionId',
          'providerEnvironment',
          'simulated',
          'instructions',
          'amount',
          'currency',
          'status',
          'createdAt',
          'updatedAt',
        ],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-f]{24}$' },
          orderId: { type: 'string', pattern: '^[0-9a-f]{24}$' },
          provider: {
            type: 'string',
            enum: ['manual', 'mock', 'juntos-se-faz'],
            description:
              '"mock" é o provedor local, "juntos-se-faz" é o adaptador do gateway de staging e "manual" identifica registros legados criados antes da integração com o gateway.',
          },
          providerTransactionId: {
            type: 'string',
            nullable: true,
            description:
              'Identificador da transação atribuído pelo provedor de pagamento. Null quando nenhum foi persistido.',
          },
          providerEnvironment: {
            type: 'string',
            enum: ['staging', 'mock'],
            nullable: true,
            description:
              'Ambiente informado pelo provedor. Null para registros manuais legados ou quando o início no provedor falhou antes de um resultado ser armazenado.',
          },
          simulated: {
            type: 'boolean',
            description:
              'True quando o provedor informou um pagamento simulado (staging ou mock).',
          },
          instructions: {
            allOf: [{ $ref: '#/components/schemas/PaymentInstructions' }],
            nullable: true,
            description:
              'Instruções PIX para pagamentos pendentes, ou null quando indisponíveis, não aplicáveis ou em resultados terminais.',
          },
          amount: {
            type: 'integer',
            minimum: 0,
            description:
              'Valor do pagamento em centavos, copiado do total do pedido.',
          },
          currency: { type: 'string', pattern: '^[A-Z]{3}$' },
          status: {
            type: 'string',
            enum: [
              'pending',
              'processing',
              'approved',
              'rejected',
              'cancelled',
              'failed',
            ],
          },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      PaymentResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['data'],
        properties: {
          data: { $ref: '#/components/schemas/Payment' },
        },
      },
      PaymentListResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['data'],
        properties: {
          data: {
            type: 'array',
            items: { $ref: '#/components/schemas/Payment' },
          },
        },
      },
    },
  },
};
