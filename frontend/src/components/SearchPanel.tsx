import { useId, useState, type FormEvent } from 'react';
import { emptyFilters, validateFilters, type SearchFilters } from '../lib/events';
import { categoryLabel } from '../lib/format';
import { EVENT_CATEGORIES } from '../lib/types';
import { Button, SelectField, TextField } from './ui';

/** Filters that live behind the Filters button on phones. */
const ADVANCED_KEYS = ['venue', 'category', 'from', 'to', 'minPrice', 'maxPrice'] as const;

interface SearchPanelProps {
  onSearch: (filters: SearchFilters) => void;
}

/** Search and filter form. Filters apply on submit, not on every keystroke. */
export function SearchPanel({ onSearch }: SearchPanelProps) {
  const [draft, setDraft] = useState<SearchFilters>(emptyFilters);
  const [errors, setErrors] = useState<ReturnType<typeof validateFilters>>({});
  // What the results currently reflect, for the "n active" count.
  const [applied, setApplied] = useState<SearchFilters>(emptyFilters);
  const [open, setOpen] = useState(false);

  const bind = (key: keyof SearchFilters) => ({
    value: draft[key],
    error: errors[key],
    onChange: (event: { target: { value: string } }) => {
      const value = event.target.value;
      setDraft((previous) => ({ ...previous, [key]: value }));
      setErrors((previous) => ({ ...previous, [key]: undefined }));
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = validateFilters(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setOpen(true); // make sure a phone user can see the field with the error
      return;
    }
    setApplied(draft);
    onSearch(draft);
  };

  const clear = () => {
    setDraft(emptyFilters);
    setErrors({});
    setApplied(emptyFilters);
    onSearch(emptyFilters);
  };

  const advancedId = useId();
  const active = ADVANCED_KEYS.filter((key) => applied[key].trim() !== '').length;

  return (
    <form
      role="search"
      aria-label="Event filters"
      noValidate
      onSubmit={submit}
      className="grid grid-cols-2 gap-4 rounded-3xl border border-line bg-surface p-4 sm:p-5 md:grid-cols-4 lg:grid-cols-6"
    >
      <TextField
        label="Search"
        type="search"
        placeholder="Artist, show or keyword"
        className="col-span-2 md:col-span-4 lg:col-span-3"
        {...bind('name')}
      />
      {/* Always laid out from sm up; on phones it opens from the Filters button. */}
      <div id={advancedId} className={open ? 'contents' : 'hidden sm:contents'}>
        <TextField
          label="Venue"
          placeholder="Any venue"
          className="col-span-2 lg:col-span-2"
          {...bind('venue')}
        />
        <SelectField label="Category" className="col-span-2 lg:col-span-1" {...bind('category')}>
          <option value="">All</option>
          {EVENT_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {categoryLabel(category)}
            </option>
          ))}
        </SelectField>
        <TextField label="From" type="date" {...bind('from')} />
        <TextField label="To" type="date" {...bind('to')} />
        <TextField
          label="Min price"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          {...bind('minPrice')}
        />
        <TextField
          label="Max price"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          {...bind('maxPrice')}
        />
      </div>
      <div className="col-span-2 flex items-end gap-2 md:col-span-4 lg:col-span-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={advancedId}
          aria-label={active > 0 ? `Filters (${active} active)` : 'Filters'}
          onClick={() => setOpen((value) => !value)}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold transition hover:border-accent sm:hidden"
        >
          Filters
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className={`size-4 transition ${open ? 'rotate-180' : ''}`}
            fill="currentColor"
          >
            <path d="M5.2 7.2a.75.75 0 0 1 1.06 0L10 10.94l3.74-3.74a.75.75 0 1 1 1.06 1.06l-4.27 4.27a.75.75 0 0 1-1.06 0L5.2 8.26a.75.75 0 0 1 0-1.06z" />
          </svg>
          {active > 0 && (
            <>
              <span
                aria-hidden="true"
                className="grid size-5 place-items-center rounded-full bg-accent-gradient text-xs text-on-accent"
              >
                {active}
              </span>
            </>
          )}
        </button>
        <Button type="submit" className="h-11 flex-1">
          Search
        </Button>
        <Button variant="secondary" className="h-11" onClick={clear}>
          Clear
        </Button>
      </div>
    </form>
  );
}
