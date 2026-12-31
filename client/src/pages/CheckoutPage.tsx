import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FeedbackPanel } from '../components/FeedbackPanel';
import { Spinner } from '../components/Spinner';
import { useCheckoutSubmission } from '../hooks/useCheckoutSubmission';
import { useProduct } from '../hooks/useProduct';
import { getErrorMessage, isUnavailableError } from '../utilities/errors';
import { formatCurrency } from '../utilities/formatCurrency';
import {
  PRIMARY_BUTTON_CLASSES,
  SECONDARY_BUTTON_CLASSES,
} from '../utilities/styles';
import {
  hasFormErrors,
  validateCheckoutForm,
  type CheckoutFormErrors,
  type CheckoutFormValues,
} from '../utilities/validation';

function Breadcrumb({ productName }: { productName: string | null }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
      <Link
        to="/"
        className="rounded-sm font-medium transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
      >
        Catalog
      </Link>
      {productName !== null && (
        <>
          <span aria-hidden="true" className="mx-2 text-ink-soft/50">
            /
          </span>
          <span className="text-ink/75">{productName}</span>
        </>
      )}
      <span aria-hidden="true" className="mx-2 text-ink-soft/50">
        /
      </span>
      <span className="text-ink/75" aria-current="page">
        Checkout
      </span>
    </nav>
  );
}

function CheckoutSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading checkout…</span>
      <div
        aria-hidden="true"
        className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-10"
      >
        <div className="rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
          <div className="h-3 w-24 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
          <div className="mt-3 h-9 w-48 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
          <div className="mt-8 space-y-5">
            <div className="space-y-2.5">
              <div className="h-4 w-24 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
              <div className="h-12 w-full animate-pulse rounded-xl bg-paper-deep motion-reduce:animate-none" />
            </div>
            <div className="space-y-2.5">
              <div className="h-4 w-28 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
              <div className="h-12 w-full animate-pulse rounded-xl bg-paper-deep motion-reduce:animate-none" />
            </div>
            <div className="h-12 w-full animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
          </div>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-7">
          <div className="h-8 w-40 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
          <div className="mt-5 aspect-[16/10] animate-pulse rounded-2xl bg-paper-deep motion-reduce:animate-none" />
          <div className="mt-4 h-4 w-24 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
          <div className="mt-3 h-7 w-3/4 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
          <div className="mt-6 h-24 animate-pulse rounded-2xl bg-paper-deep motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}

function withoutFieldError(
  errors: CheckoutFormErrors,
  field: keyof CheckoutFormValues,
): CheckoutFormErrors {
  if (field === 'customerName') {
    return errors.customerEmail === undefined
      ? {}
      : { customerEmail: errors.customerEmail };
  }

  return errors.customerName === undefined
    ? {}
    : { customerName: errors.customerName };
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-6"
      aria-hidden="true"
    >
      <path d="m5 12.5 4.2 4.2L19 7" />
    </svg>
  );
}

