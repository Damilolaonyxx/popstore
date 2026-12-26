const express = require("express");
const mongoose = require("mongoose");
const { Product, CatalogMeta } = require("./models");
const { connectDb } = require("./db");
const { requireAdmin } = require("./auth");

const CATEGORIES = ["shirts", "bags", "shoes", "sets"];
const STATUSES = ["active", "draft"];
const SEED_KEY = "catalog-seed-v1";
const IMAGE_PATH_PATTERN = /^(https?:\/\/[^\s<>"']+|\/[^\s<>"']*|assets\/[^\s<>"']+)$/i;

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
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

function cleanString(value) {
  return typeof value === "string" ? value.trim() : "";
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

  return { value };
}

async function ensureCatalogSeeded() {
  if (await CatalogMeta.findOne({ key: SEED_KEY }).lean()) return;

  const claim = await CatalogMeta.findOneAndUpdate(
    { key: SEED_KEY },
    { $setOnInsert: { key: SEED_KEY, seededAt: new Date() } },
    { upsert: true, includeResultMetadata: true },
  );
  if (claim.lastErrorObject?.updatedExisting) return;

  try {
    if ((await Product.estimatedDocumentCount()) === 0) {
      await Product.insertMany(SEED_PRODUCTS, { ordered: true });
    }
  } catch (error) {
    await CatalogMeta.deleteOne({ key: SEED_KEY }).catch(() => {});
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
    const products = await Product.find({ status: "active" })
      .sort({ position: 1, createdAt: 1 })
      .lean();
    res.json({ products: products.map(serializeProduct) });
  }),
);

router.get(
  "/admin/products",
  requireAdmin,
  handle(async (req, res) => {
    await ensureCatalogSeeded();
    const products = await Product.find({}).sort({ position: 1, createdAt: 1 }).lean();
    res.json({ products: products.map(serializeProduct) });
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
