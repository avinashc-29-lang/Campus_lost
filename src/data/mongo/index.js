
/**
 * MongoDB driver (Mongoose). Exposes the repository interface used by the
 * controllers: users, items, claims.
 */
const { User, Item, Claim } = require('./models');

const toPlain = (doc) => {
  if (!doc) return null;
  const raw = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const out = { ...raw };
  if (out._id) {
    out.id = String(out._id);
    delete out._id;
  }
  delete out.passwordHash;
  delete out.__v;
  return out;
};

const listArgs = ({ filter = {}, sort = {}, skip = 0, limit = 20 }) => [
  filter,
  null,
  { sort, skip, limit, lean: true }
];

const users = {
  async create(data) {
    const doc = await User.create(data);
    return toPlain(doc);
  },

  // FIXED: Preserve passwordHash for login verification
  async findByEmail(email) {
    const doc = await User.findOne({
      email: String(email).toLowerCase().trim()
    }).lean();

    if (!doc) return null;

    return {
      ...toPlain(doc),
      passwordHash: doc.passwordHash
    };
  },

  async findById(id) {
    const doc = await User.findById(id).lean();
    return toPlain(doc);
  },

  async updateById(id, data) {
    const doc = await User.findByIdAndUpdate(id, data, { new: true }).lean();
    return toPlain(doc);
  },

  async list({ filter = {}, sort = { createdAt: -1 }, skip = 0, limit = 100 }) {
    const [docs, total] = await Promise.all([
      User.find(...listArgs({ filter, sort, skip, limit })),
      User.countDocuments(filter)
    ]);
    return { items: docs.map(toPlain), total };
  },

  async deleteById(id) {
    const doc = await User.findByIdAndDelete(id).lean();
    return toPlain(doc);
  },

  async count(filter = {}) {
    return User.countDocuments(filter);
  }
};

const items = {
  async create(data) {
    const doc = await Item.create(data);
    return toPlain(doc);
  },

  async findById(id) {
    const doc = await Item.findById(id).lean();
    return toPlain(doc);
  },

  async list({ filter = {}, sort = {}, skip = 0, limit = 20 }) {
    const [docs, total] = await Promise.all([
      Item.find(...listArgs({ filter, sort, skip, limit })),
      Item.countDocuments(filter)
    ]);
    return { items: docs.map(toPlain), total };
  },

  async updateById(id, data) {
    const doc = await Item.findByIdAndUpdate(
      id,
      data,
      { new: true, runValidators: true }
    ).lean();
    return toPlain(doc);
  },

  async deleteById(id) {
    const doc = await Item.findByIdAndDelete(id).lean();
    return toPlain(doc);
  },

  async count(filter = {}) {
    return Item.countDocuments(filter);
  },

  async countBy(field, filter = {}) {
    const rows = await Item.aggregate([
      { $match: filter },
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
    return rows.map((r) => ({ key: r._id, count: r.count }));
  }
};

const claims = {
  async create(data) {
    const doc = await Claim.create(data);
    return toPlain(doc);
  },

  async findById(id) {
    const doc = await Claim.findById(id).lean();
    return toPlain(doc);
  },

  async list({ filter = {}, sort = { createdAt: -1 }, skip = 0, limit = 50 }) {
    const [docs, total] = await Promise.all([
      Claim.find(...listArgs({ filter, sort, skip, limit })),
      Claim.countDocuments(filter)
    ]);
    return { items: docs.map(toPlain), total };
  },

  async updateById(id, data) {
    const doc = await Claim.findByIdAndUpdate(id, data, { new: true }).lean();
    return toPlain(doc);
  },

  async deleteById(id) {
    const doc = await Claim.findByIdAndDelete(id).lean();
    return toPlain(doc);
  },

  async count(filter = {}) {
    return Claim.countDocuments(filter);
  },

  async countBy(field, filter = {}) {
    const rows = await Claim.aggregate([
      { $match: filter },
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
    return rows.map((r) => ({ key: r._id, count: r.count }));
  }
};

module.exports = { driver: 'mongo', users, items, claims };
