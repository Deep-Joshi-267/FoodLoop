const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const verifySupabaseToken = require('../middleware/authMiddleware');
const restaurantImageController = require('../controllers/restaurantImageController');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB per image
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  },
});

// POST /api/restaurant-images
router.post(
  '/',
  verifySupabaseToken,
  upload.array('images', 4),
  restaurantImageController.uploadImages
);

module.exports = router;
