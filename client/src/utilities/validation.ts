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
    errors.customerName = 'Enter your full name.';
  } else if (name.length < 2) {
    errors.customerName = 'Your name must be at least 2 characters.';
  } else if (name.length > 120) {
    errors.customerName = 'Your name must be 120 characters or fewer.';
  }

  if (email.length === 0) {
    errors.customerEmail = 'Enter your email address.';
  } else if (email.length > 254) {
    errors.customerEmail = 'Your email address must be 254 characters or fewer.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.customerEmail =
      'Enter a valid email address, like name@example.com.';
  }

  return errors;
}

export function hasFormErrors(errors: CheckoutFormErrors): boolean {
  return (
    errors.customerName !== undefined || errors.customerEmail !== undefined
  );
}
