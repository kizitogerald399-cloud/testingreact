import { useState } from 'react';
import api from './api';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';

function SidebarAvatar({ src, initials }) {
  const [loadFailed, setLoadFailed] = useState(false);

  if (src && !loadFailed) {
    return (
      <img
        className="h-full w-full object-cover"
        src={src}
        alt=""
        onError={() => setLoadFailed(true)}
      />
    );
  }

  return initials;
}

function ModulesToggleIcon({ isOpen }) {
  return (
    <svg
      className="block h-[22px] w-[22px]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {isOpen
        ? <path d="M6 6l12 12M18 6L6 18" />
        : <path d="M4 6h16M4 12h16M4 18h16" />}
    </svg>
  );
}

function DashboardIcon() {
  return (
    <svg
      className="block h-[22px] w-[22px]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m3 10 9-7 9 7" />
      <path d="M5 9v11h14V9M9 20v-6h6v6" />
    </svg>
  );
}

const modules = [
  { label: 'Selling', icon: '/selling.svg', to: '/selling' },
  { label: 'Buying', icon: '/buying.svg', to: '/buying' },
  { label: 'Staff', icon: '/users.svg', to: '/staff' },
  { label: 'Accounting', icon: '/accounting.svg', to: '/accounting' },
  { label: 'Stock', icon: '/stock.svg', to: '/stock' },
];

