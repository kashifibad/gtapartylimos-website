import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { carSeatOptions, isMobileNumber } from './quote-rules';
import './quote-steps.css';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export function Required() {
  return <span className="quote-required" aria-hidden="true"> *</span>;
}

export function Optional() {
  return <span className="quote-optional"> (optional)</span>;
}

export function QuoteContact({ inputClass = '', selectClass = '', labelClass = '' }: {
  inputClass?: string; selectClass?: string; labelClass?: string;
}) {
  return <div className="quote-contact-grid">
    <label className={labelClass}><span>Full name<Required /></span>
      <input className={inputClass} name="name" autoComplete="name" required maxLength={120} placeholder="Your name" />
    </label>
    <label className={labelClass}><span>Email address<Required /></span>
      <input className={inputClass} name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" />
    </label>
    <label className={labelClass}><span>Mobile number<Required /></span>
      <input className={inputClass} name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={30}
        placeholder="e.g. 416-555-0100" onInput={event => event.currentTarget.setCustomValidity('')} />
    </label>
    <label className={labelClass}><span>Car seat required<Optional /></span>
      <select className={selectClass} name="car_seat" defaultValue="">
        <option value="">Not required</option>
        {carSeatOptions.map(option => <option key={option}>{option}</option>)}
      </select>
    </label>
  </div>;
}

export default function QuoteSteps({ className, trip, contact, intro, status, buttonClass, onReset, onStart, onSubmit, validateTrip }: {
  className: string; trip: ReactNode; contact: ReactNode; intro?: ReactNode; status?: ReactNode; buttonClass: string;
  onReset: () => void; onStart?: () => void; onSubmit: (values: FormData) => Promise<boolean>;
  validateTrip: (form: HTMLFormElement) => void;
}) {
  const [step, setStep] = useState(0);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const attemptedFocus = useRef<Field | HTMLHeadingElement | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const panels = useRef<(HTMLElement | null)[]>([]);
  const headings = useRef<(HTMLHeadingElement | null)[]>([]);
  const id = useId();

  useEffect(() => {
    const target = attemptedFocus.current;
    attemptedFocus.current = null;
    if (!target) return;
    target.focus();
    if ('reportValidity' in target) target.reportValidity();
  }, [step]);

  function handleStep(index: number, invalid?: Field) {
    if (index === step && invalid) {
      invalid.focus();
      invalid.reportValidity();
    } else if (index !== step) {
      attemptedFocus.current = invalid ?? headings.current[index];
      setStep(index);
    }
  }

  function invalidIn(index: number) {
    return Array.from(panels.current[index]?.querySelectorAll<Field>('input, select, textarea') ?? [])
      .find(field => field.willValidate && !field.validity.valid);
  }

  function forward() {
    const form = formRef.current;
    if (!form || sendingRef.current) return;
    validateTrip(form);
    const invalid = invalidIn(0);
    if (invalid) handleStep(0, invalid);
    else handleStep(1);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendingRef.current) return;
    if (step === 0) { forward(); return; }
    const form = event.currentTarget;
    validateTrip(form);
    const name = form.elements.namedItem('name') as HTMLInputElement;
    const phone = form.elements.namedItem('phone') as HTMLInputElement;
    name.setCustomValidity(name.value && !name.value.trim() ? 'Enter your full name.' : '');
    phone.setCustomValidity(phone.value && !isMobileNumber(phone.value) ? 'Enter a valid mobile number, including the area code.' : '');
    for (const index of [0, 1]) {
      const invalid = invalidIn(index);
      if (invalid) { handleStep(index, invalid); return; }
    }
    const values = new FormData(form);
    if (values.get('botcheck')) return;
    sendingRef.current = true;
    setSending(true);
    try {
      if (await onSubmit(values)) {
        form.reset();
        onReset();
        attemptedFocus.current = headings.current[0];
        setStep(0);
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return <form ref={formRef} className={`${className} quote-stepped-form`} noValidate onSubmit={submit} onFocusCapture={onStart}>
    <input type="checkbox" name="botcheck" hidden tabIndex={-1} autoComplete="off" />
    {intro}
    <div className="quote-step-buttons" role="group" aria-label="Quote request steps">
      <button type="button" disabled={sending} aria-current={step === 0 ? 'step' : undefined} aria-controls={id + '-trip'} onClick={() => handleStep(0)}>1. Trip details</button>
      <button type="button" disabled={sending} aria-current={step === 1 ? 'step' : undefined} aria-controls={id + '-contact'} onClick={forward}>2. Your details</button>
    </div>
    <section hidden={step !== 0} id={id + '-trip'} aria-labelledby={id + '-trip-heading'} ref={el => { panels.current[0] = el; }}>
      <h3 id={id + '-trip-heading'} className="quote-step-heading" tabIndex={-1} ref={el => { headings.current[0] = el; }}>Tell us about your trip</h3>
      {trip}
      <button type="submit" className={`${buttonClass} quote-continue`}>Continue to Your Details</button>
    </section>
    <section hidden={step !== 1} id={id + '-contact'} aria-labelledby={id + '-contact-heading'} ref={el => { panels.current[1] = el; }}>
      <h3 id={id + '-contact-heading'} className="quote-step-heading" tabIndex={-1} ref={el => { headings.current[1] = el; }}>Where should we send your quote?</h3>
      {contact}
      <div className="quote-step-actions">
        <button type="button" className="quote-back" disabled={sending} onClick={() => handleStep(0)}>Back</button>
        <button type="submit" className={buttonClass} disabled={sending}>{sending ? 'Sending quote request…' : 'Send Quote Request'}</button>
      </div>
    </section>
    <div role="status" aria-live="polite">{status}</div>
  </form>;
}
