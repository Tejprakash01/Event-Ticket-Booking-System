import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { Alert, Button, Notice, TextField } from '../components/ui';
import { useForm } from '../lib/useForm';

export function LoginPage() {
  const { login, notice } = useAuth();
  const form = useForm({
    initial: { email: '', password: '' },
    validate: ({ email, password }) => ({
      email: email.trim() ? undefined : 'Enter your email',
      password: password ? undefined : 'Enter your password',
    }),
    submit: ({ email, password }) => login({ email: email.trim(), password }),
  });

  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
        Welcome back
      </h1>
      <p className="mt-2 text-muted">Log in to book tickets and manage your bookings.</p>

      <form noValidate onSubmit={form.onSubmit} className="mt-8 flex flex-col gap-5">
        {notice && <Notice>{notice}</Notice>}
        {form.formError && <Alert>{form.formError}</Alert>}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          autoFocus
          {...form.field('email')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          {...form.field('password')}
        />
        <Button type="submit" busy={form.submitting} className="mt-2 h-12">
          Log in
        </Button>
      </form>

      <p className="mt-8 text-sm text-muted">
        New here?{' '}
        <Link
          to="/register"
          className="inline-flex min-h-10 items-center font-semibold text-accent underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </>
  );
}
