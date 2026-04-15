const express = require('express');
const router = express.Router();
const contaController = require('../controllers/contaController');
const authMiddleware = require('../middleware/auth');

// Rotas públicas (não precisam de autenticação)
router.post('/recuperar-senha', contaController.solicitarRecuperacao);
router.post('/resetar-senha', contaController.resetarSenha);
router.get('/verificar-token/:token', contaController.verificarTokenRecuperacao);

// Rotas protegidas (TODAS precisam de autenticação)
router.use(authMiddleware.protect);

router.post('/alterar-senha', contaController.alterarSenha);
router.post('/criar-senha', contaController.criarSenha);
router.delete('/excluir-conta', contaController.excluirConta);  // ✅ DELETE com body

module.exports = router;
