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

const Admin = mongoose.models.Admin ?? mongoose.model("Admin", adminSchema);
const AdminSession = mongoose.models.AdminSession ?? mongoose.model("AdminSession", sessionSchema);

module.exports = { Admin, AdminSession };
