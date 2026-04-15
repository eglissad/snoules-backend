const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const authConfig = require('../config/auth');

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const authController = {
    async register(req, res) {
        try {
            const { name, email, password } = req.body;
            const existingUser = await User.findOne({ email });
            if (existingUser) return res.status(409).json({ error: 'Este email já está cadastrado' });
            const user = await User.create({ name, email, password });
            const token = jwt.sign(
                { id: user._id, email: user.email, role: user.role },
                authConfig.jwt.secret,
                { expiresIn: authConfig.jwt.expiresIn }
            );
            const userData = user.toPublicJSON();
            // Usuário registrado com email/senha -> tem senha
            userData.hasPassword = true;
            res.status(201).json({ message: 'Usuário cadastrado com sucesso', token, user: userData });
        } catch (error) {
            console.error('Erro no registro:', error);
            res.status(500).json({ error: 'Erro interno do servidor' });
        }
    },

    async login(req, res) {
        try {
            const { email, password } = req.body;
            const user = await User.findOne({ email }).select('+password');
            if (!user || !(await user.comparePassword(password))) {
                return res.status(401).json({ error: 'Credenciais inválidas' });
            }
            if (!user.isActive) return res.status(401).json({ error: 'Usuário desativado' });
            user.lastLogin = new Date();
            await user.save();
            const token = jwt.sign(
                { id: user._id, email: user.email, role: user.role },
                authConfig.jwt.secret,
                { expiresIn: authConfig.jwt.expiresIn }
            );
            const userData = user.toPublicJSON();
            // Login com email/senha -> tem senha
            userData.hasPassword = true;
            res.json({ message: 'Login realizado com sucesso', token, user: userData });
        } catch (error) {
            console.error('Erro no login:', error);
            res.status(500).json({ error: 'Erro interno do servidor' });
        }
    },

    async oauthLogin(req, res) {
        try {
            const { email, name, provider, providerId, idToken } = req.body;

            if (provider === 'google') {
                if (!idToken) {
                    return res.status(400).json({ error: 'Token do Google não fornecido' });
                }
                try {
                    const ticket = await googleClient.verifyIdToken({
                        idToken: idToken,
                        audience: process.env.GOOGLE_CLIENT_ID,
                    });
                    const payload = ticket.getPayload();
                    if (payload.email !== email) {
                        return res.status(401).json({ error: 'Token inválido para este e-mail' });
                    }
                } catch (err) {
                    console.error('Erro ao verificar token do Google:', err);
                    return res.status(401).json({ error: 'Token do Google inválido' });
                }
            }

            let user = await User.findOne({ email });
            if (!user) {
                const userName = name || email.split('@')[0];
                const randomPassword = Math.random().toString(36).slice(-16);
                user = await User.create({
                    name: userName,
                    email: email,
                    password: randomPassword,
                    emailVerified: true,
                    provider: provider,
                    providerId: providerId
                });
                console.log(`✅ Novo usuário via ${provider}: ${email}`);
            } else {
                console.log(`✅ Login via ${provider}: ${email}`);
            }

            user.lastLogin = new Date();
            await user.save();

            const token = jwt.sign(
                { id: user._id, email: user.email, role: user.role },
                authConfig.jwt.secret,
                { expiresIn: authConfig.jwt.expiresIn }
            );
            
            const userData = user.toPublicJSON();
            // ✅ REGRA: Usuário Google NÃO tem senha válida (mesmo que tenha senha aleatória)
            userData.hasPassword = user.provider !== 'google';

            console.log(`✅ Login via ${provider}: ${email}, hasPassword: ${userData.hasPassword}`);

            res.json({ message: `Login com ${provider} realizado com sucesso`, token, user: userData });
        } catch (error) {
            console.error('Erro no OAuth login:', error);
            res.status(500).json({ error: 'Erro interno do servidor' });
        }
    },

    async verifyToken(req, res) {
        try {
            const userData = req.user.toPublicJSON();
            userData.hasPassword = req.user.provider !== 'google';
            res.json({ valid: true, user: userData });
        } catch (error) {
            console.error('Erro ao verificar token:', error);
            res.status(500).json({ error: 'Erro interno do servidor' });
        }
    },

    async logout(req, res) {
        res.json({ message: 'Logout realizado com sucesso' });
    }
};

module.exports = authController;
