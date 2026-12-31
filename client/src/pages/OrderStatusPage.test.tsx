import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  makePayment,
  makePublicOrder,
  ORDER_ID,
  PAYMENT_ID,
  SECOND_PAYMENT_ID,
} from '../test/fixtures';
import { apiFailure, apiSuccess, MockApi } from '../test/http';
import { renderApp } from '../test/render';
import type { PaymentStatus } from '../types/payment';

interface StatusApiOptions {
  orderResponse?: () => Response | Promise<Response>;
  paymentsResponse?: () => Response | Promise<Response>;
}

function createStatusApi(options: StatusApiOptions = {}): MockApi {
  return new MockApi((request) => {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === `/api/orders/${ORDER_ID}`) {
      return options.orderResponse
        ? options.orderResponse()
        : apiSuccess(makePublicOrder());
    }

    if (request.method === 'GET' && url.pathname === '/api/payments') {
      if (url.searchParams.get('orderId') !== ORDER_ID) {
        return apiFailure(400, 'VALIDATION_ERROR', 'Request validation failed.');
      }

      return options.paymentsResponse
        ? options.paymentsResponse()
        : apiSuccess([makePayment()]);
    }

    return apiFailure(
      404,
      'ROUTE_NOT_FOUND',
      `Unexpected request: ${request.method} ${request.url}`,
    );
  });
}

const ORDER_ROUTE = `/orders/${ORDER_ID}`;

const PAYMENT_STATUS_CASES: ReadonlyArray<
  readonly [PaymentStatus, string, RegExp]
> = [
  ['pending', 'Aguardando pagamento', /aguardando processamento/i],
  ['processing', 'Pagamento em processamento', /está em processamento/i],
  ['approved', 'Pagamento aprovado', /foi aprovado em ambiente de testes/i],
  ['rejected', 'Pagamento recusado', /foi recusado/i],
  ['cancelled', 'Pagamento cancelado', /foi cancelado/i],
  ['failed', 'Falha no pagamento', /não foi concluído/i],
];

