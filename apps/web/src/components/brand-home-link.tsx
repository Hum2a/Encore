import { Link } from 'react-router-dom';

type Props = {
  className?: string;
  /** Prefixed “← ” for back-to-home chrome. */
  back?: boolean;
};

/** Home link with the Encore mark + word. */
export function BrandHomeLink({ className, back = false }: Props) {
  return (
    <Link
      to="/"
      className={`brand-home-link${className ? ` ${className}` : ''}`}
      aria-label="Encore home"
    >
      {back ? (
        <span className="brand-home-link__back" aria-hidden="true">
          ←
        </span>
      ) : null}
      <img
        className="brand-home-link__mark"
        src="/icon.svg"
        alt=""
        width={22}
        height={22}
        decoding="async"
      />
      <span className="brand-home-link__word">Encore</span>
    </Link>
  );
}
