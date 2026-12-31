import { Link } from 'react-router-dom';
import { siteInfo } from '../data/siteInfo';
import { SHIPPING_CONFIG, STORE_PICKUP_INFO } from '../config/shipping';

const POLICIES = {
  refund: {
    eyebrow: 'Store Policy',
    title: 'Refund & Return Policy',
    updated: '31 December 2026',
    sections: [
      {
        heading: '1. Eligibility for Returns & Replacements',
        body: `${siteInfo.legalName} accepts return or replacement requests for electronic components, sensors, and development boards that arrive damaged, defective, or different from the ordered item. Return window: TODO (confirm exact return window, e.g., 7 days from delivery).`,
      },
      {
        heading: '2. Conditions for Electronic Components',
        body: 'Returned items must be unused, unsoldered, and in their original anti-static or manufacturer packaging with all included accessories. Components damaged due to incorrect wiring, over-voltage, reverse polarity, or physical misuse after delivery are not eligible for return.',
      },
      {
        heading: '3. Second-Hand Components',
        body: 'Second-hand listings carry the testing status and warranty/return terms displayed on each individual product listing.',
      },
      {
        heading: '4. Refund Process & Timeline',
        body: 'Once your returned item is inspected and approved, refunds are processed to your original payment method (via PayU) or as store credit. Refund settlement timeline: TODO (confirm exact bank/PayU settlement window, typically 5–7 business days).',
      },
      {
        heading: '5. How to Request a Return',
        body: `Email ${siteInfo.email} or call ${siteInfo.phoneDisplay} with your PayU Transaction ID, invoice number, and clear photos/video of the issue.`,
      },
    ],
  },
  shipping: {
    eyebrow: 'Delivery Information',
    title: 'Shipping & Delivery Policy',
    updated: '31 December 2026',
    sections: [
      {
        heading: '1. Shipping & Store Pickup Options',
        body: `Orders can be delivered across India via courier or collected directly via Store Pickup at ${STORE_PICKUP_INFO.address} (${STORE_PICKUP_INFO.hours}).`,
      },
      {
        heading: '2. Shipping Charges',
        body: `Store Pickup is free. Standard courier shipping is ₹${SHIPPING_CONFIG.standardFeeINR} for orders under ₹${SHIPPING_CONFIG.freeShippingThresholdINR}, and free for orders of ₹${SHIPPING_CONFIG.freeShippingThresholdINR} or more (TODO: confirm final shipping fee slabs and weight rules).`,
      },
      {
        heading: '3. Dispatch & Delivery Timelines',
        body: 'In-stock components are typically packed and dispatched within 1–2 business days from Rajapalayam, Tamil Nadu. Estimated delivery time: TODO (confirm typical transit window, e.g., 2–5 business days within Tamil Nadu / 4–8 business days rest of India).',
      },
      {
        heading: '4. Order Tracking',
        body: 'You can check your order processing and delivery status anytime on the Track Order page using your Transaction ID and registered email or phone number.',
      },
    ],
  },
  privacy: {
    eyebrow: 'Data Protection',
    title: 'Privacy Policy',
    updated: '31 December 2026',
    sections: [
      {
        heading: '1. Information We Collect',
        body: `${siteInfo.legalName} collects only the information needed to fulfill your component orders, quotations, and support enquiries: your name, email address, phone number, shipping address (for delivery orders), and order/transaction references.`,
      },
      {
        heading: '2. Payment Security',
        body: 'Online payments are processed through PayU Hosted Checkout. Hashan Projects does not store your card numbers, CVV, UPI PINs, or net-banking credentials on our servers.',
      },
      {
        heading: '3. How We Use Your Data',
        body: 'Your contact and address details are used strictly to process orders, generate tax invoices, send order confirmations, arrange courier delivery or store pickup, and respond to technical or bulk enquiries. We do not sell or rent customer data to third parties.',
      },
      {
        heading: '4. Data Access & Contact',
        body: `For questions, corrections, or deletion requests regarding your order records, contact us at ${siteInfo.email} or ${siteInfo.phoneDisplay}.`,
      },
    ],
  },
  terms: {
    eyebrow: 'Legal',
    title: 'Terms & Conditions',
    updated: '31 December 2026',
    sections: [
      {
        heading: '1. Acceptance of Terms',
        body: `By accessing www.hashanprojects.in and placing orders or enquiries with ${siteInfo.legalName} (${siteInfo.address}), you agree to these Terms & Conditions.`,
      },
      {
        heading: '2. Pricing, Stock & Order Confirmation',
        body: 'All product prices are listed in Indian Rupees (INR). Product availability is verified against live inventory at checkout; an order is confirmed only after server-side payment verification.',
      },
      {
        heading: '3. Component Usage & Safety',
        body: 'Electronic modules, sensors, batteries, and power supplies are intended for educational, prototyping, and engineering use by qualified makers and students. Always verify operating voltage and pinouts before powering circuits.',
      },
      {
        heading: '4. Business & Tax Details',
        body: `Operated by ${siteInfo.legalName}, ${siteInfo.address}. GSTIN / Registration details: TODO (add GSTIN if registered).`,
      },
      {
        heading: '5. Governing Law & Jurisdiction',
        body: 'These terms are governed by the laws of India, with jurisdiction in Virudhunagar District / Rajapalayam, Tamil Nadu.',
      },
    ],
  },
};

export default function PolicyPage({ type }) {
  const policy = POLICIES[type] || POLICIES.privacy;

  return (
    <div className="min-h-[75vh] bg-surface py-12 sm:py-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <span className="text-xs font-semibold uppercase tracking-wider text-electric-700">
            {policy.eyebrow}
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold text-navy-900">{policy.title}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {siteInfo.legalName} &middot; Last updated {policy.updated}
          </p>

          <div className="mt-8 space-y-6">
            {policy.sections.map((sec) => (
              <section key={sec.heading}>
                <h2 className="font-display text-lg font-bold text-navy-900">{sec.heading}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{sec.body}</p>
              </section>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-200 pt-6 text-xs font-semibold text-electric-700">
            <Link to="/refund-return-policy" className="hover:underline">
              Refund &amp; Return Policy
            </Link>
            <span>&middot;</span>
            <Link to="/shipping-policy" className="hover:underline">
              Shipping Policy
            </Link>
            <span>&middot;</span>
            <Link to="/privacy-policy" className="hover:underline">
              Privacy Policy
            </Link>
            <span>&middot;</span>
            <Link to="/terms-and-conditions" className="hover:underline">
              Terms &amp; Conditions
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
