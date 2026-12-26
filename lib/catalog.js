const express = require("express");
const mongoose = require("mongoose");
const { Product, CategoryCard, Media, CatalogMeta } = require("./models");
const { connectDb } = require("./db");
const { requireAdmin } = require("./auth");

const CATEGORIES = ["shirts", "bags", "shoes", "sets"];
const STATUSES = ["active", "draft"];
const SEED_KEY = "catalog-seed-v1";
const FEATURED_SEED_KEY = "featured-seed-v1";
const CATEGORY_CARD_SEED_KEY = "category-cards-seed-v1";
const IMAGE_PATH_PATTERN = /^(https?:\/\/[^\s<>"']+|\/[^\s<>"']*|assets\/[^\s<>"']+)$/i;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const FEATURED_SEED_NAMES = ["Signature Tee", "Urban Backpack", "Street Sneakers"];

const SEED_CATEGORY_CARDS = [
  {
    category: "shirts",
    title: "Shirts",
    image: "assets/images/classic-tee.jpg",
    position: 1,
  },
  {
    category: "bags",
    title: "Bags",
    image:
      "https://res.cloudinary.com/agev009j/image/upload/v1798192833/AAC9E2AB-00AB-4656-8BF0-5BE92855C804.jpg",
    position: 2,
  },
  {
    category: "shoes",
    title: "Shoes",
    image: "assets/images/classic-sneakers.jpg",
    position: 3,
  },
];

const SEED_PRODUCTS = [
  {
    name: "Signature Tee",
    category: "shirts",
    description: "Premium everyday PopStore shirt.",
    image: "https://res.cloudinary.com/agev009j/image/upload/f_auto,q_auto,w_900/v1798195444/Cream_Popstore_Bomb_Logo_Tee.png",
    tag: "POPULAR",
    status: "active",
    position: 1,
  },
  {
    name: "Classic Tee",
    category: "shirts",
    description: "A clean and timeless everyday shirt.",
    image: "assets/images/classic-tee.jpg",
    tag: "NEW",
    status: "active",
    position: 2,
  },
  {
    name: "Urban Backpack",
    category: "bags",
    description: "A stylish bag for everyday use.",
    image: "https://res.cloudinary.com/agev009j/image/upload/f_auto,q_auto,w_900/v1798195445/Brown_and_Cream_POPSTORE_Backpack.png",
    tag: "POPULAR",
    status: "active",
    position: 3,
  },
  {
    name: "Travel Bag",
    category: "bags",
    description: "Spacious and practical travel bag.",
    image: "assets/images/travel-bag.jpg",
    tag: "NEW",
    status: "active",
    position: 4,
  },
  {
    name: "Street Sneakers",
    category: "shoes",
    description: "Stylish sneakers for everyday outfits.",
    image: "https://res.cloudinary.com/agev009j/image/upload/f_auto,q_auto,w_900/v1798195665/POPSTORE_Brown_and_Cream_Sneakers.png",
    tag: "POPULAR",
    status: "active",
    position: 5,
  },
  {
    name: "Classic Sneakers",
    category: "shoes",
    description: "A versatile addition to your collection.",
    image: "assets/images/classic-sneakers.jpg",
    tag: "NEW",
    status: "active",
    position: 6,
  },
  {
    name: "Matching Style Set",
    category: "sets",
    description: "A coordinated bag and shoe combination.",
    image: "assets/images/matching-set.jpg",
    tag: "MATCHING SET",
    status: "active",
    position: 7,
  },
  {
    name: "Everyday Tote",
    category: "bags",
    description: "A simple and versatile everyday bag.",
    image: "assets/images/everyday-tote.jpg",
    tag: "NEW",
    status: "active",
    position: 8,
  },
];

