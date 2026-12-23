import { Info } from 'lucide-react';

/**
 * Clearly marks unverified or pending client information in the UI
 * so no placeholder claims are mistaken for verified business facts.
 */
export default function MissingInfoNotice({ title, description, className = '' }) {
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-4 text-sm text-slate-600 ${className}`}
      role="note"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden="true" />
      <div>
        {title && <p className="font-semibold text-navy-900">{title}</p>}
        <p className={title ? 'mt-0.5 text-slate-600' : 'text-slate-600'}>{description}</p>
      </div>
    </div>
  );
}
