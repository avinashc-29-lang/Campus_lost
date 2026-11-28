/**
 * Sample data for the Campus Lost and Found Portal.
 * Shared by the database seed script (seed/seed.js) and by the automated
 * API test runner (tools/run-postman.js) so both use identical fixtures.
 */

const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
};

const USERS = [
  {
    name: 'Portal Administrator',
    email: process.env.ADMIN_EMAIL || 'admin@saiuniversity.edu.in',
    password: process.env.ADMIN_PASSWORD || 'Admin@12345',
    role: 'admin',
    studentId: 'ADMIN-001',
    phone: '9000000001'
  },
  {
    name: 'Manoj Reddy',
    email: 'manoj@saiuniversity.edu.in',
    password: 'Student@123',
    role: 'student',
    studentId: 'SAI2023CS1042',
    phone: '9000000002'
  },
  {
    name: 'Ananya Sharma',
    email: 'ananya@saiuniversity.edu.in',
    password: 'Student@123',
    role: 'student',
    studentId: 'SAI2023CS1088',
    phone: '9000000003'
  },
  {
    name: 'Rohit Verma',
    email: 'rohit@saiuniversity.edu.in',
    password: 'Student@123',
    role: 'student',
    studentId: 'SAI2024CS2011',
    phone: '9000000004'
  }
];

