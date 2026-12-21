module.exports = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return res.status(405).json({ error: 'Metode tidak tersedia.' });
    }

    const clientId = process.env.GOOGLE_GEMINI_OAUTH_CLIENT_ID || '';
    if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)) {
        return res.status(503).json({ error: 'Login Google belum dikonfigurasi.' });
    }

    return res.status(200).json({ clientId });
};
