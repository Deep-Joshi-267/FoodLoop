const restaurantImageModel = require('../models/restaurantImageModel');

const restaurantImageController = {
  // POST /api/restaurant-images
  uploadImages: async (req, res) => {
    try {
      const { sub: userId } = req.user;
      const files = req.files || [];

      if (files.length < 2 || files.length > 4) {
        return res.status(400).json({
          error: 'Please upload between 2 and 4 images.',
        });
      }

      const imageUrls = files.map((file) => `/uploads/${file.filename}`);
      const images = await restaurantImageModel.replaceUserImages(userId, imageUrls);

      return res.status(200).json({
        message: 'Restaurant images uploaded successfully',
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