describe('OrderStatusPage', () => {
  it.each(PAYMENT_STATUS_CASES)(
    'renders the %s payment status reported by the API',
    async (status, label, descriptionPattern) => {
      createStatusApi({
        paymentsResponse: () =>
          apiSuccess([makePayment(status, { amount: 4900 })]),
      });

      renderApp([ORDER_ROUTE]);

      expect(screen.getByText('Carregando status do pedido…')).toBeInTheDocument();

      expect(
        await screen.findByRole('heading', { level: 2, name: label }),
      ).toBeInTheDocument();
      expect(screen.getByText(descriptionPattern)).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Atualizar status/i }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', {
          name: /aprovar|rejeitar|cancelar|marcar como pago|alterar status/i,
        }),
      ).not.toBeInTheDocument();
    },
  );

  it('does not display customer contact fields even if present in a response', async () => {
    createStatusApi({
      orderResponse: () =>
        apiSuccess({
          ...makePublicOrder(),
          customerName: 'Ada Lovelace',
          customerEmail: 'ada@example.com',
        }),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Aguardando pagamento' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument();
    expect(screen.queryByText('ada@example.com')).not.toBeInTheDocument();
    expect(
      screen.getByText(/não exibe o nome nem o e-mail/i),
    ).toBeInTheDocument();
  });

  it('shows a not-started payment state when the order has no payments yet', async () => {
    createStatusApi({
      paymentsResponse: () => apiSuccess([]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Não iniciado' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Nenhum pagamento foi iniciado para este pedido ainda/i),
    ).toBeInTheDocument();
    expect(screen.queryByText('Referência do pagamento')).not.toBeInTheDocument();
  });

  it('shows earlier payment attempts from the API alongside the latest status', async () => {
    createStatusApi({
      paymentsResponse: () =>
        apiSuccess([
          makePayment('pending', { id: SECOND_PAYMENT_ID }),
          makePayment('failed', { id: PAYMENT_ID }),
        ]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Aguardando pagamento' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Tentativas anteriores de pagamento' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Falha no pagamento')).toBeInTheDocument();
  });

  it('keeps order details visible when payment details fail to load', async () => {
    createStatusApi({
      orderResponse: () => apiSuccess(makePublicOrder({ totalAmount: 5200 })),
      paymentsResponse: () =>
        apiFailure(500, 'INTERNAL_SERVER_ERROR', 'Ocorreu um erro inesperado.'),
    });

    renderApp([ORDER_ROUTE]);

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent(/Não foi possível carregar os detalhes do pagamento/i);
    expect(alert).toHaveTextContent('Ocorreu um erro inesperado.');
    expect(
      screen.getByRole('heading', { level: 1, name: /Pedido #/i }),
    ).toBeInTheDocument();

    const summary = screen.getByRole('complementary', {
      name: 'Resumo do pedido',
    });

    expect(within(summary).getAllByText('US$ 52,00').length).toBeGreaterThan(0);
    expect(
      within(alert).getByRole('button', { name: 'Tentar novamente' }),
    ).toBeInTheDocument();
  });

  it('handles a missing order with a return path to the storefront', async () => {
    const api = createStatusApi({
      orderResponse: () =>
        apiFailure(404, 'ORDER_NOT_FOUND', 'Order not found.'),
      paymentsResponse: () => apiSuccess([]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Não encontramos esse pedido/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Voltar para a loja' }),
    ).toHaveAttribute('href', '/');
    expect(
      screen.queryByRole('button', { name: 'Tentar novamente' }),
    ).not.toBeInTheDocument();
    expect(api.requests).toHaveLength(2);
  });

  it('handles network failures and recovers on retry', async () => {
    let orderAttempts = 0;
    let paymentAttempts = 0;
    createStatusApi({
      orderResponse: () => {
        orderAttempts += 1;

        if (orderAttempts === 1) {
          throw new TypeError('Failed to fetch');
        }

        return apiSuccess(makePublicOrder());
      },
      paymentsResponse: () => {
        paymentAttempts += 1;

        if (paymentAttempts === 1) {
          throw new TypeError('Failed to fetch');
        }

        return apiSuccess([makePayment('processing')]);
      },
    });
    const user = userEvent.setup();

    renderApp([ORDER_ROUTE]);

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent(/Não foi possível carregar seu pedido/i);
    expect(alert).toHaveTextContent(
      'Não foi possível acessar o PixelMarket. Verifique sua conexão e tente novamente.',
    );

    await user.click(within(alert).getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Pagamento em processamento',
      }),
    ).toBeInTheDocument();
    expect(orderAttempts).toBe(2);
    expect(paymentAttempts).toBe(2);
  });

  it('refreshes order and payment status from the API on request', async () => {
    let paymentRequests = 0;
    createStatusApi({
      paymentsResponse: () => {
        paymentRequests += 1;
        return apiSuccess([
          makePayment(paymentRequests === 1 ? 'pending' : 'approved'),
        ]);
      },
    });
    const user = userEvent.setup();

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Aguardando pagamento' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Atualizar status/i }));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Pagamento aprovado' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/foi aprovado em ambiente de testes/i)).toBeInTheDocument();
    expect(paymentRequests).toBe(2);
  });

  it('shows the staging provider, explicit simulation labels and non-payable PIX instructions', async () => {
    const stagingCode =
      'SIMULATED_PIX_NOT_PAYABLE_payments_0123456789abcdef';

    createStatusApi({
      paymentsResponse: () =>
        apiSuccess([
          makePayment('pending', {
            provider: 'juntos-se-faz',
            providerTransactionId: 'payments_0123456789abcdef',
            providerEnvironment: 'staging',
            simulated: true,
            instructions: {
              method: 'pix',
              code: stagingCode,
              payable: false,
            },
          }),
        ]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Aguardando pagamento' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Juntos Se Faz')).toBeInTheDocument();
    expect(screen.getByText('Staging (simulado)')).toBeInTheDocument();
    expect(
      screen.getByText(/Ambiente de staging — pagamento simulado/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/não é uma confirmação de pagamento real/i)).toBeInTheDocument();
    expect(
      screen.getByText(/não podem ser pagos nem transferir dinheiro real/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'Instruções PIX' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Simulado · não pagável'),
    ).toBeInTheDocument();
    expect(screen.getByText(stagingCode)).toBeInTheDocument();
    expect(
      screen.getByText(/Não pode ser pago nem transferir dinheiro real/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Código PIX$/)).not.toBeInTheDocument();
  });

  it('shows mock provider labels and makes clear that no gateway was contacted', async () => {
    createStatusApi({
      paymentsResponse: () => apiSuccess([makePayment('pending')]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Aguardando pagamento' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Provedor mock')).toBeInTheDocument();
    expect(screen.getByText('Mock (simulação local)')).toBeInTheDocument();
    expect(
      screen.getByText(/Ambiente mock — simulação local/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/nenhum gateway de pagamento foi contatado/i)).toBeInTheDocument();
    expect(
      screen.getByText(`MOCK_PIX_NOT_PAYABLE_${PAYMENT_ID}`),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Simulado · não pagável'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Código PIX$/)).not.toBeInTheDocument();
  });

  it('handles a pending payment without PIX instructions gracefully', async () => {
    createStatusApi({
      paymentsResponse: () =>
        apiSuccess([makePayment('pending', { instructions: null })]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Aguardando pagamento' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'Instruções PIX' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Nenhuma instrução PIX está disponível para esta tentativa de pagamento.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Simulado · não pagável'),
    ).not.toBeInTheDocument();
  });

  it('does not show PIX instructions for a failed staging payment and keeps the simulation notice', async () => {
    createStatusApi({
      paymentsResponse: () =>
        apiSuccess([
          makePayment('failed', {
            provider: 'juntos-se-faz',
            providerTransactionId: null,
            providerEnvironment: 'staging',
            simulated: true,
            instructions: null,
          }),
        ]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Falha no pagamento' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Juntos Se Faz')).toBeInTheDocument();
    expect(screen.getByText('Staging (simulado)')).toBeInTheDocument();
    expect(
      screen.getByText(/Este pagamento simulado não foi concluído/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Ambiente de staging — pagamento simulado/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { level: 3, name: 'Instruções PIX' }),
    ).not.toBeInTheDocument();
  });

  it('never presents a simulated approval as a real payment confirmation', async () => {
    createStatusApi({
      paymentsResponse: () =>
        apiSuccess([
          makePayment('approved', {
            provider: 'juntos-se-faz',
            providerTransactionId: 'payments_0123456789abcdef',
            providerEnvironment: 'staging',
            simulated: true,
            instructions: null,
          }),
        ]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Pagamento aprovado' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/O provedor simulado informa que este pagamento foi aprovado em ambiente de testes/i),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Esta não é uma confirmação de pagamento real/i).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole('heading', { level: 3, name: 'Instruções PIX' }),
    ).not.toBeInTheDocument();
  });

  it('renders legacy manual payments without simulation labels', async () => {
    createStatusApi({
      paymentsResponse: () =>
        apiSuccess([
          makePayment('pending', {
            provider: 'manual',
            providerTransactionId: null,
            providerEnvironment: null,
            simulated: false,
            instructions: null,
          }),
        ]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Aguardando pagamento' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Pagamento manual')).toBeInTheDocument();
    expect(screen.getByText('Não registrado')).toBeInTheDocument();
    expect(
      screen.queryByRole('note', { name: 'Aviso de simulação' }),
    ).not.toBeInTheDocument();
  });
});
