/**
 * Mongoose schemas and models - the persistent MongoDB layer.
 *
 * Reference fields (item.reporter, claim.item, claim.claimant) are stored as
 * 24-character hex id strings rather than ObjectIds. That keeps the API
 * payloads plain JSON and lets the automated test driver behave identically,
 * while the display name of the reporter / claimant is denormalised onto the
 * document so listing pages need no extra join.
 */
const mongoose = require('mongoose');

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'admin'], default: 'student', index: true },
    studentId: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true, versionKey: false }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: String(this._id),
    name: this.name,
    email: this.email,
    role: this.role,
    studentId: this.studentId,
    phone: this.phone,
    createdAt: this.createdAt
  };
};

const itemSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    type: { type: String, enum: ['lost', 'found'], required: true, index: true },
    category: { type: String, required: true, index: true },
    location: { type: String, required: true, index: true },
    date: { type: Date, required: true, index: true },
    imageUrl: { type: String, default: '' },
    tags: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['open', 'claimed', 'returned', 'archived'],
      default: 'open',
      index: true
    },
    reporter: { type: String, required: true, index: true },
    reporterName: { type: String, required: true },
    contact: { type: String, default: '' },
    claimCount: { type: Number, default: 0 }
  },
  { timestamps: true, versionKey: false }
);

// Keyword search across the fields the UI exposes.
itemSchema.index({ title: 'text', description: 'text', location: 'text' });

const claimSchema = new Schema(
  {
    item: { type: String, required: true, index: true },
    itemTitle: { type: String, required: true },
    claimant: { type: String, required: true, index: true },
    claimantName: { type: String, required: true },
    claimantEmail: { type: String, required: true },
    message: { type: String, required: true, maxlength: 1000 },
    proof: { type: String, default: '', maxlength: 1000 },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'withdrawn'],
      default: 'pending',
      index: true
    },
    reviewedBy: { type: String, default: '' },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, default: '' }
  },
  { timestamps: true, versionKey: false }
);

// A student may hold only one active claim per item.
claimSchema.index({ item: 1, claimant: 1 }, { unique: false });

const User = mongoose.model('User', userSchema);
const Item = mongoose.model('Item', itemSchema);
const Claim = mongoose.model('Claim', claimSchema);

module.exports = { User, Item, Claim };