function serializeProduct(doc) {
  const product = doc?.toObject ? doc.toObject() : doc;
  return {
    id: String(product._id),
    name: product.name ?? "",
    sku: product.sku ?? "",
    category: product.category ?? "",
    description: product.description ?? "",
    image: product.image ?? "",
    tag: product.tag ?? "",
    price: Number.isFinite(product.price) ? product.price : null,
    quantity: Number.isInteger(product.quantity) ? product.quantity : null,
    sizes: Array.isArray(product.sizes) ? product.sizes : [],
    colours: Array.isArray(product.colours) ? product.colours : [],
    status: product.status ?? "draft",
    featured: Boolean(product.featured),
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

function serializeCategoryCard(doc) {
  const card = doc?.toObject ? doc.toObject() : doc;
  return {
    category: card.category ?? "",
    title: card.title ?? "",
    image: card.image ?? "",
  };
}

function cleanString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function sniffImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
}

function parseStringList(input, label) {
  if (input === null || input === undefined) return { value: [] };
  if (!Array.isArray(input)) {
    return { error: `${label} must be a list.` };
  }
  const items = input
    .filter((entry) => typeof entry === "string")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (items.length > 20) {
    return { error: `${label} can have at most 20 entries.` };
  }
  if (items.some((entry) => entry.length > 30)) {
    return { error: `${label} entries must be 30 characters or fewer.` };
  }
  return { value: items };
}

function validateProductInput(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Send the product fields as a JSON object." };
  }
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
  const value = {};

  if (!partial || has("name")) {
    const name = cleanString(body.name);
    if (!name) return { error: "Product name is required." };
    if (name.length > 100) return { error: "Product name must be 100 characters or fewer." };
    value.name = name;
  }

  if (has("sku")) {
    const sku = cleanString(body.sku);
    if (sku.length > 40) return { error: "SKU must be 40 characters or fewer." };
    value.sku = sku;
  }

  if (!partial || has("category")) {
    const category = cleanString(body.category);
    if (!CATEGORIES.includes(category)) return { error: "Choose a valid category." };
    value.category = category;
  }

  if (has("description")) {
    const description = cleanString(body.description);
    if (description.length > 1000) {
      return { error: "Description must be 1000 characters or fewer." };
    }
    value.description = description;
  }

  if (has("image")) {
    const image = cleanString(body.image);
    if (image.length > 600) return { error: "Image URL is too long." };
    if (image && !IMAGE_PATH_PATTERN.test(image)) {
      return { error: "Enter an image URL starting with https:// or a site path like assets/images/name.png." };
    }
    value.image = image;
  }

  if (has("tag")) {
    const tag = cleanString(body.tag);
    if (tag.length > 30) return { error: "Tag must be 30 characters or fewer." };
    value.tag = tag;
  }

  if (has("price")) {
    if (body.price === null || body.price === "") {
      value.price = null;
    } else {
      const price = Number(body.price);
      if (!Number.isFinite(price) || price < 0 || price > 1_000_000_000) {
        return { error: "Enter a valid price of zero or more." };
      }
      value.price = Math.round(price * 100) / 100;
    }
  }

  if (has("quantity")) {
    if (body.quantity === null || body.quantity === "") {
      value.quantity = null;
    } else {
      const quantity = Number(body.quantity);
      if (!Number.isInteger(quantity) || quantity < 0 || quantity > 1_000_000_000) {
        return { error: "Quantity must be a whole number of zero or more." };
      }
      value.quantity = quantity;
    }
  }

  if (has("sizes")) {
    const sizes = parseStringList(body.sizes, "Sizes");
    if (sizes.error) return sizes;
    value.sizes = sizes.value;
  }

  if (has("colours")) {
    const colours = parseStringList(body.colours, "Colours");
    if (colours.error) return colours;
    value.colours = colours.value;
  }

  if (has("status")) {
    const status = cleanString(body.status);
    if (!STATUSES.includes(status)) return { error: "Choose a valid product status." };
    value.status = status;
  } else if (!partial) {
    value.status = "draft";
  }

  if (has("featured")) {
    if (typeof body.featured !== "boolean") {
      return { error: "Featured must be true or false." };
    }
    value.featured = body.featured;
  }

  return { value };
}

