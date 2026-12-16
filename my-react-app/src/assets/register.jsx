import { useState } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import { isPasswordValid } from '../passwordRules';
import { PasswordValidation } from '../passwordvalidation';

const inputClassName =
  'w-full rounded-md border border-gray-400 bg-gray-200 px-4 py-3 text-base text-gray-800 outline-none placeholder:text-gray-500 focus:border-sky-300 focus:ring-2 focus:ring-sky-300';

function Register() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
  };

  const passwordsMatch = formData.password === formData.confirmPassword;
  const emailIsLowercase = formData.email === formData.email.toLowerCase();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitted(true);
    setError('');

    if (
      !isPasswordValid(formData.password) ||
      !passwordsMatch ||
      !emailIsLowercase
    ) {
      return;
    }

    setIsSubmitting(true);
    try {
      await axios.post('/api/register', {
          firstname: formData.firstName.trim(),
          lastname: formData.lastName.trim(),
          email: formData.email.trim(),
          password: formData.password,
      });

      navigate('/', { replace: true });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        'Unable to connect to the server. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-sky-100 px-4 py-8">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl rounded-xl bg-sky-600 p-8 shadow-lg sm:p-12"
        style={{ fontFamily: 'Roboto, sans-serif' }}
      >
        <Link
          to="/"
          className="mb-5 inline-flex items-center gap-2 text-base font-medium text-white transition hover:text-sky-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <span aria-hidden="true" className="text-xl leading-none">←</span>
          Back to login
        </Link>

        <h1 className="mb-8 text-center text-4xl font-bold text-white">
          Create your account
        </h1>

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label htmlFor="firstName" className="text-base font-medium text-white">
              First name
            </label>
            <input
              id="firstName"
              name="firstName"
              type="text"
              placeholder="Enter your first name"
              value={formData.firstName}
              onChange={handleChange}
              required
              className={inputClassName}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="lastName" className="text-base font-medium text-white">
              Last name
            </label>
            <input
              id="lastName"
              name="lastName"
              type="text"
              placeholder="Enter your last name"
              value={formData.lastName}
              onChange={handleChange}
              required
              className={inputClassName}
            />
          </div>

          <div className="flex flex-col gap-2 sm:col-span-2">
            <label htmlFor="registerEmail" className="text-base font-medium text-white">
              Email
            </label>
            <input
              id="registerEmail"
              name="email"
              type="email"
              placeholder="user@example.com"
              value={formData.email}
              onChange={handleChange}
              required
              aria-invalid={!emailIsLowercase}
              aria-describedby={!emailIsLowercase ? 'email-case-error' : undefined}
              className={inputClassName}
            />
            {!emailIsLowercase && (
              <p id="email-case-error" role="alert" className="text-sm text-red-100">
                Email should be in lowercase letters.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="registerPassword" className="text-base font-medium text-white">
              Password
            </label>
            <div className="relative">
              <input
                id="registerPassword"
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Create a password"
                value={formData.password}
                onChange={handleChange}
                required
                className={`${inputClassName} pr-20`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-sm font-medium text-gray-700 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="confirmPassword" className="text-base font-medium text-white">
              Confirm password
            </label>
            <div className="relative">
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="Enter your password again"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
                aria-invalid={submitted && !passwordsMatch}
                className={`${inputClassName} pr-20`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showConfirmPassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-sm font-medium text-gray-700 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                {showConfirmPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {submitted && !passwordsMatch && (
              <p role="alert" className="text-sm text-red-100">
                Passwords do not match.
              </p>
            )}
          </div>
        </div>

        <div className="mt-6">
          <PasswordValidation
            password={formData.password}
            showError={submitted}
          />
        </div>

        {error && <p role="alert" className="mb-4 text-center text-red-100">{error}</p>}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-md bg-sky-300 px-4 py-4 text-lg font-semibold text-sky-950 transition duration-150 ease-in-out hover:bg-sky-200 active:opacity-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </main>
  );
}

export default Register;
