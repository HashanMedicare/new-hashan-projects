import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Check, Copy, ExternalLink, Mail, MapPin, Phone, Send } from 'lucide-react';
import { siteInfo, verifiedServices, verifiedPrograms, verifiedEvents } from '../data/siteInfo';
import { products } from '../data/products';
import { itemRef } from '../features/projects/model';
import MissingInfoNotice from '../components/common/MissingInfoNotice';

export default function ContactPage() {
  const [searchParams] = useSearchParams();
  const productSlug = searchParams.get('product') || '';

  return <EnquiryPage key={productSlug} productSlug={productSlug} />;
}

function EnquiryPage({ productSlug }) {
  const product = products.find(item => item.slug === productSlug);
  const offering = [...verifiedServices, ...verifiedPrograms, ...verifiedEvents].find(item =>
    (item.slug || item.title.toLowerCase().replace(/\s+/g, '-')) === productSlug
  );
  const line = product && itemRef('component', product);
  const topic = line?.name || offering?.title ||
    (productSlug === 'educational-bundles' ? 'Educational Bundles' : '');
  const price = product?.formattedPrice ? ` (${product.formattedPrice})` : '';

  const [formState, setFormState] = useState({
    firstName: '',
    lastName: '',
    email: '',
    subject: topic ? `Enquiry: ${topic}` : '',
    message: topic
      ? `Hello Hashan Projects team, I would like to enquire about ${topic}${price}.`
      : '',
  });

  const name = [formState.firstName.trim(), formState.lastName.trim()].filter(Boolean).join(' ');
  const signature = [name, formState.email.trim()].filter(Boolean).join('\r\n');
  const body = [formState.message, signature].filter(Boolean).join('\r\n\r\n');
  const subject = formState.subject.trim() || 'Website Enquiry';
  const draftUrl = `mailto:${siteInfo.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const [copiedField, setCopiedField] = useState('');

  const handleCopy = async (field, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField((prev) => (prev === field ? '' : prev)), 2000);
    } catch {
      // Clipboard API unavailable; ignore gracefully
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormState((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="bg-surface py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-electric-600">
            Contact &amp; Enquiries
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
            {siteInfo.contactHeading}
          </h1>
          <p className="mt-3 text-base text-slate-600">{siteInfo.contactSubheading}</p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          {/* Contact details */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-display text-lg font-semibold text-navy-900">
                Contact details
              </h2>

              <ul className="mt-5 space-y-5 text-sm">
                <li className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-electric-50 text-electric-600">
                    <MapPin className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-navy-900">Store / Office Address</h3>
                    <p className="mt-0.5 text-slate-600">{siteInfo.address}</p>
                    <a
                      href={siteInfo.mapSearchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-electric-600 hover:text-electric-700"
                    >
                      View on Google Maps
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </li>

                <li className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                    <Phone className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-navy-900">Phone</h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2">
                      <a
                        href={siteInfo.phoneHref}
                        className="font-medium text-slate-700 hover:text-electric-600"
                      >
                        {siteInfo.phoneDisplay}
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopy('phone', siteInfo.phoneDisplay)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-surface px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:border-electric-600 hover:text-electric-700"
                        aria-label="Copy phone number"
                      >
                        {copiedField === 'phone' ? (
                          <>
                            <Check className="h-3 w-3 text-teal-600" aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            Copy
                          </>
                        )}
                      </button>
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-900/5 text-navy-900">
                    <Mail className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-navy-900">Email</h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2">
                      <a
                        href={`mailto:${siteInfo.email}`}
                        className="break-all font-medium text-slate-700 hover:text-electric-600"
                      >
                        {siteInfo.email}
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopy('email', siteInfo.email)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-surface px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:border-electric-600 hover:text-electric-700"
                        aria-label="Copy email address"
                      >
                        {copiedField === 'email' ? (
                          <>
                            <Check className="h-3 w-3 text-teal-600" aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            Copy
                          </>
                        )}
                      </button>
                    </p>
                  </div>
                </li>
              </ul>
            </div>

            <MissingInfoNotice
              title="Business Hours"
              description="Please call before visiting to confirm opening hours."
            />
          </div>

          {/* Contact Form Layout */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="font-display text-xl font-semibold text-navy-900">
                Send an Enquiry
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Share your component list, student kit request, or question below.
              </p>

              {/* Honest status banner: form is not yet connected to a backend */}
              <div
                className="mt-4 flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-navy-900"
                role="status"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-electric-700" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Send your enquiry by email</p>
                  <p className="mt-0.5 text-slate-700">
                    This form prepares an email draft for your mail app rather than sending directly
                    from the website. Click &ldquo;Open Email Draft&rdquo; below, email{' '}
                    <a
                      href={draftUrl}
                      className="font-semibold underline"
                    >
                      {siteInfo.email}
                    </a>{' '}
                    or call{' '}
                    <a href={siteInfo.phoneHref} className="font-semibold underline">
                      {siteInfo.phoneDisplay}
                    </a>
                    .
                  </p>
                </div>
              </div>

              <form
                onSubmit={(e) => e.preventDefault()}
                className="mt-6 space-y-5"
                aria-label="Enquiry form preview"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="firstName"
                      className="block text-sm font-medium text-navy-900"
                    >
                      First Name <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="firstName"
                      name="firstName"
                      type="text"
                      required
                      value={formState.firstName}
                      onChange={handleChange}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-slate-900 focus:border-electric-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lastName"
                      className="block text-sm font-medium text-navy-900"
                    >
                      Last Name
                    </label>
                    <input
                      id="lastName"
                      name="lastName"
                      type="text"
                      value={formState.lastName}
                      onChange={handleChange}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-slate-900 focus:border-electric-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-navy-900">
                    Email Address <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    value={formState.email}
                    onChange={handleChange}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-slate-900 focus:border-electric-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="subject" className="block text-sm font-medium text-navy-900">
                    Subject
                  </label>
                  <input
                    id="subject"
                    name="subject"
                    type="text"
                    value={formState.subject}
                    onChange={handleChange}
                    placeholder="e.g., Component availability or student kit enquiry"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-slate-900 focus:border-electric-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="message" className="block text-sm font-medium text-navy-900">
                    Message <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    rows={5}
                    required
                    value={formState.message}
                    onChange={handleChange}
                    placeholder="Tell us what parts or kits you need..."
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-slate-900 focus:border-electric-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <button
                    type="submit"
                    disabled
                    title="Online submission awaiting backend connection"
                    className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl bg-slate-300 px-6 py-3 text-sm font-semibold text-slate-600"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Online submission unavailable
                  </button>

                  <a
                    href={draftUrl}
                    className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-electric-700"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    Open Email Draft
                  </a>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
