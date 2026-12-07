const { prisma } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const { recordAuditLog } = require('../middleware/auditLogger');
const cacheService = require('./cacheService');

async function listCategories(includeInactive = false) {
  const where = includeInactive ? {} : { isActive: true };
  const categories = await prisma.category.findMany({
    where,
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      _count: {
        select: { products: { where: { isActive: true } } },
      },
    },
  });

  return categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description,
    imageUrl: cat.imageUrl,
    isActive: cat.isActive,
    sortOrder: cat.sortOrder,
    productCount: cat._count.products,
    createdAt: cat.createdAt,
  }));
}

async function createCategory(data, req) {
  const slug =
    data.slug ||
    data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

  const category = await prisma.category.create({
    data: {
      name: data.name.trim(),
      slug,
      description: data.description || null,
      imageUrl: data.imageUrl || null,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      sortOrder: Number(data.sortOrder) || 0,
    },
  });

  await cacheService.invalidateCategories();
  await cacheService.invalidatePublicStats();

  await recordAuditLog({
    action: 'CATEGORY_CREATED',
    entityType: 'Category',
    entityId: category.id,
    details: { name: category.name, slug: category.slug },
    req,
  });

  return category;
}

async function updateCategory(id, data, req) {
  const existing = await prisma.category.findUnique({ where: { id: Number(id) } });
  if (!existing) throw new AppError('Category not found', 404);

  const updated = await prisma.category.update({
    where: { id: Number(id) },
    data: {
      name: data.name !== undefined ? data.name.trim() : existing.name,
      slug: data.slug !== undefined ? data.slug.trim() : existing.slug,
      description: data.description !== undefined ? data.description : existing.description,
      imageUrl: data.imageUrl !== undefined ? data.imageUrl : existing.imageUrl,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : existing.isActive,
      sortOrder: data.sortOrder !== undefined ? Number(data.sortOrder) : existing.sortOrder,
    },
  });

  await cacheService.invalidateCategories();

  await recordAuditLog({
    action: 'CATEGORY_UPDATED',
    entityType: 'Category',
    entityId: updated.id,
    details: data,
    req,
  });

  return updated;
}

async function deleteCategory(id, req) {
  const existing = await prisma.category.findUnique({
    where: { id: Number(id) },
    include: { _count: { select: { products: true } } },
  });
  if (!existing) throw new AppError('Category not found', 404);

  if (existing._count.products > 0) {
    throw new AppError(
      `Cannot delete category "${existing.name}" because ${existing._count.products} product(s) still belong to it.`,
      409
    );
  }

  await prisma.category.delete({ where: { id: Number(id) } });
  await cacheService.invalidateCategories();
  await cacheService.invalidatePublicStats();

  await recordAuditLog({
    action: 'CATEGORY_DELETED',
    entityType: 'Category',
    entityId: id,
    details: { name: existing.name },
    req,
  });

  return { deletedId: Number(id) };
}

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