function CheckoutView({ productId }: { productId: string }) {
  const navigate = useNavigate();
  const { product, isLoading, error, reload } = useProduct(productId);
  const submission = useCheckoutSubmission(productId);

  const [values, setValues] = useState<CheckoutFormValues>({
    customerName: '',
    customerEmail: '',
  });
  const [errors, setErrors] = useState<CheckoutFormErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (submission.completedOrderId !== null) {
      void navigate(`/orders/${submission.completedOrderId}`, {
        replace: true,
      });
    }
  }, [submission.completedOrderId, navigate]);

  function updateField(field: keyof CheckoutFormValues, value: string) {
    const nextValues: CheckoutFormValues =
      field === 'customerName'
        ? { ...values, customerName: value }
        : { ...values, customerEmail: value };

    setValues(nextValues);

    if (submitAttempted) {
      setErrors(validateCheckoutForm(nextValues));
    } else {
      setErrors((current) => withoutFieldError(current, field));
    }
  }

  function handleNameChange(event: ChangeEvent<HTMLInputElement>) {
    updateField('customerName', event.target.value);
  }

  function handleEmailChange(event: ChangeEvent<HTMLInputElement>) {
    updateField('customerEmail', event.target.value);
  }

  function handleFieldBlur(field: keyof CheckoutFormValues) {
    const fieldErrors = validateCheckoutForm(values);

    setErrors((current) => {
      const next: CheckoutFormErrors = {};
      const nameError =
        field === 'customerName' ? fieldErrors.customerName : current.customerName;
      const emailError =
        field === 'customerEmail'
          ? fieldErrors.customerEmail
          : current.customerEmail;

      if (nameError !== undefined) {
        next.customerName = nameError;
      }

      if (emailError !== undefined) {
        next.customerEmail = emailError;
      }

      return next;
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submission.isSubmitting || submission.createdOrder !== null) {
      return;
    }

    const nextErrors = validateCheckoutForm(values);
    setErrors(nextErrors);
    setSubmitAttempted(true);

    if (hasFormErrors(nextErrors)) {
      if (nextErrors.customerName !== undefined) {
        nameInputRef.current?.focus();
      } else {
        emailInputRef.current?.focus();
      }

      return;
    }

    void submission.submitOrder(values);
  }

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <Breadcrumb productName={null} />
        <CheckoutSkeleton />
      </div>
    );
  }

  if (error !== null) {
    const unavailable = isUnavailableError(error);

    return (
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <Breadcrumb productName={null} />
        <div className="mx-auto mt-10 max-w-3xl">
          <FeedbackPanel
            tone={unavailable ? 'empty' : 'error'}
            titleAs="h1"
            title={
              unavailable
                ? 'This product isn’t available for checkout.'
                : 'We couldn’t prepare your checkout.'
            }
            message={
              unavailable
                ? 'It may have been removed, or the link may be incorrect. Return to the catalog to choose another product.'
                : getErrorMessage(
                    error,
                    'Something went wrong while loading this product. Please try again.',
                  )
            }
            action={
              <>
                {!unavailable && (
                  <button
                    type="button"
                    onClick={reload}
                    className={PRIMARY_BUTTON_CLASSES}
                  >
                    Try again
                  </button>
                )}
                <Link to="/" className={SECONDARY_BUTTON_CLASSES}>
                  Back to catalog
                </Link>
              </>
            }
          />
        </div>
      </div>
    );
  }

  if (product === null || !product.isActive) {
    return (
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <Breadcrumb productName={null} />
        <div className="mx-auto mt-10 max-w-3xl">
          <FeedbackPanel
            tone="empty"
            titleAs="h1"
            title="This product isn’t available for checkout."
            message="It may have been removed, or the link may be incorrect. Return to the catalog to choose another product."
            action={
              <Link to="/" className={SECONDARY_BUTTON_CLASSES}>
                Back to catalog
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const createdOrder = submission.createdOrder;
  const summaryUnitPrice = createdOrder
    ? createdOrder.unitPrice
    : product.price;
  const summaryTotal = createdOrder ? createdOrder.totalAmount : product.price;
  const summaryCurrency = createdOrder ? createdOrder.currency : product.currency;
  const summaryQuantity = createdOrder ? createdOrder.quantity : 1;
  const inputBaseClasses =
    'w-full rounded-xl border bg-paper/40 px-4 py-3 text-base text-ink placeholder:text-ink-soft/50 transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60';
  const inputNormalClasses =
    'border-line focus:border-accent focus:ring-accent/20';
  const inputErrorClasses =
    'border-danger focus:border-danger focus:ring-danger/20';

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
      <Breadcrumb productName={product.name} />

      <div className="mt-6">
        <p className="eyebrow">Checkout</p>
        <h1 className="mt-2 font-display text-4xl leading-[1.02] tracking-[-0.02em] text-ink sm:text-5xl">
          Complete your order.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-ink-soft">
          {createdOrder !== null
            ? 'Your order has been created. Start the pending payment to follow it on the order status page.'
            : 'Enter your details below. We’ll create your order with the server-confirmed price and start a pending payment.'}
        </p>
      </div>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-10">
        <section
          aria-labelledby="customer-details-heading"
          className="rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8"
        >
          {createdOrder !== null ? (
            <div>
              <div className="flex items-start gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-success-soft text-success">
                  <CheckIcon />
                </span>
                <div>
                  <p className="eyebrow">Order created</p>
                  <h2
                    id="customer-details-heading"
                    className="mt-1 font-display text-3xl leading-tight tracking-[-0.01em] text-ink"
                  >
                    Your order is in.
                  </h2>
                </div>
              </div>

              <dl className="mt-6 space-y-3 rounded-2xl border border-line bg-paper/60 p-4 text-sm sm:p-5">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                  <dt className="text-ink-soft">Order reference</dt>
                  <dd className="break-all font-mono text-xs leading-5 text-ink sm:text-right">
                    {createdOrder.id}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-ink-soft">Confirmed total</dt>
                  <dd className="font-semibold text-ink">
                    {formatCurrency(
                      createdOrder.totalAmount,
                      createdOrder.currency,
                    )}
                  </dd>
                </div>
              </dl>

              {submission.error !== null ? (
                <div
                  role="alert"
                  className="mt-6 rounded-2xl border border-danger/20 bg-danger-soft px-4 py-4 text-sm leading-6 text-danger"
                >
                  <p className="font-semibold">Payment not started</p>
                  <p className="mt-1">{submission.error}</p>
                </div>
              ) : (
                <p
                  role="status"
                  className="mt-6 flex items-center gap-2 rounded-2xl border border-line bg-paper/60 px-4 py-3.5 text-sm leading-6 text-ink-soft"
                >
                  <Spinner />
                  Starting your payment and taking you to the order status
                  page…
                </p>
              )}

              {submission.error !== null && (
                <>
                  <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => {
                        void submission.retryPayment();
                      }}
                      disabled={submission.isSubmitting}
                      aria-busy={submission.isSubmitting}
                      className={PRIMARY_BUTTON_CLASSES}
                    >
                      {submission.isSubmitting ? (
                        <>
                          <Spinner />
                          Starting payment…
                        </>
                      ) : (
                        'Try payment again'
                      )}
                    </button>
                    <Link
                      to={`/orders/${createdOrder.id}`}
                      className={SECONDARY_BUTTON_CLASSES}
                    >
                      View order status
                    </Link>
                  </div>
                  <p className="mt-4 text-xs leading-5 text-ink-soft">
                    Retrying only starts the payment for this existing order. It
                    will not create a second order, and your details are not
                    needed again.
                  </p>
                </>
              )}
            </div>
          ) : (
            <form noValidate onSubmit={handleSubmit} aria-labelledby="customer-details-heading">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="eyebrow">Your details</p>
                  <h2
                    id="customer-details-heading"
                    className="mt-1 font-display text-3xl leading-tight tracking-[-0.01em] text-ink"
                  >
                    Almost there.
                  </h2>
                </div>
                <span className="shrink-0 rounded-full border border-line bg-paper px-3 py-1 text-xs font-semibold text-ink-soft">
                  Step 1 of 2
                </span>
              </div>

              {submission.error !== null && (
                <div
                  role="alert"
                  className="mt-6 rounded-2xl border border-danger/20 bg-danger-soft px-4 py-4 text-sm leading-6 text-danger"
                >
                  <p className="font-semibold">We couldn’t place your order.</p>
                  <p className="mt-1">{submission.error}</p>
                </div>
              )}

              <div className="mt-7 space-y-5">
                <div>
                  <label
                    htmlFor="customerName"
                    className="block text-sm font-semibold text-ink"
                  >
                    Full name
                  </label>
                  <input
                    ref={nameInputRef}
                    id="customerName"
                    name="customerName"
                    type="text"
                    autoComplete="name"
                    placeholder="Ada Lovelace"
                    value={values.customerName}
                    onChange={handleNameChange}
                    onBlur={() => {
                      handleFieldBlur('customerName');
                    }}
                    aria-invalid={errors.customerName !== undefined}
                    aria-describedby={
                      errors.customerName !== undefined
                        ? 'customerName-error'
                        : undefined
                    }
                    disabled={submission.isSubmitting}
                    className={`mt-2 ${inputBaseClasses} ${
                      errors.customerName !== undefined
                        ? inputErrorClasses
                        : inputNormalClasses
                    }`}
                  />
                  {errors.customerName !== undefined && (
                    <p
                      id="customerName-error"
                      role="alert"
                      className="mt-2 text-sm font-medium text-danger"
                    >
                      {errors.customerName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="customerEmail"
                    className="block text-sm font-semibold text-ink"
                  >
                    Email address
                  </label>
                  <input
                    ref={emailInputRef}
                    id="customerEmail"
                    name="customerEmail"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="ada@example.com"
                    value={values.customerEmail}
                    onChange={handleEmailChange}
                    onBlur={() => {
                      handleFieldBlur('customerEmail');
                    }}
                    aria-invalid={errors.customerEmail !== undefined}
                    aria-describedby={
                      errors.customerEmail !== undefined
                        ? 'customerEmail-error'
                        : undefined
                    }
                    disabled={submission.isSubmitting}
                    className={`mt-2 ${inputBaseClasses} ${
                      errors.customerEmail !== undefined
                        ? inputErrorClasses
                        : inputNormalClasses
                    }`}
                  />
                  {errors.customerEmail !== undefined && (
                    <p
                      id="customerEmail-error"
                      role="alert"
                      className="mt-2 text-sm font-medium text-danger"
                    >
                      {errors.customerEmail}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submission.isSubmitting}
                aria-busy={submission.isSubmitting}
                className={`${PRIMARY_BUTTON_CLASSES} mt-7 w-full`}
              >
                {submission.isSubmitting ? (
                  <>
                    <Spinner />
                    {submission.stage === 'creating-order'
                      ? 'Creating your order…'
                      : 'Starting your payment…'}
                  </>
                ) : (
                  'Place order and start payment'
                )}
              </button>

              <p className="mt-3 text-center text-xs leading-5 text-ink-soft">
                A pending payment will be created after your order. Payment
                approval is only shown once it is recorded by PixelMarket.
              </p>
              <p className="mt-2 text-center text-xs leading-5 text-ink-soft">
                Your name and email are used to create this order only.
              </p>
            </form>
          )}
        </section>

        <aside
          aria-labelledby="order-summary-heading"
          className="rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-7 lg:sticky lg:top-24"
        >
          <div className="flex items-center justify-between gap-4">
            <h2
              id="order-summary-heading"
              className="font-display text-2xl leading-tight tracking-[-0.01em] text-ink"
            >
              Order summary
            </h2>
            <span className="rounded-full border border-line bg-paper px-3 py-1 text-xs font-semibold text-ink-soft">
              Digital
            </span>
          </div>

          <div className="mt-5 overflow-hidden rounded-2xl bg-paper-deep">
            <img
              src={product.imageUrl}
              alt={product.name}
              className="aspect-[16/10] w-full object-cover"
            />
          </div>

          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">
            {product.category}
          </p>
          <h3 className="mt-1.5 font-display text-2xl leading-tight tracking-[-0.01em] text-ink">
            {product.name}
          </h3>
          <p className="mt-2 line-clamp-2 text-sm leading-6 text-ink-soft">
            {product.description}
          </p>

          <dl className="mt-6 space-y-3 border-t border-line pt-5 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-ink-soft">Price</dt>
              <dd className="font-medium text-ink">
                {formatCurrency(summaryUnitPrice, summaryCurrency)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-ink-soft">Quantity</dt>
              <dd className="font-medium text-ink">{summaryQuantity}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t border-line pt-4">
              <dt className="font-semibold text-ink">Total</dt>
              <dd className="font-display text-3xl leading-none text-ink">
                {formatCurrency(summaryTotal, summaryCurrency)}
              </dd>
            </div>
          </dl>

          <p className="mt-4 text-xs leading-5 text-ink-soft">
            {createdOrder !== null
              ? 'Total confirmed by the server when your order was created.'
              : 'The final price and total are confirmed by the server when you place the order.'}
          </p>

          <p className="mt-5 rounded-2xl bg-paper px-4 py-3 text-xs leading-5 text-ink-soft">
            Prices are never calculated or trusted in the browser.
          </p>
        </aside>
      </div>
    </div>
  );
}

export function CheckoutPage() {
  const params = useParams();
  const productId = params.productId ?? '';

  return <CheckoutView key={productId} productId={productId} />;
}
