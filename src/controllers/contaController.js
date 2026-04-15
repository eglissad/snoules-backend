const crypto = require('crypto');
const User = require('../models/User');
const Address = require('../models/Address');
const Order = require('../models/Order');
const { enviarEmailRecuperacao } = require('../services/emailService');

const contaController = {
    async alterarSenha(req, res) {
        try {
            const { currentPassword, newPassword } = req.body;
            
            if (!currentPassword || !newPassword) {
                return res.status(400).json({ error: 'Senha atual e nova senha são obrigatórias' });
            }
            
            if (newPassword.length < 6) {
                return res.status(400).json({ error: 'A nova senha deve ter no mínimo 6 caracteres' });
            }
            
            const user = await User.findById(req.user.id).select('+password');
            
            if (!user) {
                return res.status(404).json({ error: 'Usuário não encontrado' });
            }
            
            if (user.provider === 'google') {
                return res.status(400).json({ error: 'Conta Google não possui senha. Use a opção "Criar Senha".' });
            }
            
            const isPasswordValid = await user.comparePassword(currentPassword);
            if (!isPasswordValid) {
                return res.status(401).json({ error: 'Senha atual incorreta' });
            }
            
            user.password = newPassword;
            user.passwordChangedAt = Date.now();
            await user.save();
            
            res.json({ message: 'Senha alterada com sucesso' });
        } catch (error) {
            console.error('❌ Erro ao alterar senha:', error);
            res.status(500).json({ error: 'Erro interno ao alterar senha' });
        }
    },

    async criarSenha(req, res) {
        try {
            const { newPassword } = req.body;
            
            if (!newPassword) {
                return res.status(400).json({ error: 'Nova senha é obrigatória' });
            }
            
            if (newPassword.length < 6) {
                return res.status(400).json({ error: 'A senha deve ter no mínimo 6 caracteres' });
            }
            
            const user = await User.findById(req.user.id).select('+password');
            
            if (!user) {
                return res.status(404).json({ error: 'Usuário não encontrado' });
            }
            
            if (user.provider === 'credentials') {
                return res.status(400).json({ error: 'Usuário já possui senha. Use a opção "Alterar Senha".' });
            }
            
            user.password = newPassword;
            user.passwordChangedAt = Date.now();
            user.provider = 'credentials';
            await user.save();
            
            console.log(`✅ Senha criada para usuário Google: ${user.email}`);
            
            res.json({ message: 'Senha criada com sucesso!' });
        } catch (error) {
            console.error('❌ Erro ao criar senha:', error);
            res.status(500).json({ error: 'Erro interno ao criar senha' });
        }
    },

    // ✅ DELETE com body - Excluir conta permanentemente
    async excluirConta(req, res) {
        try {
            const userId = req.user.id;
            const { password, confirmText } = req.body;
            
            console.log(`🗑️ DELETE - Exclusão de conta: ${userId}`);
            console.log(`📝 Dados recebidos: confirmText=${confirmText}, password=${password ? '***' : 'não fornecida'}`);
            
            // 1. Verificar confirmação textual
            if (confirmText !== 'DELETAR') {
                console.log(`❌ Confirmação incorreta: ${confirmText}`);
                return res.status(400).json({ error: 'Digite "DELETAR" para confirmar a exclusão.' });
            }
            
            // 2. Buscar usuário com senha
            const user = await User.findById(userId).select('+password');
            if (!user) {
                console.log(`❌ Usuário não encontrado: ${userId}`);
                return res.status(404).json({ error: 'Usuário não encontrado' });
            }
            
            // 3. Validar senha - RETORNA 401 ESPECÍFICO
            if (!password) {
                console.log(`❌ Senha não fornecida`);
                return res.status(400).json({ error: 'Senha é obrigatória para excluir a conta.' });
            }
            
            const isPasswordValid = await user.comparePassword(password);
            if (!isPasswordValid) {
                console.log(`❌ Senha incorreta para o usuário: ${user.email}`);
                // ✅ Retorna 401 - Unauthorized com mensagem específica
                return res.status(401).json({ error: 'Senha incorreta!' });
            }
            
            // 4. Verificar pedidos em andamento
            const pedidosAtivos = await Order.findOne({
                user: userId,
                status: { $in: ['pending', 'processing', 'shipped'] }
            });
            
            if (pedidosAtivos) {
                console.log(`❌ Usuário possui pedidos em andamento: ${pedidosAtivos.orderNumber}`);
                return res.status(400).json({ 
                    error: 'Não é possível excluir a conta com pedidos em andamento. Aguarde a conclusão ou cancele seus pedidos.'
                });
            }
            
            // 5. Contar dados antes de excluir
            const addressesCount = await Address.countDocuments({ user: userId });
            const ordersCount = await Order.countDocuments({ user: userId });
            
            console.log(`📊 Dados a serem excluídos: ${addressesCount} endereços, ${ordersCount} pedidos`);
            
            // 6. Excluir todos os dados (HARD DELETE)
            await Address.deleteMany({ user: userId });
            await Order.deleteMany({ user: userId });
            await User.findByIdAndDelete(userId);
            
            console.log(`✅ CONTA EXCLUÍDA COM SUCESSO: ${user.email}`);
            console.log(`   - ${addressesCount} endereços removidos`);
            console.log(`   - ${ordersCount} pedidos removidos`);
            
            res.json({ 
                success: true,
                message: 'Conta excluída com sucesso! Todos os seus dados foram removidos permanentemente.',
                stats: {
                    addresses: addressesCount,
                    orders: ordersCount
                }
            });
            
        } catch (error) {
            console.error('❌ Erro FATAL ao excluir conta:', error);
            res.status(500).json({ error: 'Erro interno ao excluir conta. Tente novamente mais tarde.' });
        }
    },

    async solicitarRecuperacao(req, res) {
        try {
            const { email } = req.body;
            if (!email) return res.status(400).json({ error: 'Email é obrigatório' });
            
            console.log(`📧 Solicitação de recuperação para: ${email}`);
            
            const user = await User.findOne({ email });
            if (!user) {
                return res.json({ message: 'Se o e-mail estiver cadastrado, você receberá as instruções em breve.' });
            }
            
            if (user.provider === 'google') {
                return res.json({ message: 'Sua conta foi criada com o Google. Faça login usando o botão "Entrar com Google".' });
            }
            
            const resetToken = crypto.randomBytes(32).toString('hex');
            user.passwordResetToken = resetToken;
            user.passwordResetExpires = Date.now() + 3600000;
            await user.save();
            
            const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
            const emailEnviado = await enviarEmailRecuperacao(email, resetToken, frontendUrl);
            
            if (!emailEnviado) {
                console.error(`❌ Falha ao enviar e-mail para ${email}`);
                return res.json({ message: 'Se o e-mail estiver cadastrado, você receberá as instruções em breve.' });
            }
            
            res.json({ message: 'Enviamos um link de recuperação para seu e-mail.' });
        } catch (error) {
            console.error('❌ Erro ao solicitar recuperação:', error);
            res.status(500).json({ error: 'Erro interno ao processar solicitação' });
        }
    },

    async resetarSenha(req, res) {
        try {
            const { token, newPassword } = req.body;
            
            if (!token) return res.status(400).json({ error: 'Token não fornecido' });
            if (!newPassword || newPassword.length < 6) {
                return res.status(400).json({ error: 'A senha deve ter no mínimo 6 caracteres' });
            }
            
            const user = await User.findOne({
                passwordResetToken: token,
                passwordResetExpires: { $gt: Date.now() }
            });
            
            if (!user) {
                return res.status(400).json({ error: 'Token inválido ou expirado. Solicite uma nova recuperação.' });
            }
            
            user.password = newPassword;
            user.passwordResetToken = undefined;
            user.passwordResetExpires = undefined;
            user.passwordChangedAt = Date.now();
            await user.save();
            
            console.log(`✅ Senha redefinida para: ${user.email}`);
            
            res.json({ message: 'Senha redefinida com sucesso! Agora você pode fazer login com sua nova senha.' });
        } catch (error) {
            console.error('❌ Erro ao resetar senha:', error);
            res.status(500).json({ error: 'Erro interno ao redefinir senha' });
        }
    },
    
    async verificarTokenRecuperacao(req, res) {
        try {
            const { token } = req.params;
            const user = await User.findOne({
                passwordResetToken: token,
                passwordResetExpires: { $gt: Date.now() }
            });
            
            res.json({ valid: !!user, email: user?.email || null });
        } catch (error) {
            console.error('❌ Erro ao verificar token:', error);
            res.status(500).json({ valid: false, error: 'Erro interno' });
        }
    }
};

module.exports = contaController;