export function DashboardLayout({ user }) {
  const [isModulesOpen, setIsModulesOpen] = useState(false);
  const firstName = user?.firstName ?? user?.first_name ?? '';
  const lastName = user?.lastName ?? user?.last_name ?? '';
  const fullName = `${firstName} ${lastName}`.trim() || 'User';
  const initials = `${firstName[0] || ''}${lastName[0] || ''}`.toUpperCase() || 'U';

  const openModulesOnHover = () => {
    if (window.matchMedia('(hover: hover) and (min-width: 641px)').matches) {
      setIsModulesOpen(true);
    }
  };

  const closeModulesOnLeave = () => {
    if (window.matchMedia('(hover: hover) and (min-width: 641px)').matches) {
      setIsModulesOpen(false);
    }
  };

  const closeModulesOnSelect = () => {
    if (window.matchMedia('(max-width: 640px)').matches) {
      setIsModulesOpen(false);
    }
  };

  const sidebarClassName = [
    'fixed left-5 top-[14px] bottom-[14px] z-20 border border-[#e3e8f0] rounded-[30px] bg-white p-[18px_12px] text-[#4b5b73] shadow-[0_8px_24px_rgba(30,50,80,0.08)] transition-[width,transform,margin] duration-200 motion-reduce:transition-none max-[640px]:w-[calc(100vw-2.5rem)] max-[640px]:max-w-[300px]',
    isModulesOpen
      ? 'w-[260px] max-[640px]:translate-x-0 max-[640px]:ml-0'
      : 'w-[88px] max-[640px]:-translate-x-full max-[640px]:-ml-6',
  ].join(' ');

  const moduleItemClassName = [
    'flex min-h-12 items-center rounded-md p-2.5 text-inherit no-underline whitespace-nowrap',
    isModulesOpen ? 'justify-start gap-3 px-3' : 'justify-center',
  ].join(' ');
  const profileItemClassName = [
    'mb-3 flex min-h-14 items-center rounded-md p-2.5 text-inherit no-underline',
    isModulesOpen ? 'justify-start gap-3 px-3' : 'justify-center',
  ].join(' ');

  const toggleButtonClassName = 'grid h-10 w-10 shrink-0 place-items-center rounded-xl border-0 bg-[#eff4ff] text-[#285fe8] cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#fbbf24] max-[640px]:hidden';

  return (
    <div className="min-h-screen bg-[#f1f4f9]">
      {isModulesOpen && (
        <button
          type="button"
          className="fixed inset-0 z-10 hidden border-0 bg-slate-900/45 max-[640px]:block"
          aria-label="Close modules menu"
          onClick={() => setIsModulesOpen(false)}
        />
      )}
      <aside
        id="modules-sidebar"
        className={sidebarClassName}
        aria-label="Dashboard modules"
        onMouseEnter={openModulesOnHover}
        onMouseLeave={closeModulesOnLeave}
      >
        <div className={`mb-5 flex h-11 items-center ${isModulesOpen ? 'justify-between' : 'justify-center'}`}>
          <h2 className={`m-0 text-xl font-bold ${isModulesOpen ? 'block' : 'hidden'}`}>Modules</h2>
          <button
            type="button"
            className={toggleButtonClassName}
            aria-expanded={isModulesOpen}
            aria-controls="modules-sidebar"
            aria-label={isModulesOpen ? 'Close modules menu' : 'Open modules menu'}
            onClick={() => setIsModulesOpen((open) => !open)}
          >
            <ModulesToggleIcon isOpen={isModulesOpen} />
          </button>
          {isModulesOpen && (
            <button
              type="button"
              className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl border-0 bg-[#eff4ff] text-[#285fe8] cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#fbbf24] max-[640px]:grid"
              aria-expanded="true"
              aria-controls="modules-sidebar"
              aria-label="Close modules menu"
              onClick={() => setIsModulesOpen(false)}
            >
              <ModulesToggleIcon isOpen />
            </button>
          )}
        </div>
        <NavLink
          className={({ isActive }) => `${profileItemClassName} ${isActive && isModulesOpen ? 'bg-[#eff4ff] text-[#285fe8]' : ''} focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#fbbf24]`}
          to="/profile"
          title={`${fullName}${user?.email ? ` - ${user.email}` : ''}`}
          aria-label={`Profile: ${fullName}${user?.email ? `, ${user.email}` : ''}`}
          onClick={closeModulesOnSelect}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[#eff4ff] text-sm font-bold text-[#285fe8]">
            <SidebarAvatar key={user?.avatar_url || 'no-avatar'} src={user?.avatar_url} initials={initials} />
          </span>
          <span className={`${isModulesOpen ? 'block' : 'hidden'} min-w-0 flex-1`}>
            <span className="block truncate font-medium">{fullName}</span>
            <span className="block truncate text-xs text-[#718096]">{user?.email || ''}</span>
          </span>
        </NavLink>
        <nav aria-label="Dashboard modules">
          <ul className="m-0 grid list-none gap-2 p-0">
            <li>
              <NavLink
                className={({ isActive }) => `${moduleItemClassName} ${isActive && isModulesOpen ? 'bg-[#eff4ff] text-[#285fe8]' : ''} focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#fbbf24]`}
                to="/dashboard"
                end
                title="Dashboard"
                onClick={closeModulesOnSelect}
              >
                <span className="grid h-6 w-6 shrink-0 place-items-center"><DashboardIcon /></span>
                <span className={`${isModulesOpen ? 'inline' : 'hidden'} font-medium`}>Dashboard</span>
              </NavLink>
            </li>
            {modules.map((module) => (
              <li key={module.icon}>
                {module.to ? (
                  <NavLink
                    className={({ isActive }) => `${moduleItemClassName} ${isActive && isModulesOpen ? 'bg-[#eff4ff] text-[#285fe8]' : ''} focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#fbbf24]`}
                    to={module.to}
                    title={module.label}
                    onClick={closeModulesOnSelect}
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center">
                      <img className="block h-[22px] w-[22px]" src={module.icon} alt="" />
                    </span>
                    <span className={`${isModulesOpen ? 'inline' : 'hidden'} font-medium`}>{module.label}</span>
                  </NavLink>
                ) : (
                  <div className={moduleItemClassName} title={module.label}>
                    <span className="grid h-6 w-6 shrink-0 place-items-center">
                      <img className="block h-[22px] w-[22px]" src={module.icon} alt="" />
                    </span>
                    <span className={`${isModulesOpen ? 'inline' : 'hidden'} font-medium`}>{module.label}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      {!isModulesOpen && (
        <button
          type="button"
          className="fixed left-[14px] top-[14px] z-[31] grid h-[42px] w-[42px] place-items-center rounded-md border-0 bg-[#eff4ff] text-[#285fe8] cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#fbbf24] min-[641px]:hidden"
          aria-expanded="false"
          aria-controls="modules-sidebar"
          aria-label="Open modules menu"
          onClick={() => setIsModulesOpen(true)}
        >
          <ModulesToggleIcon isOpen={false} />
        </button>
      )}
      <div
        className={`min-h-screen transition-[padding-left] duration-200 motion-reduce:transition-none ${isModulesOpen ? 'pl-[300px]' : 'pl-32'} max-[640px]:pl-0`}
      >
        <Outlet />
      </div>
    </div>
  );
}

export function EmptyModulePage({ title }) {
  return (
    <main className="min-h-screen bg-[#f1f4f9] px-5 py-8 sm:px-10 max-[640px]:pt-[76px]">
      <article className="w-full max-w-3xl rounded-2xl border border-[#e3e8f0] bg-white p-6 shadow-lg sm:p-8">
        <h1 className="mb-3 text-2xl font-bold text-[#4b5b73]">{title}</h1>
        <p className="m-0 text-[#4b5b73]">Nothing is here yet.</p>
      </article>
    </main>
  );
}

export function Welcome({ user, onLogout }) {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setError('');
    setIsLoggingOut(true);

    try {
      await api.post('/api/logout');
      localStorage.removeItem('token');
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
    <main className="min-h-screen p-8 max-[640px]:px-5 max-[640px]:pt-[76px] max-[640px]:pb-6">
      <h1>Welcome, {user.firstName} {user.lastName}!</h1>
      <p><b>This is a great milestone!</b></p>
      {error && <p role="alert">{error}</p>}
      <button onClick={handleLogout} disabled={isLoggingOut}>
        {isLoggingOut ? 'Logging out...' : 'Logout'}
      </button>
    </main>
  );
}
