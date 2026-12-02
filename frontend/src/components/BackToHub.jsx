import { ArrowLeft } from 'lucide-react';
import { goToHub } from '../navigation';

export default function BackToHub({ onClick, embedded = false }) {
  return (
    <button
      type="button"
      className={`btn-secondary back-to-hub${embedded ? ' back-to-hub--embedded' : ''}`}
      onClick={() => {
        if (typeof onClick === 'function') onClick();
        goToHub();
      }}
    >
      <ArrowLeft size={16} aria-hidden="true" />
      Voltar ao Hub
    </button>
  );
}
