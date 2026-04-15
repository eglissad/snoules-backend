const User = require('../models/User');
const Address = require('../models/Address');

const userController = {
    async getProfile(req, res) {
        try {
            console.log(`📋 Buscando perfil do usuário: ${req.user.id}`);
            
            const user = await User.findById(req.user.id)
                .select('-password')
                .lean();
            
            if (!user) {
                return res.status(404).json({ error: 'Usuário não encontrado' });
            }
            
            const addresses = await Address.find({ user: req.user.id }).sort({ isDefault: -1 }).lean();
            
            // ✅ REGRA: Google não tem senha válida, mesmo que tenha senha aleatória no banco
            const hasPassword = user.provider !== 'google';
            
            console.log(`✅ Perfil encontrado: ${user.email}, provider: ${user.provider}, hasPassword: ${hasPassword}`);
            
            res.json({
                ...user,
                addresses,
                hasPassword
            });
        } catch (error) {
            console.error('❌ Erro ao buscar perfil:', error);
            res.status(500).json({ error: 'Erro interno do servidor' });
        }
    },

    async updateProfile(req, res) {
        try {
            const { name, phone, birthDate, gender } = req.body;
            
            console.log(`✏️ Atualizando perfil do usuário: ${req.user.id}`);
            console.log(`📦 Dados recebidos:`, { name, phone, birthDate, gender });
            
            if (!name || name.length < 3) {
                return res.status(400).json({ error: 'Nome deve ter no mínimo 3 caracteres' });
            }
            
            const updateData = {
                name,
                phone: phone || '',
                birthDate: birthDate || null,
                gender: gender || ''
            };
            
            const user = await User.findByIdAndUpdate(
                req.user.id,
                updateData,
                { new: true, runValidators: true }
            ).select('-password');
            
            if (!user) {
                return res.status(404).json({ error: 'Usuário não encontrado' });
            }
            
            const hasPassword = user.provider !== 'google';
            
            console.log(`✅ Perfil atualizado: ${user.email}`);
            
            res.json({
                message: 'Perfil atualizado com sucesso',
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    phone: user.phone,
                    role: user.role,
                    birthDate: user.birthDate,
                    gender: user.gender,
                    createdAt: user.createdAt,
                    provider: user.provider,
                    hasPassword
                }
            });
        } catch (error) {
            console.error('❌ Erro ao atualizar perfil:', error);
            res.status(500).json({ error: 'Erro interno ao atualizar perfil' });
        }
    },

    async getFullProfile(req, res) {
        try {
            console.log(`📋 Buscando perfil completo do usuário: ${req.user.id}`);
            
            const [user, addresses] = await Promise.all([
                User.findById(req.user.id).select('-password').lean(),
                Address.find({ user: req.user.id }).sort({ isDefault: -1 }).lean()
            ]);
            
            if (!user) {
                return res.status(404).json({ error: 'Usuário não encontrado' });
            }
            
            const hasPassword = user.provider !== 'google';
            
            console.log(`✅ Perfil completo encontrado: ${user.email}, provider: ${user.provider}, hasPassword: ${hasPassword}`);
            
            res.json({
                usuario: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    phone: user.phone,
                    role: user.role,
                    birthDate: user.birthDate,
                    gender: user.gender,
                    createdAt: user.createdAt,
                    lastLogin: user.lastLogin,
                    provider: user.provider,
                    hasPassword
                },
                enderecos: addresses
            });
        } catch (error) {
            console.error('❌ Erro ao buscar perfil completo:', error);
            res.status(500).json({ error: 'Erro interno do servidor' });
        }
    }
};

module.exports = userController;
