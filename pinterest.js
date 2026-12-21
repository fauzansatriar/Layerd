(() => {
    const dialog = document.getElementById('pinterest-picker');
    const status = document.getElementById('pinterest-status');
    const results = document.getElementById('pinterest-results');
    const filter = document.getElementById('pinterest-filter');
    const showAll = document.getElementById('pinterest-show-all');
    const heading = document.getElementById('pinterest-heading');
    const start = document.getElementById('pinterest-start');
    const login = document.getElementById('pinterest-login');
    const disconnect = document.getElementById('pinterest-disconnect');
    const back = document.getElementById('pinterest-back');
    const more = document.getElementById('pinterest-more');
    const categories = {
        face: /\b(wajah|portrait|headshot|selfie|potret|face)\b/i,
        top: /\b(baju|atasan|shirt|t-shirt|tee|blouse|blus|kemeja|kaos|tank top|sweater|hoodie)\b/i,
        outer: /\b(outer|outerwear|jacket|jaket|coat|blazer|cardigan|kardigan|vest|rompi)\b/i,
        bottom: /\b(celana|rok|pants|trousers|jeans|skirt|shorts|chinos|leggings)\b/i,
        shoes: /\b(sepatu|sandal|sandals|shoes|sneakers|boots|loafers|heels|footwear)\b/i,
        head_acc: /\b(topi|hijab|kerudung|headscarf|headband|hat|cap|beanie|bucket hat|hair clip)\b/i
    };
    let category;
    let pins = [];
    let board = '';
    let bookmark = '';
    let busy = false;

    async function request(action, params = {}, method = 'GET') {
        const query = new URLSearchParams({ action, ...params });
        const response = await fetch('/api/pinterest?' + query, { method });
        if (response.ok) return response;
        const payload = await response.json().catch(() => ({}));
        const error = new Error(payload.error || 'Pinterest belum tersedia di alamat ini.');
        error.status = response.status;
        throw error;
    }

    async function run(task) {
        if (busy) return;
        busy = true;
        dialog.setAttribute('aria-busy', 'true');
        status.textContent = 'Memuat…';
        try {
            await task();
        } catch (error) {
            status.textContent = error.message;
            if (error.status === 401) {
                login.hidden = false;
                filter.hidden = true;
                disconnect.hidden = true;
                results.replaceChildren();
                more.hidden = true;
                back.hidden = true;
            }
        } finally {
            busy = false;
            dialog.removeAttribute('aria-busy');
        }
    }

    async function load(nextBoard = '', append = false) {
        await run(async () => {
            const params = nextBoard ? { board: nextBoard } : {};
            if (append && bookmark) params.bookmark = bookmark;
            const response = await request(nextBoard ? 'pins' : 'boards', params);
            const page = await response.json();
            board = nextBoard;
            bookmark = page.bookmark;
            login.hidden = true;
            filter.hidden = !board;
            disconnect.hidden = false;
            back.hidden = !board;
            more.hidden = !bookmark;
            results.classList.toggle('pinterest-gallery', Boolean(board));
            if (board) {
                if (!append) showAll.checked = false;
                pins = append ? pins.concat(page.items) : page.items;
                renderPins();
            } else {
                results.replaceChildren(...page.items.map(item => itemButton(item, () => load(item.id))));
                status.textContent = page.items.length ? 'Pilih papan Pinterest.' : 'Tidak ada papan publik.';
            }
            if (!append) (results.querySelector('button') || (bookmark ? more : back)).focus();
        });
    }

    function itemButton(item, action) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'pinterest-item';
        if (item.image) {
            const image = document.createElement('img');
            image.src = item.image;
            image.loading = 'lazy';
            image.referrerPolicy = 'no-referrer';
            image.alt = '';
            button.append(image);
        }
        const title = document.createElement('span');
        title.textContent = item.title;
        button.append(title);
        button.addEventListener('click', action);
        return button;
    }

    function renderPins() {
        const matches = showAll.checked ? pins : pins.filter(item =>
            categories[category.key].test([item.title, item.description, item.alt].join(' '))
        );
        results.replaceChildren(...matches.map(item => itemButton(item, () => importPin(item))));
        status.textContent = matches.length
            ? 'Pilih foto untuk ' + category.title + '.'
            : 'Belum ada Pin yang cocok di hasil ini. Muat lagi atau tampilkan semua Pin.';
    }

    showAll.addEventListener('change', renderPins);

    function importPin(item) {
        const key = category.key;
        if (busy || !key) return;
        const previous = state.images[key];
        if (previous && !confirm('Ganti gambar di kategori ' + category.title + '?')) return;
        run(async () => {
            const response = await request('image', { url: item.image });
            const blob = await response.blob();
            if (!dialog.open || state.images[key] !== previous) {
                status.textContent = 'Kategori berubah. Pilih ulang gambar.';
                return;
            }
            processImageFile(new File([blob], 'pinterest-' + item.id, { type: blob.type }), key);
            dialog.close();
            requestAnimationFrame(() => document.querySelector('[data-pinterest-open=' + key + ']')?.focus());
        });
    }

    function openPicker(key) {
        if (busy || dialog.open) return;
        if (location.hostname.endsWith('.github.io')) {
            location.assign('https://atelier-fauzansatriar.vercel.app/');
            return;
        }
        category = Object.values(STEP_META).find(step => step.key === key);
        if (!category || !categories[key]) return;
        heading.textContent = category.title + ' dari Pinterest';
        filter.hidden = true;
        results.replaceChildren();
        back.hidden = true;
        more.hidden = true;
        dialog.showModal();
        load();
    }
    document.addEventListener('click', event => {
        const trigger = event.target.closest('[data-pinterest-open]');
        if (trigger) openPicker(trigger.dataset.pinterestOpen);
    });
    login.addEventListener('click', () => sessionStorage.setItem('atelier-pinterest-category', category.key));
    back.addEventListener('click', () => load());
    more.addEventListener('click', () => load(board, true));
    document.getElementById('pinterest-refresh').addEventListener('click', () => load());
    disconnect.addEventListener('click', () => run(async () => {
        await request('disconnect', {}, 'POST');
        results.replaceChildren();
        back.hidden = true;
        more.hidden = true;
        disconnect.hidden = true;
        login.hidden = false;
        filter.hidden = true;
        status.textContent = 'Pinterest sudah terputus dari Atelier.';
        login.focus();
    }));

    const callback = new URL(location.href);
    if (callback.searchParams.get('pinterest') === 'connected') {
        callback.searchParams.delete('pinterest');
        history.replaceState(null, '', callback);
        const key = sessionStorage.getItem('atelier-pinterest-category');
        sessionStorage.removeItem('atelier-pinterest-category');
        if (key) openPicker(key);
    } else {
        request('session').catch(error => {
            if (error.status === 401 && !document.querySelector('dialog[open]')) start.showModal();
        });
    }
})();
