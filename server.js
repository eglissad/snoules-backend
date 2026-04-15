const app = require('./src/app');
const mongoose = require('mongoose');
require('dotenv').config();
const urlConfig = require('./src/config/urls');

const PORT = process.env.PORT || 3000;

// Conectar ao MongoDB
mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log('✅ MongoDB Conectado');
        
        // CORREÇÃO: Adicionado '0.0.0.0' para aceitar conexões externas
        app.listen(PORT, '0.0.0.0', () => {
            const urls = urlConfig.getAllURLs();
            
            console.log(`
╔════════════════════════════════════════════════╗
║   🚀 Servidor Snoules iniciado com sucesso!   ║
╠════════════════════════════════════════════════╣
║   📡 Porta: ${PORT}                               ║
║   🌐 Ambiente: ${process.env.NODE_ENV || 'development'}            ║
║   🔗 URL Base: ${urls.base}   ║
║   🔗 API URL: ${urls.api}               ║
║   💾 MongoDB: Conectado                        ║
║   📦 Endpoints:                                ║
║   • Auth: ${urls.endpoints.auth}                            ║
║   • Conta: ${urls.endpoints.account}                          ║
║   • Usuários: ${urls.endpoints.users}                    ║
║   • Produtos: ${urls.endpoints.products}                    ║
║   • Endereços: ${urls.endpoints.addresses}                  ║
║   • Pedidos: ${urls.endpoints.orders}                      ║
╚════════════════════════════════════════════════╝
            `);
        });
    })
    .catch(err => {
        console.error('❌ Erro MongoDB:', err);
        process.exit(1);
    });

// Graceful shutdown
process.on('SIGINT', () => {
    mongoose.connection.close().then(() => {
        console.log('✅ Conexão MongoDB fechada');
        process.exit(0);
    });
});

process.on('SIGTERM', () => {
    console.log('👋 SIGTERM recebido. Fechando conexões...');
    mongoose.connection.close().then(() => {
        console.log('✅ Conexão MongoDB fechada');
        process.exit(0);
    });
});
