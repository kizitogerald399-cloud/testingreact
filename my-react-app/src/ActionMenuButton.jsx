import { useEffect, useId, useRef, useState } from 'react';

export default function ActionMenuButton({
  label,
  onSelect,
  options = [
    { value: 'csv', label: 'CSV' },
    { value: 'xlsx', label: 'Excel (.xlsx)' },
  ],
  defaultFormat = 'csv',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const menuButtonRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const selectFormat = (format) => {
    setIsOpen(false);
    onSelect(format);
  };

  return (
    <div ref={containerRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={() => selectFormat(defaultFormat)}
        className="rounded-l-md bg-blue-900 px-4 py-3 font-semibold text-white hover:bg-blue-800"
      >
        {label}
      </button>
      <button
        ref={menuButtonRef}
        type="button"
        aria-label={`${label} format options`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
        onClick={() => setIsOpen((open) => !open)}
        className="grid w-10 place-items-center rounded-r-md border-l border-blue-700 bg-blue-900 text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      >
        <svg aria-hidden="true" className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.09 1.032l-4.25 4.51a.75.75 0 0 1-1.09 0l-4.25-4.51a.75.75 0 0 1 .02-1.06Z" clipRule="evenodd" />
        </svg>
      </button>
      {isOpen && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 top-full z-[70] mt-1 min-w-44 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 text-left shadow-xl"
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="menuitem"
              onClick={() => selectFormat(option.value)}
              className="block w-full px-4 py-2.5 text-left text-sm font-medium text-[#243247] hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
