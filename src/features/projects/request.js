import { emailLink } from './model.js';

export function today() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function draft(fields, parts) {
  const f = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.trim()]));
  if (!f.name || !f.title || !f.requirements || !f.contact)
    throw Error('Enter your name, contact information, title and requirements.');
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.contact) &&
    !/^\+?\d{7,15}$/.test(f.contact.replace(/[\s()-]/g, ''))
  )
    throw Error('Enter an email address or a phone number with 7 to 15 digits.');
  if (!f.idea || f.idea.length < 10 || f.idea.length > 1800)
    throw Error('Describe the project idea in 10 to 1800 characters.');
  if (f.deadline && (f.deadline < today() || !Number.isFinite(Date.parse(f.deadline))))
    throw Error('Choose today or a future deadline.');
  if (f.budget && (!Number.isFinite(+f.budget) || +f.budget <= 0))
    throw Error('Enter a positive budget or leave it blank.');
  if (parts.some((p) => !Number.isInteger(+p.quantity) || +p.quantity < 1 || +p.quantity > 100))
    throw Error('Choose a quantity between 1 and 100 for each component.');
  const body = [
    'Custom project: ' + f.title,
    'Name: ' + f.name,
    'Contact: ' + f.contact,
    'Idea: ' + f.idea,
    'Requirements: ' + f.requirements,
    f.category && 'Category: ' + f.category,
    f.budget && 'Budget (INR): ' + f.budget,
    f.deadline && 'Deadline: ' + f.deadline,
    parts.length && 'Proposed parts for expert review:',
    ...parts.map((p) => '- ' + p.quantity + ' x ' + p.name + ' — ' + p.role),
  ]
    .filter(Boolean)
    .join('\r\n');
  return { body, url: emailLink('Custom project: ' + f.title, body) };
}
