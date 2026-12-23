import { catalogue, linesFor } from '../shop/store.js';

// Search hints only. These are not compatibility checks or a verified bill of materials.
const hints = [
  [/plant|irrigat|watering|soil/i, ['soil-moisture-sensor', 'water-pump']],
  [/distance|parking|obstacle|ultrasonic/i, ['ultra-sonic-sensor']],
  [/robot|rover|motor/i, ['bo-motor', 'l298n-module']],
  [/temperature|weather|humidity/i, ['dht-11-sensor', 'ds-18b-20']],
  [/rain|weather/i, ['rain-drop-sensor']],
  [/motion|intruder/i, ['motion-sensor']],
  [/alarm|buzzer/i, ['buzzer']],
  [/screen|display/i, ['oled-display', 'lcd-display']],
  [/wi-?fi|iot|wireless/i, ['esp32', 'node-mcu']],
  [/rfid|access card/i, ['rfid-full-set']],
];
export function findParts(idea) {
  const slugs = new Set(hints.flatMap(([pattern, list]) => (pattern.test(idea) ? list : [])));
  for (const [slug, p] of catalogue)
    if (idea.toLowerCase().includes(p.name.toLowerCase())) slugs.add(slug);
  return [...slugs].filter((s) => catalogue.has(s)).slice(0, 8);
}
export function manualParts(cart) {
  return linesFor(cart).map(({ product, quantity }) => ({
    name: product.name,
    quantity,
    productSlug: product.slug,
    role: 'Selected for review',
  }));
}
