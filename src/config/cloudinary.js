const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

// Configuração do Cloudinary usando variáveis de ambiente
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Configuração do armazenamento
const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: async (req, file) => {
        return {
            folder: 'snoules/products',        // Pasta dentro do Cloudinary
            format: 'webp',                    // Converte para webp (otimizado)
            transformation: [
                { width: 800, height: 800, crop: 'limit' },
                { quality: 'auto' }
            ],
            public_id: `${Date.now()}-${Math.round(Math.random() * 1E9)}`,
        };
    },
});

module.exports = { cloudinary, storage };