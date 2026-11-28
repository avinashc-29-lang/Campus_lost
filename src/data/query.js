/**
 * Shared query helpers used by BOTH data drivers.
 *
 * The filter objects produced here are written in MongoDB query syntax, so the
 * Mongo driver can hand them straight to Mongoose. The in-memory driver used by
 * the automated tests evaluates the same object with a small MongoDB-subset
 * matcher. One filter builder therefore keeps the two drivers in step.
 */

/** Escape a user supplied string so it can be used inside a RegExp. */
function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Case-insensitive "contains" match, expressed as a Mongo regex clause. */
function contains(value) {
  return { $regex: escapeRegex(value), $options: 'i' };
}

/**
 * Build the Mongo filter for the item listing endpoint.
 */
function buildItemFilter(query = {}) {
  const filter = {};
  const { q, type, category, location, status, reporter, dateFrom, dateTo } = query;

  if (q && String(q).trim()) {
    const rx = contains(String(q).trim());
    filter.$or = [{ title: rx }, { description: rx }, { location: rx }, { tags: rx }];
  }
  if (type && type !== 'all') filter.type = type;
  if (category && category !== 'all') filter.category = category;
  if (location && location !== 'all') filter.location = location;
  if (status && status !== 'all') filter.status = status;
  if (reporter) filter.reporter = String(reporter);

  if (dateFrom || dateTo) {
    filter.date = {};
    if (dateFrom) filter.date.$gte = new Date(dateFrom).toISOString();
    if (dateTo) filter.date.$lte = new Date(dateTo).toISOString();
  }
  return filter;
}

/** Translate ?sort=date_desc style values into a Mongo sort object. */
function buildItemSort(sort) {
  switch (String(sort || 'date_desc')) {
    case 'date_asc':
      return { date: 1, createdAt: 1 };
    case 'oldest':
      return { createdAt: 1 };
    case 'title_asc':
      return { title: 1 };
    case 'date_desc':
    default:
      return { date: -1, createdAt: -1 };
  }
}

/* ------------------------------------------------------------------ */
/* In-memory evaluator (MongoDB query-subset)                          */
/* ------------------------------------------------------------------ */

function matchValue(docValue, condition) {
  if (condition && typeof condition === 'object' && !Array.isArray(condition) && !(condition instanceof Date)) {
    if ('$regex' in condition) {
      const flags = condition.$options && condition.$options.includes('i') ? 'i' : '';
      const rx = new RegExp(condition.$regex, flags);
      if (Array.isArray(docValue)) return docValue.some((v) => rx.test(String(v)));
      return rx.test(String(docValue ?? ''));
    }
    if ('$in' in condition) return condition.$in.map(String).includes(String(docValue));
    if ('$ne' in condition) return String(docValue) !== String(condition.$ne);
    if ('$gte' in condition || '$lte' in condition || '$gt' in condition || '$lt' in condition) {
      const v = new Date(docValue).getTime();
      if (Number.isNaN(v)) return false;
      if ('$gte' in condition && v < new Date(condition.$gte).getTime()) return false;
      if ('$lte' in condition && v > new Date(condition.$lte).getTime()) return false;
      if ('$gt' in condition && v <= new Date(condition.$gt).getTime()) return false;
      if ('$lt' in condition && v >= new Date(condition.$lt).getTime()) return false;
      return true;
    }
    return true;
  }
  if (condition instanceof Date) return new Date(docValue).getTime() === condition.getTime();
  return String(docValue) === String(condition);
}

function matchesFilter(doc, filter = {}) {
  return Object.entries(filter).every(([key, condition]) => {
    if (key === '$or') {
      return condition.some((sub) => matchesFilter(doc, sub));
    }
    if (key === '$and') {
      return condition.every((sub) => matchesFilter(doc, sub));
    }
    return matchValue(doc[key], condition);
  });
}

function applySort(docs, sort = {}) {
  const entries = Object.entries(sort);
  if (!entries.length) return docs;
  return [...docs].sort((a, b) => {
    for (const [field, direction] of entries) {
      const av = a[field];
      const bv = b[field];
      let cmp = 0;
      const aTime = Date.parse(av);
      const bTime = Date.parse(bv);
      if (!Number.isNaN(aTime) && !Number.isNaN(bTime)) {
        cmp = aTime - bTime;
      } else {
        cmp = String(av ?? '').localeCompare(String(bv ?? ''));
      }
      if (cmp !== 0) return direction === -1 ? -cmp : cmp;
    }
    return 0;
  });
}

module.exports = { buildItemFilter, buildItemSort, matchesFilter, applySort, contains, escapeRegex };
