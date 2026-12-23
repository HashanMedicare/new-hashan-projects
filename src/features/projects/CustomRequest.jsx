import { useEffect, useRef, useState } from 'react';
import { useShop } from '../shop/Shop';
import { catalogue } from '../shop/store';
import { manualParts, findParts } from './parts';
import { Link, useSearchParams } from 'react-router-dom';
import { Mail, Sparkles, ArrowRight } from 'lucide-react';
import { siteInfo } from '../../data/siteInfo';
import { products } from '../../data/products';
import { draft, today } from './request';
import './projects.css';

const endpoint = '/api/suggestions';
const unavailable = 'Automatic suggestions are unavailable. You can still prepare a project enquiry.';
const blank = { suggestions: [], questions: [], assumptions: [] };

function Suggestions({ result, change }) {
  const { suggestions, questions, assumptions, reviewNote } = result;
  if (!reviewNote) return null;
  return (
    <div className="mt-5 space-y-4 text-sm">
      <p className="font-semibold" role="status">
        {suggestions.length} suggested components
      </p>
      {suggestions.map((part, i) => {
        const match = products.find((p) => p.slug === part.productSlug);
        return (
          <div key={part.name} className="border-t border-slate-200 pt-4">
            <strong>{part.name}</strong>
            <p>{part.role}</p>
            {match && (
              <Link
                className="project-link my-2"
                target="_blank"
                rel="noopener"
                to={'/products/' + match.slug}
              >
                View {match.name} ↗
              </Link>
            )}
            <div className="mt-2 flex items-end justify-between gap-3">
              <label className="w-24">
                Quantity
                <input
                  type="number"
                  required
                  min="1"
                  max="100"
                  aria-label={'Quantity for ' + part.name}
                  value={part.quantity}
                  onChange={(e) =>
                    change(
                      suggestions.map((p, index) =>
                        index === i ? { ...p, quantity: e.target.value } : p,
                      ),
                    )
                  }
                />
              </label>
              <button
                type="button"
                className="project-link py-3"
                onClick={() => change(suggestions.filter((_, index) => index !== i))}
              >
                Remove
              </button>
            </div>
          </div>
        );
      })}
      {[
        ['Assumptions', assumptions],
        ['Questions to consider', questions],
      ].map(
        ([label, items]) =>
          items.length > 0 && (
            <div key={label}>
              <strong>{label}</strong>
              <ul className="list-disc pl-5">
                {items.map((v, i) => (
                  <li key={i}>{v}</li>
                ))}
              </ul>
            </div>
          ),
      )}
      <p className="rounded-lg bg-blue-50 p-3">{reviewNote}</p>
    </div>
  );
}

