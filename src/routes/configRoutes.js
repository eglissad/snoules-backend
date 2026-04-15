const express = require('express');
const router = express.Router();
const urlConfig = require('../config/urls');

/**
 * Rota pública que retorna todas as URLs da aplicação
 * Útil para o frontend descobrir dinamicamente as URLs
 */
router.get('/urls', (req, res) => {
    const urls = urlConfig.getAllURLs();
    res.json({
        success: true,
        urls: urls,
        timestamp: new Date().toISOString()
    });
});

/**
 * Rota que retorna apenas a URL base
 */
router.get('/base-url', (req, res) => {
    res.json({
        baseURL: urlConfig.baseURL,
        apiURL: urlConfig.apiURL
    });
});

module.exports = router;
