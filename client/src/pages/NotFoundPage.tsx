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
          title="Esta página não existe."
          message="O link pode estar desatualizado ou a página pode ter sido movida. Volte para a loja e navegue pelo catálogo."
          action={
            <Link to="/" className={PRIMARY_BUTTON_CLASSES}>
              Voltar para a loja
            </Link>
          }
        />
      </div>
    </div>
  );
}
