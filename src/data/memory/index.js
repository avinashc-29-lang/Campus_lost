/**
 * In-memory data driver.
 *
 * Purpose: the automated API test suite (and CI) must be able to run on a
 * machine with no MongoDB service. This driver implements exactly the same
 * repository interface as the Mongo driver, reusing the Mongo-style filter
 * objects produced by src/data/query.js.
 *
 * It is NOT the storage used by the submitted application: the application
 * runs on MongoDB (DB_DRIVER=mongo, the default).
 */
const crypto = require('crypto');
const { matchesFilter, applySort } = require('../query');

const newId = () => crypto.randomBytes(12).toString('hex'); // 24 hex chars, like ObjectId

class Collection {
  constructor(name) {
    this.name = name;
    this.docs = [];
  }

  insert(data) {
    const now = new Date().toISOString();
    const doc = {
      ...data,
      _id: undefined,
      id: data.id || newId(),
      createdAt: data.createdAt || now,
      updatedAt: now
    };
    delete doc._id;
    this.docs.push(doc);
    return { ...doc };
  }

  find(filter = {}, sort = {}, skip = 0, limit = 1000) {
    const matched = applySort(this.docs.filter((d) => matchesFilter(d, filter)), sort);
    return matched.slice(skip, skip + limit).map((d) => ({ ...d }));
  }

  findOne(filter = {}) {
    const doc = this.docs.find((d) => matchesFilter(d, filter));
    return doc ? { ...doc } : null;
  }

  findById(id) {
    const doc = this.docs.find((d) => String(d.id) === String(id));
    return doc ? { ...doc } : null;
  }

  updateById(id, patch) {
    const doc = this.docs.find((d) => String(d.id) === String(id));
    if (!doc) return null;
    Object.assign(doc, patch, { updatedAt: new Date().toISOString() });
    delete doc._id;
    return { ...doc };
  }

  deleteById(id) {
    const index = this.docs.findIndex((d) => String(d.id) === String(id));
    if (index === -1) return null;
    const [removed] = this.docs.splice(index, 1);
    return { ...removed };
  }

  count(filter = {}) {
    return this.docs.filter((d) => matchesFilter(d, filter)).length;
  }

  countBy(field, filter = {}) {
    const tally = new Map();
    for (const doc of this.docs.filter((d) => matchesFilter(d, filter))) {
      const key = doc[field];
      tally.set(key, (tally.get(key) || 0) + 1);
    }
    return [...tally.entries()]
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count);
  }

  clear() {
    this.docs = [];
  }
}

const store = {
  users: new Collection('users'),
  items: new Collection('items'),
  claims: new Collection('claims')
};

const users = {
  async create(data) {
    return store.users.insert(data);
  },
  async findByEmail(email) {
    return store.users.findOne({ email: String(email).toLowerCase() });
  },
  async findById(id) {
    return store.users.findById(id);
  },
  async updateById(id, data) {
    return store.users.updateById(id, data);
  },
  async list({ filter = {}, sort = { createdAt: -1 }, skip = 0, limit = 100 } = {}) {
    return { items: store.users.find(filter, sort, skip, limit), total: store.users.count(filter) };
  },
  async deleteById(id) {
    return store.users.deleteById(id);
  },
  async count(filter = {}) {
    return store.users.count(filter);
  }
};

const items = {
  async create(data) {
    return store.items.insert(data);
  },
  async findById(id) {
    return store.items.findById(id);
  },
  async list({ filter = {}, sort = {}, skip = 0, limit = 20 } = {}) {
    return { items: store.items.find(filter, sort, skip, limit), total: store.items.count(filter) };
  },
  async updateById(id, data) {
    return store.items.updateById(id, data);
  },
  async deleteById(id) {
    return store.items.deleteById(id);
  },
  async count(filter = {}) {
    return store.items.count(filter);
  },
  async countBy(field, filter = {}) {
    return store.items.countBy(field, filter);
  }
};

const claims = {
  async create(data) {
    return store.claims.insert(data);
  },
  async findById(id) {
    return store.claims.findById(id);
  },
  async list({ filter = {}, sort = { createdAt: -1 }, skip = 0, limit = 50 } = {}) {
    return { items: store.claims.find(filter, sort, skip, limit), total: store.claims.count(filter) };
  },
  async updateById(id, data) {
    return store.claims.updateById(id, data);
  },
  async deleteById(id) {
    return store.claims.deleteById(id);
  },
  async count(filter = {}) {
    return store.claims.count(filter);
  },
  async countBy(field, filter = {}) {
    return store.claims.countBy(field, filter);
  }
};

module.exports = { driver: 'memory', store, users, items, claims };
