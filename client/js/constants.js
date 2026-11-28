/** Shared front-end constants (kept in sync with src/utils/constants.js). */
export const CATEGORIES = [
  'Electronics',
  'ID Cards & Documents',
  'Books & Stationery',
  'Bags & Wallets',
  'Keys',
  'Clothing & Accessories',
  'Sports Equipment',
  'Other'
];

export const LOCATIONS = [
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

export const SORT_OPTIONS = [
  { value: 'date_desc', label: 'Newest first' },
  { value: 'date_asc', label: 'Oldest first' },
  { value: 'title_asc', label: 'Title (A-Z)' }
];

export const CATEGORY_IMAGE = {
  Electronics: '/img/items/electronics.svg',
  'ID Cards & Documents': '/img/items/idcards.svg',
  'Books & Stationery': '/img/items/books.svg',
  'Bags & Wallets': '/img/items/bags.svg',
  Keys: '/img/items/keys.svg',
  'Clothing & Accessories': '/img/items/clothing.svg',
  'Sports Equipment': '/img/items/sports.svg',
  Other: '/img/items/other.svg'
};
