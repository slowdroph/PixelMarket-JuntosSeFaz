export interface CheckoutFormValues {
  customerName: string;
  customerEmail: string;
}

export interface CheckoutFormErrors {
  customerName?: string;
  customerEmail?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCheckoutForm(
  values: CheckoutFormValues,
): CheckoutFormErrors {
  const errors: CheckoutFormErrors = {};
  const name = values.customerName.trim();
  const email = values.customerEmail.trim();

  if (name.length === 0) {
    errors.customerName = 'Informe seu nome completo.';
  } else if (name.length < 2) {
    errors.customerName = 'Seu nome deve ter pelo menos 2 caracteres.';
  } else if (name.length > 120) {
    errors.customerName = 'Seu nome deve ter no máximo 120 caracteres.';
  }

  if (email.length === 0) {
    errors.customerEmail = 'Informe seu e-mail.';
  } else if (email.length > 254) {
    errors.customerEmail = 'Seu e-mail deve ter no máximo 254 caracteres.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.customerEmail =
      'Informe um e-mail válido, como nome@exemplo.com.';
  }

  return errors;
}

export function hasFormErrors(errors: CheckoutFormErrors): boolean {
  return (
    errors.customerName !== undefined || errors.customerEmail !== undefined
  );
}