/** 14 sample listings: 7 lost, 7 found, mixed statuses and categories. */
const ITEMS = [
  {
    title: 'Black Dell Inspiron Laptop',
    description:
      'Black Dell Inspiron 15 laptop with a Sai University sticker on the lid. Screen has a small scratch near the top-right corner. Kept in a grey sleeve.',
    type: 'lost',
    category: 'Electronics',
    location: 'Main Library',
    date: daysAgo(2),
    status: 'open',
    imageUrl: '/img/items/electronics.svg',
    reporterIndex: 1,
    contact: 'manoj@saiuniversity.edu.in'
  },
  {
    title: 'Blue Water Bottle with Sticker',
    description:
      'Cello blue steel water bottle, 1 litre, with a Manchester United sticker on the body and a small dent at the base.',
    type: 'found',
    category: 'Other',
    location: 'Central Canteen',
    date: daysAgo(1),
    status: 'open',
    imageUrl: '/img/items/other.svg',
    reporterIndex: 2,
    contact: 'ananya@saiuniversity.edu.in'
  },
  {
    title: 'Student ID Card - SAI2023CS1042',
    description:
      'Blue lanyard with the student ID card of Manoj Reddy, B.Tech CSE third year. Found near the lift on the ground floor.',
    type: 'found',
    category: 'ID Cards & Documents',
    location: 'Block A - Lecture Halls',
    date: daysAgo(3),
    status: 'open',
    imageUrl: '/img/items/idcards.svg',
    reporterIndex: 3,
    contact: 'rohit@saiuniversity.edu.in'
  },
  {
    title: 'Set of Hostel Room Keys',
    description:
      'Three keys on a red keyring, one is a small brass key for a cupboard. Has a tag reading "B-214".',
    type: 'lost',
    category: 'Keys',
    location: 'Boys Hostel',
    date: daysAgo(4),
    status: 'open',
    imageUrl: '/img/items/keys.svg',
    reporterIndex: 3,
    contact: 'rohit@saiuniversity.edu.in'
  },
  {
    title: 'Wildcraft Black Backpack',
    description:
      'Black Wildcraft backpack with a broken right-side zip puller. Contains a data structures notebook and a geometry box.',
    type: 'lost',
    category: 'Bags & Wallets',
    location: 'Block B - Laboratories',
    date: daysAgo(5),
    status: 'claimed',
    imageUrl: '/img/items/bags.svg',
    reporterIndex: 2,
    contact: 'ananya@saiuniversity.edu.in'
  },
  {
    title: 'Engineering Mathematics Textbook',
    description:
      'B.S. Grewal "Higher Engineering Mathematics", 44th edition, with handwritten notes in chapters 3 and 4. Name written inside the cover.',
    type: 'found',
    category: 'Books & Stationery',
    location: 'Main Library',
    date: daysAgo(6),
    status: 'open',
    imageUrl: '/img/items/books.svg',
    reporterIndex: 1,
    contact: 'manoj@saiuniversity.edu.in'
  },
  {
    title: 'Apple AirPods Pro Charging Case',
    description:
      'White AirPods Pro charging case only, no earbuds inside. Small scratch on the hinge. Found on a bench near the sports ground.',
    type: 'found',
    category: 'Electronics',
    location: 'Sports Complex',
    date: daysAgo(7),
    status: 'open',
    imageUrl: '/img/items/electronics.svg',
    reporterIndex: 2,
    contact: 'ananya@saiuniversity.edu.in'
  },
  {
    title: 'Navy Blue Hoodie - Size M',
    description:
      'Plain navy blue hoodie, size M, with a small white paint mark on the left sleeve. Left behind in the last bench of Lecture Hall 3.',
    type: 'found',
    category: 'Clothing & Accessories',
    location: 'Block A - Lecture Halls',
    date: daysAgo(9),
    status: 'open',
    imageUrl: '/img/items/clothing.svg',
    reporterIndex: 3,
    contact: 'rohit@saiuniversity.edu.in'
  },
  {
    title: 'Brown Leather Wallet',
    description:
      'Brown leather wallet containing an ATM card and a library card. No cash inside. Found on the bus bay platform.',
    type: 'found',
    category: 'Bags & Wallets',
    location: 'Bus Bay',
    date: daysAgo(11),
    status: 'returned',
    imageUrl: '/img/items/bags.svg',
    reporterIndex: 1,
    contact: 'manoj@saiuniversity.edu.in'
  },
  {
    title: 'Casio FX-991 Scientific Calculator',
    description:
      'Casio FX-991ES Plus calculator with the name "Ananya" written in black marker on the back. Lost during the mid-semester examination.',
    type: 'lost',
    category: 'Electronics',
    location: 'Auditorium',
    date: daysAgo(13),
    status: 'returned',
    imageUrl: '/img/items/electronics.svg',
    reporterIndex: 2,
    contact: 'ananya@saiuniversity.edu.in'
  },
  {
    title: 'Badminton Racket - Yonex',
    description:
      'Yonex Astrox badminton racket with a blue grip and a black cover. Left near court 2 after the evening practice session.',
    type: 'lost',
    category: 'Sports Equipment',
    location: 'Sports Complex',
    date: daysAgo(15),
    status: 'open',
    imageUrl: '/img/items/sports.svg',
    reporterIndex: 3,
    contact: 'rohit@saiuniversity.edu.in'
  },
  {
    title: 'Silver Titan Wrist Watch',
    description:
      'Silver Titan analog wrist watch with a metal strap and a slightly loose clasp. Found near the administration block reception.',
    type: 'found',
    category: 'Clothing & Accessories',
    location: 'Administration Block',
    date: daysAgo(18),
    status: 'open',
    imageUrl: '/img/items/clothing.svg',
    reporterIndex: 1,
    contact: 'manoj@saiuniversity.edu.in'
  },
  {
    title: 'Aadhaar Card Copy Folder',
    description:
      'Transparent folder containing photocopies of an Aadhaar card, a 10th marksheet and two passport photographs. Name partially visible.',
    type: 'lost',
    category: 'ID Cards & Documents',
    location: 'Administration Block',
    date: daysAgo(21),
    status: 'open',
    imageUrl: '/img/items/idcards.svg',
    reporterIndex: 2,
    contact: 'ananya@saiuniversity.edu.in'
  },
  {
    title: 'USB Pen Drive 64 GB',
    description:
      'SanDisk 64 GB pen drive with a red cap, labelled "Sem 5 Project". Found plugged into a desktop in Laboratory 2.',
    type: 'found',
    category: 'Electronics',
    location: 'Block B - Laboratories',
    date: daysAgo(24),
    status: 'open',
    imageUrl: '/img/items/electronics.svg',
    reporterIndex: 3,
    contact: 'rohit@saiuniversity.edu.in'
  }
];

  const CLAIMS = [
    {
      itemIndex: 4,
      claimantIndex: 1,
      message: 'This is my backpack. It has a broken right zip puller and a data structures notebook inside.',
      proof: 'My roll number SAI2023CS1042 is written on the first page of the notebook.',
      status: 'approved',
      reviewNote: 'Verified the notebook name. Handed over at the hostel office.'
    },
    {
      itemIndex: 8,
      claimantIndex: 2,
      message: 'The wallet is mine - it has my library card inside with the number LIB-4471.',
      proof: 'Library card number LIB-4471 belongs to me.',
      status: 'approved',
      reviewNote: 'Library card matched.'
    },
    {
      itemIndex: 6,
      claimantIndex: 1,
      message: 'I think these are my AirPods case. I lost it during the inter-department football match.',
      proof: 'There is a small scratch near the hinge on the left side.',
      status: 'pending',
      reviewNote: ''
    },
    {
      itemIndex: 2,
      claimantIndex: 1,
      message: 'That is my ID card - the name on it is Manoj Reddy, roll number SAI2023CS1042.',
      proof: 'My student email is manoj@saiuniversity.edu.in.',
      status: 'pending',
      reviewNote: ''
    },
    {
      itemIndex: 11,
      claimantIndex: 3,
      message: 'The Titan watch belongs to my brother; he lost it outside the admin block last week.',
      proof: 'The clasp is loose and the strap has a small engraving on the inside.',
      status: 'pending',
      reviewNote: ''
    }
  ];

module.exports = { USERS, ITEMS, CLAIMS, daysAgo };
