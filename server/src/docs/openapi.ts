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
  name: 'Creator UI Kit',
  slug: 'creator-ui-kit',
  description:
    'A complete Figma library with 120 ready-to-use components, design tokens and page templates.',
  price: 4900,
  currency: 'USD',
  imageUrl: 'https://picsum.photos/seed/pixelmarket-creator-ui-kit/1200/800',
  category: 'UI Kits & Templates',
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
  currency: 'USD',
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
  currency: 'USD',
  status: 'pending',
  createdAt: '2026-01-01T12:06:00.000Z',
  updatedAt: '2026-01-01T12:06:00.000Z',
};

const idParameter = {
  name: 'id',
  in: 'path',
  required: true,
  description: '24-character hexadecimal MongoDB ObjectId.',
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
      'REST API for the PixelMarket digital products storefront. Covers products, single-product orders and payment attempts initiated through a server-configured provider (local mock or the Juntos Se Faz staging gateway), including payment lookup by order for the order status page. Staging and mock payments are simulated and cannot transfer real money. No authentication is implemented yet, and there is no public endpoint for changing payment status.',
  },
  servers: [
    {
      url: 'http://localhost:5000',
      description: 'Local development server',
    },
  ],
  tags: [
    { name: 'Health', description: 'Application liveness and database readiness.' },
    { name: 'Products', description: 'Active digital products available for purchase.' },
    { name: 'Orders', description: 'Single-product orders with server-calculated totals.' },
    {
      name: 'Payments',
      description:
        'Payment attempts tied to orders. Public requests can start a payment through the server-configured provider and read persisted attempts; status changes are restricted to trusted backend services. Staging and mock payments are simulated.',
    },
    { name: 'Documentation', description: 'OpenAPI document and interactive API reference.' },
  ],
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Application liveness',
        description:
          'Confirms that the API process is running. This endpoint does not check MongoDB.',
        operationId: 'getLiveness',
        responses: {
          '200': {
            description: 'The API process is alive.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/HealthResponse' },
              },
            },
          },
          '500': errorResponse('Unexpected server error.'),
        },
      },
    },
    '/api/health/ready': {
      get: {
        tags: ['Health'],
        summary: 'Database readiness',
        description:
          'Checks the MongoDB connection with a ping. Returns 503 when the database is unavailable.',
        operationId: 'getReadiness',
        responses: {
          '200': {
            description: 'The API is connected to MongoDB and ready to serve requests.',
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
            description: 'The API process is alive, but MongoDB is not ready.',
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
        tags: ['Products'],
        summary: 'List active products',
        description:
          'Returns active products only, ordered by newest first. Inactive products are never exposed.',
        operationId: 'listProducts',
        responses: {
          '200': {
            description: 'A list of active products.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ProductListResponse' },
                example: { data: [productExample] },
              },
            },
          },
          '500': errorResponse('Unexpected server error.'),
        },
      },
    },
    '/api/products/{id}': {
      get: {
        tags: ['Products'],
        summary: 'Get an active product',
        description:
          'Returns one active product. Inactive and nonexistent products both return 404.',
        operationId: 'getProductById',
        parameters: [{ $ref: '#/components/parameters/IdParameter' }],
        responses: {
          '200': {
            description: 'The requested active product.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ProductResponse' },
                example: { data: productExample },
              },
            },
          },
          '400': errorResponse('The product identifier is not a valid ObjectId.'),
          '404': errorResponse('Product not found or not active.'),
          '500': errorResponse('Unexpected server error.'),
        },
      },
    },
    '/api/orders': {
      post: {
        tags: ['Orders'],
        summary: 'Create an order',
        description:
          'Creates a pending order for exactly one active product. Unit price, total amount and currency are read from MongoDB and calculated on the server. Client-supplied financial or status fields are rejected.',
        operationId: 'createOrder',
        requestBody: jsonRequest('#/components/schemas/CreateOrderRequest', {
          customerName: 'Ada Lovelace',
          customerEmail: 'ada@example.com',
          productId: '64b7f0c2a1b2c3d4e5f60718',
          quantity: 2,
        }),
        responses: {
          '201': {
            description: 'The order was created with status pending.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrderResponse' },
                example: { data: orderExample },
              },
            },
          },
          '400': errorResponse(
            'Validation failed, including invalid identifiers, customer data, quantity or unknown fields.',
          ),
          '404': errorResponse('Referenced product was not found.'),
          '409': errorResponse('Referenced product exists but is inactive.'),
          '500': errorResponse('Unexpected server error.'),
        },
      },
    },
    '/api/orders/{id}': {
      get: {
        tags: ['Orders'],
        summary: 'Get a public order status',
        description:
          'Returns the public status view of one persisted order by its identifier. Customer name and email are intentionally omitted because this endpoint backs the public order status page.',
        operationId: 'getOrderById',
        parameters: [{ $ref: '#/components/parameters/IdParameter' }],
        responses: {
          '200': {
            description: 'The public order status view.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PublicOrderResponse' },
                example: { data: publicOrderExample },
              },
            },
          },
          '400': errorResponse('The order identifier is not a valid ObjectId.'),
          '404': errorResponse('Order not found.'),
          '500': errorResponse('Unexpected server error.'),
        },
      },
    },
    '/api/payments': {
      get: {
        tags: ['Payments'],
        summary: 'List payments for an order',
        description:
          'Returns payment attempts for one order, newest first. Used by the public order status page to retrieve payment state. Returns an empty array when the order has no payments yet. Payment status cannot be changed through this endpoint.',
        operationId: 'listPaymentsByOrder',
        parameters: [
          {
            name: 'orderId',
            in: 'query',
            required: true,
            description: 'Order identifier whose payments should be returned.',
            schema: {
              type: 'string',
              pattern: '^[0-9a-fA-F]{24}$',
            },
            example: '64b7f0c2a1b2c3d4e5f60719',
          },
        ],
        responses: {
          '200': {
            description: 'Payment attempts for the order, newest first.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PaymentListResponse' },
                example: { data: [paymentExample] },
              },
            },
          },
          '400': errorResponse(
            'The orderId query parameter is missing or is not a valid ObjectId.',
          ),
          '500': errorResponse('Unexpected server error.'),
        },
      },
      post: {
        tags: ['Payments'],
        summary: 'Start a payment for an order',
        description:
          'Creates an internal payment record for an existing order and initiates it with the provider configured on the server (PAYMENT_PROVIDER: "mock" or "juntos-se-faz"). Amount and currency are copied from the order and the payment identifier is sent to the gateway as its reference. The provider transaction identifier, environment, simulation flag and, when pending, PIX instructions are persisted and returned. Staging and mock PIX codes are simulated and cannot transfer real money. Only one active (pending, processing or approved) payment may exist per order. No client-supplied status, provider, financial field or customer data is accepted. If the provider fails after the internal record is created, the payment is moved to the terminal "failed" state and a safe provider error is returned.',
        operationId: 'createPayment',
        requestBody: jsonRequest('#/components/schemas/CreatePaymentRequest', {
          orderId: '64b7f0c2a1b2c3d4e5f60719',
        }),
        responses: {
          '201': {
            description:
              'The payment record was created and the configured provider result was persisted. The returned status reflects the normalized provider result (pending, processing, approved, rejected or failed).',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PaymentResponse' },
                example: { data: paymentExample },
              },
            },
          },
          '400': errorResponse(
            'Validation failed, including an invalid order identifier or unknown fields such as status, provider, amount or currency.',
          ),
          '404': errorResponse('Referenced order was not found.'),
          '409': errorResponse(
            'The order is not eligible, an active payment already exists for this order, or the provider transaction is already recorded.',
          ),
          '502': errorResponse(
            'The payment provider rejected the request, returned malformed data or reported an unknown status. The internal payment is marked failed when it was already created.',
          ),
          '503': errorResponse(
            'The payment provider is unavailable or rate limited. The internal payment is marked failed when it was already created.',
          ),
          '504': errorResponse(
            'The payment provider timed out. The internal payment is marked failed when it was already created.',
          ),
          '500': errorResponse('Unexpected server error.'),
        },
      },
    },
    '/api/payments/{id}': {
      get: {
        tags: ['Payments'],
        summary: 'Get a payment',
        description:
          'Returns one persisted payment. Payment status cannot be changed through any public endpoint.',
        operationId: 'getPaymentById',
        parameters: [{ $ref: '#/components/parameters/IdParameter' }],
        responses: {
          '200': {
            description: 'The requested payment.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PaymentResponse' },
                example: { data: paymentExample },
              },
            },
          },
          '400': errorResponse('The payment identifier is not a valid ObjectId.'),
          '404': errorResponse('Payment not found.'),
          '500': errorResponse('Unexpected server error.'),
        },
      },
    },
    '/api/openapi.json': {
      get: {
        tags: ['Documentation'],
        summary: 'OpenAPI document',
        description: 'Returns this OpenAPI 3.0 document as JSON.',
        operationId: 'getOpenApiDocument',
        responses: {
          '200': {
            description: 'The OpenAPI document.',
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
        tags: ['Documentation'],
        summary: 'Interactive Swagger UI',
        description: 'Serves the Swagger UI for exploring and trying the API.',
        operationId: 'getApiDocs',
        responses: {
          '200': {
            description: 'Swagger UI HTML page.',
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
            description: 'Dot-separated path to the invalid field.',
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
                description: 'Stable machine-readable error code.',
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
            description: 'Price in the smallest currency unit (cents).',
            example: 4900,
          },
          currency: {
            type: 'string',
            pattern: '^[A-Z]{3}$',
            description: 'Three-letter ISO 4217 currency code.',
            example: 'USD',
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
          'Only these fields are accepted. Prices, totals, currency and status are never read from the request.',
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
            description: 'Product price in cents, captured when the order is created.',
          },
          totalAmount: {
            type: 'integer',
            minimum: 0,
            description: 'unitPrice multiplied by quantity, in cents.',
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
          'Public order status view. Customer contact fields are intentionally excluded.',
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
              'Product price in cents, captured when the order is created.',
          },
          totalAmount: {
            type: 'integer',
            minimum: 0,
            description: 'unitPrice multiplied by quantity, in cents.',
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
          'Only orderId is accepted. The provider is selected on the server through PAYMENT_PROVIDER, and amount, currency, reference and status come from trusted server data.',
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
          'Normalized payment instructions returned by the provider. In the staging and mock environments the PIX code is simulated and cannot transfer real money.',
        required: ['method', 'code', 'payable'],
        properties: {
          method: { type: 'string', enum: ['pix'] },
          code: {
            type: 'string',
            description:
              'PIX code returned by the provider. Staging and mock codes are simulated and not payable.',
          },
          payable: {
            type: 'boolean',
            description:
              'Whether the instructions can be used to transfer real money. Always false for staging and mock providers.',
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
              '"mock" is the local provider, "juntos-se-faz" is the staging gateway adapter and "manual" identifies legacy records created before gateway integration.',
          },
          providerTransactionId: {
            type: 'string',
            nullable: true,
            description:
              'Transaction identifier assigned by the payment provider. Null when none was persisted.',
          },
          providerEnvironment: {
            type: 'string',
            enum: ['staging', 'mock'],
            nullable: true,
            description:
              'Environment reported by the provider. Null for legacy manual records or when provider initiation failed before a result was stored.',
          },
          simulated: {
            type: 'boolean',
            description:
              'True when the provider reported a simulated payment (staging or mock).',
          },
          instructions: {
            allOf: [{ $ref: '#/components/schemas/PaymentInstructions' }],
            nullable: true,
            description:
              'PIX instructions for pending payments, or null when unavailable, not applicable or for terminal results.',
          },
          amount: {
            type: 'integer',
            minimum: 0,
            description: 'Payment amount in cents, copied from the order total.',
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
