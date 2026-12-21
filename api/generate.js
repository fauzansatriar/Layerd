const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent';

function json(res, status, payload) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(status).json(payload);
}

async function verifyGoogleAccessToken(token, clientId) {
    if (!token || token.length < 20 || token.length > 4096) return null;
    try {
        const res = await fetch(
            'https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(token),
            { signal: AbortSignal.timeout(8000) }
        );
        if (!res.ok) return null;
        const info = await res.json();
        const expiresIn = Number(info.expires_in);
        const matchesClient = info.aud === clientId || info.azp === clientId;
        if (!info || !matchesClient || !Number.isFinite(expiresIn) || expiresIn <= 0) {
            return null;
        }
        return {
            email: info.email || '',
            expiresIn
        };
    } catch {
        return null;
    }
}

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return json(res, 405, { error: 'Metode tidak tersedia.' });
    }

    const origin = process.env.LAYERD_ORIGIN;
    if (origin && req.headers.origin && req.headers.origin !== origin) {
        return json(res, 403, { error: 'Permintaan ditolak.' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    const clientId = process.env.GOOGLE_GEMINI_OAUTH_CLIENT_ID;
    if (!apiKey || !clientId) {
        return json(res, 503, { error: 'Layanan pembuatan foto belum dikonfigurasi.' });
    }

    const authHeader = req.headers.authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader);
    if (!match) {
        return json(res, 401, { error: 'Silakan masuk dengan Google terlebih dahulu.' });
    }

    const user = await verifyGoogleAccessToken(match[1].trim(), clientId);
    if (!user) {
        return json(res, 401, { error: 'Sesi Google sudah berakhir. Masuk lagi untuk membuat foto.' });
    }

    let body = req.body;
    if (typeof body === 'string') {
        try {
            body = JSON.parse(body);
        } catch {
            return json(res, 400, { error: 'Format permintaan tidak valid.' });
        }
    }

    if (!body || !Array.isArray(body.contents) || !body.contents.length) {
        return json(res, 400, { error: 'Data foto tidak lengkap.' });
    }

    const encoded = JSON.stringify({
        contents: body.contents,
        generationConfig: body.generationConfig,
        systemInstruction: body.systemInstruction
    });
    if (encoded.length > 18_000_000) {
        return json(res, 413, { error: 'Ukuran foto terlalu besar untuk diproses.' });
    }

    try {
        const upstream = await fetch(GEMINI_URL + '?key=' + encodeURIComponent(apiKey), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: encoded,
            signal: AbortSignal.timeout(110000)
        });

        const data = await upstream.json().catch(() => ({}));
        if (!upstream.ok) {
            if (upstream.status === 429) {
                return json(res, 429, { error: 'Kuota Gemini sedang penuh. Coba lagi sebentar.' });
            }
            if (upstream.status === 401 || upstream.status === 403) {
                return json(res, 502, { error: 'Kunci Gemini server tidak memiliki akses ke model gambar.' });
            }
            return json(res, 502, { error: 'Gemini gagal memproses foto. Coba lagi.' });
        }

        const image = data.candidates
            ?.flatMap(candidate => candidate.content?.parts ?? [])
            .find(part => !part.thought && part.inlineData?.data)?.inlineData;

        if (!image || !/^image\/(png|jpeg|webp)$/.test(image.mimeType) ||
            !/^[A-Za-z0-9+/]+={0,2}$/.test(image.data)) {
            return json(res, 502, { error: 'Gemini tidak mengembalikan gambar.' });
        }

        return json(res, 200, {
            mimeType: image.mimeType,
            data: image.data
        });
    } catch {
        return json(res, 504, { error: 'Waktu proses habis. Coba lagi.' });
    }
};