function validateCategoryCardInput(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Send the category card fields as a JSON object." };
  }
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
  const value = {};

  if (!partial) {
    const category = cleanString(body.category);
    if (!CATEGORIES.includes(category)) return { error: "Choose a valid category." };
    value.category = category;
  }

  if (!partial || has("title")) {
    const title = cleanString(body.title);
    if (!title) return { error: "Card title is required." };
    if (title.length > 40) return { error: "Card title must be 40 characters or fewer." };
    value.title = title;
  }

  if (!partial || has("image")) {
    const image = cleanString(body.image);
    if (image.length > 600) return { error: "Image path is too long." };
    if (image && !IMAGE_PATH_PATTERN.test(image)) {
      return { error: "Upload the card image instead of linking to it." };
    }
    if (!image && !partial) return { error: "Upload an image for the category card." };
    value.image = image;
  }

  return { value };
}

async function claimSeed(key) {
  if (await CatalogMeta.findOne({ key }).lean()) return false;

  const claim = await CatalogMeta.findOneAndUpdate(
    { key },
    { $setOnInsert: { key, seededAt: new Date() } },
    { upsert: true, includeResultMetadata: true },
  );
  return !claim.lastErrorObject?.updatedExisting;
}

async function ensureCatalogSeeded() {
  if (!(await claimSeed(SEED_KEY))) return;
  try {
    if ((await Product.estimatedDocumentCount()) === 0) {
      await Product.insertMany(SEED_PRODUCTS, { ordered: true });
    }
  } catch (error) {
    await CatalogMeta.deleteOne({ key: SEED_KEY }).catch(() => {});
    throw error;
  }
}

async function ensureFeaturedSeeded() {
  if (!(await claimSeed(FEATURED_SEED_KEY))) return;
  try {
    await Product.updateMany(
      { name: { $in: FEATURED_SEED_NAMES }, status: "active" },
      { $set: { featured: true } },
    );
  } catch (error) {
    await CatalogMeta.deleteOne({ key: FEATURED_SEED_KEY }).catch(() => {});
    throw error;
  }
}

async function ensureCategoryCardsSeeded() {
  if (!(await claimSeed(CATEGORY_CARD_SEED_KEY))) return;
  try {
    if ((await CategoryCard.estimatedDocumentCount()) === 0) {
      await CategoryCard.insertMany(SEED_CATEGORY_CARDS, { ordered: true });
    }
  } catch (error) {
    await CatalogMeta.deleteOne({ key: CATEGORY_CARD_SEED_KEY }).catch(() => {});
    throw error;
  }
}

const handle = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const router = express.Router();

router.get(
  "/products",
  handle(async (req, res) => {
    await connectDb();
    await ensureCatalogSeeded();
    await ensureFeaturedSeeded();
    const products = await Product.find({ status: "active" })
      .sort({ position: 1, createdAt: 1 })
      .lean();
    res.json({ products: products.map(serializeProduct) });
  }),
);

router.get(
  "/storefront",
  handle(async (req, res) => {
    await connectDb();
    await ensureCatalogSeeded();
    await ensureFeaturedSeeded();
    await ensureCategoryCardsSeeded();
    const [cards, featured] = await Promise.all([
      CategoryCard.find({}).sort({ position: 1, createdAt: 1 }).lean(),
      Product.find({ status: "active", featured: true })
        .sort({ position: 1, createdAt: 1 })
        .lean(),
    ]);
    res.json({
      categories: cards.map(serializeCategoryCard),
      featured: featured.map(serializeProduct),
    });
  }),
);

router.get(
  "/admin/products",
  requireAdmin,
  handle(async (req, res) => {
    await ensureCatalogSeeded();
    await ensureFeaturedSeeded();
    const products = await Product.find({}).sort({ position: 1, createdAt: 1 }).lean();
    res.json({ products: products.map(serializeProduct) });
  }),
);

router.get(
  "/admin/category-cards",
  requireAdmin,
  handle(async (req, res) => {
    await ensureCategoryCardsSeeded();
    const cards = await CategoryCard.find({}).sort({ position: 1, createdAt: 1 }).lean();
    res.json({ categories: cards.map(serializeCategoryCard) });
  }),
);

