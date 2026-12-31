import { MessageCircle } from 'lucide-react';
import { siteInfo } from '../../data/siteInfo';

export default function WhatsAppButton() {
  const number = siteInfo.whatsappNumber || '919942431062';
  const text = encodeURIComponent(
    'Hello Hashan Projects, I have an enquiry about electronic components / orders.'
  );
  const href = `https://wa.me/${number}?text=${text}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp Us — Chat with Hashan Projects"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-3 text-xs font-bold text-white shadow-lg shadow-emerald-900/20 transition hover:scale-105 hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 print:hidden"
    >
      <MessageCircle className="h-5 w-5" aria-hidden="true" />
      <span className="hidden sm:inline">WhatsApp Us</span>
    </a>
  );
}
