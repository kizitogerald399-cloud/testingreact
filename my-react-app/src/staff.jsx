import { useEffect, useState } from 'react';
import api from './api';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { StaffExportModal, StaffImportModal } from './staffTransfer';
import ActionMenuButton from './ActionMenuButton';

const initialForm = {
  fullName: '',
  email: '',
  phoneNumber: '',
  role: '',
  address: '',
  gender: '',
  dateOfBirth: '',
};

const requiredFields = ['fullName', 'email', 'phoneNumber', 'role', 'dateOfBirth'];

const fieldLabels = {
  fullName: 'Full name',
  email: 'Email',
  phoneNumber: 'Phone number',
  role: 'Role',
  address: 'Address',
  gender: 'Gender',
  dateOfBirth: 'Date of birth',
};

function StaffForm({ mode, staffMember, onSaved, onCancel }) {
  const [formData, setFormData] = useState(staffMember || initialForm);
  const [showValidation, setShowValidation] = useState(false);
  const [status, setStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({
      ...previous,
      [name]: name === 'email' ? value.toLowerCase() : value,
    }));
  };

  const missingFields = requiredFields.filter((field) => !formData[field].trim());
  const hasInvalidEmail = Boolean(
    formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    setShowValidation(true);
    setStatus('');

    if (missingFields.length > 0 || hasInvalidEmail || formData.fullName.trim().length > 30) {
      setStatus(
        formData.fullName.trim().length > 30
          ? 'Full name must be 30 characters or fewer.'
          : missingFields.length > 0
            ? 'Complete all required fields before saving.'
            : 'Enter a valid email address.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        phoneNumber: formData.phoneNumber.trim(),
        role: formData.role.trim(),
        address: formData.address.trim(),
      };
      const { data: savedStaffMember } = mode === 'edit'
        ? await api.put(`/api/staff/${encodeURIComponent(staffMember.id)}`, payload)
        : await api.post('/api/staff', payload);
      onSaved(savedStaffMember.staff);
    } catch (requestError) {
      setStatus(
        requestError.response?.data?.message ||
        `Unable to ${mode === 'edit' ? 'update' : 'save'} staff member. Please try again.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isInvalid = (field) => showValidation && (
    !formData[field].trim() ||
    (field === 'email' && hasInvalidEmail) ||
    (field === 'fullName' && formData.fullName.trim().length > 30)
  );

  const inputClassName = (field) => [
    'w-full rounded-md border px-3 py-2.5 text-[#243247] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100',
    isInvalid(field)
      ? 'border-red-300 bg-red-50'
      : 'border-[#d5dce7] bg-white',
  ].join(' ');

  const renderLabel = (field, required = false) => (
    <label
      htmlFor={`staff-${field}`}
      className="mb-2 flex items-center justify-between text-sm font-medium text-[#36445a]"
    >
      <span>
        {fieldLabels[field]}{required && <span className="ml-1 text-red-600" aria-hidden="true">*</span>}
      </span>
      {!required && <span className="text-xs font-normal text-[#94a3b8]">Optional</span>}
    </label>
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <header className="shrink-0 border-b border-[#e9edf3] px-6 pb-5 pt-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="staff-panel-title" className="text-xl font-semibold text-[#243247]">
              {mode === 'edit' ? 'Edit staff' : 'Add staff'}
            </h2>
            <p className="mt-1 text-sm text-[#64748b]">A person who works for KG Company.</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close staff form"
            className="-mr-2 -mt-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#64748b] hover:bg-slate-100 hover:text-[#243247] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <p className="mt-6 text-xs text-[#64748b]">
          <span className="font-semibold text-red-600">*</span> Required.
        </p>
      </header>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
        <div>
          {renderLabel('fullName', true)}
          <input
            id="staff-fullName"
            name="fullName"
            type="text"
            maxLength={30}
            autoComplete="name"
            value={formData.fullName}
            onChange={handleChange}
            aria-required="true"
            aria-invalid={isInvalid('fullName')}
            className={`${inputClassName('fullName')} rounded-full px-4`}
          />
        </div>
        <div>
          {renderLabel('role', true)}
          <input
            id="staff-role"
            name="role"
            type="text"
            value={formData.role}
            onChange={handleChange}
            aria-required="true"
            aria-invalid={isInvalid('role')}
            className={`${inputClassName('role')} rounded-full px-4`}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            {renderLabel('phoneNumber', true)}
            <input
              id="staff-phoneNumber"
              name="phoneNumber"
              type="tel"
              autoComplete="tel"
              value={formData.phoneNumber}
              onChange={handleChange}
              aria-required="true"
              aria-invalid={isInvalid('phoneNumber')}
              className={`${inputClassName('phoneNumber')} rounded-full px-4`}
            />
          </div>
          <div>
            {renderLabel('dateOfBirth', true)}
            <input
              id="staff-dateOfBirth"
              name="dateOfBirth"
              type="date"
              value={formData.dateOfBirth}
              onChange={handleChange}
              aria-required="true"
              aria-invalid={isInvalid('dateOfBirth')}
              className={`${inputClassName('dateOfBirth')} rounded-full px-4`}
            />
          </div>
        </div>
        <div>
          {renderLabel('email', true)}
          <input
            id="staff-email"
            name="email"
            type="email"
            autoComplete="email"
            value={formData.email}
            onChange={handleChange}
            aria-required="true"
            aria-invalid={isInvalid('email')}
            className={`${inputClassName('email')} rounded-full px-4`}
          />
        </div>
        <div>
          {renderLabel('gender')}
          <select
            id="staff-gender"
            name="gender"
            value={formData.gender}
            onChange={handleChange}
            className="w-full rounded-full border border-[#d5dce7] bg-white px-4 py-2.5 text-[#243247] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="">Select gender</option>
            <option value="Female">Female</option>
            <option value="Male">Male</option>
            <option value="Other">Other</option>
            
          </select>
        </div>
        <div>
          {renderLabel('address')}
          <input
            id="staff-address"
            name="address"
            type="text"
            autoComplete="street-address"
            value={formData.address}
            onChange={handleChange}
            className={`${inputClassName('address')} rounded-full px-4`}
          />
        </div>
      </div>
      {status && <p role="alert" className="shrink-0 px-6 pb-3 text-sm text-red-700">{status}</p>}
      <footer className="mt-auto flex shrink-0 justify-between border-t border-[#e9edf3] bg-white p-6">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-[#cbd4e1] bg-white px-6 py-2.5 font-medium text-[#36445a] hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-full bg-sky-600 px-6 py-2.5 font-medium text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Saving...' : mode === 'edit' ? 'Save changes' : 'Save staff'}
        </button>
      </footer>
    </form>
  );
}

function StaffDetails({ staffMember, onEdit }) {
  const details = [
    ['Full name', staffMember.fullName],
    ['Email', staffMember.email],
    ['Phone number', staffMember.phoneNumber],
    ['Role', staffMember.role],
    ['Date of birth', staffMember.dateOfBirth],
    ['Gender', staffMember.gender],
    ['Address', staffMember.address],
  ];

  return (
    <article className="w-full max-w-3xl rounded-2xl border border-[#e3e8f0] bg-white p-6 shadow-lg sm:p-8">
      <header className="flex items-start justify-between gap-4 border-b border-[#e9edf3] pb-5">
        <div>
          <h2 className="text-xl font-semibold text-[#243247]">Staff details</h2>
          <p className="mt-1 text-sm text-[#64748b]">{staffMember.fullName}</p>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className="shrink-0 rounded-full bg-sky-600 px-5 py-2.5 font-medium text-white hover:bg-sky-700"
        >
          Edit staff
        </button>
      </header>
      <dl className="grid content-start gap-5 pt-5 sm:grid-cols-2">
        {details.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm font-medium text-[#64748b]">{label}</dt>
            <dd className="mt-1 break-words text-[#243247]">{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

export function StaffPage() {
  const navigate = useNavigate();
  const [staff, setStaff] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [panelMode, setPanelMode] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState('csv');
  const [importFormat, setImportFormat] = useState('csv');
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    let isCurrent = true;

    api.get('/api/staff', {
      params: {
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(roleFilter.trim() ? { role: roleFilter.trim() } : {}),
      },
    })
      .then(({ data }) => {
        if (isCurrent) {
          setStaff(data.staff);
          setError('');
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setError(
            requestError.response?.data?.message ||
            'Unable to load staff. Please try again.'
          );
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [search, roleFilter, reloadVersion]);

  const closePanel = () => {
    setPanelMode(null);
  };

  const handleSaved = (staffMember) => {
    const searchValue = search.trim().toLocaleLowerCase();
    const roleValue = roleFilter.trim().toLocaleLowerCase();
    const matchesSearch = !searchValue || [
      staffMember.fullName,
      staffMember.email,
      staffMember.phoneNumber,
      staffMember.role,
    ].some((value) => String(value || '').toLocaleLowerCase().includes(searchValue));
    const matchesRole = !roleValue
      || String(staffMember.role || '').toLocaleLowerCase().includes(roleValue);
    setStaff((currentStaff) => {
      if (!matchesSearch || !matchesRole) return currentStaff;
      const exists = currentStaff.some((member) => member.id === staffMember.id);
      return exists
        ? currentStaff.map((member) => member.id === staffMember.id ? staffMember : member)
        : [...currentStaff, staffMember];
    });
    closePanel();
    setError('');
  };

  return (
    <main className="min-h-screen bg-[#f1f4f9] px-5 py-8 sm:px-10 max-[640px]:pt-[76px]">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-[#243247]">Staff</h1>
            <p className="mt-1 text-sm text-[#64748b]">Manage your staff members.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ActionMenuButton
              label="Export"
              onSelect={(format) => {
                setExportFormat(format);
                setIsExportOpen(true);
              }}
            />
            <ActionMenuButton
              label="Import"
              onSelect={(format) => {
                setImportFormat(format);
                setIsImportOpen(true);
              }}
            />
            <button
              type="button"
              onClick={() => {
                setError('');
                setPanelMode('create');
              }}
              className="shrink-0 rounded-md bg-blue-700 px-5 py-2.5 font-medium text-white hover:bg-blue-800"
            >
              Add staff
            </button>
          </div>
        </header>

        <section className="mt-6 grid gap-3 rounded-xl border border-[#e3e8f0] bg-white p-4 shadow-sm sm:grid-cols-2">
          <label>
            <span className="sr-only">Search staff</span>
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setIsLoading(true);
                setSearch(event.target.value);
              }}
              placeholder="Search name, email, phone, or role"
              className="w-full rounded-md border border-[#cbd5e1] px-4 py-3 text-[#243247] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>
          <label>
            <span className="sr-only">Filter by role</span>
            <input
              type="search"
              value={roleFilter}
              onChange={(event) => {
                setIsLoading(true);
                setRoleFilter(event.target.value);
              }}
              placeholder="Filter by role"
              className="w-full rounded-md border border-[#cbd5e1] px-4 py-3 text-[#243247] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>
        </section>

        {error && <p role="alert" className="mt-6 text-red-700">{error}</p>}
        {isLoading ? (
          <p role="status" className="mt-8 text-[#64748b]">Loading staff...</p>
        ) : error ? null : staff.length === 0 ? (
          <p className="mt-8 rounded-xl border border-dashed border-[#cbd4e1] bg-white p-8 text-center text-[#64748b]">
            {search.trim() || roleFilter.trim() ? 'No staff match these filters.' : 'No staff'}
          </p>
        ) : (
          <div className="mt-8 overflow-x-auto rounded-xl border border-[#e3e8f0] bg-white shadow-sm">
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead className="bg-[#f8fafc] text-sm text-[#526176]">
                <tr>
                  <th scope="col" className="px-5 py-4 font-semibold">#</th>
                  <th scope="col" className="px-5 py-4 font-semibold">Full name</th>
                  <th scope="col" className="px-5 py-4 font-semibold">Gender</th>
                  <th scope="col" className="px-5 py-4 font-semibold">Phone number</th>
                  <th scope="col" className="px-5 py-4 font-semibold">Email</th>
                  <th scope="col" className="px-5 py-4 font-semibold">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9edf3] text-[#243247]">
                {staff.map((member, index) => (
                  <tr key={member.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 text-[#64748b]">{index + 1}</td>
                    <td className="px-5 py-4 font-medium">
                      <button
                        type="button"
                        onClick={() => navigate(`/staff/${encodeURIComponent(member.id)}`)}
                        className="text-left text-blue-700 hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                      >
                        {member.fullName}
                      </button>
                    </td>
                    <td className="px-5 py-4">{member.gender || '—'}</td>
                    <td className="px-5 py-4">{member.phoneNumber || '—'}</td>
                    <td className="px-5 py-4">{member.email || '—'}</td>
                    <td className="px-5 py-4">{member.role || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {panelMode && (
        <>
          <button
            type="button"
            className="staff-drawer-backdrop"
            aria-label="Close staff panel"
            onClick={closePanel}
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-panel-title"
            className="staff-drawer"
          >
            <StaffForm
              key={panelMode}
              mode={panelMode}
              staffMember={null}
              onSaved={handleSaved}
              onCancel={closePanel}
            />
          </section>
        </>
      )}
      {isExportOpen && (
        <StaffExportModal
          search={search}
          role={roleFilter}
          initialFormat={exportFormat}
          onClose={() => setIsExportOpen(false)}
        />
      )}
      {isImportOpen && (
        <StaffImportModal
          format={importFormat}
          onClose={() => setIsImportOpen(false)}
          onImported={() => {
            setIsLoading(true);
            setReloadVersion((version) => version + 1);
          }}
        />
      )}
    </main>
  );
}

export function StaffDetailsPage() {
  const { id } = useParams();
  const [detailResult, setDetailResult] = useState({
    id: null,
    staffMember: null,
    error: '',
  });
  const [isEditOpen, setIsEditOpen] = useState(false);
  const isLoading = detailResult.id !== id;
  const staffMember = isLoading ? null : detailResult.staffMember;
  const error = isLoading ? '' : detailResult.error;

  useEffect(() => {
    let isCurrent = true;

    api.get('/api/staff')
      .then(({ data }) => {
        if (isCurrent) {
          const staffMember = data.staff.find((member) => String(member.id) === id) || null;
          setDetailResult({
            id,
            staffMember,
            error: staffMember ? '' : 'Staff member not found.',
          });
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setDetailResult({
            id,
            staffMember: null,
            error: requestError.response?.data?.message ||
              'Unable to load staff member. Please try again.',
          });
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [id]);

  const handleSaved = (updatedStaffMember) => {
    setDetailResult({ id, staffMember: updatedStaffMember, error: '' });
    setIsEditOpen(false);
  };

  return (
    <main className="flex min-h-screen flex-col bg-[#f1f4f9] px-5 py-8 sm:px-10 max-[640px]:pt-[76px]">
      <div className="mx-auto w-full max-w-6xl">
        <Link to="/staff" className="text-sm font-medium text-blue-700 hover:underline">
          &larr; Back to staff
        </Link>
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center py-8">
        {isLoading ? (
          <p role="status" className="text-[#64748b]">Loading staff details...</p>
        ) : error ? (
          <p role="alert" className="text-red-700">{error}</p>
        ) : staffMember ? (
          <StaffDetails
            staffMember={staffMember}
            onEdit={() => setIsEditOpen(true)}
          />
        ) : null}
      </div>

      {isEditOpen && staffMember && (
        <>
          <button
            type="button"
            className="staff-drawer-backdrop"
            aria-label="Close staff panel"
            onClick={() => setIsEditOpen(false)}
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-panel-title"
            className="staff-drawer"
          >
            <StaffForm
              key={`edit-${staffMember.id}`}
              mode="edit"
              staffMember={staffMember}
              onSaved={handleSaved}
              onCancel={() => setIsEditOpen(false)}
            />
          </section>
        </>
      )}
    </main>
  );
}
