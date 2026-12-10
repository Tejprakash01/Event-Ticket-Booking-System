import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { Alert, Button, TextField } from '../components/ui';
import { useForm } from '../lib/useForm';

const MIN_PASSWORD = 8;

export function RegisterPage() {
  const { register } = useAuth();
  const form = useForm({
    initial: { name: '', email: '', password: '' },
    validate: ({ name, email, password }) => ({
      name: name.trim() ? undefined : 'Enter your name',
      email: email.trim() ? undefined : 'Enter your email',
      password:
        password.length >= MIN_PASSWORD
          ? undefined
          : `Password must be at least ${MIN_PASSWORD} characters`,
    }),
    submit: ({ name, email, password }) =>
      register({ name: name.trim(), email: email.trim(), password }),
  });

  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
        Create your account
      </h1>
      <p className="mt-2 text-muted">It takes a few seconds. Then the good seats are yours.</p>

      <form noValidate onSubmit={form.onSubmit} className="mt-8 flex flex-col gap-5">
        {form.formError && <Alert>{form.formError}</Alert>}
        <TextField label="Name" autoComplete="name" autoFocus {...form.field('name')} />
        <TextField label="Email" type="email" autoComplete="email" {...form.field('email')} />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint={`Use ${MIN_PASSWORD} or more characters`}
          {...form.field('password')}
        />
        <Button type="submit" busy={form.submitting} className="mt-2 h-12">
          Create account
        </Button>
      </form>

      <p className="mt-8 text-sm text-muted">
        Already have an account?{' '}
        <Link
          to="/login"
          className="inline-flex min-h-10 items-center font-semibold text-accent underline-offset-4 hover:underline"
        >
          Log in
        </Link>
      </p>
    </>
  );
}
