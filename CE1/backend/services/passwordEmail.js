const { Resend } = require('resend');

exports.configured = () => Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL && process.env.FRONTEND_URL);
exports.sendReset = async (email, token) => {
    const origin = new URL(process.env.FRONTEND_URL).origin;
    const url = new URL('/reset-password', origin);
    url.searchParams.set('token', token);
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: process.env.RESEND_FROM_EMAIL,
        to: email,
        subject: 'Reset your SplitSmart password',
        text: `You requested a password reset for SplitSmart.\n\n${url.href}\n\nThis link expires in 20 minutes and can be used once. If you did not request it, ignore this email. Your password has not changed.`
    });
    if (error) throw new Error('Password reset email delivery failed');
};
