const mongoose = require("mongoose");

const adminSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  bootstrapKey: { type: String, unique: true, sparse: true },
  lastLoginAt: Date,
  createdAt: { type: Date, default: Date.now },
});

const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true, index: true },
  expiresAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
});

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    sku: { type: String, trim: true, maxlength: 40, default: "" },
    category: { type: String, required: true, enum: ["shirts", "bags", "shoes", "sets"] },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    image: { type: String, trim: true, maxlength: 600, default: "" },
    tag: { type: String, trim: true, maxlength: 30, default: "" },
    price: { type: Number, min: 0, default: null },
    quantity: { type: Number, min: 0, default: null },
    sizes: { type: [String], default: [] },
    colours: { type: [String], default: [] },
    status: { type: String, enum: ["active", "draft"], default: "draft" },
    featured: { type: Boolean, default: false },
    position: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

productSchema.index({ status: 1, position: 1 });

const categoryCardSchema = new mongoose.Schema(
  {
    category: { type: String, required: true, unique: true, enum: ["shirts", "bags", "shoes", "sets"] },
    title: { type: String, required: true, trim: true, maxlength: 40 },
    image: { type: String, trim: true, maxlength: 600, default: "" },
    position: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

const mediaSchema = new mongoose.Schema(
  {
    contentType: { type: String, required: true, enum: ["image/jpeg", "image/png", "image/webp"] },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true, versionKey: false },
);

const catalogMetaSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  seededAt: { type: Date, default: Date.now },
});

const Admin = mongoose.models.Admin ?? mongoose.model("Admin", adminSchema);
const AdminSession = mongoose.models.AdminSession ?? mongoose.model("AdminSession", sessionSchema);
const Product = mongoose.models.Product ?? mongoose.model("Product", productSchema);
const CategoryCard =
  mongoose.models.CategoryCard ?? mongoose.model("CategoryCard", categoryCardSchema);
const Media = mongoose.models.Media ?? mongoose.model("Media", mediaSchema);
const CatalogMeta = mongoose.models.CatalogMeta ?? mongoose.model("CatalogMeta", catalogMetaSchema);

module.exports = { Admin, AdminSession, Product, CategoryCard, Media, CatalogMeta };
