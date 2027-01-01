import { useEffect, useRef, useState } from 'react';
import api from './api';
import { StockExportModal, StockImportModal } from './stockTransfer';
import ActionMenuButton from './ActionMenuButton';

const initialForm = {
  name: '',
  serial_number: '',
  quantity: '',
  category: '',
  unit_price: '',
  supplier: '',
  location: '',
  notes: '',
};

const optionalTextFields = ['category', 'supplier', 'location', 'notes'];
const searchFields = ['name', 'serial_number', 'supplier', 'location', 'category'];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function formatPrice(value) {
  if (value === null || value === undefined || value === '') return '—';
  const price = Number(value);
  return Number.isFinite(price) ? price.toFixed(2) : '—';
}

function StockItemFields({ item }) {
  return (
    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
      <div><dt className="text-[#718096]">Serial number</dt><dd className="mt-1 break-words font-medium text-[#243247]">{item.serial_number}</dd></div>
      <div><dt className="text-[#718096]">Quantity</dt><dd className="mt-1 font-medium text-[#243247]">{item.quantity}</dd></div>
      <div><dt className="text-[#718096]">Category</dt><dd className="mt-1 break-words text-[#243247]">{item.category || '—'}</dd></div>
      <div><dt className="text-[#718096]">Location</dt><dd className="mt-1 break-words text-[#243247]">{item.location || '—'}</dd></div>
      <div><dt className="text-[#718096]">Unit price</dt><dd className="mt-1 text-[#243247]">{formatPrice(item.unit_price)}</dd></div>
      <div><dt className="text-[#718096]">Supplier</dt><dd className="mt-1 break-words text-[#243247]">{item.supplier || '—'}</dd></div>
      <div className="col-span-2"><dt className="text-[#718096]">Date added</dt><dd className="mt-1 text-[#243247]">{formatDate(item.created_at)}</dd></div>
    </dl>
  );
}