router.post(
  "/admin/category-cards",
  requireAdmin,
  handle(async (req, res) => {
    const { value, error } = validateCategoryCardInput(req.body);
    if (error) return res.status(400).json({ error });

    const existing = await CategoryCard.findOne({ category: value.category }).lean();
    if (existing) {
      return res.status(409).json({ error: "That category already has a card." });
    }
    const last = await CategoryCard.findOne().sort({ position: -1 }).select("position").lean();
    const position = (Number.isFinite(last?.position) ? last.position : 0) + 1;
    const card = await CategoryCard.create({ ...value, position });
    res.status(201).json({ category: serializeCategoryCard(card) });
  }),
);

router.patch(
  "/admin/category-cards/:category",
  requireAdmin,
  handle(async (req, res) => {
    const category = cleanString(req.params.category);
    if (!CATEGORIES.includes(category)) {
      return res.status(404).json({ error: "Category card not found." });
    }
    const { value, error } = validateCategoryCardInput(req.body, { partial: true });
    if (error) return res.status(400).json({ error });
    if (Object.keys(value).length === 0) {
      return res.status(400).json({ error: "Send a card title or image to update." });
    }
    const card = await CategoryCard.findOneAndUpdate(
      { category },
      { $set: value },
      { new: true, runValidators: true },
    ).lean();
    if (!card) return res.status(404).json({ error: "Category card not found." });
    res.json({ category: serializeCategoryCard(card) });
  }),
);

router.delete(
  "/admin/category-cards/:category",
  requireAdmin,
  handle(async (req, res) => {
    const category = cleanString(req.params.category);
    if (!CATEGORIES.includes(category)) {
      return res.status(404).json({ error: "Category card not found." });
    }
    const deleted = await CategoryCard.findOneAndDelete({ category });
    if (!deleted) return res.status(404).json({ error: "Category card not found." });
    res.status(204).end();
  }),
);

router.post(
  "/admin/uploads",
  requireAdmin,
  express.raw({ type: IMAGE_TYPES, limit: MAX_IMAGE_BYTES }),
  handle(async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(415).json({ error: "Upload a JPEG, PNG, or WebP image." });
    }
    if (req.body.length > MAX_IMAGE_BYTES) {
      return res.status(413).json({ error: "Image is too large. Upload one under 4 MB." });
    }
    const contentType = sniffImageType(req.body);
    if (!contentType) {
      return res.status(415).json({ error: "Upload a JPEG, PNG, or WebP image." });
    }
    const media = await Media.create({ contentType, size: req.body.length, data: req.body });
    res.status(201).json({
      id: String(media._id),
      url: `/api/media/${media._id}`,
      contentType,
      size: media.size,
    });
  }),
);

router.get(
  "/media/:id",
  handle(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Image not found." });
    }
    await connectDb();
    // Keep the hydrated document so Buffer fields stay Node Buffers (lean() returns BSON Binary here).
    const media = await Media.findById(req.params.id).select("contentType data");
    if (!Buffer.isBuffer(media?.data)) return res.status(404).json({ error: "Image not found." });
    res.setHeader("Content-Type", media.contentType);
    res.setHeader("Content-Length", String(media.data.length));
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.end(media.data);
  }),
);

router.post(
  "/admin/products",
  requireAdmin,
  handle(async (req, res) => {
    const { value, error } = validateProductInput(req.body);
    if (error) return res.status(400).json({ error });

    const first = await Product.findOne().sort({ position: 1 }).select("position").lean();
    const position = (Number.isFinite(first?.position) ? first.position : 1) - 1;
    const product = await Product.create({ ...value, position });
    res.status(201).json({ product: serializeProduct(product) });
  }),
);

router.patch(
  "/admin/products/:id",
  requireAdmin,
  handle(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Product not found." });
    }
    const { value, error } = validateProductInput(req.body, { partial: true });
    if (error) return res.status(400).json({ error });
    if (Object.keys(value).length === 0) {
      return res.status(400).json({ error: "Send at least one product field to update." });
    }
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: value },
      { new: true, runValidators: true },
    ).lean();
    if (!product) return res.status(404).json({ error: "Product not found." });
    res.json({ product: serializeProduct(product) });
  }),
);

router.delete(
  "/admin/products/:id",
  requireAdmin,
  handle(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Product not found." });
    }
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Product not found." });
    res.status(204).end();
  }),
);

module.exports = router;