export default function CustomRequest() {
  const { cart, add } = useShop();
  const [params] = useSearchParams();
  const [manual, setManual] = useState(() => (params.get('from') === 'cart' ? manualParts(cart) : []));
  const [ideaText, setIdeaText] = useState('');
  const [status, setStatus] = useState('checking');
  const [result, setResult] = useState(blank);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [review, setReview] = useState(null);
  const idea = useRef(null);
  const summary = useRef(null);
  const pending = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]) })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!controller.signal.aborted) setStatus(data?.available === true ? 'ready' : 'off');
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('off');
      });
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (review) summary.current?.focus();
  }, [review]);

  function resetIdea(event) {
    setIdeaText(event.target.value);
    pending.current?.abort();
    if (status === 'busy') setStatus('ready');
    setResult(blank);
    setMessage('');
  }

  async function suggest() {
    const description = idea.current.value.trim();
    if (description.length < 10) {
      setMessage('Enter at least 10 characters in your project idea first.');
      idea.current.focus();
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setStatus('busy');
    setMessage('');
    setReview(null);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
      });
      if (controller.signal.aborted) return;
      if (res.status === 429) return setMessage('Too many requests. Please try again in a minute.');
      if (res.status === 504)
        return setMessage('Suggestions timed out. Retry or continue without them.');
      if (!res.ok) throw Error();
      const data = await res.json();
      if (
        !Array.isArray(data.suggestions) ||
        !Array.isArray(data.questions) ||
        !Array.isArray(data.assumptions) ||
        typeof data.reviewNote !== 'string' ||
        ![...data.questions, ...data.assumptions].every((v) => typeof v === 'string') ||
        !data.suggestions.every(
          (p) =>
            typeof p?.name === 'string' && typeof p.role === 'string' && Number.isInteger(p.quantity),
        )
      )
        throw Error();
      if (!controller.signal.aborted)
        setResult({
          ...data,
          suggestions: data.suggestions.filter(
            (p) => !manual.some((m) => m.productSlug === p.productSlug),
          ),
        });
    } catch {
      if (!controller.signal.aborted) setMessage(unavailable);
    } finally {
      if (!controller.signal.aborted) setStatus('ready');
    }
  }

  const selected = new Set([...manual, ...result.suggestions].map((p) => p.productSlug));
  const matches = findParts(ideaText).filter((s) => !selected.has(s));
  function choose(slug) {
    if (!slug || selected.has(slug)) return;
    setManual([...manual, ...manualParts({ [slug]: 1 })]);
    setReview(null);
  }
  function prepare(e) {
    e.preventDefault();
    setError('');
    try {
      setReview(
        draft(Object.fromEntries(new FormData(e.currentTarget)), [...manual, ...result.suggestions]),
      );
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="project-area">
      <div className="mx-auto max-w-6xl">
        <p className="project-eyebrow">Project enquiries</p>
        <h1>Request a custom project</h1>
        <p className="mt-4 max-w-2xl text-slate-600">
          Describe what you want to build. Review your draft, then send it from your email app. This page
          does not submit requests directly.
        </p>
        <form
          onSubmit={prepare}
          onChange={() => {
            setReview(null);
            setError('');
          }}
          className="mt-8 grid items-start gap-6 lg:grid-cols-[1.7fr_1fr]"
        >
          <div className="project-panel space-y-5">
            <h2>Your idea</h2>
            <label>
              Project title
              <input required name="title" maxLength={120} />
            </label>
            <label>
              Project idea
              <textarea
                ref={idea}
                required
                name="idea"
                minLength={10}
                maxLength={1800}
                rows={4}
                onChange={resetIdea}
                placeholder="What should it do, and where will you use it?"
              />
            </label>
            <label>
              Detailed requirements
              <textarea
                required
                name="requirements"
                rows={4}
                maxLength={1800}
                placeholder="Inputs, outputs, power supply, size or other constraints"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                Category (optional)
                <input name="category" maxLength={80} />
              </label>
              <label>
                Budget in INR (optional)
                <input name="budget" type="number" min="1" max="999999999" />
              </label>
              <label>
                Deadline (optional)
                <input name="deadline" type="date" min={today()} max="9999-12-31" />
              </label>
            </div>
            <section className="space-y-3 rounded-xl bg-slate-50 p-4">
              <h2>Parts list (optional)</h2>
              <p className="text-sm text-slate-600">
                Choose parts yourself or import the enquiry cart. Ask the team to confirm compatibility.
              </p>
              {matches.length > 0 && (
                <>
                  <p className="text-sm font-semibold">Catalogue keyword matches</p>
                  <div className="flex flex-wrap gap-2">
                    {matches.map((s) => (
                      <button
                        type="button"
                        key={s}
                        className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-electric-700"
                        onClick={() => choose(s)}
                      >
                        + {catalogue.get(s).name}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <label>
                Add component
                <select value="" onChange={(e) => choose(e.target.value)}>
                  <option value="" disabled>
                    Choose a part
                  </option>
                  {products
                    .filter((p) => !selected.has(p.slug))
                    .map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </label>
              {Object.keys(cart).some((s) => !selected.has(s)) && (
                <button
                  className="project-link"
                  type="button"
                  onClick={() => {
                    setManual([
                      ...manual,
                      ...manualParts(cart).filter((p) => !selected.has(p.productSlug)),
                    ]);
                    setReview(null);
                  }}
                >
                  Import remaining cart items
                </button>
              )}
              {manual.map((part) => (
                <div
                  key={part.productSlug}
                  className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-2 text-sm"
                >
                  <strong className="flex-1 basis-32">{part.name}</strong>
                  <label className="w-24">
                    Quantity
                    <input
                      aria-label={'Quantity for ' + part.name}
                      type="number"
                      required
                      min="1"
                      max="100"
                      value={part.quantity}
                      onChange={(e) =>
                        setManual(
                          manual.map((p) => (p === part ? { ...p, quantity: e.target.value } : p)),
                        )
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className="project-link"
                    aria-label={'Remove ' + part.name}
                    onClick={() => {
                      setManual(manual.filter((p) => p !== part));
                      setReview(null);
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </section>
            <h2 className="border-t border-slate-200 pt-5">How can we reach you?</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                Your name
                <input required autoComplete="name" name="name" maxLength={100} />
              </label>
              <label>
                Email or phone
                <input required name="contact" maxLength={180} />
              </label>
            </div>
          </div>
          <div className="space-y-5">
            <section className="project-panel">
              <Sparkles className="mb-3 text-electric-700" aria-hidden="true" />
              <h2>Component suggestions</h2>
              <p role="status" className="mt-2 text-sm leading-relaxed text-slate-600">
                {status === 'off'
                  ? unavailable
                  : status === 'checking'
                    ? 'Checking availability…'
                    : 'Optional. Only the project idea goes to the AI service. Leave out personal details. Changing the idea clears suggestions.'}
              </p>
              {['ready', 'busy'].includes(status) && (
                <button
                  type="button"
                  disabled={status === 'busy'}
                  className="project-btn mt-4"
                  onClick={suggest}
                >
                  {status === 'busy' ? 'Finding components…' : 'Suggest components'}
                </button>
              )}
              {message && (
                <p className="mt-3 text-sm text-red-800" role="alert">
                  {message}
                </p>
              )}
              <Suggestions
                result={result}
                change={(suggestions) => {
                  setReview(null);
                  setResult({ ...result, suggestions });
                }}
              />
              {result.suggestions
                .filter((p) => catalogue.has(p.productSlug) && !cart[p.productSlug])
                .map((p) => (
                  <button
                    type="button"
                    className="project-link mt-4"
                    key={p.productSlug}
                    disabled={!Number.isInteger(+p.quantity) || +p.quantity < 1 || +p.quantity > 100}
                    onClick={() => add(p.productSlug, +p.quantity)}
                  >
                    Add {p.name} to enquiry cart
                  </button>
                ))}
            </section>
            <div className="project-panel">
              <h2>Email enquiry</h2>
              <p className="my-3 text-sm">{siteInfo.email}</p>
              {error && (
                <p className="mb-3 text-red-800" role="alert">
                  {error}
                </p>
              )}
              <button disabled={status === 'busy'} type="submit" className="project-btn">
                Review enquiry <ArrowRight size={17} />
              </button>
              {review && (
                <div ref={summary} tabIndex={-1} className="mt-5 space-y-4">
                  <p className="font-semibold" role="status">
                    Draft ready. Nothing has been sent.
                  </p>
                  <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm">{review.body}</p>
                  {review.url.length < 1900 ? (
                    <a href={review.url} className="project-btn">
                      <Mail size={17} />
                      Open email draft
                    </a>
                  ) : (
                    <>
                      <p>
                        This draft is long. Copy the text or attach the downloaded draft to your email.
                      </p>
                      <a
                        className="project-btn"
                        href={'mailto:' + siteInfo.email + '?subject=Custom%20project%20enquiry'}
                      >
                        Open blank email
                      </a>
                    </>
                  )}
                  <a
                    className="project-link block"
                    download="project-enquiry.txt"
                    href={'data:text/plain;charset=utf-8,' + encodeURIComponent(review.body)}
                  >
                    Download draft
                  </a>
                </div>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
