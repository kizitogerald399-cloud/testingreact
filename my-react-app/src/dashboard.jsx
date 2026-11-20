import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

export function Welcome({ user, onLogout }) {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setError('');
    setIsLoggingOut(true);

    try {
      await axios.post('/api/logout');
      onLogout();
      navigate('/', { replace: true });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        'Unable to log out. Please try again.'
      );
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div>
      <h1>Welcome, {user.email}!</h1>
      <p><b>This is a great milestone!</b></p>
      {error && <p role="alert">{error}</p>}
      <button onClick={handleLogout} disabled={isLoggingOut}>
        {isLoggingOut ? 'Logging out...' : 'Logout'}
      </button>
    </div>
  );
}