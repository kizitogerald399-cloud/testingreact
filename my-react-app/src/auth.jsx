import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from './api';

const cardClassName = 'w-full max-w-xl rounded-xl bg-sky-600 p-10 shadow-lg sm:p-12';
const inputClassName = 'rounded-md border border-gray-300 bg-white px-4 py-3 text-base text-gray-800 outline-none placeholder:text-gray-400 focus:border-blue-400';
const buttonClassName = 'w-full rounded-md bg-blue-900 px-4 py-4 text-lg font-semibold text-white transition duration-150 ease-in-out hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-blue-900';

function AuthPage({ children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-sky-100 px-4">
      {children}
    </div>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setIsSubmitting(true);

    try {
      const { data } = await api.post('/api/auth/forgot-password', {
        email: email.trim(),
      });
      setMessage(data.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        'Unable to send a reset link right now. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthPage>
      <form onSubmit={handleSubmit} className={cardClassName}>
        <h1 className="mb-3 text-center text-3xl font-bold text-white">Forgot password?</h1>
        <p className="mb-8 text-center text-base text-white">
          Enter your email address and we'll send you a password reset link.
        </p>
        <div className="mb-6 flex flex-col gap-2">
          <label htmlFor="forgot-email" className="text-base font-medium text-white">Email:</label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            placeholder="user@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            className={`w-full ${inputClassName}`}
          />
        </div>
        {error && <p role="alert" className="mb-4 text-center text-red-100">{error}</p>}
        {message && <p role="status" className="mb-4 text-center text-white">{message}</p>}
        {!message && (
          <button
            type="submit"
            disabled={!email.trim() || isSubmitting}
            className={buttonClassName}
          >
            {isSubmitting ? 'Sending...' : 'Send reset link'}
          </button>
        )}
        <div className="mt-6 text-center text-base text-white">
          <Link to="/" className="transition hover:underline">Back to Login</Link>
        </div>
      </form>
    </AuthPage>
  );
}

export function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Your password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post('/api/auth/reset-password', { token, password });
      setIsComplete(true);
    } catch (requestError) {
      if (requestError.response?.status === 400) {
        setError(requestError.response.data?.message || 'Invalid or expired reset link.');
      } else {
        setError(
          requestError.response?.data?.message ||
          'Unable to reset your password right now. Please try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthPage>
      <section className={cardClassName}>
        {!token.trim() ? (
          <>
            <h1 className="mb-4 text-center text-3xl font-bold text-white">Invalid reset link</h1>
            <p role="alert" className="mb-6 text-center text-white">
              This password reset link is invalid or missing.
            </p>
            <Link to="/" className={`${buttonClassName} block text-center`}>
              Back to Login
            </Link>
          </>
        ) : isComplete ? (
          <>
            <h1 className="mb-4 text-center text-3xl font-bold text-white">Password updated</h1>
            <p role="status" className="mb-6 text-center text-white">
              Password updated. You can now sign in.
            </p>
            <Link to="/" className={`${buttonClassName} block text-center`}>
              Return to Login
            </Link>
          </>
        ) : (
          <>
            <h1 className="mb-8 text-center text-3xl font-bold text-white">Reset password</h1>
            <form onSubmit={handleSubmit}>
              <div className="mb-6 flex flex-col gap-2">
                <label htmlFor="new-password" className="text-base font-medium text-white">
                  New password
                </label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={8}
                  className={`w-full ${inputClassName}`}
                />
              </div>
              <div className="mb-6 flex flex-col gap-2">
                <label htmlFor="confirm-password" className="text-base font-medium text-white">
                  Confirm password
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                  minLength={8}
                  className={`w-full ${inputClassName}`}
                />
              </div>
              {error && <p role="alert" className="mb-4 text-center text-red-100">{error}</p>}
              <button
                type="submit"
                disabled={isSubmitting}
                className={buttonClassName}
              >
                {isSubmitting ? 'Updating...' : 'Update password'}
              </button>
            </form>
          </>
        )}
        {(!token.trim() || (error && error.toLowerCase().includes('invalid or expired'))) && (
          <p className="mt-6 text-center text-base text-white">
            <Link to="/forgot-password" className="transition hover:underline">
              Request a new reset link
            </Link>
          </p>
        )}
        {!isComplete && (
          <p className="mt-6 text-center text-base text-white">
            <Link to="/" className="transition hover:underline">Back to Login</Link>
          </p>
        )}
      </section>
    </AuthPage>
  );
}
