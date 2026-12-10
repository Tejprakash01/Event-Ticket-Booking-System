import { useState, type FormEvent } from 'react';
import { ApiError, errorMessage } from './api';

/** Thrown from a form's submit to show a message without calling the API. */
export class FormError extends Error {}

export type Errors<Values> = Partial<Record<keyof Values & string, string>>;

/**
 * Small form state helper: values, client-side validation, and mapping the
 * API's error format onto fields (VALIDATION_ERROR) or a form-level alert.
 */
export function useForm<Values extends Record<string, string>>(options: {
  initial: Values;
  validate: (values: Values) => Errors<Values>;
  submit: (values: Values) => Promise<void>;
}) {
  const [values, setValues] = useState(options.initial);
  const [errors, setErrors] = useState<Errors<Values>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const field = (name: keyof Values & string) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (event: { target: { value: string } }) => {
      const value = event.target.value;
      setValues((previous) => ({ ...previous, [name]: value }));
      setErrors((previous) => ({ ...previous, [name]: undefined }));
    },
  });

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const found = options.validate(values);
    // Field errors replace any earlier ones, including server ones.
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;

    setSubmitting(true);
    try {
      await options.submit(values);
    } catch (error) {
      const fields = error instanceof ApiError ? error.fieldErrors : {};
      const known = Object.keys(fields).filter((name) => name in values);
      if (known.length > 0) {
        setErrors(Object.fromEntries(known.map((name) => [name, fields[name]])) as Errors<Values>);
        // Anything the form has no input for still needs to be seen.
        const other = Object.keys(fields).filter((name) => !(name in values));
        if (other.length > 0) setFormError(other.map((name) => fields[name]).join(' '));
      } else {
        setFormError(error instanceof FormError ? error.message : errorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return { values, setValues, errors, formError, submitting, field, onSubmit };
}
