import { useState, type FormEvent } from 'react';
import { emptyFilters, validateFilters, type SearchFilters } from '../lib/events';
import { categoryLabel } from '../lib/format';
import { EVENT_CATEGORIES } from '../lib/types';
import { Button, SelectField, TextField } from './ui';

interface SearchPanelProps {
  onSearch: (filters: SearchFilters) => void;
}

/** Search and filter form. Filters apply on submit, not on every keystroke. */
export function SearchPanel({ onSearch }: SearchPanelProps) {
  const [draft, setDraft] = useState<SearchFilters>(emptyFilters);
  const [errors, setErrors] = useState<ReturnType<typeof validateFilters>>({});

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
    if (Object.keys(found).length === 0) onSearch(draft);
  };

  const clear = () => {
    setDraft(emptyFilters);
    setErrors({});
    onSearch(emptyFilters);
  };

  return (
    <form
      role="search"
      aria-label="Event filters"
      noValidate
      onSubmit={submit}
      className="grid gap-4 rounded-3xl border border-line bg-surface p-5 sm:grid-cols-2 lg:grid-cols-6"
    >
      <TextField
        label="Search"
        type="search"
        placeholder="Artist, show or keyword"
        className="sm:col-span-2 lg:col-span-3"
        {...bind('name')}
      />
      <TextField
        label="Venue"
        placeholder="Any venue"
        className="lg:col-span-2"
        {...bind('venue')}
      />
      <SelectField label="Category" {...bind('category')}>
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
      <div className="flex items-end gap-2 sm:col-span-2">
        <Button type="submit" className="flex-1">
          Search
        </Button>
        <Button variant="secondary" onClick={clear}>
          Clear
        </Button>
      </div>
    </form>
  );
}
