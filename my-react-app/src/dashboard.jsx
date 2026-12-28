import { useEffect, useState } from 'react';
import api from './api';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';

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
    'fixed left-5 top-[14px] bottom-[14px] z-20 border border-[#e3e8f0] rounded-[30px] bg-white p-[18px_12px] text-black shadow-[0_8px_24px_rgba(30,50,80,0.08)] transition-[width,transform,margin] duration-200 motion-reduce:transition-none max-[640px]:w-[calc(100vw-2.5rem)] max-[640px]:max-w-[300px]',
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
          className={({ isActive }) => `${profileItemClassName} ${isActive && isModulesOpen ? 'bg-[#eff4ff] text-black' : ''} focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#fbbf24]`}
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
                className={({ isActive }) => `${moduleItemClassName} ${isActive && isModulesOpen ? 'bg-[#eff4ff] text-black' : ''} focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#fbbf24]`}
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
                    className={({ isActive }) => `${moduleItemClassName} ${isActive && isModulesOpen ? 'bg-[#eff4ff] text-black' : ''} focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#fbbf24]`}
                    to={module.to}
                    title={module.label}
                    onClick={closeModulesOnSelect}
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center">
                      <img className="block h-[22px] w-[22px] brightness-0" src={module.icon} alt="" />
                    </span>
                    <span className={`${isModulesOpen ? 'inline' : 'hidden'} font-medium`}>{module.label}</span>
                  </NavLink>
                ) : (
                  <div className={moduleItemClassName} title={module.label}>
                    <span className="grid h-6 w-6 shrink-0 place-items-center">
                      <img className="block h-[22px] w-[22px] brightness-0" src={module.icon} alt="" />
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

function SellingOverviewIcon() {
  return (
    <svg
      className="h-7 w-7"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 1.9-1.4L21 8H6" />
      <circle cx="10" cy="20" r="1" />
      <circle cx="18" cy="20" r="1" />
      <path d="M10 11h7M13.5 7.5v7" />
    </svg>
  );
}

function BuyingOverviewIcon() {
  return (
    <svg
      className="h-7 w-7"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 8h16l-1 12H5L4 8Z" />
      <path d="M9 9V6a3 3 0 0 1 6 0v3M9 13h6M12 10v6" />
    </svg>
  );
}

function StaffOverviewIcon() {
  return (
    <svg
      className="h-6 w-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19v-1.5A4.5 4.5 0 0 1 8 13h2a4.5 4.5 0 0 1 4.5 4.5V19" />
      <path d="M16 5.3a3 3 0 0 1 0 5.4M17 13h.5a4 4 0 0 1 4 4v2" />
    </svg>
  );
}

function StockOverviewIcon() {
  return (
    <svg
      className="h-6 w-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 8 9 5 9-5M3 8v10l9 5 9-5V8M12 13v10" />
    </svg>
  );
}

function getGreeting(timeZone) {
  const hour = Number(new Intl.DateTimeFormat('en', {
    hour: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(new Date()));

  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function Welcome({ user, onLogout }) {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [summaryCounts, setSummaryCounts] = useState(null);
  const [summaryError, setSummaryError] = useState('');
  const timeZone = user?.timeZone || user?.timezone || 'Africa/Kampala';
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();
  const [greeting, setGreeting] = useState(() => getGreeting(timeZone));

  useEffect(() => {
    const updateGreeting = () => setGreeting(getGreeting(timeZone));
    updateGreeting();
    const intervalId = setInterval(updateGreeting, 60_000);

    return () => clearInterval(intervalId);
  }, [timeZone]);

  useEffect(() => {
    let isCurrent = true;

    Promise.all([api.get('/api/staff'), api.get('/api/stock')])
      .then(([staffResponse, stockResponse]) => {
        if (!isCurrent) return;
        if (!Array.isArray(staffResponse.data.staff) || !Array.isArray(stockResponse.data.items)) {
          throw new Error('The dashboard summaries could not be loaded.');
        }
        setSummaryCounts({
          staff: staffResponse.data.staff.length,
          stock: stockResponse.data.items.length,
        });
      })
      .catch((requestError) => {
        if (!isCurrent || requestError.response?.status === 401) return;
        setSummaryError(
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load staff and stock totals.'
        );
      });

    return () => {
      isCurrent = false;
    };
  }, []);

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
    <main className="min-h-screen bg-[#f1f4f9] px-5 py-8 sm:px-10 max-[640px]:pt-[76px]">
      <div className="mx-auto w-full max-w-6xl">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#e0f2fe] via-[#eff6ff] to-white p-6 shadow-sm ring-1 ring-sky-100 sm:p-9">
          <div className="absolute -right-12 -top-16 h-48 w-48 rounded-full bg-sky-200/40 blur-2xl" aria-hidden="true" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                {greeting}, {fullName || 'there'}!
              </h1>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-semibold text-slate-700 shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 17l5-5-5-5M15 12H3" />
                <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
              </svg>
              {isLoggingOut ? 'Logging out...' : 'Logout'}
            </button>
          </div>
        </section>

        {error && (
          <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800">
            {error}
          </p>
        )}
        {summaryError && (
          <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800">
            {summaryError}
          </p>
        )}

        <section className="mt-8">
          <div className="mb-4">
            <h2 className="text-xl font-bold text-slate-900">Quick access</h2>
            <p className="mt-1 text-sm text-slate-600">Jump into a module to get started.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Link
              to="/selling"
              className="group cursor-pointer rounded-2xl border border-blue-900 bg-blue-900 p-5 text-white shadow-sm transition-opacity duration-200 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-black shadow-sm ring-1 ring-sky-100">
                <SellingOverviewIcon />
              </span>
              <div className="mt-5">
                <h3 className="text-lg font-bold text-white">Selling</h3>
                <p className="mt-1.5 text-sm font-semibold text-white">No sales yet</p>
              </div>
            </Link>

            <Link
              to="/buying"
              className="group cursor-pointer rounded-2xl border border-blue-900 bg-blue-900 p-5 text-white shadow-sm transition-opacity duration-200 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-black shadow-sm ring-1 ring-blue-100">
                <BuyingOverviewIcon />
              </span>
              <div className="mt-5">
                <h3 className="text-lg font-bold text-white">Buying</h3>
                <p className="mt-1.5 text-sm font-semibold text-white">No purchases yet</p>
              </div>
            </Link>

            <Link
              to="/staff"
              className="group cursor-pointer rounded-2xl border border-blue-900 bg-blue-900 p-5 text-white shadow-sm transition-opacity duration-200 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-black shadow-sm ring-1 ring-sky-100">
                <StaffOverviewIcon />
              </span>
              <div className="mt-5">
                <h3 className="text-lg font-bold text-white">Staff</h3>
                <p className="mt-1.5 text-sm font-semibold text-white" aria-live="polite">
                  {summaryCounts ? `${summaryCounts.staff} staff members` : 'Loading staff...'}
                </p>
              </div>
            </Link>

            <Link
              to="/stock"
              className="group cursor-pointer rounded-2xl border border-blue-900 bg-blue-900 p-5 text-white shadow-sm transition-opacity duration-200 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-black shadow-sm ring-1 ring-blue-100">
                <StockOverviewIcon />
              </span>
              <div className="mt-5">
                <h3 className="text-lg font-bold text-white">Stock</h3>
                <p className="mt-1.5 text-sm font-semibold text-white" aria-live="polite">
                  {summaryCounts ? `${summaryCounts.stock} stock items` : 'Loading stock...'}
                </p>
              </div>
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
