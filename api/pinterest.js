const { randomBytes } = require('node:crypto');

const api = 'https://api.pinterest.com/v5';
const stateCookie = '__Host-atelier-pinterest-state';
const sessionCookie = '__Host-atelier-pinterest';
const cookie = (name, value, seconds) =>
    `${name}=${encodeURIComponent(value)}; Max-Age=${seconds}; Path=/; Secure; HttpOnly; SameSite=Lax`;

function readCookie(req, name) {
    const prefix = name + '=';
    const part = (req.headers.cookie || '').split('; ').find(value => value.startsWith(prefix));
    return part ? decodeURIComponent(part.slice(prefix.length)) : '';
}

function imageUrl(value) {
    try {
        const url = new URL(value);
        if (url.origin === 'https://i.pinimg.com' && !url.username && !url.password &&
            /^\/[\w/.-]+\.(jpg|jpeg|png|webp)$/i.test(url.pathname) && !url.search && !url.hash) return url.href;
    } catch {}
    return null;
}

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const reply = (status, body) => res.status(status).json(body);
    const { action, bookmark, board } = req.query;
    const origin = process.env.ATELIER_ORIGIN;
    const clientId = process.env.PINTEREST_APP_ID;
    const secret = process.env.PINTEREST_APP_SECRET;
    if (!origin || !clientId || !secret) return reply(503, { error: 'Pinterest belum dikonfigurasi.' });
    const callback = origin + '/pinterest/callback';
    if (action === 'disconnect') {
        if (req.method !== 'POST' || req.headers.origin !== origin) return reply(403, { error: 'Permintaan ditolak.' });
        res.setHeader('Set-Cookie', cookie(sessionCookie, '', 0));
        return reply(200, {});
    }
    if (req.method !== 'GET') return reply(405, { error: 'Metode tidak tersedia.' });

    try {
        if (action === 'login') {
            const state = randomBytes(32).toString('hex');
            res.setHeader('Set-Cookie', cookie(stateCookie, state, 600));
            const params = new URLSearchParams({
                client_id: clientId, redirect_uri: callback, response_type: 'code',
                scope: 'boards:read,pins:read', state
            });
            return res.redirect(302, 'https://www.pinterest.com/oauth/?' + params);
        }

        if (action === 'callback') {
            const expected = readCookie(req, stateCookie);
            const expiredState = cookie(stateCookie, '', 0);
            res.setHeader('Set-Cookie', expiredState);
            if (!expected || expected !== req.query.state || typeof req.query.code !== 'string') {
                return reply(400, { error: 'Login dibatalkan atau kedaluwarsa. Kembali ke Layer’d dan coba lagi.' });
            }
            const tokenResponse = await fetch(api + '/oauth/token', {
                method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
                headers: {
                    Authorization: 'Basic ' + Buffer.from(clientId + ':' + secret).toString('base64'),
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: new URLSearchParams({
                    grant_type: 'authorization_code', code: req.query.code, redirect_uri: callback
                })
            });
            if (!tokenResponse.ok) return reply(502, { error: 'Pinterest menolak pertukaran kode login.' });
            const token = await tokenResponse.json();
            if (typeof token.access_token !== 'string' || !token.access_token || token.access_token.length > 3500) {
                return reply(502, { error: 'Sesi Pinterest tidak tersedia.' });
            }
            const lifetime = Math.min(3600, Number(token.expires_in) || 3600);
            res.setHeader('Set-Cookie', [expiredState, cookie(sessionCookie, token.access_token, lifetime)]);
            return res.redirect(303, '/?pinterest=connected');
        }

        const token = readCookie(req, sessionCookie);
        if (!token) return reply(401, { error: 'Sambungkan akun Pinterest terlebih dahulu.' });
        if (action === 'session') return reply(200, {});
        if (action === 'image') {
            const source = imageUrl(req.query.url);
            if (!source || typeof req.query.url !== 'string') return reply(400, { error: 'Alamat gambar tidak valid.' });
            const upstream = await fetch(source, { redirect: 'error', signal: AbortSignal.timeout(10000) });
            const type = upstream.headers.get('content-type');
            if (!upstream.ok || !['image/jpeg', 'image/png', 'image/webp'].includes(type)) {
                return reply(502, { error: 'Gambar Pin tidak dapat diunduh.' });
            }
            const limit = 4 * 1024 * 1024;
            if (Number(upstream.headers.get('content-length')) > limit) {
                return reply(413, { error: 'Gambar Pin melebihi 4 MB.' });
            }
            const chunks = [];
            let size = 0;
            for await (const chunk of upstream.body) {
                size += chunk.byteLength;
                if (size > limit) return reply(413, { error: 'Gambar Pin melebihi 4 MB.' });
                chunks.push(chunk);
            }
            res.setHeader('Content-Type', type);
            return res.status(200).send(Buffer.concat(chunks, size));
        }

        const params = new URLSearchParams({ page_size: '25' });
        if (bookmark !== undefined) {
            if (typeof bookmark !== 'string' || bookmark.length > 2048) return reply(400, { error: 'Halaman tidak valid.' });
            params.set('bookmark', bookmark);
        }

        let path;
        if (action === 'boards') path = '/boards';
        if (action === 'board-pins' && typeof board === 'string' && /^\d{1,30}$/.test(board)) {
            path = '/boards/' + board + '/pins';
        }
        if (!path) return reply(400, { error: 'Tindakan tidak tersedia.' });
        const upstream = await fetch(api + path + '?' + params, {
            headers: { Authorization: 'Bearer ' + token },
            redirect: 'error', signal: AbortSignal.timeout(10000)
        });
        if (upstream.status === 401) {
            res.setHeader('Set-Cookie', cookie(sessionCookie, '', 0));
            return reply(401, { error: 'Sesi Pinterest berakhir. Sambungkan kembali.' });
        }
        if (upstream.status === 429) return reply(429, { error: 'Batas permintaan Pinterest tercapai. Coba lagi nanti.' });
        if (!upstream.ok) return reply(502, { error: 'Pinterest tidak dapat memuat daftar ini.' });
        const page = await upstream.json();
        if (action === 'boards') {
            const items = (page.items ?? []).map(item => ({ id: item.id, title: item.name }));
            return reply(200, { items, bookmark: page.bookmark ?? null });
        }
        const items = [];
        for (const item of page.items ?? []) {
            if (item.media?.media_type !== 'image') continue;
            const images = item.media.images;
            const image = imageUrl(images?.['600x']?.url) || imageUrl(images?.['400x300']?.url) ||
                imageUrl(images?.['1200x']?.url) || imageUrl(images?.originals?.url);
            if (image) items.push({ id: item.id, title: item.title || item.alt_text || 'Gambar Pin', image, createdAt: item.created_at });
        }
        items.sort((first, second) => (Date.parse(second.createdAt) || 0) - (Date.parse(first.createdAt) || 0));
        return reply(200, { items, bookmark: page.bookmark ?? null });
    } catch {
        return reply(502, { error: 'Koneksi ke Pinterest gagal. Coba lagi.' });
    }
};
