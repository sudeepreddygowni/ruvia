// Form primitives on the approved Reconciler .fld field and the .tabs2 segmented control.
import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

interface FormFieldProps {
  label: string;
  error?: string;
  /** Render prop gets the generated input id and error id for labelling. */
  children: (ids: { id: string; errorId: string; invalid: boolean }) => ReactNode;
}

/** Bordered field with a mono label and an inline error (.fld, .fld.bad, .err). */
export function FormField({ label, error, children }: FormFieldProps) {
  const id = useId();
  const errorId = id + '-err';
  return (
    <div className={'fld' + (error ? ' bad' : '')}>
      <label htmlFor={id}>{label}</label>
      {children({ id, errorId, invalid: !!error })}
      {error && <span className="err" id={errorId}>{error}</span>}
    </div>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input type="text" {...props} />;
}

interface SegmentedControlProps<T extends string> {
  name: string;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** Radio group drawn as joined segments (.tabs2); keyboard arrows work natively. */
export function SegmentedControl<T extends string>({ name, label, value, options, onChange }: SegmentedControlProps<T>) {
  return (
    <div className="tabs2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.value}>
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span>{o.label}</span>
        </label>
      ))}
    </div>
  );
}
