const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const { authenticate } = require('../middleware/auth');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = (path.extname(file.originalname) || '.jpg').toLowerCase();
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
      const err = new Error('Only JPEG, PNG, WEBP or GIF images are allowed.');
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  }
});

/** POST /api/uploads - multipart image upload (field name: "image"). */
router.post('/', authenticate, upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No image file received. Use the "image" field.' });
  }
  return res.status(201).json({
    success: true,
    message: 'Image uploaded.',
    url: `/uploads/${req.file.filename}`,
    size: req.file.size,
    mimetype: req.file.mimetype
  });
});

module.exports = router;
