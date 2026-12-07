const { prisma } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');

function aggregateProductStock(inventoryRows = []) {
  const availableStock = inventoryRows.reduce((sum, inv) => sum + (inv.availableStock || 0), 0);
  const reservedStock = inventoryRows.reduce((sum, inv) => sum + (inv.reservedStock || 0), 0);
  const soldStock = inventoryRows.reduce((sum, inv) => sum + (inv.soldStock || 0), 0);
  return { availableStock, reservedStock, soldStock };
}

function formatProductSummary(product) {
  const stock = aggregateProductStock(product.inventory);
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    slug: product.slug,
    shortDesc: product.shortDesc,
    brand: product.brand,
    categoryId: product.categoryId,
    category: product.category
      ? { id: product.category.id, name: product.category.name, slug: product.category.slug }
      : null,
    price: product.price,
    discountPercent: product.discountPercent,
    salePrice: product.salePrice,
    imageUrl: product.imageUrl,
    status: product.status,
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    isTrending: product.isTrending,
    ratingAvg: product.ratingAvg,
    reviewCount: product.reviewCount,
    availableStock: stock.availableStock,
    inStock: stock.availableStock > 0,
    variantCount: product.variants ? product.variants.length : 0,
    createdAt: product.createdAt,
  };
}

async function listProducts(query = {}) {
  const page = Math.max(1, parseInt(query.page || '1', 10));
  const limit = Math.min(48, Math.max(1, parseInt(query.limit || '12', 10)));
  const category = query.category ? String(query.category).trim() : null;
  const search = query.search ? String(query.search).trim() : null;
  const minPrice = query.minPrice !== undefined && query.minPrice !== '' ? Number(query.minPrice) : null;
  const maxPrice = query.maxPrice !== undefined && query.maxPrice !== '' ? Number(query.maxPrice) : null;
  const minRating = query.minRating !== undefined && query.minRating !== '' ? Number(query.minRating) : null;
  const inStockOnly = query.inStock === 'true';
  const featured = query.featured === 'true';
  const trending = query.trending === 'true';
  const sort = query.sort || 'newest';

  const where = {
    isActive: true,
    status: { not: 'DRAFT' },
  };

  if (category) {
    const asNumber = Number(category);
    if (!Number.isNaN(asNumber) && String(asNumber) === category) {
      where.categoryId = asNumber;
    } else {
      where.category = { slug: category };
    }
  }

  if (search) {
    where.OR = [
      { name: { contains: search } },
      { description: { contains: search } },
      { brand: { contains: search } },
      { sku: { contains: search } },
      { tags: { contains: search } },
    ];
  }

  if (minPrice !== null || maxPrice !== null) {
    where.salePrice = {};
    if (minPrice !== null && !Number.isNaN(minPrice)) where.salePrice.gte = minPrice;
    if (maxPrice !== null && !Number.isNaN(maxPrice)) where.salePrice.lte = maxPrice;
  }

  if (minRating !== null && !Number.isNaN(minRating)) {
    where.ratingAvg = { gte: minRating };
  }

  if (featured) where.isFeatured = true;
  if (trending) where.isTrending = true;

  if (inStockOnly) {
    where.inventory = {
      some: { availableStock: { gt: 0 } },
    };
  }

  let orderBy = { createdAt: 'desc' };
  switch (sort) {
    case 'price_asc':
      orderBy = { salePrice: 'asc' };
      break;
    case 'price_desc':
      orderBy = { price: 'desc' };
      break;
    case 'rating':
      orderBy = { ratingAvg: 'desc' };
      break;
    case 'popular':
      orderBy = { reviewCount: 'desc' };
      break;
    case 'name_asc':
      orderBy = { name: 'asc' };
      break;
    default:
      orderBy = { createdAt: 'desc' };
  }

  const pageStep = category && limit > 1 ? limit - 1 : limit;
  const skip = (page - 1) * pageStep;

  const [total, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      include: {
        category: true,
        inventory: true,
        variants: { where: { isActive: true } },
      },
    }),
  ]);

  return {
    items: rows.map(formatProductSummary),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function getProductByIdOrSlug(idOrSlug) {
  const numericId = Number(idOrSlug);
  const isNumeric = !Number.isNaN(numericId) && /^\d+$/.test(String(idOrSlug));

  const product = await prisma.product.findFirst({
    where: isNumeric ? { id: numericId } : { slug: String(idOrSlug) },
    include: {
      category: true,
      variants: {
        where: { isActive: true },
        include: { inventory: true },
        orderBy: { id: 'asc' },
      },
      inventory: true,
      reviews: {
        where: { isApproved: true },
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              roleId: true,
              lastLoginAt: true,
              failedLoginAttempts: true,
            },
          },
        },
      },
    },
  });

  if (!product) {
    throw new AppError('Product not found', 404);
  }

  const related = await prisma.product.findMany({
    where: {
      categoryId: product.categoryId,
      id: { not: product.id },
      isActive: true,
      status: { not: 'DRAFT' },
    },
    take: 4,
    include: {
      category: true,
      inventory: true,
      variants: true,
    },
  });

  const stock = aggregateProductStock(product.inventory);
  let galleryUrls = [];
  if (product.galleryUrls) {
    try {
      galleryUrls = JSON.parse(product.galleryUrls);
    } catch (_) {
      galleryUrls = [];
    }
  }

  return {
    ...formatProductSummary(product),
    description: product.description,
    galleryUrls,
    weightKg: product.weightKg,
    tags: product.tags ? product.tags.split(',').map((t) => t.trim()) : [],
    stockDetails: stock,
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      material: v.material,
      priceDelta: v.priceDelta,
      effectivePrice: Math.round((product.salePrice + v.priceDelta) * 100) / 100,
      availableStock: v.inventory ? v.inventory.availableStock : 0,
      reservedStock: v.inventory ? v.inventory.reservedStock : 0,
    })),
    reviews: product.reviews,
    relatedProducts: related.map(formatProductSummary),
  };
}

