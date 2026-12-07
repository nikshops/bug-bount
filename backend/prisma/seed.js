const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { computeSalePrice, roundCurrency } = require('../src/utils/pricing');

const prisma = new PrismaClient();

const CATEGORY_THEMES = {
  electronics: { bg1: '#0f172a', bg2: '#1e3a8a', accent: '#38bdf8', icon: 'laptop' },
  apparel: { bg1: '#1f2937', bg2: '#4b5563', accent: '#f59e0b', icon: 'shirt' },
  footwear: { bg1: '#18181b', bg2: '#3f3f46', accent: '#fb7185', icon: 'shoe' },
  'home-kitchen': { bg1: '#292524', bg2: '#57534e', accent: '#34d399', icon: 'home' },
  'fitness-outdoors': { bg1: '#064e3b', bg2: '#047857', accent: '#a3e635', icon: 'fitness' },
  'audio-headphones': { bg1: '#312e81', bg2: '#4338ca', accent: '#c084fc', icon: 'audio' },
  'accessories-bags': { bg1: '#451a03', bg2: '#78350f', accent: '#fbbf24', icon: 'bag' },
  'beauty-personal-care': { bg1: '#4c0519', bg2: '#881337', accent: '#f472b6', icon: 'beauty' },
  'smart-home': { bg1: '#082f49', bg2: '#0369a1', accent: '#22d3ee', icon: 'smart' },
};

