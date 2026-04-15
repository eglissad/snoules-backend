const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const authMiddleware = require('../middleware/auth');
const multer = require('multer');
const { storage } = require('../config/cloudinary');

const fileFilter = (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Tipo de arquivo não permitido. Apenas JPEG, PNG e WEBP.'), false);
    }
};

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: fileFilter
});

router.get('/', productController.listar);
router.get('/featured', productController.getFeatured);
router.get('/:id', productController.buscarPorId);

router.post('/', authMiddleware.protect, authMiddleware.restrictTo('admin'), upload.array('images', 5), productController.criar);
router.put('/:id', authMiddleware.protect, authMiddleware.restrictTo('admin'), upload.array('images', 5), productController.atualizar);
router.delete('/:id', authMiddleware.protect, authMiddleware.restrictTo('admin'), productController.deletar);

module.exports = router;