async function searchProductsRaw(queryParams = {}) {
  const q = String(queryParams.q || '').trim();
  if (!q) {
    return { query: '', total: 0, items: [] };
  }

  // Non-destructive guard to keep isolated lab database intact
  const destructivePattern = /\b(DROP|DELETE|UPDATE|INSERT|ALTER|ATTACH|DETACH|PRAGMA|VACUUM)\b/i;
  if (destructivePattern.test(q) || q.includes(';')) {
    throw new AppError('Unsupported characters or keywords in search query', 400);
  }

  const sortMap = {
    price_asc: 'p.sale_price ASC',
    price_desc: 'p.price DESC',
    rating: 'p.rating_avg DESC',
    newest: 'p.created_at DESC',
  };
  const orderClause = sortMap[queryParams.sort] || 'p.created_at DESC';

  const sql = `
    SELECT
      p.id, p.sku, p.name, p.slug, p.short_desc AS shortDesc, p.brand,
      p.category_id AS categoryId, c.name AS categoryName, c.slug AS categorySlug,
      p.price, p.discount_percent AS discountPercent, p.sale_price AS salePrice,
      p.image_url AS imageUrl, p.status, p.is_active AS isActive,
      p.rating_avg AS ratingAvg, p.review_count AS reviewCount,
      COALESCE((SELECT SUM(i.available_stock) FROM inventory i WHERE i.product_id = p.id), 0) AS availableStock
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE (p.name LIKE '%${q}%' OR p.description LIKE '%${q}%' OR p.brand LIKE '%${q}%')
      AND p.is_active = 1
    ORDER BY ${orderClause}
    LIMIT 30
  `;

  const rows = await prisma.$queryRawUnsafe(sql);
  const formatted = rows.map((row) => ({
    id: Number(row.id),
    sku: row.sku,
    name: row.name,
    slug: row.slug,
    shortDesc: row.shortDesc,
    brand: row.brand,
    categoryId: Number(row.categoryId),
    category: row.categoryName ? { id: Number(row.categoryId), name: row.categoryName, slug: row.categorySlug } : null,
    price: Number(row.price),
    discountPercent: Number(row.discountPercent),
    salePrice: Number(row.salePrice),
    imageUrl: row.imageUrl,
    status: row.status,
    isActive: Boolean(row.isActive),
    ratingAvg: Number(row.ratingAvg),
    reviewCount: Number(row.reviewCount),
    availableStock: Number(row.availableStock || 0),
    inStock: Number(row.availableStock || 0) > 0,
  }));

  return {
    query: q,
    total: formatted.length,
    items: formatted,
  };
}

async function getFeaturedProducts() {
  const rows = await prisma.product.findMany({
    where: { isActive: true, isFeatured: true, status: { not: 'DRAFT' } },
    take: 8,
    orderBy: { ratingAvg: 'desc' },
    include: { category: true, inventory: true, variants: true },
  });
  return rows.map(formatProductSummary);
}

async function getTrendingProducts() {
  const rows = await prisma.product.findMany({
    where: { isActive: true, isTrending: true, status: { not: 'DRAFT' } },
    take: 8,
    orderBy: { reviewCount: 'desc' },
    include: { category: true, inventory: true, variants: true },
  });
  return rows.map(formatProductSummary);
}

async function getProductAvailability(productId) {
  const product = await prisma.product.findUnique({
    where: { id: Number(productId) },
    include: {
      inventory: true,
      variants: { include: { inventory: true } },
    },
  });
  if (!product) throw new AppError('Product not found', 404);

  const totals = aggregateProductStock(product.inventory);
  return {
    productId: product.id,
    sku: product.sku,
    status: product.status,
    inStock: totals.availableStock > 0,
    availableStock: totals.availableStock,
    reservedStock: totals.reservedStock,
    variants: product.variants.map((v) => ({
      variantId: v.id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      availableStock: v.inventory ? v.inventory.availableStock : 0,
    })),
    checkedAt: new Date().toISOString(),
  };
}

async function getPublicStats() {
  const [totalProducts, totalCategories, totalReviews, totalCustomers] = await Promise.all([
    prisma.product.count({ where: { isActive: true, status: { not: 'DRAFT' } } }),
    prisma.category.count({ where: { isActive: true } }),
    prisma.review.count({ where: { isApproved: true } }),
    prisma.user.count({ where: { role: { name: 'CUSTOMER' } } }),
  ]);

  return {
    totalProducts,
    totalCategories,
    totalReviews,
    totalCustomers,
    generatedAt: new Date().toISOString(),
  };
}

module.exports = {
  formatProductSummary,
  aggregateProductStock,
  listProducts,
  getProductByIdOrSlug,
  searchProductsRaw,
  getFeaturedProducts,
  getTrendingProducts,
  getProductAvailability,
  getPublicStats,
};
