import { useCallback, useEffect, useState } from 'react';
import api from './api';
import { ForgotPassword, ResetPassword } from './auth';
import Register from './assets/register';
import { DashboardLayout, EmptyModulePage, Welcome } from './dashboard';
import ProfilePage from './profile';
import { StaffDetailsPage, StaffPage } from './staff';
import StockPage from './stock';
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom';

function RequireAuth({ children, authStatus }) {
  if (authStatus !== 'authenticated') {
    return <Navigate to="/" replace />;
  }

  return children;
}

function GuestOnly({ children, authStatus }) {
  if (authStatus === 'authenticated') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

async function getSessionUser() {
  const { data } = await api.get('/api/session');
  return data.user;
}

function normalizeUser(user) {
  return {
    ...user,
    firstName: user.firstName ?? user.first_name ?? '',
    lastName: user.lastName ?? user.last_name ?? '',
    avatar_url: user.avatar_url ?? null,
  };
}

function Login({ onLogin }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isLoginDisabled = !email.trim() || !password.trim();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const { data: result } = await api.post('/api/login', {
        email: email.trim(),
        password,
      });

      localStorage.setItem('token', result.token);
      onLogin(result.user);
      navigate('/dashboard', { replace: true });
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
    <div className="flex min-h-screen items-center justify-center bg-sky-100 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl rounded-xl bg-sky-600 p-10 shadow-lg sm:p-12"
        style={{ fontFamily: 'Roboto, sans-serif' }}
      >
        <h1 className="mb-8 text-center text-4xl font-bold text-white">Welcome to KG Company</h1>

        <div className="mb-6 flex flex-col gap-2">
          <label htmlFor="email" className="text-base font-medium text-white">Email:</label>
          <input
            id="email"
            type="email"
            placeholder="user@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="rounded-md border border-gray-300 bg-white px-4 py-3 text-base text-gray-800 outline-none placeholder:text-gray-400 focus:border-blue-400"
          />
        </div>

        <div className="mb-6 flex flex-col gap-2">
          <label htmlFor="password" className="text-base font-medium text-white">Password:</label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full rounded-md border border-gray-300 bg-white px-4 py-3 pr-20 text-base text-gray-800 outline-none placeholder:text-gray-400 focus:border-blue-400"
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

        <div className="mb-8 flex items-center justify-between gap-3 text-base text-white">
          <Link to="/forgot-password" className="transition hover:underline">Forgot password?</Link>
          <Link to="/register" className="transition hover:underline">Create new account</Link>
        </div>
        {error && <p role="alert" className="mb-4 text-center text-red-100">{error}</p>}
        <button
          type="submit"
          disabled={isLoginDisabled || isSubmitting}
          className="w-full rounded-md bg-blue-900 px-4 py-4 text-lg font-semibold text-white transition duration-150 ease-in-out hover:bg-blue-800 active:opacity-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-blue-900"
        >
          {isSubmitting ? 'Logging in...' : 'Login'}
        </button>
      </form>
    </div>
  );
}

function App() {
  const [authStatus, setAuthStatus] = useState('loading');
  const [user, setUser] = useState(null);
  const [authError, setAuthError] = useState('');

  const handleUnauthorized = useCallback(() => {
    localStorage.removeItem('email');
    localStorage.removeItem('token');
    setAuthError('');
    setUser(null);
    setAuthStatus('unauthenticated');
  }, []);

  useEffect(() => {
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [handleUnauthorized]);

  const handleSessionError = useCallback((requestError) => {
    if (requestError.response?.status === 401) {
      handleUnauthorized();
      return;
    }

    setAuthError('Unable to verify your session. Please try again.');
    setAuthStatus('error');
  }, [handleUnauthorized]);

  const checkSession = useCallback(async () => {
    try {
      const currentUser = normalizeUser(await getSessionUser());
      setAuthError('');
      setUser(currentUser);
      setAuthStatus('authenticated');
    } catch (requestError) {
      handleSessionError(requestError);
    }
  }, [handleSessionError]);

  const retrySessionCheck = useCallback(() => {
    setAuthStatus('loading');
    checkSession();
  }, [checkSession]);

  useEffect(() => {
    let isCurrent = true;

    getSessionUser()
      .then((currentUser) => {
        if (!isCurrent) return;
        setAuthError('');
        setUser(normalizeUser(currentUser));
        setAuthStatus('authenticated');
      })
      .catch((requestError) => {
        if (isCurrent) handleSessionError(requestError);
      });

    return () => {
      isCurrent = false;
    };
  }, [handleSessionError]);

  if (authStatus === 'loading') {
    return <p role="status">Checking your session....</p>;
  }

  if (authStatus === 'error') {
    return (
      <main>
        <p role="alert">{authError}</p>
        <button type="button" onClick={retrySessionCheck}>Try again</button>
      </main>
    );
  }

  return (
    <Routes>
      <Route
        path="/"
        element={(
          <GuestOnly authStatus={authStatus}>
            <Login onLogin={(authenticatedUser) => {
              setUser(normalizeUser(authenticatedUser));
              setAuthStatus('authenticated');
            }} />
          </GuestOnly>
        )}
      />
      <Route
        path="/register"
        element={(
          <GuestOnly authStatus={authStatus}>
            <Register />
          </GuestOnly>
        )}
      />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route
        element={(
          <RequireAuth authStatus={authStatus}>
            <DashboardLayout user={user} />
          </RequireAuth>
        )}
      >
        <Route
          path="/dashboard"
          element={(
            <Welcome
              user={user}
              onLogout={() => {
                setUser(null);
                setAuthStatus('unauthenticated');
              }}
            />
          )}
        />
        <Route path="/selling" element={<EmptyModulePage title="Selling" />} />
        <Route path="/buying" element={<EmptyModulePage title="Buying" />} />
        <Route path="/accounting" element={<EmptyModulePage title="Accounting" />} />
        <Route path="/stock" element={<StockPage onUnauthorized={handleUnauthorized} />} />
        <Route
          path="/profile"
          element={(
            <ProfilePage
              user={user}
              onUserUpdate={(updatedUser) => setUser(normalizeUser(updatedUser))}
              onUnauthorized={handleUnauthorized}
            />
          )}
        />
        <Route path="/staff" element={<StaffPage />} />
        <Route path="/staff/:id" element={<StaffDetailsPage />} />
      </Route>
    </Routes>
  );
}

export default App;