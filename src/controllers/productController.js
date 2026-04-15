const Product = require('../models/Product');
const { cloudinary } = require('../config/cloudinary');
const urlConfig = require('../config/urls');

function gerarSlug(texto) {
    return texto
        .toString()
        .toLowerCase()
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9 -]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');
}

const productController = {
    async listar(req, res) {
        try {
            const { category, search } = req.query;
            const filter = { isActive: true };
            if (category) filter.category = category;
            if (search) filter.$text = { $search: search };
            let products = await Product.find(filter).sort({ createdAt: -1 });
            products = urlConfig.processImageURLs(products);
            res.json(products);
        } catch (error) {
            console.error('Erro ao listar produtos:', error);
            res.status(500).json({ error: 'Erro interno' });
        }
    },

    async buscarPorId(req, res) {
        try {
            let product = await Product.findById(req.params.id);
            if (!product) return res.status(404).json({ error: 'Produto não encontrado' });
            product.views += 1;
            await product.save();
            product = urlConfig.processImageURLs(product);
            res.json(product);
        } catch (error) {
            console.error('Erro ao buscar produto:', error);
            res.status(500).json({ error: 'Erro interno' });
        }
    },

    async getFeatured(req, res) {
        try {
            let products = await Product.find({ isActive: true, isFeatured: true }).limit(8);
            products = urlConfig.processImageURLs(products);
            res.json(products);
        } catch (error) {
            console.error('Erro ao buscar produtos em destaque:', error);
            res.status(500).json({ error: 'Erro interno' });
        }
    },

    async criar(req, res) {
        try {
            const dadosProduto = { ...req.body };
            if (!dadosProduto.slug && dadosProduto.title) dadosProduto.slug = gerarSlug(dadosProduto.title);
            if (req.files && req.files.length > 0) {
                dadosProduto.images = req.files.map((file, index) => ({
                    url: file.path,
                    publicId: file.filename, // Cloudinary storage retorna filename como public_id
                    isMain: index === 0
                }));
            }
            if (dadosProduto.features && typeof dadosProduto.features === 'string') {
                dadosProduto.features = JSON.parse(dadosProduto.features);
            }
            const novoProduto = new Product(dadosProduto);
            await novoProduto.save();
            const produtoProcessado = urlConfig.processImageURLs(novoProduto);
            res.status(201).json(produtoProcessado);
        } catch (error) {
            console.error('Erro ao criar produto:', error);
            if (error.code === 11000) return res.status(409).json({ error: 'Já existe um produto com este título.' });
            res.status(400).json({ error: 'Erro ao criar produto.', details: error.message });
        }
    },

    async atualizar(req, res) {
        try {
            const dadosAtualizacao = { ...req.body };
            if (dadosAtualizacao.title) dadosAtualizacao.slug = gerarSlug(dadosAtualizacao.title);
            if (req.files && req.files.length > 0) {
                dadosAtualizacao.images = req.files.map((file, index) => ({
                    url: file.path,
                    publicId: file.filename,
                    isMain: index === 0
                }));
            }
            if (dadosAtualizacao.features && typeof dadosAtualizacao.features === 'string') {
                dadosAtualizacao.features = JSON.parse(dadosAtualizacao.features);
            }
            let produtoAtualizado = await Product.findByIdAndUpdate(
                req.params.id,
                dadosAtualizacao,
                { new: true, runValidators: true }
            );
            if (!produtoAtualizado) return res.status(404).json({ error: 'Produto não encontrado' });
            produtoAtualizado = urlConfig.processImageURLs(produtoAtualizado);
            res.json(produtoAtualizado);
        } catch (error) {
            console.error('Erro ao atualizar produto:', error);
            if (error.code === 11000) return res.status(409).json({ error: 'Já existe um produto com este título.' });
            res.status(400).json({ error: 'Erro ao atualizar produto.', details: error.message });
        }
    },

    async deletar(req, res) {
        try {
            const produto = await Product.findById(req.params.id);
            if (!produto) return res.status(404).json({ error: 'Produto não encontrado' });
            if (produto.images && produto.images.length > 0) {
                for (const img of produto.images) {
                    if (img.publicId) {
                        try {
                            await cloudinary.uploader.destroy(img.publicId);
                            console.log(`✅ Imagem deletada: ${img.publicId}`);
                        } catch (err) {
                            console.error('❌ Erro ao deletar imagem do Cloudinary:', err);
                        }
                    }
                }
            }
            await Product.findByIdAndDelete(req.params.id);
            res.json({ message: 'Produto excluído com sucesso' });
        } catch (error) {
            console.error('Erro ao deletar produto:', error);
            res.status(500).json({ error: 'Erro interno ao deletar produto.' });
        }
    }
};

module.exports = productController;
