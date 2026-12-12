const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const verifySupabaseToken = require('../middleware/authMiddleware');
const { requireRestaurantOwner } = require('../middleware/roleMiddleware');
const postedItemController = require('../controllers/postedItemController');
const { isCloudinaryConfigured } = require('../config/cloudinary');

const router = express.Router();

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

let storage;
if (isCloudinaryConfigured()) {
  storage = multer.memoryStorage();
} else {
  const uploadDir = path.join(__dirname, '..', 'uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
      cb(null, uniqueName);
    },
  });
}

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported image format. Only JPEG, JPG, PNG, and WebP are allowed.'));
    }
  },
});

const handleSingleUpload = (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Image upload failed.' });
    }
    next();
  });
};

// Public route for Explore page
router.get('/', postedItemController.getPublicPostedItems);

// Restaurant owner routes
router.get('/mine', verifySupabaseToken, requireRestaurantOwner, postedItemController.getMyPostedItems);
router.post('/', verifySupabaseToken, requireRestaurantOwner, handleSingleUpload, postedItemController.createPostedItem);
router.patch('/:id/deactivate', verifySupabaseToken, requireRestaurantOwner, postedItemController.deactivatePostedItem);

module.exports = router;
