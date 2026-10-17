import { useId, useState, type InputHTMLAttributes } from 'react';
import { scorePasswordStrength } from '@encore/shared';

type PasswordFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id'> & {
  id?: string;
  label: string;
  /** Inline strength meter for new-password creation fields. */
  showStrength?: boolean;
};

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M3 3l18 18M10.5 10.6a2.5 2.5 0 003.4 3.4M9.4 5.1A10.5 10.5 0 0121.5 12c-.7 1.3-1.6 2.4-2.7 3.3M6.2 6.2A10.4 10.4 0 002.5 12c1.8 3.5 5.4 6 9.5 6 1.3 0 2.5-.2 3.7-.7"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M2.5 12C4.3 8.5 7.9 6 12 6s7.7 2.5 9.5 6c-1.8 3.5-5.4 6-9.5 6s-7.7-2.5-9.5-6z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.75" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

export function PasswordField({
  id: idProp,
  label,
  className,
  disabled,
  showStrength = false,
  value,
  'aria-describedby': describedBy,
  ...inputProps
}: PasswordFieldProps) {
  const genId = useId();
  const id = idProp ?? genId;
  const strengthId = `${id}-strength`;
  const [visible, setVisible] = useState(false);
  const password = typeof value === 'string' ? value : '';
  const strength = showStrength ? scorePasswordStrength(password) : null;
  const showMeter = Boolean(showStrength && strength && strength.level !== 'empty');

  return (
    <>
      <label htmlFor={id}>{label}</label>
      <div className={`password-field${className ? ` ${className}` : ''}`}>
        <input
          {...inputProps}
          id={id}
          value={value}
          type={visible ? 'text' : 'password'}
          disabled={disabled}
          className="password-field__input"
          aria-describedby={
            [showMeter ? strengthId : null, describedBy].filter(Boolean).join(' ') || undefined
          }
        />
        <button
          type="button"
          className="password-field__toggle encore-focus-ring"
          onClick={() => setVisible((v) => !v)}
          disabled={disabled}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          tabIndex={0}
        >
          <EyeIcon open={visible} />
        </button>
      </div>
      {showMeter && strength ? (
        <div
          id={strengthId}
          className={`password-field__strength password-field__strength--${strength.level}`}
          aria-live="polite"
        >
          <div className="password-field__strength-bar" aria-hidden="true">
            {[1, 2, 3, 4].map((seg) => (
              <span
                key={seg}
                className={`password-field__strength-seg${seg <= strength.score ? ' is-on' : ''}`}
              />
            ))}
          </div>
          <span className="password-field__strength-label">{strength.label}</span>
        </div>
      ) : null}
    </>
  );
}