function StockItemForm({ item, onClose, onSaved, onUnauthorized }) {
  const [form, setForm] = useState(() => item
    ? {
      name: item.name || '',
      serial_number: item.serial_number || '',
      quantity: String(item.quantity ?? ''),
      category: item.category || '',
    
      unit_price: item.unit_price === null || item.unit_price === undefined
        ? ''
        : String(item.unit_price),
      supplier: item.supplier || '',
      location: item.location || '',
      notes: item.notes || '',
    }
    : { ...initialForm });
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [duplicateSerial, setDuplicateSerial] = useState(false);
  const serialNumberRef = useRef(null);
  const isEditing = Boolean(item);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    if (name === 'serial_number') {
      setDuplicateSerial(false);
      setError('');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setDuplicateSerial(false);

    const name = form.name.trim();
    const serialNumber = form.serial_number.trim();
    const quantity = Number(form.quantity);
    const unitPrice = form.unit_price.trim() === '' ? null : Number(form.unit_price);

    if (!name) {
      setError('Item name is required.');
      return;
    }
    if (!serialNumber) {
      setError('Serial number is required.');
      serialNumberRef.current?.focus();
      return;
    }
    if (form.quantity.trim() === '' || !Number.isInteger(quantity) || quantity < 0) {
      setError('Quantity must be a non-negative integer.');
      return;
    }
    if (unitPrice !== null && (!Number.isFinite(unitPrice) || unitPrice < 0)) {
      setError('Unit price must be a non-negative number.');
      return;
    }

    const itemDetails = {
      name,
      serial_number: serialNumber,
      quantity,
      unit_price: unitPrice,
    };
    optionalTextFields.forEach((field) => {
      itemDetails[field] = form[field].trim() || null;
    });

    setIsSubmitting(true);
    try {
      const { data } = isEditing
        ? await api.put(`/api/stock/${encodeURIComponent(item.id)}`, itemDetails)
        : await api.post('/api/stock', itemDetails);
      onSaved(data.item, isEditing);
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        onUnauthorized();
        return;
      }
      if (requestError.response?.status === 409) {
        setDuplicateSerial(true);
        setError(
          requestError.response?.data?.message ||
          'An item with this serial number already exists.'
        );
        serialNumberRef.current?.focus();
        return;
      }
      setError(
        requestError.response?.data?.message ||
        `Unable to ${isEditing ? 'update' : 'add'} this stock item.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClassName = 'mt-1.5 w-full rounded-md border border-[#cbd5e1] px-3 py-2.5 text-[#243247] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-stock-item-title"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 id="add-stock-item-title" className="text-2xl font-bold text-[#243247]">
            {isEditing ? 'Edit stock item' : 'Add stock item'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close stock item form"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border-0 bg-[#eff4ff] text-xl text-[#285fe8] disabled:opacity-50"
          >
            ×
          </button>
        </div>

        {error && (
          <p role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        )}
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="font-medium text-[#4b5b73]">
              Item name <span className="text-red-600">*</span>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                required
                disabled={isSubmitting}
                className={inputClassName}
              />
            </label>
            <label className="font-medium text-[#4b5b73]">
              Serial number <span className="text-red-600">*</span>
              <input
                ref={serialNumberRef}
                name="serial_number"
                value={form.serial_number}
                onChange={handleChange}
                required
                disabled={isSubmitting}
                aria-invalid={duplicateSerial}
                aria-describedby={duplicateSerial ? 'stock-serial-error' : undefined}
                className={`${inputClassName} ${duplicateSerial ? 'border-red-500 focus:border-red-500 focus:ring-red-100' : ''}`}
              />
              {duplicateSerial && <span id="stock-serial-error" className="mt-1 block text-sm text-red-700">This serial number is already in use.</span>}
            </label>
            <label className="font-medium text-[#4b5b73]">
              Quantity <span className="text-red-600">*</span>
              <input
                name="quantity"
                type="number"
                min="0"
                step="1"
                value={form.quantity}
                onChange={handleChange}
                required
                disabled={isSubmitting}
                className={inputClassName}
              />
            </label>
            <label className="font-medium text-[#4b5b73]">
              Category
              <input name="category" value={form.category} onChange={handleChange} disabled={isSubmitting} className={inputClassName} />
            </label>
            <label className="font-medium text-[#4b5b73]">
              Unit price
              <input
                name="unit_price"
                type="number"
                min="0"
                step="any"
                value={form.unit_price}
                onChange={handleChange}
                disabled={isSubmitting}
                className={inputClassName}
              />
            </label>
            <label className="font-medium text-[#4b5b73]">
              Supplier
              <input name="supplier" value={form.supplier} onChange={handleChange} disabled={isSubmitting} className={inputClassName} />
            </label>
            <label className="font-medium text-[#4b5b73]">
              Location
              <input name="location" value={form.location} onChange={handleChange} disabled={isSubmitting} className={inputClassName} />
            </label>
            <label className="font-medium text-[#4b5b73] sm:col-span-2">
              Notes
              <textarea
                name="notes"
                value={form.notes}
                onChange={handleChange}
                disabled={isSubmitting}
                rows="3"
                className={inputClassName}
              />
            </label>
          </div>
          <div className="mt-7 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-md border border-[#cbd5e1] px-4 py-2.5 font-semibold text-[#4b5b73] hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-md bg-blue-900 px-5 py-2.5 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (isEditing ? 'Saving...' : 'Adding...') : (isEditing ? 'Save changes' : 'Add item')}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function StockItemDetails({ item, onClose, onEdit }) {
  const fields = [
    ['Serial number', item.serial_number],
    ['Quantity', item.quantity],
    ['Category', item.category],
    ['Location', item.location],
    ['Unit price', formatPrice(item.unit_price)],
    ['Supplier', item.supplier],
    ['Date added', formatDate(item.created_at)],
    ['Notes', item.notes],
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-item-details-title"
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="mb-1 text-sm font-medium uppercase tracking-wide text-[#718096]">Stock item</p>
            <h2 id="stock-item-details-title" className="break-words text-2xl font-bold text-[#243247]">{item.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item details"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border-0 bg-[#eff4ff] text-xl text-[#285fe8]"
          >
            ×
          </button>
        </div>
        <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
          {fields.map(([label, value]) => (
            <div key={label} className={label === 'Notes' ? 'sm:col-span-2' : ''}>
              <dt className="text-sm text-[#718096]">{label}</dt>
              <dd className="mt-1 break-words whitespace-pre-wrap font-medium text-[#243247]">
                {value === null || value === undefined || value === '' ? '—' : value}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-8 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#cbd5e1] px-4 py-2.5 font-semibold text-[#4b5b73] hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="rounded-md bg-blue-900 px-5 py-2.5 font-semibold text-white hover:bg-blue-800"
          >
            Edit item
          </button>
        </div>
      </section>
    </div>
  );
}

function LoadingState() {
  return (
    <div role="status" aria-label="Loading stock items" className="grid gap-3">
      <div className="h-14 animate-pulse rounded-xl bg-slate-200" />
      <div className="h-24 animate-pulse rounded-xl bg-slate-200" />
      <div className="h-24 animate-pulse rounded-xl bg-slate-200" />
    </div>
  );
}

export default function StockPage({ onUnauthorized }) {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [success, setSuccess] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [detailsItem, setDetailsItem] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState('csv');
  const [importFormat, setImportFormat] = useState('csv');
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    let isCurrentRequest = true;
    const timeout = setTimeout(async () => {
      setIsLoading(true);
      setListError('');
      try {
        const { data } = await api.get('/api/stock', {
          params: {
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(category.trim() ? { category: category.trim() } : {}),
          },
        });
        if (isCurrentRequest) setItems(data.items);
      } catch (requestError) {
        if (!isCurrentRequest) return;
        if (requestError.response?.status === 401) {
          onUnauthorized();
        } else {
          setListError(requestError.response?.data?.message || 'Unable to load stock items.');
        }
      } finally {
        if (isCurrentRequest) setIsLoading(false);
      }
    }, search || category ? 250 : 0);

    return () => {
      isCurrentRequest = false;
      clearTimeout(timeout);
    };
  }, [search, category, onUnauthorized, refreshVersion]);

  const openForm = () => {
    setSuccess('');
    setDetailsItem(null);
    setSelectedItem(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setSelectedItem(null);
  };

  const handleSaved = (item, wasEditing) => {
    const query = search.trim().toLocaleLowerCase();
    const categoryQuery = category.trim().toLocaleLowerCase();
    setItems((currentItems) => {
      const matchesSearch = !query || searchFields.some((field) => (
        String(item[field] || '').toLocaleLowerCase().includes(query)
      ));
      const matchesCategory = !categoryQuery
        || String(item.category || '').toLocaleLowerCase().includes(categoryQuery);
      if (wasEditing) {
        return matchesSearch && matchesCategory
          ? currentItems.map((current) => current.id === item.id ? item : current)
          : currentItems.filter((current) => current.id !== item.id);
      }
      if (!matchesSearch || !matchesCategory) return currentItems;
      return [item, ...currentItems.filter((current) => current.id !== item.id)];
    });
    setIsFormOpen(false);
    setDetailsItem(null);
    setSelectedItem(null);
    setSuccess(wasEditing ? 'Stock item updated successfully.' : 'Stock item added successfully.');
  };

  const hasActiveFilters = Boolean(search.trim() || category.trim());

  return (
    <main className="min-h-screen bg-[#f1f4f9] px-5 py-8 sm:px-10 max-[640px]:pt-[76px]">
      <div className="mx-auto w-full max-w-7xl">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-[#243247]">Stock</h1>
            <p className="mt-1 text-[#718096]">Manage and track your inventory.</p>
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
              onClick={openForm}
              className="rounded-md bg-blue-900 px-5 py-3 font-semibold text-white hover:bg-blue-800"
            >
              Add item
            </button>
          </div>
        </div>

        {success && (
          <p role="status" className="mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-green-800">
            {success}
          </p>
        )}
        {listError && (
          <p role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
            {listError}
          </p>
        )}

        <section className="mb-5 rounded-xl border border-[#e3e8f0] bg-white p-4 shadow-sm">
          <label htmlFor="stock-search" className="sr-only">Search stock</label>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_16rem]">
            <input
              id="stock-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, serial number, supplier, or location"
              className="w-full rounded-md border border-[#cbd5e1] px-4 py-3 text-[#243247] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            <label htmlFor="stock-category-filter" className="sr-only">Filter by category</label>
            <input
              id="stock-category-filter"
              type="search"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              placeholder="Filter by category"
              className="w-full rounded-md border border-[#cbd5e1] px-4 py-3 text-[#243247] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </section>

        {isLoading ? (
          <LoadingState />
        ) : items.length === 0 && !listError ? (
          <section className="rounded-2xl border border-dashed border-[#cbd5e1] bg-white px-6 py-14 text-center shadow-sm">
            <h2 className="text-xl font-semibold text-[#243247]">
              {hasActiveFilters ? 'No items match your filters' : 'No items in stock yet'}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-[#718096]">
              {hasActiveFilters
                ? 'Try changing your search or category filter.'
                : 'Add your first item to start tracking inventory.'}
            </p>
            {!hasActiveFilters && (
              <button
                type="button"
                onClick={openForm}
                className="mt-5 rounded-md bg-blue-900 px-5 py-3 font-semibold text-white hover:bg-blue-800"
              >
                Add item
              </button>
            )}
          </section>
        ) : items.length > 0 && (
          <>
            <div className="hidden overflow-x-auto rounded-xl border border-[#e3e8f0] bg-white shadow-sm md:block">
              <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-[#4b5b73]">
                  <tr>
                    {['Name', 'Serial number', 'Quantity', 'Category', 'Location', 'Unit price', 'Supplier', 'Date added'].map((heading) => (
                      <th key={heading} scope="col" className="px-4 py-3 font-semibold">{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="border-t border-[#e3e8f0] text-[#243247]">
                      <td className="px-4 py-3 font-medium">
                        <button
                          type="button"
                          onClick={() => setDetailsItem(item)}
                          className="text-left text-blue-900 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                        >
                          {item.name}
                        </button>
                      </td>
                      <td className="px-4 py-3">{item.serial_number}</td>
                      <td className="px-4 py-3">{item.quantity}</td>
                      <td className="px-4 py-3">{item.category || '—'}</td>
                      <td className="px-4 py-3">{item.location || '—'}</td>
                      <td className="px-4 py-3">{formatPrice(item.unit_price)}</td>
                      <td className="px-4 py-3">{item.supplier || '—'}</td>
                      <td className="px-4 py-3">{formatDate(item.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid gap-4 md:hidden">
              {items.map((item) => (
                <article key={item.id} className="rounded-xl border border-[#e3e8f0] bg-white p-5 shadow-sm">
                  <h2 className="break-words text-lg font-semibold text-[#243247]">
                    <button
                      type="button"
                      onClick={() => setDetailsItem(item)}
                      className="text-left underline-offset-2 hover:text-blue-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                    >
                      {item.name}
                    </button>
                  </h2>
                  <StockItemFields item={item} />
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      {isFormOpen && (
        <StockItemForm
          key={selectedItem ? `edit-${selectedItem.id}` : 'new-item'}
          item={selectedItem}
          onClose={closeForm}
          onSaved={handleSaved}
          onUnauthorized={onUnauthorized}
        />
      )}
      {detailsItem && (
        <StockItemDetails
          item={detailsItem}
          onClose={() => setDetailsItem(null)}
          onEdit={(item) => {
            setDetailsItem(null);
            setSelectedItem(item);
            setIsFormOpen(true);
          }}
        />
      )}
      {isExportOpen && (
        <StockExportModal
          search={search}
          category={category}
          initialFormat={exportFormat}
          onClose={() => setIsExportOpen(false)}
          onUnauthorized={onUnauthorized}
        />
      )}
      {isImportOpen && (
        <StockImportModal
          format={importFormat}
          onClose={() => setIsImportOpen(false)}
          onImported={() => {
            setRefreshVersion((version) => version + 1);
            setSuccess('Stock import completed.');
          }}
          onUnauthorized={onUnauthorized}
        />
      )}
    </main>
  );
}