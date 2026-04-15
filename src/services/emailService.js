const nodemailer = require('nodemailer');

// Configuração do transporte SMTP do Gmail
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD
    }
});

const enviarEmailRecuperacao = async (email, token, frontendUrl) => {
    const resetLink = `${frontendUrl}/resetar-senha?token=${token}`;
    
    const mailOptions = {
        from: `"Snoules" <${process.env.GMAIL_USER}>`,
        to: email,
        subject: 'Recuperação de Senha - Snoules',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px;">
                <h2>Recuperação de Senha</h2>
                <p>Olá,</p>
                <p>Recebemos uma solicitação para redefinir sua senha na <strong>Snoules</strong>.</p>
                <p>Clique no botão abaixo para criar uma nova senha:</p>
                <a href="${resetLink}" style="background: #000; color: #fff; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Redefinir Senha</a>
                <p>Se você não solicitou, ignore este e-mail.</p>
                <p>Link válido por 1 hora.</p>
                <hr />
                <p style="font-size: 12px;">Snoules - Performance em Movimento</p>
            </div>
        `
    };
    
    try {
        await transporter.sendMail(mailOptions);
        console.log(`✅ E-mail de recuperação enviado para ${email}`);
        return true;
    } catch (error) {
        console.error('❌ Erro ao enviar e-mail:', error.message);
        return false;
    }
};

module.exports = { enviarEmailRecuperacao };
