import { useState } from 'react';
import api from './api';

const staffColumns = [
  { key: 'full_name', label: 'Full name', required: true },
  { key: 'email', label: 'Email', required: true },
  { key: 'phone_number', label: 'Phone number', required: true },
  { key: 'role', label: 'Role', required: true },
  { key: 'address', label: 'Address' },
  { key: 'gender', label: 'Gender' },
  { key: 'date_of_birth', label: 'Date of birth', required: true },
  { key: 'created_at', label: 'Created at', exportOnly: true },
  { key: 'id', label: 'ID', exportOnly: true },
];

const defaultExportColumns = [
  'full_name',
  'email',
  'phone_number',
  'role',
  'date_of_birth',
];

const importableColumns = staffColumns.filter((column) => !column.exportOnly);

function getDownloadFilename(disposition, extension) {
  const encodedName = disposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (encodedName) {
    try {
      return decodeURIComponent(encodedName);
    } catch {
      return `staff-export.${extension}`;
    }
  }
  return disposition?.match(/filename="?([^";]+)"?/i)?.[1]
    || `staff-export.${extension}`;
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold text-[#243247]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title.toLowerCase()}`}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border-0 bg-[#eff4ff] text-xl text-[#285fe8]"
          >
            ×
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export function StaffExportModal({ search, role, initialFormat = 'csv', onClose }) {
  const [format, setFormat] = useState(initialFormat);
  const [selectedColumns, setSelectedColumns] = useState(defaultExportColumns);
  const [error, setError] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const exportableColumns = staffColumns.filter((column) => !column.importOnly);

  const toggleColumn = (key) => {
    setSelectedColumns((current) => current.includes(key)
      ? current.filter((column) => column !== key)
      : [...current, key]);
  };

  const downloadExport = async () => {
    setError('');
    if (selectedColumns.length === 0) {
      setError('Select at least one column to export.');
      return;
    }
    setIsDownloading(true);
    try {
      const { data, headers } = await api.get('/api/staff/export', {
        params: {
          format,
          columns: selectedColumns.join(','),
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(role.trim() ? { role: role.trim() } : {}),
        },
        responseType: 'blob',
      });
      const filename = getDownloadFilename(headers['content-disposition'], format);
      const url = URL.createObjectURL(data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      onClose();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message
        || 'Unable to download the staff export. Please try again.'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Modal title="Export staff" onClose={onClose}>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      <fieldset>
        <legend className="mb-2 font-semibold text-[#4b5b73]">File format</legend>
        <div className="flex gap-4">
          {[
            ['csv', 'CSV'],
            ['xlsx', 'Excel (.xlsx)'],
          ].map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm text-[#243247]">
              <input
                type="radio"
                name="staff-export-format"
                value={value}
                checked={format === value}
                onChange={() => setFormat(value)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold text-[#4b5b73]">Columns</h3>
          <div className="flex gap-3 text-sm">
            <button type="button" className="text-blue-800 underline" onClick={() => setSelectedColumns(exportableColumns.map(({ key }) => key))}>Select all</button>
            <button type="button" className="text-blue-800 underline" onClick={() => setSelectedColumns([])}>Clear</button>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {exportableColumns.map((column) => (
            <label key={column.key} className="flex items-center gap-2 text-sm text-[#243247]">
              <input
                type="checkbox"
                checked={selectedColumns.includes(column.key)}
                onChange={() => toggleColumn(column.key)}
              />
              {column.label}
            </label>
          ))}
        </div>
      </div>
      <p className="mt-5 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-900">
        Active search and role filters are applied to this export.
      </p>
      <div className="mt-7 flex justify-end gap-3">
        <button type="button" onClick={onClose} className="rounded-md border border-[#cbd5e1] px-4 py-2.5 font-semibold text-[#4b5b73]">Cancel</button>
        <button
          type="button"
          onClick={downloadExport}
          disabled={isDownloading || selectedColumns.length === 0}
          className="rounded-md bg-blue-900 px-5 py-2.5 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {isDownloading ? 'Preparing...' : 'Download'}
        </button>
      </div>
    </Modal>
  );
}

export function StaffImportModal({ format, onClose, onImported }) {
  const [step, setStep] = useState(1);
  const [file, setFile] = useState(null);
  const [fileWarning, setFileWarning] = useState('');
  const [preview, setPreview] = useState(null);
  const [mapping, setMapping] = useState({});
  const [duplicateMode, setDuplicateMode] = useState('skip');
  const [sendInvites, setSendInvites] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [isWorking, setIsWorking] = useState(false);

  const previewFile = async () => {
    if (!file) {
      setError(`Choose a .${format} file first.`);
      return;
    }
    setError('');
    setIsWorking(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const { data } = await api.post('/api/staff/import/preview', formData);
      setPreview(data);
      setMapping(data.suggestedMapping || {});
      setStep(2);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to preview this spreadsheet.');
    } finally {
      setIsWorking(false);
    }
  };

  const requiredFieldsMapped = importableColumns
    .filter((column) => column.required)
    .every((column) => Boolean(mapping[column.key]));

  const importFile = async () => {
    setError('');
    setIsWorking(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('mapping', JSON.stringify(mapping));
    formData.append('duplicateMode', duplicateMode);
    formData.append('sendInvites', String(sendInvites));
    try {
      const { data } = await api.post('/api/staff/import', formData);
      setResult(data);
      setStep(3);
      onImported();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to import this spreadsheet.');
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <Modal
      title={step === 1 ? 'Import staff' : step === 2 ? 'Map staff columns' : 'Import results'}
      onClose={onClose}
    >
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {step === 1 && (
        <div>
          <p className="mb-4 text-sm text-[#64748b]">
            Select a {format === 'csv' ? 'CSV' : 'Excel .xlsx'} spreadsheet. Files up to 5 MB are supported.
          </p>
          <label className="block font-medium text-[#4b5b73]">
            Spreadsheet file
            <input
              type="file"
              accept={format === 'csv'
                ? '.csv,text/csv'
                : '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}
              onChange={(event) => {
                const selectedFile = event.target.files?.[0] || null;
                const expectedExtension = format === 'csv' ? '.csv' : '.xlsx';
                if (selectedFile && !selectedFile.name.toLowerCase().endsWith(expectedExtension)) {
                  setFile(null);
                  setFileWarning(format === 'csv'
                    ? 'This import expects a CSV file. Choose a .csv file instead.'
                    : 'This import expects an Excel .xlsx file. Choose a .xlsx file instead.');
                  setError('');
                  event.target.value = '';
                  return;
                }
                setFile(selectedFile);
                setFileWarning('');
                setError('');
              }}
              className="mt-2 block w-full rounded-md border border-[#cbd5e1] p-3 text-sm"
            />
          </label>
          {fileWarning && <p role="alert" className="mt-2 text-sm text-red-700">{fileWarning}</p>}
          {file && <p className="mt-2 text-sm text-[#64748b]">{file.name}</p>}
          <div className="mt-7 flex justify-end">
            <button
              type="button"
              onClick={previewFile}
              disabled={!file || isWorking}
              className="rounded-md bg-blue-900 px-5 py-2.5 font-semibold text-white disabled:opacity-50"
            >
              {isWorking ? 'Reading file...' : 'Preview & map'}
            </button>
          </div>
        </div>
      )}
      {step === 2 && preview && (
        <div>
          <p className="mb-4 text-sm text-[#64748b]">
            {preview.totalRows} non-blank data row{preview.totalRows === 1 ? '' : 's'} found in {file?.name}.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {importableColumns.map((column) => (
              <label key={column.key} className="text-sm font-medium text-[#4b5b73]">
                {column.label}{column.required && <span className="ml-1 text-red-600">*</span>}
                <select
                  value={mapping[column.key] || ''}
                  onChange={(event) => setMapping((current) => ({
                    ...current,
                    [column.key]: event.target.value,
                  }))}
                  className="mt-1.5 w-full rounded-md border border-[#cbd5e1] bg-white px-3 py-2.5 text-[#243247]"
                >
                  <option value="">Skip / do not import</option>
                  {preview.headers.map((header, index) => (
                    <option key={`${header}-${index}`} value={header}>{header || `Column ${index + 1}`}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <fieldset className="mt-5">
            <legend className="mb-2 text-sm font-semibold text-[#4b5b73]">Duplicate emails</legend>
            <div className="flex flex-wrap gap-5">
              {[
                ['skip', 'Skip existing duplicates'],
                ['error', 'Report duplicates as errors'],
              ].map(([value, label]) => (
                <label key={value} className="flex items-center gap-2 text-sm text-[#243247]">
                  <input
                    type="radio"
                    name="staff-duplicate-mode"
                    value={value}
                    checked={duplicateMode === value}
                    onChange={() => setDuplicateMode(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="mt-5 flex items-start gap-2 text-sm text-[#243247]">
            <input
              type="checkbox"
              checked={sendInvites}
              onChange={(event) => setSendInvites(event.target.checked)}
              className="mt-0.5"
            />
            <span>Send registration invites to successfully imported staff (optional).</span>
          </label>
          <p className="mt-2 rounded-lg bg-amber-50 px-4 py-3 text-xs text-amber-900">
            Email delivery may be restricted by Resend sandbox/test-recipient limits. Delivery failures are reported separately and do not roll back staff imports.
          </p>
          <div className="mt-6">
            <h3 className="mb-2 font-semibold text-[#4b5b73]">Sample rows</h3>
            {preview.sampleRows.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-4 text-sm text-[#64748b]">No non-blank data rows found.</p>
            ) : (
              <div className="max-h-56 overflow-auto rounded-lg border border-[#e3e8f0]">
                <table className="min-w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50">
                    <tr>{preview.headers.map((header, index) => <th key={`${header}-${index}`} className="whitespace-nowrap px-3 py-2 font-semibold">{header || `Column ${index + 1}`}</th>)}</tr>
                  </thead>
                  <tbody>
                    {preview.sampleRows.map((row, rowIndex) => (
                      <tr key={rowIndex} className="border-t border-[#e3e8f0]">
                        {preview.headers.map((header, columnIndex) => (
                          <td key={`${header}-${columnIndex}`} className="max-w-56 truncate px-3 py-2">{String(row[columnIndex] ?? '')}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="mt-7 flex flex-wrap justify-between gap-3">
            <button type="button" onClick={() => setStep(1)} className="rounded-md border border-[#cbd5e1] px-4 py-2.5 font-semibold text-[#4b5b73]">Choose another file</button>
            <button
              type="button"
              onClick={importFile}
              disabled={!requiredFieldsMapped || isWorking}
              className="rounded-md bg-blue-900 px-5 py-2.5 font-semibold text-white disabled:opacity-50"
            >
              {isWorking ? 'Importing...' : 'Import staff'}
            </button>
          </div>
        </div>
      )}
      {step === 3 && result && (
        <div>
          <p role="status" className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-900">
            Imported {result.inserted} of {result.totalRows} rows; {result.skipped} skipped.
          </p>
          <p className="mt-3 text-sm text-[#243247]">
            Registration invites sent: {result.invitesSent}.
          </p>
          {result.errors.length > 0 && (
            <div className="mt-5">
              <h3 className="mb-2 font-semibold text-[#4b5b73]">Row errors ({result.errors.length})</h3>
              <ul className="max-h-64 space-y-2 overflow-auto rounded-lg border border-red-100 bg-red-50 p-4 text-sm text-red-800">
                {result.errors.map((rowError, index) => (
                  <li key={`${rowError.row}-${index}`}>
                    Row {rowError.row}{rowError.email ? ` (${rowError.email})` : ''}: {rowError.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {result.inviteErrors.length > 0 && (
            <div className="mt-5">
              <h3 className="mb-2 font-semibold text-[#4b5b73]">Invite delivery errors ({result.inviteErrors.length})</h3>
              <ul className="max-h-64 space-y-2 overflow-auto rounded-lg border border-amber-100 bg-amber-50 p-4 text-sm text-amber-900">
                {result.inviteErrors.map((inviteError, index) => (
                  <li key={`${inviteError.row}-${index}`}>
                    Row {inviteError.row} ({inviteError.email}): {inviteError.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-7 flex justify-end">
            <button type="button" onClick={onClose} className="rounded-md bg-blue-900 px-5 py-2.5 font-semibold text-white">Done</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
