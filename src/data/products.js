import catalog from './catalog.json' with { type: 'json' }

export const products = catalog
export default products

// Keep the shop's published groups even when empty. An empty array means unassigned.
export const categories = [
  ['sensors', 'Sensors'],
  ['power-supplies', 'Batteries, Power Supply and accessories'],
  ['3d-parts', '3D Parts'],
  ['micro-controller-boards', 'Micro Controller Boards'],
  ['motors-drivers-pumps', 'Motors, Drivers, Pumps'],
  ['electronic-modules-and-displays', 'Electronic Modules and Displays'],
  ['electric-vehicle-parts', 'Electric Vehicle Parts'],
].map(([slug, name]) => ({
  slug, name, count: products.filter(p => p.categories.includes(slug)).length,
}))
