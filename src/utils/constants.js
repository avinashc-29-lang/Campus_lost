/** Shared domain constants (kept in sync with client/js/constants.js). */
const CATEGORIES = [
  'Electronics',
  'ID Cards & Documents',
  'Books & Stationery',
  'Bags & Wallets',
  'Keys',
  'Clothing & Accessories',
  'Sports Equipment',
  'Other'
];

const LOCATIONS = [
  'Main Library',
  'Central Canteen',
  'Block A - Lecture Halls',
  'Block B - Laboratories',
  'Boys Hostel',
  'Girls Hostel',
  'Sports Complex',
  'Administration Block',
  'Parking Lot',
  'Auditorium',
  'Bus Bay'
];

const ITEM_TYPES = ['lost', 'found'];
const ITEM_STATUSES = ['open', 'claimed', 'returned', 'archived'];
const CLAIM_STATUSES = ['pending', 'approved', 'rejected', 'withdrawn'];

module.exports = { CATEGORIES, LOCATIONS, ITEM_TYPES, ITEM_STATUSES, CLAIM_STATUSES };