function iconSilhouette(icon, accent) {
  switch (icon) {
    case 'laptop':
      return `<rect x="130" y="105" width="240" height="145" rx="12" fill="none" stroke="${accent}" stroke-width="8"/>
              <rect x="150" y="125" width="200" height="105" rx="4" fill="${accent}" fill-opacity="0.16"/>
              <path d="M100 265 L400 265 L380 286 L120 286 Z" fill="${accent}" fill-opacity="0.85"/>`;
    case 'shirt':
      return `<path d="M190 95 L225 115 C240 123 260 123 275 115 L310 95 L365 135 L335 180 L310 165 L310 290 L190 290 L190 165 L165 180 L135 135 Z" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="7" stroke-linejoin="round"/>`;
    case 'shoe':
      return `<path d="M120 240 C150 220 185 155 215 155 C235 155 245 190 285 198 C335 208 380 220 385 250 L385 275 L115 275 Z" fill="${accent}" fill-opacity="0.24" stroke="${accent}" stroke-width="7" stroke-linejoin="round"/>
              <line x1="118" y1="262" x2="382" y2="262" stroke="${accent}" stroke-width="6"/>`;
    case 'home':
      return `<rect x="165" y="120" width="170" height="150" rx="18" fill="${accent}" fill-opacity="0.2" stroke="${accent}" stroke-width="7"/>
              <path d="M335 150 C375 150 375 230 335 230" fill="none" stroke="${accent}" stroke-width="7"/>
              <line x1="195" y1="95" x2="195" y2="112" stroke="${accent}" stroke-width="6" stroke-linecap="round"/>
              <line x1="250" y1="85" x2="250" y2="110" stroke="${accent}" stroke-width="6" stroke-linecap="round"/>
              <line x1="305" y1="95" x2="305" y2="112" stroke="${accent}" stroke-width="6" stroke-linecap="round"/>`;
    case 'fitness':
      return `<rect x="115" y="150" width="28" height="90" rx="8" fill="${accent}"/>
              <rect x="150" y="135" width="24" height="120" rx="8" fill="${accent}" fill-opacity="0.65"/>
              <rect x="174" y="185" width="152" height="20" rx="6" fill="${accent}" fill-opacity="0.9"/>
              <rect x="326" y="135" width="24" height="120" rx="8" fill="${accent}" fill-opacity="0.65"/>
              <rect x="357" y="150" width="28" height="90" rx="8" fill="${accent}"/>`;
    case 'audio':
      return `<path d="M145 215 C145 125 355 125 355 215" fill="none" stroke="${accent}" stroke-width="10" stroke-linecap="round"/>
              <rect x="128" y="195" width="44" height="82" rx="18" fill="${accent}" fill-opacity="0.3" stroke="${accent}" stroke-width="7"/>
              <rect x="328" y="195" width="44" height="82" rx="18" fill="${accent}" fill-opacity="0.3" stroke="${accent}" stroke-width="7"/>`;
    case 'bag':
      return `<path d="M205 140 C205 95 295 95 295 140" fill="none" stroke="${accent}" stroke-width="8"/>
              <rect x="145" y="140" width="210" height="150" rx="22" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="7"/>
              <line x1="145" y1="195" x2="355" y2="195" stroke="${accent}" stroke-width="6"/>
              <circle cx="250" cy="195" r="12" fill="${accent}"/>`;
    case 'beauty':
      return `<rect x="215" y="95" width="70" height="36" rx="8" fill="${accent}" fill-opacity="0.75"/>
              <rect x="180" y="135" width="140" height="155" rx="28" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="7"/>
              <circle cx="250" cy="212" r="32" fill="none" stroke="${accent}" stroke-width="5"/>`;
    default:
      return `<circle cx="250" cy="190" r="78" fill="${accent}" fill-opacity="0.18" stroke="${accent}" stroke-width="7"/>
              <circle cx="250" cy="190" r="34" fill="${accent}" fill-opacity="0.8"/>
              <path d="M250 90 L250 105 M250 275 L250 290 M150 190 L165 190 M335 190 L350 190" stroke="${accent}" stroke-width="7" stroke-linecap="round"/>`;
  }
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function generateProductSvg(product, categorySlug) {
  const theme = CATEGORY_THEMES[categorySlug] || CATEGORY_THEMES.electronics;
  const shortTitle = product.name.length > 28 ? `${product.name.slice(0, 27)}…` : product.name;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 400" width="500" height="400">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.bg1}" />
      <stop offset="100%" stop-color="${theme.bg2}" />
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="45%" r="48%">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0.28" />
      <stop offset="100%" stop-color="${theme.accent}" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="500" height="400" fill="url(#bg)" />
  <circle cx="250" cy="185" r="170" fill="url(#glow)" />
  <rect x="24" y="24" width="120" height="28" rx="14" fill="#ffffff" fill-opacity="0.14" />
  <text x="84" y="43" text-anchor="middle" fill="#f8fafc" font-family="Inter,Segoe UI,sans-serif" font-size="12" font-weight="600">${escapeXml(product.brand)}</text>
  ${iconSilhouette(theme.icon, theme.accent)}
  <text x="250" y="344" text-anchor="middle" fill="#ffffff" font-family="Inter,Segoe UI,sans-serif" font-size="18" font-weight="700">${escapeXml(shortTitle)}</text>
  <text x="250" y="370" text-anchor="middle" fill="${theme.accent}" font-family="Inter,Segoe UI,sans-serif" font-size="13" font-weight="600">${escapeXml(product.sku)}</text>
</svg>`;
}

function writeProductImages(products, categoryById) {
  const dir = path.resolve(__dirname, '../../frontend/public/images/products');
  fs.mkdirSync(dir, { recursive: true });

  const defaultSvg = generateProductSvg(
    { name: 'NovaCart Product', brand: 'NovaCart', sku: 'NC-ITEM' },
    'electronics'
  );
  fs.writeFileSync(path.join(dir, 'default-product.svg'), defaultSvg, 'utf8');

  for (const p of products) {
    const cat = categoryById.get(p.categorySlug);
    const filename = `${p.slug}.svg`;
    const svg = generateProductSvg(p, cat ? cat.slug : p.categorySlug);
    fs.writeFileSync(path.join(dir, filename), svg, 'utf8');
  }
}

const CATEGORIES = [
  { name: 'Electronics', slug: 'electronics', description: 'Laptops, monitors, keyboards, chargers, and everyday productivity tech.', sortOrder: 1 },
  { name: 'Apparel & Fashion', slug: 'apparel', description: 'Contemporary outerwear, knitwear, and tailored everyday essentials.', sortOrder: 2 },
  { name: 'Footwear', slug: 'footwear', description: 'Performance running sneakers, leather boots, and minimalist trainers.', sortOrder: 3 },
  { name: 'Home & Kitchen', slug: 'home-kitchen', description: 'Precision coffee gear, cast-iron cookware, and modern home accents.', sortOrder: 4 },
  { name: 'Fitness & Outdoors', slug: 'fitness-outdoors', description: 'Training gear, trail packs, insulated hydration, and recovery equipment.', sortOrder: 5 },
  { name: 'Audio & Headphones', slug: 'audio-headphones', description: 'Active noise-cancelling headphones, studio monitors, and portable speakers.', sortOrder: 6 },
  { name: 'Accessories & Bags', slug: 'accessories-bags', description: 'Weatherproof backpacks, minimalist wallets, and travel organizers.', sortOrder: 7 },
  { name: 'Beauty & Personal Care', slug: 'beauty-personal-care', description: 'Dermatologist-tested skincare serums, grooming kits, and botanical care.', sortOrder: 8 },
  { name: 'Smart Home & Lighting', slug: 'smart-home', description: 'Matter-compatible bulbs, security cameras, thermostats, and smart hubs.', sortOrder: 9 },
];

const PRODUCT_CATALOG = [
  // Electronics (6)
  {
    sku: 'NC-EL-101', name: 'AetherBook Pro 14" Ultrabook', slug: 'aetherbook-pro-14-ultrabook',
    brand: 'AetherTech', categorySlug: 'electronics', price: 1299.99, discountPercent: 10,
    isFeatured: true, isTrending: true, ratingAvg: 4.8, stock: 18,
    shortDesc: 'CNC aluminum chassis, 14" 2.8K OLED display, 16GB RAM, 512GB NVMe SSD.',
    description: 'Engineered for creators and developers on the move, the AetherBook Pro 14 delivers 16-hour battery life, whisper-quiet dual-fan cooling, dual Thunderbolt 4 ports, and a color-calibrated 120Hz OLED display.',
    tags: 'laptop,ultrabook,oled,developer',
    variants: [
      { sku: 'NC-EL-101-SLV-16', color: 'Silver', size: '16GB / 512GB', priceDelta: 0, stock: 12 },
      { sku: 'NC-EL-101-GRP-32', color: 'Graphite', size: '32GB / 1TB', priceDelta: 250, stock: 2 },
    ],
  },
  {
    sku: 'NC-EL-102', name: 'KeyForge Tactile 75% Mechanical Keyboard', slug: 'keyforge-tactile-75-keyboard',
    brand: 'KeyForge', categorySlug: 'electronics', price: 149.0, discountPercent: 15,
    isFeatured: true, isTrending: true, ratingAvg: 4.7, stock: 34,
    shortDesc: 'Hot-swappable gasket-mounted wireless mechanical keyboard with aluminum knob.',
    description: 'Featuring double-shot PBT keycaps, multi-host Bluetooth 5.3 + 2.4GHz wireless connectivity, and factory-lubed tactile switches for crisp acoustics.',
    tags: 'keyboard,mechanical,wireless,office',
    variants: [
      { sku: 'NC-EL-102-BLK-BRN', color: 'Obsidian', size: 'Brown Tactile', priceDelta: 0, stock: 20 },
      { sku: 'NC-EL-102-ICE-RED', color: 'Glacier White', size: 'Red Linear', priceDelta: 10, stock: 14 },
    ],
  },
  {
    sku: 'NC-EL-103', name: 'LuminaView 27" 4K USB-C Monitor', slug: 'luminaview-27-4k-monitor',
    brand: 'LuminaView', categorySlug: 'electronics', price: 479.99, discountPercent: 12,
    isFeatured: true, isTrending: false, ratingAvg: 4.6, stock: 15,
    shortDesc: '99% sRGB IPS panel with single-cable 90W USB-C power delivery.',
    description: 'Declutter your workstation with 4K UHD clarity, ergonomic height/pivot stand, built-in USB hub, and flicker-free eye comfort certification.',
    tags: 'monitor,4k,usbc,display',
  },
  {
    sku: 'NC-EL-104', name: 'VoltCore 140W GaN Fast Charger', slug: 'voltcore-140w-gan-charger',
    brand: 'VoltCore', categorySlug: 'electronics', price: 79.99, discountPercent: 0,
    isFeatured: false, isTrending: true, ratingAvg: 4.5, stock: 55,
    shortDesc: '3-port USB-C + USB-A GaN III desktop power adapter with foldable plug.',
    description: 'Power a laptop, tablet, and smartphone simultaneously with intelligent thermal protection and PD 3.1 EPR fast charging.',
    tags: 'charger,gan,usbc,travel',
  },
  {
    sku: 'NC-EL-105', name: 'PrecisionGlide Ergonomic Vertical Mouse', slug: 'precisionglide-vertical-mouse',
    brand: 'AetherTech', categorySlug: 'electronics', price: 64.99, discountPercent: 8,
    isFeatured: false, isTrending: false, ratingAvg: 4.3, stock: 40,
    shortDesc: '57-degree wrist-neutral wireless mouse with silent clicks and 4000 DPI sensor.',
    description: 'Reduces forearm strain during long testing and coding sessions while offering instant 3-device switching.',
    tags: 'mouse,ergonomic,wireless',
  },
  {
    sku: 'NC-EL-106', name: 'HyperDock 11-in-1 Thunderbolt Hub', slug: 'hyperdock-11-in-1-hub',
    brand: 'VoltCore', categorySlug: 'electronics', price: 119.99, discountPercent: 20,
    isFeatured: false, isTrending: false, ratingAvg: 4.4, stock: 22,
    shortDesc: 'Dual 4K HDMI, Gigabit Ethernet, SD 4.0 reader, and 100W pass-through.',
    description: 'Compact machined aluminum hub designed for hybrid desks and travel kits.',
    tags: 'dock,usb,thunderbolt,hub',
  },

  // Apparel & Fashion (5)
  {
    sku: 'NC-AP-201', name: 'NordicShell Weatherproof Parka', slug: 'nordicshell-weatherproof-parka',
    brand: 'Vanguard Atelier', categorySlug: 'apparel', price: 220.0, discountPercent: 20,
    isFeatured: true, isTrending: true, ratingAvg: 4.8, stock: 28,
    shortDesc: '3-layer breathable waterproof membrane with recycled PrimaLoft fill.',
    description: 'Built for freezing rain and gusty commutes with taped seams, storm cuffs, magnetic placket, and fleece-lined handwarmer pockets.',
    tags: 'jacket,parka,winter,outerwear',
    variants: [
      { sku: 'NC-AP-201-NVY-M', color: 'Midnight Navy', size: 'M', priceDelta: 0, stock: 12 },
      { sku: 'NC-AP-201-NVY-L', color: 'Midnight Navy', size: 'L', priceDelta: 0, stock: 3 },
      { sku: 'NC-AP-201-OLV-M', color: 'Alpine Olive', size: 'M', priceDelta: 0, stock: 13 },
    ],
  },
  {
    sku: 'NC-AP-202', name: 'MerinoSoft Everyday Crewneck Sweater', slug: 'merinosoft-everyday-crewneck',
    brand: 'Vanguard Atelier', categorySlug: 'apparel', price: 98.0, discountPercent: 0,
    isFeatured: false, isTrending: true, ratingAvg: 4.6, stock: 42,
    shortDesc: '100% extrafine Australian merino wool with natural odor resistance.',
    description: 'Lightweight enough for indoor layering yet warm outdoors, knitted on seamless Japanese looms for zero bulk.',
    tags: 'sweater,merino,wool,knitwear',
    variants: [
      { sku: 'NC-AP-202-CHR-S', color: 'Charcoal', size: 'S', priceDelta: 0, stock: 14 },
      { sku: 'NC-AP-202-CHR-M', color: 'Charcoal', size: 'M', priceDelta: 0, stock: 16 },
      { sku: 'NC-AP-202-OAT-L', color: 'Oatmeal', size: 'L', priceDelta: 0, stock: 12 },
    ],
  },
  {
    sku: 'NC-AP-203', name: 'AeroFlex Tailored Tech Chinos', slug: 'aeroflex-tailored-tech-chinos',
    brand: 'Vanguard Atelier', categorySlug: 'apparel', price: 84.5, discountPercent: 10,
    isFeatured: false, isTrending: false, ratingAvg: 4.5, stock: 36,
    shortDesc: '4-way stretch wrinkle-resistant performance twill with hidden zip pocket.',
    description: 'Transitions smoothly from morning commute to evening dinner with water-repellent finishing.',
    tags: 'pants,chinos,stretch,menswear',
    variants: [
      { sku: 'NC-AP-203-KHK-32', color: 'Sand Khaki', size: '32x30', priceDelta: 0, stock: 18 },
      { sku: 'NC-AP-203-SLT-34', color: 'Slate Grey', size: '34x32', priceDelta: 0, stock: 18 },
    ],
  },
  {
    sku: 'NC-AP-204', name: 'Organic Cotton Heavyweight Hoodie', slug: 'organic-cotton-heavyweight-hoodie',
    brand: 'Forma Studio', categorySlug: 'apparel', price: 76.0, discountPercent: 15,
    isFeatured: false, isTrending: false, ratingAvg: 4.7, stock: 48,
    shortDesc: '460 GSM brushed French terry organic cotton with structured double-lined hood.',
    description: 'Pre-shrunk and garment-dyed for lived-in softness that keeps its boxy silhouette wash after wash.',
    tags: 'hoodie,cotton,streetwear,casual',
    variants: [
      { sku: 'NC-AP-204-BLK-M', color: 'Jet Black', size: 'M', priceDelta: 0, stock: 24 },
      { sku: 'NC-AP-204-SGE-L', color: 'Sage Green', size: 'L', priceDelta: 0, stock: 24 },
    ],
  },
  {
    sku: 'NC-AP-205', name: 'Linen Breeze Relaxed Overshirt', slug: 'linen-breeze-relaxed-overshirt',
    brand: 'Forma Studio', categorySlug: 'apparel', price: 68.0, discountPercent: 0,
    isFeatured: false, isTrending: false, ratingAvg: 4.2, stock: 30,
    shortDesc: 'Breathable Belgian flax linen shirt jacket with mother-of-pearl buttons.',
    description: 'Airy weave ideal for warm weather layering over tees or smart casual outings.',
    tags: 'shirt,linen,summer',
  },

  // Footwear (5)
  {
    sku: 'NC-FW-301', name: 'StridePulse Carbon Running Shoes', slug: 'stridepulse-carbon-running-shoes',
    brand: 'Kinetix', categorySlug: 'footwear', price: 165.0, discountPercent: 15,
    isFeatured: true, isTrending: true, ratingAvg: 4.8, stock: 26,
    shortDesc: 'Nitrogen-infused foam midsole with responsive carbon propulsion plate.',
    description: 'Engineered for tempo runs and half-marathons with an ultra-breathable mono-mesh upper and high-traction rubber outsole.',
    tags: 'running,shoes,sneakers,carbon',
    variants: [
      { sku: 'NC-FW-301-WHT-9', color: 'Cloud White', size: 'US 9', priceDelta: 0, stock: 12 },
      { sku: 'NC-FW-301-WHT-10', color: 'Cloud White', size: 'US 10', priceDelta: 0, stock: 2 },
      { sku: 'NC-FW-301-COR-11', color: 'Volt Coral', size: 'US 11', priceDelta: 5, stock: 12 },
    ],
  },
  {
    sku: 'NC-FW-302', name: 'UrbanCraft Full-Grain Chelsea Boots', slug: 'urbancraft-chelsea-boots',
    brand: 'UrbanCraft', categorySlug: 'footwear', price: 195.0, discountPercent: 10,
    isFeatured: true, isTrending: false, ratingAvg: 4.7, stock: 19,
    shortDesc: 'Goodyear-welted Italian leather boots with weather-sealed storm sole.',
    description: 'Hand-burnished calfskin upper paired with memory-foam cork insole for day-one comfort.',
    tags: 'boots,leather,chelsea,formal',
    variants: [
      { sku: 'NC-FW-302-ESP-9', color: 'Espresso', size: 'US 9', priceDelta: 0, stock: 10 },
      { sku: 'NC-FW-302-BLK-10', color: 'Onyx Black', size: 'US 10', priceDelta: 0, stock: 9 },
    ],
  },
  {
    sku: 'NC-FW-303', name: 'CourtClassic Minimalist Leather Trainers', slug: 'courtclassic-minimalist-trainers',
    brand: 'UrbanCraft', categorySlug: 'footwear', price: 118.0, discountPercent: 0,
    isFeatured: false, isTrending: true, ratingAvg: 4.6, stock: 35,
    shortDesc: 'Low-profile Italian leather court sneakers with recycled rubber cupsole.',
    description: 'Clean, logo-free silhouette built to pair effortlessly with denim, chinos, or relaxed tailoring.',
    tags: 'trainers,sneakers,leather,minimalist',
    variants: [
      { sku: 'NC-FW-303-WHT-8', color: 'Chalk White', size: 'US 8', priceDelta: 0, stock: 17 },
      { sku: 'NC-FW-303-WHT-10', color: 'Chalk White', size: 'US 10', priceDelta: 0, stock: 18 },
    ],
  },
  {
    sku: 'NC-FW-304', name: 'TerraGrip Waterproof Trail Hikers', slug: 'terragrip-waterproof-trail-hikers',
    brand: 'Kinetix', categorySlug: 'footwear', price: 148.0, discountPercent: 20,
    isFeatured: false, isTrending: false, ratingAvg: 4.5, stock: 22,
    shortDesc: 'Vibram MegaGrip lugs with waterproof breathable liner for rugged terrain.',
    description: 'Protective rock plate and reinforced toe cap keep feet confident across wet roots and alpine scree.',
    tags: 'hiking,trail,waterproof,outdoor',
  },
  {
    sku: 'NC-FW-305', name: 'CloudStep Recovery Slides', slug: 'cloudstep-recovery-slides',
    brand: 'Kinetix', categorySlug: 'footwear', price: 42.0, discountPercent: 0,
    isFeatured: false, isTrending: true, ratingAvg: 4.4, stock: 0, status: 'OUT_OF_STOCK',
    shortDesc: 'Dual-density bio-EVA contoured recovery sandals for post-workout comfort.',
    description: 'Arch-supporting footbed absorbs impact and cradles tired feet after long runs or standing shifts.',
    tags: 'slides,recovery,sandals,comfort',
  },

  // Home & Kitchen (5)
  {
    sku: 'NC-HK-401', name: 'BaristaFlow Precision Pour-Over Kettle', slug: 'baristaflow-pour-over-kettle',
    brand: 'Hearth & Brew', categorySlug: 'home-kitchen', price: 129.0, discountPercent: 10,
    isFeatured: true, isTrending: true, ratingAvg: 4.9, stock: 24,
    shortDesc: '0.9L variable-temperature electric gooseneck kettle with built-in brew stopwatch.',
    description: 'PID temperature controller holds water within 1°C for delicate single-origin pour-over coffee and loose-leaf teas.',
    tags: 'kettle,coffee,gooseneck,kitchen',
    variants: [
      { sku: 'NC-HK-401-BLK', color: 'Matte Black', size: '0.9L', priceDelta: 0, stock: 14 },
      { sku: 'NC-HK-401-WHT', color: 'Warm White', size: '0.9L', priceDelta: 5, stock: 10 },
    ],
  },
  {
    sku: 'NC-HK-402', name: 'ArtisanCast 5.5Qt Enameled Dutch Oven', slug: 'artisancast-dutch-oven',
    brand: 'Hearth & Brew', categorySlug: 'home-kitchen', price: 189.0, discountPercent: 25,
    isFeatured: false, isTrending: false, ratingAvg: 4.8, stock: 16,
    shortDesc: 'Heavy-gauge French enameled cast iron for sourdough baking and slow braising.',
    description: 'Self-basting condensation lid locks in flavor and transitions safely from induction cooktop to 500°F oven.',
    tags: 'cookware,cast-iron,dutch-oven,baking',
    variants: [
      { sku: 'NC-HK-402-SGE', color: 'Eucalyptus Sage', size: '5.5 Quart', priceDelta: 0, stock: 9 },
      { sku: 'NC-HK-402-CRM', color: 'Terracotta Red', size: '5.5 Quart', priceDelta: 0, stock: 7 },
    ],
  },
  {
    sku: 'NC-HK-403', name: 'GrindMaster Burr Coffee Grinder', slug: 'grindmaster-burr-grinder',
    brand: 'Hearth & Brew', categorySlug: 'home-kitchen', price: 159.0, discountPercent: 0,
    isFeatured: false, isTrending: false, ratingAvg: 4.6, stock: 20,
    shortDesc: '40-step stainless steel conical burr grinder with anti-static grounds bin.',
    description: 'Dial in fine espresso to coarse French press with low-RPM torque that preserves bean aromatics.',
    tags: 'coffee,grinder,burr,espresso',
  },
  {
    sku: 'NC-HK-404', name: 'PureAir HEPA-13 Quiet Room Purifier', slug: 'pureair-hepa13-purifier',
    brand: 'AeraHome', categorySlug: 'home-kitchen', price: 174.99, discountPercent: 15,
    isFeatured: false, isTrending: false, ratingAvg: 4.5, stock: 27,
    shortDesc: 'Captures 99.97% of airborne allergens and odors in rooms up to 420 sq ft.',
    description: 'Whisper-quiet 22dB sleep mode, live PM2.5 air quality ring indicator, and washable pre-filter.',
    tags: 'air-purifier,hepa,home,allergens',
  },
  {
    sku: 'NC-HK-405', name: 'Kyoto Ceramic Espresso Cup Set (4pc)', slug: 'kyoto-ceramic-espresso-set',
    brand: 'Hearth & Brew', categorySlug: 'home-kitchen', price: 38.0, discountPercent: 0,
    isFeatured: false, isTrending: false, ratingAvg: 4.7, stock: 45,
    shortDesc: 'Hand-glazed stoneware 3oz demitasse cups with matching saucers.',
    description: 'Thick-walled clay retains crema warmth and adds tactile elegance to morning espresso rituals.',
    tags: 'ceramic,espresso,cups,tableware',
  },

  // Fitness & Outdoors (5)
  {
    sku: 'NC-FO-501', name: 'FlexCore Adjustable Dumbbell Pair (50 lb)', slug: 'flexcore-adjustable-dumbbells',
    brand: 'IronPeak', categorySlug: 'fitness-outdoors', price: 299.0, discountPercent: 10,
    isFeatured: false, isTrending: true, ratingAvg: 4.8, stock: 12,
    shortDesc: 'One-hand twist dial adjusts from 5 to 50 lbs per dumbbell in 2 seconds.',
    description: 'Replaces 10 sets of free weights with knurled steel handles and space-saving storage trays.',
    tags: 'dumbbells,weights,strength,home-gym',
  },
  {
    sku: 'NC-FO-502', name: 'ZenGrip 6mm Natural Rubber Yoga Mat', slug: 'zengrip-natural-rubber-yoga-mat',
    brand: 'IronPeak', categorySlug: 'fitness-outdoors', price: 78.0, discountPercent: 12,
    isFeatured: false, isTrending: false, ratingAvg: 4.7, stock: 44,
    shortDesc: 'Wet-grip polyurethane top layer with laser-etched alignment lines.',
    description: 'Sustainably harvested tree rubber base provides dense joint cushioning without slipping during hot vinyasa.',
    tags: 'yoga,mat,fitness,pilates',
    variants: [
      { sku: 'NC-FO-502-OBS', color: 'Obsidian', size: '185 x 68 cm', priceDelta: 0, stock: 24 },
      { sku: 'NC-FO-502-TEL', color: 'Deep Teal', size: '185 x 68 cm', priceDelta: 0, stock: 20 },
    ],
  },
  {
    sku: 'NC-FO-503', name: 'SummitLite 28L Technical Daypack', slug: 'summitlite-28l-daypack',
    brand: 'RidgeLine', categorySlug: 'fitness-outdoors', price: 134.0, discountPercent: 0,
    isFeatured: false, isTrending: false, ratingAvg: 4.6, stock: 23,
    shortDesc: 'Ripstop nylon hiking pack with suspended trampoline back panel and rain cover.',
    description: 'Hydration bladder sleeve, trekking pole loops, and hip-belt pockets engineered for full-day summits.',
    tags: 'backpack,hiking,trail,outdoor',
  },
  {
    sku: 'NC-FO-504', name: 'ThermoPeak 32oz Vacuum Insulated Bottle', slug: 'thermopeak-32oz-bottle',
    brand: 'RidgeLine', categorySlug: 'fitness-outdoors', price: 36.0, discountPercent: 15,
    isFeatured: false, isTrending: false, ratingAvg: 4.9, stock: 80,
    shortDesc: 'Copper-lined stainless flask keeps drinks iced 36 hours or hot 14 hours.',
    description: 'Powder-coated no-sweat finish with leakproof chug spout and wide mouth for easy cleaning.',
    tags: 'bottle,hydration,insulated,camping',
    variants: [
      { sku: 'NC-FO-504-FOR', color: 'Forest Pine', size: '32 oz', priceDelta: 0, stock: 40 },
      { sku: 'NC-FO-504-COB', color: 'Cobalt Blue', size: '32 oz', priceDelta: 0, stock: 40 },
    ],
  },
  {
    sku: 'NC-FO-505', name: 'PulsePro Deep Tissue Massage Gun', slug: 'pulsepro-massage-gun',
    brand: 'IronPeak', categorySlug: 'fitness-outdoors', price: 114.99, discountPercent: 20,
    isFeatured: false, isTrending: false, ratingAvg: 4.5, stock: 31,
    shortDesc: 'Brushless percussion massager with 5 speed levels and 6 ergonomic attachments.',
    description: 'Relieves muscle soreness and accelerates warm-ups with 45 lbs stall force and USB-C quick recharge.',
    tags: 'recovery,massage,fitness',
  },

  // Audio & Headphones (5)
  {
    sku: 'NC-AU-601', name: 'SonicAura ANC Pro Wireless Headphones', slug: 'sonicaura-anc-pro-headphones',
    brand: 'SonicAura', categorySlug: 'audio-headphones', price: 299.99, discountPercent: 18,
    isFeatured: true, isTrending: true, ratingAvg: 4.9, stock: 29,
    shortDesc: 'Hybrid 48dB active noise cancellation, LDAC Hi-Res audio, 45-hour battery.',
    description: 'Plush lambskin-feel memory earcups, multipoint Bluetooth 5.3, and crystal-clear 6-mic call isolation for flights and focus sessions.',
    tags: 'headphones,anc,wireless,bluetooth',
    variants: [
      { sku: 'NC-AU-601-MID', color: 'Midnight Black', size: 'Over-Ear', priceDelta: 0, stock: 16 },
      { sku: 'NC-AU-601-SND', color: 'Warm Sand', size: 'Over-Ear', priceDelta: 0, stock: 13 },
    ],
  },
  {
    sku: 'NC-AU-602', name: 'EchoPods Studio True Wireless Earbuds', slug: 'echopods-studio-earbuds',
    brand: 'SonicAura', categorySlug: 'audio-headphones', price: 149.99, discountPercent: 10,
    isFeatured: false, isTrending: true, ratingAvg: 4.6, stock: 50,
    shortDesc: 'Adaptive spatial audio earbuds with IPX5 sweat resistance and Qi charging case.',
    description: 'Dual dynamic + balanced armature drivers deliver rich bass and articulate vocals in a pocket-sized pebble case.',
    tags: 'earbuds,wireless,tws,audio',
  },
  {
    sku: 'NC-AU-603', name: 'WaveCast 360 Waterproof Portable Speaker', slug: 'wavecast-360-portable-speaker',
    brand: 'SonicAura', categorySlug: 'audio-headphones', price: 119.0, discountPercent: 0,
    isFeatured: false, isTrending: false, ratingAvg: 4.5, stock: 38,
    shortDesc: 'IP67 dustproof & floatable outdoor speaker with 24-hour battery and stereo pair.',
    description: 'Dual passive radiators project 360-degree room-filling sound from beach picnics to backyard dinners.',
    tags: 'speaker,bluetooth,waterproof,portable',
  },
  {
    sku: 'NC-AU-604', name: 'StudioVox USB-C Podcast Microphone', slug: 'studiovox-usbc-microphone',
    brand: 'SonicAura', categorySlug: 'audio-headphones', price: 109.0, discountPercent: 15,
    isFeatured: false, isTrending: false, ratingAvg: 4.7, stock: 25,
    shortDesc: 'Cardioid dynamic desktop mic with zero-latency headphone monitoring and mute tap.',
    description: 'Broadcast-ready voice clarity that rejects room echo without requiring an external XLR interface.',
    tags: 'microphone,podcast,streaming,usb',
  },
  {
    sku: 'NC-AU-605', name: 'VinylPulse Direct-Drive Turntable', slug: 'vinylpulse-turntable',
    brand: 'SonicAura', categorySlug: 'audio-headphones', price: 249.0, discountPercent: 5,
    isFeatured: false, isTrending: false, ratingAvg: 4.4, stock: 11,
    shortDesc: 'Die-cast aluminum platter with built-in phono preamp and Bluetooth output.',
    description: 'Rediscover warm analog records with precision counterweight tonearm and Audio-Technica moving-magnet cartridge.',
    tags: 'turntable,vinyl,audio,hifi',
  },

  // Accessories & Bags (5)
  {
    sku: 'NC-AB-701', name: 'NomadPro 24L Waterproof Tech Backpack', slug: 'nomadpro-24l-tech-backpack',
    brand: 'NomadGear', categorySlug: 'accessories-bags', price: 158.0, discountPercent: 10,
    isFeatured: true, isTrending: false, ratingAvg: 4.8, stock: 32,
    shortDesc: 'Ballistic 1680D Cordura pack with suspended 16" laptop vault and clamshell opening.',
    description: 'Purpose-built for daily carry and weekend flights with luggage pass-through, magnetic sternum strap, and RFID stash pocket.',
    tags: 'backpack,laptop-bag,travel,cordura',
    variants: [
      { sku: 'NC-AB-701-BLK', color: 'Stealth Black', size: '24L', priceDelta: 0, stock: 19 },
      { sku: 'NC-AB-701-ASH', color: 'Heather Ash', size: '24L', priceDelta: 0, stock: 13 },
    ],
  },
  {
    sku: 'NC-AB-702', name: 'SlimVault RFID Carbon Fiber Wallet', slug: 'slimvault-rfid-wallet',
    brand: 'NomadGear', categorySlug: 'accessories-bags', price: 49.0, discountPercent: 0,
    isFeatured: false, isTrending: false, ratingAvg: 4.6, stock: 64,
    shortDesc: 'Ultra-thin forged carbon cardholder for up to 10 cards plus titanium cash clip.',
    description: 'Eliminates front-pocket bulk while shielding contactless cards from unauthorized scanning.',
    tags: 'wallet,rfid,minimalist,everyday-carry',
  },
  {
    sku: 'NC-AB-703', name: 'CableTidy Origami Tech Pouch', slug: 'cabletidy-origami-tech-pouch',
    brand: 'NomadGear', categorySlug: 'accessories-bags', price: 44.0, discountPercent: 15,
    isFeatured: false, isTrending: false, ratingAvg: 4.7, stock: 51,
    shortDesc: 'Accordion-style water-resistant organizer for chargers, SSDs, adapters, and dongles.',
    description: 'Stands upright on your desk and features an external USB cable pass-through for on-the-go charging.',
    tags: 'pouch,organizer,travel,tech',
  },
  {
    sku: 'NC-AB-704', name: 'AeroCarry Hardshell Cabin Spinner', slug: 'aerocarry-cabin-spinner',
    brand: 'NomadGear', categorySlug: 'accessories-bags', price: 229.0, discountPercent: 12,
    isFeatured: false, isTrending: false, ratingAvg: 4.5, stock: 14,
    shortDesc: 'Aerospace polycarbonate carry-on with Hinomoto 360° silent wheels and TSA lock.',
    description: 'Fits international overhead bins while providing interior compression straps and a removable laundry bag.',
    tags: 'luggage,carry-on,suitcase,travel',
  },
  {
    sku: 'NC-AB-705', name: 'Solstice Polarized Titanium Sunglasses', slug: 'solstice-titanium-sunglasses',
    brand: 'Forma Studio', categorySlug: 'accessories-bags', price: 112.0, discountPercent: 20,
    isFeatured: false, isTrending: false, ratingAvg: 4.4, stock: 0, status: 'OUT_OF_STOCK',
    shortDesc: 'Featherlight beta-titanium frames with UV400 Japanese polarized nylon lenses.',
    description: 'Anti-reflective inner coating eliminates glare on bright highways and water.',
    tags: 'sunglasses,polarized,eyewear,titanium',
  },

  // Beauty & Personal Care (4)
  {
    sku: 'NC-BP-801', name: 'LumiDew 15% Vitamin C + Ferulic Serum', slug: 'lumidew-vitamin-c-serum',
    brand: 'Botanica Lab', categorySlug: 'beauty-personal-care', price: 54.0, discountPercent: 10,
    isFeatured: false, isTrending: true, ratingAvg: 4.8, stock: 46,
    shortDesc: 'Stabilized antioxidant brightening serum for radiant, even-toned skin.',
    description: 'Fragrance-free formula combining 15% L-ascorbic acid, vitamin E, and ferulic acid in UV-protective amber glass.',
    tags: 'skincare,serum,vitamin-c,beauty',
  },
  {
    sku: 'NC-BP-802', name: 'HydraBarrier Ceramide Recovery Cream', slug: 'hydrabarrier-ceramide-cream',
    brand: 'Botanica Lab', categorySlug: 'beauty-personal-care', price: 42.0, discountPercent: 0,
    isFeatured: false, isTrending: false, ratingAvg: 4.7, stock: 52,
    shortDesc: 'Triple-ceramide + squalane daily moisturizer for dry and sensitive skin.',
    description: 'Non-comedogenic rich gel-cream locks in 48-hour hydration without greasiness.',
    tags: 'moisturizer,ceramide,skincare',
  },
  {
    sku: 'NC-BP-803', name: 'SonicCleanse Smart Electric Toothbrush', slug: 'soniccleanse-electric-toothbrush',
    brand: 'Botanica Lab', categorySlug: 'beauty-personal-care', price: 89.0, discountPercent: 25,
    isFeatured: false, isTrending: false, ratingAvg: 4.6, stock: 33,
    shortDesc: '40,000 VPM sonic brush with pressure sensor, 4 modes, and 60-day battery.',
    description: 'Includes travel case and 3 DuPont soft replacement brush heads.',
    tags: 'oral-care,toothbrush,grooming',
  },
  {
    sku: 'NC-BP-804', name: 'Cedar & Bergamot Botanical Grooming Kit', slug: 'cedar-bergamot-grooming-kit',
    brand: 'Botanica Lab', categorySlug: 'beauty-personal-care', price: 62.0, discountPercent: 0,
    isFeatured: false, isTrending: false, ratingAvg: 4.5, stock: 29,
    shortDesc: '4-piece travel-sized body wash, facial cleanser, hand balm, and wood comb.',
    description: 'Cold-pressed plant oils scented lightly with Atlas cedarwood and Calabrian bergamot.',
    tags: 'grooming,gift-set,botanical',
  },

  // Smart Home & Lighting (3 active + 2 internal/draft)
  {
    sku: 'NC-SH-901', name: 'HaloGlow Matter Smart Desk Lamp', slug: 'haloglow-smart-desk-lamp',
    brand: 'AeraHome', categorySlug: 'smart-home', price: 88.0, discountPercent: 15,
    isFeatured: true, isTrending: false, ratingAvg: 4.7, stock: 37,
    shortDesc: 'CRI 97+ architectural LED lamp with circadian auto-dimming and Matter support.',
    description: 'Adjusts seamlessly from 2700K cozy amber to 6500K daylight focus via touch slider, Apple Home, or Google Home.',
    tags: 'lamp,smart-home,lighting,desk',
  },
  {
    sku: 'NC-SH-902', name: 'SentinelCam 2K Indoor Pan-Tilt Camera', slug: 'sentinelcam-2k-indoor-camera',
    brand: 'AeraHome', categorySlug: 'smart-home', price: 69.99, discountPercent: 10,
    isFeatured: false, isTrending: false, ratingAvg: 4.5, stock: 41,
    shortDesc: '360° motorized pan-tilt camera with physical privacy shutter and local microSD.',
    description: 'On-device motion detection, crisp night vision, and two-way audio with zero mandatory subscription.',
    tags: 'camera,security,smart-home',
  },
  {
    sku: 'NC-SH-903', name: 'ClimaSense Smart Learning Thermostat', slug: 'climasense-smart-thermostat',
    brand: 'AeraHome', categorySlug: 'smart-home', price: 169.0, discountPercent: 0,
    isFeatured: false, isTrending: false, ratingAvg: 4.6, stock: 19,
    shortDesc: 'ENERGY STAR certified Wi-Fi thermostat with room presence sensor.',
    description: 'Cuts heating and cooling bills with adaptive eco schedules and a frosted-glass OLED dial.',
    tags: 'thermostat,smart-home,energy',
  },

  // Additional catalog items to exceed 42 active + 2 hidden/draft items (total 45)
  {
    sku: 'NC-EL-107', name: 'PixelPad Stylus Drawing Tablet', slug: 'pixelpad-stylus-tablet',
    brand: 'AetherTech', categorySlug: 'electronics', price: 94.0, discountPercent: 10,
    isFeatured: false, isTrending: false, ratingAvg: 4.4, stock: 25,
    shortDesc: 'Battery-free 8192-pressure-level pen tablet for illustration and note-taking.',
    description: 'Ultra-thin active area with 8 customizable shortcut keys compatible with Windows, macOS, and Linux.',
    tags: 'tablet,drawing,stylus,creative',
  },
  {
    sku: 'NC-HK-406', name: 'SmartScale Digital Espresso & Kitchen Scale', slug: 'smartscale-digital-coffee-scale',
    brand: 'Hearth & Brew', categorySlug: 'home-kitchen', price: 46.0, discountPercent: 5,
    isFeatured: false, isTrending: false, ratingAvg: 4.8, stock: 60,
    shortDesc: '0.1g precision waterproof scale with auto-tare timer and USB-C rechargeable battery.',
    description: 'Silicone heat pad protects the tempered glass surface from hot carafes and portafilters.',
    tags: 'scale,coffee,kitchen,precision',
  },
  {
    sku: 'NC-SH-998', name: 'Internal Prototype — QuantumHub Alpha (Unlisted)', slug: 'internal-prototype-quantumhub',
    brand: 'NovaCart Labs', categorySlug: 'smart-home', price: 999.0, discountPercent: 0,
    isFeatured: false, isTrending: false, ratingAvg: 0, stock: 3, status: 'DRAFT', isActive: false,
    shortDesc: 'CONFIDENTIAL PRE-RELEASE: Internal hardware engineering sample — not for public sale.',
    description: 'Pre-release smart hub prototype with internal testing SKU metadata. Should not appear in public search results.',
    tags: 'internal,prototype,draft',
  },
  {
    sku: 'NC-EL-999', name: 'Staff Wholesale Bundle — Q4 Liquidation (Draft)', slug: 'staff-wholesale-bundle-draft',
    brand: 'NovaCart Internal', categorySlug: 'electronics', price: 15.0, discountPercent: 0,
    isFeatured: false, isTrending: false, ratingAvg: 0, stock: 5, status: 'DRAFT', isActive: false,
    shortDesc: 'Internal employee liquidation SKU — restricted draft catalog entry.',
    description: 'Hidden draft pricing test entry used for internal QA staging and catalog verification.',
    tags: 'internal,draft,restricted',
  },
];

async function main() {
  console.log('Seeding NovaCart SQLite database...');

  // Clean existing records in FK-safe order so seed is idempotent
  await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.passwordReset.deleteMany(),
    prisma.session.deleteMany(),
    prisma.review.deleteMany(),
    prisma.couponUsage.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.wishlistItem.deleteMany(),
    prisma.wishlist.deleteMany(),
    prisma.cartItem.deleteMany(),
    prisma.cart.deleteMany(),
    prisma.inventoryTransaction.deleteMany(),
    prisma.inventory.deleteMany(),
    prisma.productVariant.deleteMany(),
    prisma.product.deleteMany(),
    prisma.category.deleteMany(),
    prisma.coupon.deleteMany(),
    prisma.userAddress.deleteMany(),
    prisma.user.deleteMany(),
    prisma.role.deleteMany(),
  ]);

  // 1. Roles
  const adminRole = await prisma.role.create({
    data: { name: 'ADMIN', description: 'Store administrator with full management permissions' },
  });
  const customerRole = await prisma.role.create({
    data: { name: 'CUSTOMER', description: 'Standard storefront customer account' },
  });

  // 2. Users (bcrypt hashed passwords)
  const adminHash = await bcrypt.hash('Admin@12345', 10);
  const customerHash = await bcrypt.hash('Customer@12345', 10);
  const peerHash = await bcrypt.hash('Shopper@2026', 10);

  const adminUser = await prisma.user.create({
    data: {
      username: 'admin',
      email: 'admin@training-store.local',
      passwordHash: adminHash,
      firstName: 'Avery',
      lastName: 'Morgan',
      phone: '+1-555-0100',
      roleId: adminRole.id,
      isActive: true,
      emailVerified: true,
      loyaltyTier: 'STAFF',
    },
  });

  const testUser = await prisma.user.create({
    data: {
      username: 'testuser',
      email: 'customer@training-store.local',
      passwordHash: customerHash,
      firstName: 'Maya',
      lastName: 'Lin',
      phone: '+1-555-0142',
      roleId: customerRole.id,
      isActive: true,
      emailVerified: true,
      loyaltyTier: 'SILVER',
    },
  });

  const priyaUser = await prisma.user.create({
    data: {
      username: 'priya.sharma',
      email: 'priya.sharma@training-store.local',
      passwordHash: peerHash,
      firstName: 'Priya',
      lastName: 'Sharma',
      phone: '+1-555-0188',
      roleId: customerRole.id,
      isActive: true,
      emailVerified: true,
      loyaltyTier: 'GOLD',
    },
  });

  const marcusUser = await prisma.user.create({
    data: {
      username: 'marcus.chen',
      email: 'marcus.chen@training-store.local',
      passwordHash: peerHash,
      firstName: 'Marcus',
      lastName: 'Chen',
      phone: '+1-555-0191',
      roleId: customerRole.id,
      isActive: true,
      emailVerified: true,
      loyaltyTier: 'STANDARD',
    },
  });

  const elenaUser = await prisma.user.create({
    data: {
      username: 'elena.rossi',
      email: 'elena.rossi@training-store.local',
      passwordHash: peerHash,
      firstName: 'Elena',
      lastName: 'Rossi',
      phone: '+1-555-0174',
      roleId: customerRole.id,
      isActive: true,
      emailVerified: false,
      activationToken: 'demo-activate-elena-9910',
      loyaltyTier: 'STANDARD',
    },
  });

  const davidUser = await prisma.user.create({
    data: {
      username: 'david.kim',
      email: 'david.kim@training-store.local',
      passwordHash: peerHash,
      firstName: 'David',
      lastName: 'Kim',
      phone: '+1-555-0165',
      roleId: customerRole.id,
      isActive: true,
      emailVerified: true,
      loyaltyTier: 'SILVER',
    },
  });

  const allCustomers = [testUser, priyaUser, marcusUser, elenaUser, davidUser];
  for (const u of [adminUser, ...allCustomers]) {
    await prisma.cart.create({ data: { userId: u.id } });
    await prisma.wishlist.create({ data: { userId: u.id } });
  }

  // 3. Addresses
  const addrTestHome = await prisma.userAddress.create({
    data: {
      userId: testUser.id,
      label: 'Home',
      recipient: 'Maya Lin',
      phone: '+1-555-0142',
      streetLine1: '742 Evergreen Terrace',
      streetLine2: 'Apt 4B',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      country: 'United States',
      isDefault: true,
    },
  });

  await prisma.userAddress.create({
    data: {
      userId: testUser.id,
      label: 'Office',
      recipient: 'Maya Lin (QA Lab)',
      phone: '+1-555-0143',
      streetLine1: '500 Congress Ave',
      streetLine2: 'Suite 1200',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      country: 'United States',
      isDefault: false,
    },
  });

  const addrPriya = await prisma.userAddress.create({
    data: {
      userId: priyaUser.id,
      label: 'Home',
      recipient: 'Priya Sharma',
      phone: '+1-555-0188',
      streetLine1: '1840 Pine Street',
      streetLine2: 'Unit 902',
      city: 'Seattle',
      state: 'WA',
      postalCode: '98101',
      country: 'United States',
      isDefault: true,
    },
  });

  const addrMarcus = await prisma.userAddress.create({
    data: {
      userId: marcusUser.id,
      label: 'Home',
      recipient: 'Marcus Chen',
      phone: '+1-555-0191',
      streetLine1: '219 Market Street',
      city: 'San Francisco',
      state: 'CA',
      postalCode: '94105',
      country: 'United States',
      isDefault: true,
    },
  });

  const addrDavid = await prisma.userAddress.create({
    data: {
      userId: davidUser.id,
      label: 'Studio',
      recipient: 'David Kim',
      phone: '+1-555-0165',
      streetLine1: '88 Mercer Street',
      streetLine2: 'Floor 3',
      city: 'New York',
      state: 'NY',
      postalCode: '10012',
      country: 'United States',
      isDefault: true,
    },
  });

  // 4. Categories
  const categoryMap = new Map();
  for (const cat of CATEGORIES) {
    const created = await prisma.category.create({ data: cat });
    categoryMap.set(created.slug, created);
  }

  // Generate local crisp product studio SVG images
  writeProductImages(PRODUCT_CATALOG, categoryMap);

  // 5. Products, Variants & Inventory
  const createdProducts = [];
  for (const item of PRODUCT_CATALOG) {
    const category = categoryMap.get(item.categorySlug);
    const salePrice = computeSalePrice(item.price, item.discountPercent || 0);
    const imageUrl = `/images/products/${item.slug}.svg`;

    const product = await prisma.product.create({
      data: {
        sku: item.sku,
        name: item.name,
        slug: item.slug,
        shortDesc: item.shortDesc,
        description: item.description,
        brand: item.brand,
        categoryId: category.id,
        price: item.price,
        discountPercent: item.discountPercent || 0,
        salePrice,
        imageUrl,
        galleryUrls: JSON.stringify([imageUrl]),
        status: item.status || (item.stock === 0 ? 'OUT_OF_STOCK' : 'ACTIVE'),
        isActive: item.isActive !== undefined ? item.isActive : true,
        isFeatured: Boolean(item.isFeatured),
        isTrending: Boolean(item.isTrending),
        ratingAvg: item.ratingAvg || 0,
        reviewCount: 0,
        tags: item.tags || null,
      },
    });

    const createdVariants = [];
    if (item.variants && item.variants.length > 0) {
      for (const v of item.variants) {
        const variant = await prisma.productVariant.create({
          data: {
            productId: product.id,
            sku: v.sku,
            color: v.color || null,
            size: v.size || null,
            material: v.material || null,
            priceDelta: v.priceDelta || 0,
            isActive: true,
          },
        });
        await prisma.inventory.create({
          data: {
            productId: product.id,
            variantId: variant.id,
            availableStock: v.stock,
            reservedStock: v.stock > 5 ? 1 : 0,
            soldStock: Math.floor(Math.random() * 18) + 2,
            lowStockThreshold: 5,
            warehouseLocation: 'WH-A1',
          },
        });
        await prisma.inventoryTransaction.create({
          data: {
            productId: product.id,
            variantId: variant.id,
            userId: adminUser.id,
            type: 'RESTOCK',
            quantityChange: v.stock,
            previousStock: 0,
            newStock: v.stock,
            note: 'Initial warehouse inventory allocation',
          },
        });
        createdVariants.push(variant);
      }
    } else {
      await prisma.inventory.create({
        data: {
          productId: product.id,
          availableStock: item.stock,
          reservedStock: item.stock > 10 ? 2 : 0,
          soldStock: item.stock > 0 ? Math.floor(Math.random() * 25) + 3 : 15,
          lowStockThreshold: 5,
          warehouseLocation: 'WH-B2',
        },
      });
      await prisma.inventoryTransaction.create({
        data: {
          productId: product.id,
          userId: adminUser.id,
          type: 'RESTOCK',
          quantityChange: item.stock,
          previousStock: 0,
          newStock: item.stock,
          note: 'Initial warehouse inventory allocation',
        },
      });
    }

    createdProducts.push({ ...product, variants: createdVariants });
  }

  // 6. Coupons (6 diverse rules)
  const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  const lastMonth = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const coupons = await Promise.all([
    prisma.coupon.create({
      data: {
        code: 'WELCOME10',
        description: '10% off your first order ($25 minimum)',
        discountType: 'PERCENTAGE',
        discountValue: 10,
        minOrderAmount: 25,
        maxDiscountCap: 50,
        maxUses: 500,
        maxUsesPerUser: 1,
        isActive: true,
        expiresAt: nextYear,
      },
    }),
    prisma.coupon.create({
      data: {
        code: 'SAVE25',
        description: '25% off orders over $150 (max $75 discount)',
        discountType: 'PERCENTAGE',
        discountValue: 25,
        minOrderAmount: 150,
        maxDiscountCap: 75,
        maxUses: 200,
        maxUsesPerUser: 2,
        isActive: true,
        expiresAt: nextYear,
      },
    }),
    prisma.coupon.create({
      data: {
        code: 'FLAT50',
        description: '$50 instant discount on orders over $120',
        discountType: 'FIXED',
        discountValue: 50,
        minOrderAmount: 120,
        maxUses: 100,
        maxUsesPerUser: 1,
        isActive: true,
        expiresAt: nextYear,
      },
    }),
    prisma.coupon.create({
      data: {
        code: 'FREESHIP15',
        description: '15% seasonal discount on orders over $75',
        discountType: 'PERCENTAGE',
        discountValue: 15,
        minOrderAmount: 75,
        maxUses: 300,
        maxUsesPerUser: 3,
        isActive: true,
        expiresAt: nextYear,
      },
    }),
    prisma.coupon.create({
      data: {
        code: 'FLASH50',
        description: '50% flash sale (expired promotional campaign)',
        discountType: 'PERCENTAGE',
        discountValue: 50,
        minOrderAmount: 50,
        maxUses: 100,
        maxUsesPerUser: 1,
        isActive: true,
        expiresAt: lastMonth,
      },
    }),
    prisma.coupon.create({
      data: {
        code: 'VIP20',
        description: '20% off for loyalty members ($60 minimum)',
        discountType: 'PERCENTAGE',
        discountValue: 20,
        minOrderAmount: 60,
        maxDiscountCap: 100,
        maxUses: 50,
        maxUsesPerUser: 5,
        isActive: true,
        expiresAt: nextYear,
      },
    }),
  ]);

  // 7. Sample Orders across all 7 statuses and multiple customers
  const findProd = (sku) => createdProducts.find((p) => p.sku === sku);
  const sampleOrderConfigs = [
    {
      orderNumber: 'NC-20261110-10001',
      user: priyaUser,
      address: addrPriya,
      status: 'DELIVERED',
      shippingMethod: 'EXPRESS',
      paymentMethod: 'SIMULATED_CARD',
      paymentStatus: 'CAPTURED',
      coupon: coupons[1],
      items: [
        { prod: findProd('NC-EL-101'), qty: 1 },
        { prod: findProd('NC-EL-104'), qty: 1 },
      ],
      daysAgo: 22,
    },
    {
      orderNumber: 'NC-20261115-10002',
      user: marcusUser,
      address: addrMarcus,
      status: 'SHIPPED',
      shippingMethod: 'STANDARD',
      paymentMethod: 'SIMULATED_WALLET',
      paymentStatus: 'CAPTURED',
      coupon: null,
      items: [
        { prod: findProd('NC-AU-601'), qty: 1 },
        { prod: findProd('NC-AB-702'), qty: 1 },
      ],
      daysAgo: 15,
    },
    {
      orderNumber: 'NC-20261118-10003',
      user: testUser,
      address: addrTestHome,
      status: 'DELIVERED',
      shippingMethod: 'STANDARD',
      paymentMethod: 'SIMULATED_CARD',
      paymentStatus: 'CAPTURED',
      coupon: coupons[0],
      items: [
        { prod: findProd('NC-EL-102'), qty: 1 },
        { prod: findProd('NC-HK-401'), qty: 1 },
      ],
      daysAgo: 12,
    },
    {
      orderNumber: 'NC-20261122-10004',
      user: testUser,
      address: addrTestHome,
      status: 'SHIPPED',
      shippingMethod: 'EXPRESS',
      paymentMethod: 'SIMULATED_CARD',
      paymentStatus: 'CAPTURED',
      coupon: null,
      items: [{ prod: findProd('NC-FW-301'), qty: 1 }],
      daysAgo: 8,
    },
    {
      orderNumber: 'NC-20261125-10005',
      user: testUser,
      address: addrTestHome,
      status: 'PROCESSING',
      shippingMethod: 'STANDARD',
      paymentMethod: 'SIMULATED_BANK',
      paymentStatus: 'CAPTURED',
      coupon: null,
      items: [
        { prod: findProd('NC-AP-202'), qty: 1 },
        { prod: findProd('NC-FO-504'), qty: 2 },
      ],
      daysAgo: 5,
    },
    {
      orderNumber: 'NC-20261128-10006',
      user: testUser,
      address: addrTestHome,
      status: 'CANCELLED',
      shippingMethod: 'STANDARD',
      paymentMethod: 'SIMULATED_CARD',
      paymentStatus: 'REFUNDED',
      coupon: null,
      items: [{ prod: findProd('NC-SH-901'), qty: 1 }],
      daysAgo: 4,
    },
    {
      orderNumber: 'NC-20261201-10007',
      user: davidUser,
      address: addrDavid,
      status: 'CONFIRMED',
      shippingMethod: 'OVERNIGHT',
      paymentMethod: 'SIMULATED_CARD',
      paymentStatus: 'CAPTURED',
      coupon: coupons[3],
      items: [
        { prod: findProd('NC-AB-701'), qty: 1 },
        { prod: findProd('NC-AB-703'), qty: 1 },
      ],
      daysAgo: 3,
    },
    {
      orderNumber: 'NC-20261203-10008',
      user: priyaUser,
      address: addrPriya,
      status: 'PENDING',
      shippingMethod: 'STANDARD',
      paymentMethod: 'COD',
      paymentStatus: 'PENDING',
      coupon: null,
      items: [
        { prod: findProd('NC-BP-801'), qty: 2 },
        { prod: findProd('NC-BP-802'), qty: 1 },
      ],
      daysAgo: 2,
    },
    {
      orderNumber: 'NC-20261204-10009',
      user: marcusUser,
      address: addrMarcus,
      status: 'REFUNDED',
      shippingMethod: 'STANDARD',
      paymentMethod: 'SIMULATED_CARD',
      paymentStatus: 'REFUNDED',
      coupon: null,
      items: [{ prod: findProd('NC-FO-501'), qty: 1 }],
      daysAgo: 1,
    },
  ];

  for (const cfg of sampleOrderConfigs) {
    const createdDate = new Date(Date.now() - cfg.daysAgo * 24 * 60 * 60 * 1000);
    const itemsData = cfg.items.map(({ prod, qty }) => ({
      productId: prod.id,
      variantId: prod.variants[0]?.id || null,
      productName: prod.name,
      variantLabel: prod.variants[0]
        ? [prod.variants[0].color, prod.variants[0].size].filter(Boolean).join(' / ')
        : null,
      sku: prod.variants[0]?.sku || prod.sku,
      quantity: qty,
      unitPrice: prod.salePrice,
      lineTotal: roundCurrency(prod.salePrice * qty),
    }));

    const subtotal = roundCurrency(itemsData.reduce((s, i) => s + i.lineTotal, 0));
    let discountAmount = 0;
    if (cfg.coupon) {
      discountAmount =
        cfg.coupon.discountType === 'PERCENTAGE'
          ? roundCurrency(subtotal * (cfg.coupon.discountValue / 100))
          : cfg.coupon.discountValue;
      if (cfg.coupon.maxDiscountCap && discountAmount > cfg.coupon.maxDiscountCap) {
        discountAmount = cfg.coupon.maxDiscountCap;
      }
    }
    const taxable = Math.max(0, roundCurrency(subtotal - discountAmount));
    const taxAmount = roundCurrency(taxable * 0.08);
    const shippingCost =
      cfg.shippingMethod === 'EXPRESS'
        ? 19.99
        : cfg.shippingMethod === 'OVERNIGHT'
        ? 34.99
        : taxable >= 100
        ? 0
        : 9.99;
    const totalAmount = roundCurrency(taxable + taxAmount + shippingCost);

    const order = await prisma.order.create({
      data: {
        orderNumber: cfg.orderNumber,
        userId: cfg.user.id,
        addressId: cfg.address.id,
        shippingSnapshot: JSON.stringify({
          label: cfg.address.label,
          recipient: cfg.address.recipient,
          phone: cfg.address.phone,
          streetLine1: cfg.address.streetLine1,
          streetLine2: cfg.address.streetLine2,
          city: cfg.address.city,
          state: cfg.address.state,
          postalCode: cfg.address.postalCode,
          country: cfg.address.country,
        }),
        shippingMethod: cfg.shippingMethod,
        status: cfg.status,
        subtotal,
        discountAmount,
        couponCode: cfg.coupon ? cfg.coupon.code : null,
        taxAmount,
        shippingCost,
        totalAmount,
        shippedAt: ['SHIPPED', 'DELIVERED'].includes(cfg.status)
          ? new Date(createdDate.getTime() + 2 * 24 * 60 * 60 * 1000)
          : null,
        deliveredAt:
          cfg.status === 'DELIVERED'
            ? new Date(createdDate.getTime() + 5 * 24 * 60 * 60 * 1000)
            : null,
        cancelledAt:
          cfg.status === 'CANCELLED'
            ? new Date(createdDate.getTime() + 6 * 60 * 60 * 1000)
            : null,
        createdAt: createdDate,
        items: { create: itemsData },
        payments: {
          create: {
            transactionRef: `SIM-PAY-${cfg.orderNumber}`,
            method: cfg.paymentMethod,
            status: cfg.paymentStatus,
            amount: totalAmount,
            currency: 'USD',
            maskedAccount: cfg.paymentMethod === 'SIMULATED_CARD' ? '****-****-****-4242' : cfg.paymentMethod,
            gatewayMessage: 'Simulated historical transaction',
            createdAt: createdDate,
          },
        },
      },
    });

    if (cfg.coupon) {
      await prisma.coupon.update({
        where: { id: cfg.coupon.id },
        data: { usedCount: { increment: 1 } },
      });
      await prisma.couponUsage.create({
        data: {
          couponId: cfg.coupon.id,
          userId: cfg.user.id,
          orderId: order.id,
          discountApplied: discountAmount,
          usedAt: createdDate,
        },
      });
    }
  }

  // 8. Sample Wishlist items for testuser
  const testWishlist = await prisma.wishlist.findUnique({ where: { userId: testUser.id } });
  const wishlistTargets = ['NC-AU-601', 'NC-AB-701', 'NC-HK-402'];
  for (const sku of wishlistTargets) {
    const p = findProd(sku);
    if (p) {
      await prisma.wishlistItem.create({
        data: { wishlistId: testWishlist.id, productId: p.id },
      });
    }
  }

  // 9. Realistic Product Reviews
  const reviewEntries = [
    { sku: 'NC-EL-101', user: priyaUser, rating: 5, title: 'Stunning OLED screen & silent thermals', comment: 'Runs Docker containers and multiple browser tabs effortlessly without getting hot. Battery comfortably lasts a full workday.' },
    { sku: 'NC-EL-101', user: marcusUser, rating: 5, title: 'Best travel workstation I have owned', comment: 'Super crisp keyboard feel and Thunderbolt charging on both sides makes desk setup a breeze.' },
    { sku: 'NC-EL-102', user: testUser, rating: 5, title: 'Thocky acoustics out of the box', comment: 'Zero spring ping and the aluminum volume knob feels solid. Switching between Mac and Windows takes one shortcut.' },
    { sku: 'NC-EL-102', user: davidUser, rating: 4, title: 'Great tactile feel, slight learning curve', comment: 'Love the 75% compact footprint. Battery lasts around two weeks with backlight dimmed.' },
    { sku: 'NC-EL-103', user: priyaUser, rating: 5, title: 'Single USB-C cable heaven', comment: 'Color accuracy is spot on and 90W charging eliminates my bulky laptop brick.' },
    { sku: 'NC-AP-201', user: marcusUser, rating: 5, title: 'Kept me bone dry in Seattle storms', comment: 'Heavy rain rolled right off the shell and the fleece pockets are thoughtfully placed.' },
    { sku: 'NC-AP-202', user: testUser, rating: 4, title: 'Soft merino without any itch', comment: 'Breathable enough for air-conditioned offices and drapes nicely.' },
    { sku: 'NC-FW-301', user: davidUser, rating: 5, title: 'Shaved 2 minutes off my 10K PB', comment: 'Snappy energy return without feeling unstable around corners.' },
    { sku: 'NC-FW-302', user: marcusUser, rating: 5, title: 'True craft leather boots', comment: 'Needed almost zero break-in time and handles wet sidewalks easily.' },
    { sku: 'NC-HK-401', user: testUser, rating: 5, title: 'Pour control is remarkably steady', comment: 'Heats to 93°C in under two minutes and holds temperature reliably while blooming.' },
    { sku: 'NC-HK-402', user: priyaUser, rating: 5, title: 'Bakes bakery-grade sourdough loaves', comment: 'Even heat distribution and effortless cleanup thanks to smooth interior enamel.' },
    { sku: 'NC-AU-601', user: davidUser, rating: 5, title: 'Noise cancellation silences cabin roar', comment: 'Wore them for an 11-hour flight with zero clamping fatigue and battery still above 60%.' },
    { sku: 'NC-AU-601', user: elenaUser, rating: 4, title: 'Rich soundstage and crisp calls', comment: 'Multipoint switching between laptop and phone works seamlessly.' },
    { sku: 'NC-AB-701', user: davidUser, rating: 5, title: 'Holds a 16-inch laptop plus 3 days of clothes', comment: 'Clamshell zip makes airport security painless and the Cordura shell looks brand new after months.' },
    { sku: 'NC-BP-801', user: priyaUser, rating: 5, title: 'Visible glow within two weeks', comment: 'Absorbs cleanly under sunscreen with no sticky residue.' },
    { sku: 'NC-SH-901', user: marcusUser, rating: 5, title: 'Easy Matter onboarding', comment: 'Paired instantly and the warm evening dim mode reduces eye strain noticeably.' },
  ];

  const reviewedProductIds = new Set();
  for (const rev of reviewEntries) {
    const p = findProd(rev.sku);
    if (!p) continue;
    await prisma.review.create({
      data: {
        productId: p.id,
        userId: rev.user.id,
        rating: rev.rating,
        title: rev.title,
        comment: rev.comment,
        isApproved: true,
      },
    });
    reviewedProductIds.add(p.id);
  }

  for (const prodId of reviewedProductIds) {
    const revs = await prisma.review.findMany({ where: { productId: prodId, isApproved: true } });
    const avg = Math.round((revs.reduce((s, r) => s + r.rating, 0) / revs.length) * 10) / 10;
    await prisma.product.update({
      where: { id: prodId },
      data: { ratingAvg: avg, reviewCount: revs.length },
    });
  }

  // 10. Sample Audit Logs
  const auditSeeds = [
    { userId: adminUser.id, actorRole: 'ADMIN', action: 'SYSTEM_SEED', entityType: 'Database', details: 'Initialized NovaCart synthetic training dataset' },
    { userId: adminUser.id, actorRole: 'ADMIN', action: 'PRODUCT_UPDATED', entityType: 'Product', entityId: '1', details: 'Adjusted seasonal discount to 10%' },
    { userId: adminUser.id, actorRole: 'ADMIN', action: 'COUPON_CREATED', entityType: 'Coupon', entityId: '2', details: 'Created SAVE25 campaign coupon' },
    { userId: testUser.id, actorRole: 'CUSTOMER', action: 'ORDER_CREATED', entityType: 'Order', entityId: '3', details: 'Placed order NC-20261118-10003' },
    { userId: testUser.id, actorRole: 'CUSTOMER', action: 'ORDER_CANCELLED', entityType: 'Order', entityId: '6', details: 'Cancelled order NC-20261128-10006' },
    { userId: priyaUser.id, actorRole: 'CUSTOMER', action: 'LOGIN_SUCCESS', entityType: 'Session', details: 'Customer signed in from web browser' },
  ];

  for (const log of auditSeeds) {
    await prisma.auditLog.create({
      data: { ...log, ipAddress: '127.0.0.1', userAgent: 'NovaCart-Seed/1.4.2' },
    });
  }

  console.log(
    `Seed complete: ${CATEGORIES.length} categories, ${PRODUCT_CATALOG.length} products, ${coupons.length} coupons, ${allCustomers.length + 1} users, ${sampleOrderConfigs.length} sample orders, ${reviewEntries.length} reviews.`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
