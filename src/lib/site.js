import site from '../data/site.json';
import rawListings from '../data/listings.json';
import services from '../data/services.json';
import testimonials from '../data/testimonials.json';
import insights from '../data/insights.json';

export { site, services, testimonials, insights };

export const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

const EXTERNAL = /^(https?:|mailto:|tel:|#)/;

export function href(path = '/') {
  if (!path) return base || '/';
  if (EXTERNAL.test(path)) return path;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export function asset(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/.test(path)) return path;
  return href(path);
}

export const listings = [...rawListings]
  .filter((l) => l.published !== false)
  .sort((a, b) => new Date(b.date) - new Date(a.date));

export const featuredListings = listings.filter((l) => l.featured);

export const publishedInsights = [...insights]
  .filter((i) => i.published !== false)
  .sort((a, b) => new Date(b.date) - new Date(a.date));

export function listingBySlug(slug) {
  return listings.find((l) => l.slug === slug);
}

export function relatedListings(listing, count = 3) {
  return listings.filter((l) => l.slug !== listing.slug).slice(0, count);
}

export function money(value) {
  const n = Number(value) || 0;
  return `₦${Math.round(n).toLocaleString('en-US')}`;
}

export function moneyShort(value) {
  const n = Number(value) || 0;
  if (n >= 1e9) return `₦${trim(n / 1e9)}B`;
  if (n >= 1e6) return `₦${trim(n / 1e6)}M`;
  if (n >= 1e3) return `₦${trim(n / 1e3)}K`;
  return `₦${n.toLocaleString('en-US')}`;
}

function trim(n) {
  return n % 1 === 0 ? String(n) : n.toFixed(1).replace(/\.0$/, '');
}

export function purposesLabel(listing) {
  const p = listing.purpose || [];
  if (p.includes('sale') && p.includes('rent')) return 'Sale / Lease';
  if (p.includes('sale')) return 'For Sale';
  if (p.includes('shortlet')) return 'Shortlet';
  return 'For Rent';
}

export function primaryPrice(listing) {
  return { amount: moneyShort(listing.price), suffix: listing.priceSuffix || '' };
}

export function isRentOnly(listing) {
  return (listing.purpose || []).every((p) => p === 'rent' || p === 'shortlet');
}

export function specsFor(listing) {
  const specs = [];
  if (listing.beds) specs.push({ icon: 'bed', value: `${listing.beds}`, label: 'Bedrooms' });
  if (listing.baths) specs.push({ icon: 'bath', value: `${listing.baths}`, label: 'Bathrooms' });
  if (listing.landSqm) specs.push({ icon: 'area', value: `${Number(listing.landSqm).toLocaleString('en-US')}`, label: 'sqm land' });
  else if (listing.sizeSqm) specs.push({ icon: 'area', value: `${Number(listing.sizeSqm).toLocaleString('en-US')}`, label: 'sqm built' });
  if (listing.titleDoc) specs.push({ icon: 'shield', value: 'C of O', label: 'Title' });
  if (specs.length < 3 && listing.type) specs.push({ icon: 'home', value: listing.type, label: 'Type' });
  if (specs.length < 4 && listing.location?.area) specs.push({ icon: 'pin', value: listing.location.area, label: 'Area' });
  return specs.slice(0, 4);
}

export function cardSpecs(listing) {
  return [
    listing.beds ? { icon: 'bed', text: `${listing.beds} beds` } : null,
    listing.baths ? { icon: 'bath', text: `${listing.baths} baths` } : null,
    listing.landSqm
      ? { icon: 'area', text: `${Number(listing.landSqm).toLocaleString('en-US')} sqm` }
      : listing.type
        ? { icon: 'home', text: listing.type }
        : null,
  ].filter(Boolean);
}

export function dateLabel(value, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return '';
  const d = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat('en-GB', opts).format(d);
}

export function readingTime(body = '') {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function articleBlocks(body = '') {
  return body
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => (chunk.startsWith('## ') ? { type: 'h2', text: chunk.slice(3) } : { type: 'p', text: chunk }));
}

export function telHref(phone = '') {
  const digits = String(phone).replace(/\D/g, '');
  const normalized = digits.startsWith('0') ? `234${digits.slice(1)}` : digits.startsWith('234') ? digits : digits;
  return `tel:+${normalized}`;
}

export function waHref(text = '', phone = site.whatsapp) {
  const digits = String(phone).replace(/\D/g, '');
  const number = digits.startsWith('0') ? `234${digits.slice(1)}` : digits;
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${number}${query}`;
}

export function listingEnquiry(listing) {
  return `Hello Livable Properties, I'd like to inspect "${listing.title}" (${listing.location?.area || ''}${listing.location?.city ? `, ${listing.location.city}` : ''}). Please share availability, fees and the inspection arrangement.`;
}

export function mapsHref(query) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query || '')}`;
}

export const areas = [...new Set(listings.map((l) => l.location?.area).filter(Boolean))];
export const propertyTypes = [...new Set(listings.map((l) => l.type).filter(Boolean))];

export function pageTitle(label) {
  return label ? `${label} — ${site.name}` : site.seo.title;
}
