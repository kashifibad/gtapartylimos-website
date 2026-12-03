import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { Required } from './QuoteSteps';
import { parseQuoteTime, quoteTimeSuggestions, quoteTimeValue, type TimePeriod, type TimeSuggestion } from './quote-time';

export default function QuoteTimeField({ name, label }: { name: string; label: string }) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const entry = useRef<HTMLInputElement>(null);
  const clock = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLUListElement>(null);
  const [text, setText] = useState('');
  const [period, setPeriod] = useState<TimePeriod | ''>('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [placement, setPlacement] = useState({ above: false, height: 250 });
  const [error, setError] = useState<{ field: 'time' | 'period'; message: string } | null>(null);
  const choices = quoteTimeSuggestions(query);
  const description = `${id}-hint${error ? ` ${id}-error` : ''}`;

  const positionMenu = useCallback(() => {
    const bounds = clock.current?.getBoundingClientRect();
    if (!bounds) return;
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0;
    const below = top + (viewport?.height ?? window.innerHeight) - bounds.bottom - 12;
    const above = bounds.top - top - 12;
    const flip = below < 210 && above > below;
    setPlacement({ above: flip, height: Math.max(88, Math.min(250, flip ? above : below)) });
  }, []);

  function showMenu(direction?: 1 | -1) {
    const all = quoteTimeSuggestions();
    const selected = all.findIndex(option => option.value === quoteTimeValue(text, period));
    setQuery('');
    setActiveIndex(selected >= 0 ? selected : direction === 1 ? 0 : direction === -1 ? all.length - 1 : -1);
    positionMenu();
    setOpen(true);
  }

  function resetError() {
    entry.current?.setCustomValidity('');
    setError(null);
  }

  function selectTime(option: TimeSuggestion) {
    setText(option.display);
    setPeriod(option.period);
    resetError();
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeys(event: KeyboardEvent<HTMLInputElement | HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      entry.current?.focus();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      if (!open) showMenu(direction);
      else setActiveIndex(index => index < 0
        ? direction > 0 ? 0 : choices.length - 1
        : (index + direction + choices.length) % choices.length);
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      if (choices[activeIndex]) selectTime(choices[activeIndex]);
      else setOpen(false);
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      setOpen(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', positionMenu);
    window.addEventListener('scroll', positionMenu);
    window.visualViewport?.addEventListener('resize', positionMenu);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', positionMenu);
      window.removeEventListener('scroll', positionMenu);
      window.visualViewport?.removeEventListener('resize', positionMenu);
    };
  }, [open, positionMenu]);

  useEffect(() => {
    if (open && activeIndex >= 0) menu.current?.children.item(activeIndex)?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  useEffect(() => {
    const form = entry.current?.form;
    const clear = () => {
      setText('');
      setPeriod('');
      setQuery('');
      setOpen(false);
      setActiveIndex(-1);
      entry.current?.setCustomValidity('');
      setError(null);
    };
    form?.addEventListener('reset', clear);
    return () => form?.removeEventListener('reset', clear);
  }, []);

  return <div className="quote-time-field" ref={root} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <label htmlFor={id}><span>{label} <span className="quote-optional">(type or choose)</span><Required /></span></label>
    <div className="quote-time-entry">
      <div className="quote-time-clock" ref={clock}>
        <input ref={entry} id={id} name={`${name}_entry`} type="text" value={text} maxLength={5} inputMode="numeric"
          autoComplete="off" placeholder="9:30" required role="combobox" aria-autocomplete="list" aria-expanded={open}
          aria-controls={open ? `${id}-list` : undefined} aria-activedescendant={open && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
          aria-describedby={description} aria-invalid={error?.field === 'time' || undefined}
          onChange={event => {
            const value = event.target.value;
            setText(value);
            setQuery(value);
            setActiveIndex(-1);
            resetError();
            const show = Boolean(value.trim()) && quoteTimeSuggestions(value).length > 0;
            if (show) positionMenu();
            setOpen(show);
          }}
          onBlur={() => {
            const parsed = parseQuoteTime(text);
            if (parsed) setText(parsed.display);
          }}
          onInvalid={event => {
            if (!parseQuoteTime(event.currentTarget.value)) {
              setError({ field: 'time', message: event.currentTarget.validationMessage });
            }
          }}
          onKeyDown={handleKeys} />
        <button type="button" className="quote-time-toggle" aria-label={`Choose ${label.toLowerCase()} from list`}
          aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}-list` : undefined}
          onClick={() => open ? setOpen(false) : showMenu()} onKeyDown={handleKeys}>
          <ChevronDown size={18} aria-hidden="true" />
        </button>
        {open && <ul ref={menu} id={`${id}-list`} className={`quote-time-menu${placement.above ? ' is-above' : ''}`}
          style={{ maxHeight: placement.height }} role="listbox" aria-label={`${label} suggestions`}>
          {choices.map((option, index) => <li key={option.value} id={`${id}-option-${index}`} role="option" aria-selected={index === activeIndex}
            onPointerDown={event => event.preventDefault()} onMouseEnter={() => setActiveIndex(index)} onClick={() => selectTime(option)}>
            {option.label}
          </li>)}
        </ul>}
      </div>
      <fieldset className="quote-time-period">
        <legend className="sr-only">{label}: AM or PM</legend>
        {(['AM', 'PM'] as const).map(option => <label key={option}>
          <input type="radio" className="sr-only" name={`${name}_period`} value={option} checked={period === option}
            aria-label={`${label} ${option}`} required aria-describedby={error?.field === 'period' ? `${id}-error` : undefined}
            onChange={() => { setPeriod(option); setOpen(false); resetError(); }}
            onInvalid={() => setError({ field: 'period', message: 'Choose AM or PM.' })} />
          <span>{option}</span>
        </label>)}
      </fieldset>
    </div>
    <input type="hidden" name={name} value={quoteTimeValue(text, period)} />
    <span className="sr-only" id={`${id}-hint`}>Toronto time. Type an exact time, such as 9:07, and choose AM or PM, or select a time from the list.</span>
    {error && <p className="quote-time-error" id={`${id}-error`} role="alert">{error.message}</p>}
  </div>;
}
