import { Link } from 'react-router-dom';
import { FeedbackPanel } from '../components/FeedbackPanel';
import { PRIMARY_BUTTON_CLASSES } from '../utilities/styles';

export function NotFoundPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
      <div className="mx-auto max-w-3xl">
        <FeedbackPanel
          tone="empty"
          titleAs="h1"
          title="This page doesn’t exist."
          message="The link may be outdated, or the page may have moved. Head back to the storefront to browse the catalog."
          action={
            <Link to="/" className={PRIMARY_BUTTON_CLASSES}>
              Back to storefront
            </Link>
          }
        />
      </div>
    </div>
  );
}
