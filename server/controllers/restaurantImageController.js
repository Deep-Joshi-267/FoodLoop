const restaurantImageModel = require('../models/restaurantImageModel');
const { isCloudinaryConfigured, uploadBufferToCloudinary } = require('../config/cloudinary');

const restaurantImageController = {
  // GET /api/restaurant-images
  getImages: async (req, res) => {
    try {
      const { sub: userId } = req.user;
      const images = await restaurantImageModel.getByUserId(userId);
      return res.status(200).json({ images });
    } catch (error) {
      console.error('Error fetching restaurant images:', error);
      return res.status(500).json({
        error: 'Failed to fetch restaurant images',
        details: error.message,
      });
    }
  },

  // POST /api/restaurant-images
  uploadImages: async (req, res) => {
    try {
      const { sub: userId } = req.user;
      const files = req.files || [];

      let existingUrls = [];
      if (req.body.existingImageUrls) {
        try {
          const parsed = JSON.parse(req.body.existingImageUrls);
          if (Array.isArray(parsed)) {
            existingUrls = parsed.filter(
              (u) => typeof u === 'string' && (u.startsWith('/uploads/') || u.startsWith('https://'))
            );
          }
        } catch {
          existingUrls = [];
        }
      }

      const newUrls = isCloudinaryConfigured()
        ? await Promise.all(
            files.map((file) => uploadBufferToCloudinary(file.buffer, 'foodloop/restaurants'))
          )
        : files.map((file) => `/uploads/${file.filename}`);
      const combinedUrls = [...existingUrls, ...newUrls];

      if (combinedUrls.length < 2 || combinedUrls.length > 4) {
        return res.status(400).json({
          error: 'Total restaurant images must be between 2 and 4.',
        });
      }

      const images = await restaurantImageModel.replaceUserImages(userId, combinedUrls);

      return res.status(200).json({
        message: 'Restaurant images saved successfully',
        images,
      });
    } catch (error) {
      console.error('Error uploading restaurant images:', error);
      return res.status(500).json({
        error: 'Failed to save restaurant images',
        details: error.message,
      });
    }
  },
};

module.exports = restaurantImageController;
