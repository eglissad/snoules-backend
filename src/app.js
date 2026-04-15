const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const path = require('path');
require('dotenv').config();
const urlConfig = require('./config/urls');

const app = express();

app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginEmbedderPolicy: false
}));
app.use(compression());

const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: { error: 'Muitas requisições. Tente novamente mais tarde.' }
});
app.use('/api', globalLimiter);

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    skipSuccessfulRequests: true,
    message: { error: 'Muitas tentativas de login. Aguarde 15 minutos.' }
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/cadastrar', authLimiter);
app.use('/api/conta/recuperar-senha', authLimiter);

const getAllowedOrigins = () => {
    const envOrigins = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : [];
    const devOrigins = ['http://localhost:3000', 'http://localhost:3001'];
    const prodOrigins = ['https://www.snoules.com.br', 'https://snoules.com.br'];
    let allowed = [...envOrigins];
    if (process.env.NODE_ENV !== 'production') allowed = [...allowed, ...devOrigins];
    else allowed = [...allowed, ...prodOrigins];
    if (process.env.FRONTEND_URL && !allowed.includes(process.env.FRONTEND_URL)) allowed.push(process.env.FRONTEND_URL);
    return [...new Set(allowed)];
};

const corsOptions = {
    origin: function (origin, callback) {
        const allowed = getAllowedOrigins();
        if (!origin) return callback(null, true);
        if (allowed.includes(origin)) callback(null, true);
        else callback(new Error('Não permitido por CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    optionsSuccessStatus: 200
};
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/usuarios', require('./routes/userRoutes'));
app.use('/api/produtos', require('./routes/productRoutes'));
app.use('/api/enderecos', require('./routes/enderecoRoutes'));
app.use('/api/pedidos', require('./routes/pedidoRoutes'));
app.use('/api/conta', require('./routes/contaRoutes'));
app.use('/api/config', require('./routes/configRoutes'));

app.get('/api', (req, res) => {
    res.json({ message: 'API Snoules ativa', urls: urlConfig.getAllURLs() });
});
app.get('/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date(), environment: process.env.NODE_ENV });
});

app.use((req, res) => {
    res.status(404).json({ error: 'Rota não encontrada' });
});
app.use((err, req, res, next) => {
    console.error('❌ Erro:', err);
    if (err.message && err.message.includes('CORS')) return res.status(403).json({ error: 'CORS bloqueado' });
    res.status(500).json({ error: 'Erro interno', message: process.env.NODE_ENV === 'development' ? err.message : undefined });
});

module.exports = app;
