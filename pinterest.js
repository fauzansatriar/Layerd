(() => {
    const dialog = document.getElementById('pinterest-picker');
    const status = document.getElementById('pinterest-status');
    const results = document.getElementById('pinterest-results');
    const category = document.getElementById('pinterest-category');
    const start = document.getElementById('pinterest-start');
    const categoryBar = document.getElementById('pinterest-category-bar');
    const login = document.getElementById('pinterest-login');
    const disconnect = document.getElementById('pinterest-disconnect');
    const back = document.getElementById('pinterest-back');
    const more = document.getElementById('pinterest-more');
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
                categoryBar.hidden = true;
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
            categoryBar.hidden = false;
            disconnect.hidden = false;
            back.hidden = !board;
            more.hidden = !bookmark;
            if (!append) results.replaceChildren();

            for (const item of page.items) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'pinterest-item';
                if (board) {
                    const image = document.createElement('img');
                    image.src = item.image;
                    image.loading = 'lazy';
                    image.referrerPolicy = 'no-referrer';
                    image.alt = '';
                    button.append(image);
                    button.addEventListener('click', () => importPin(item));
                } else {
                    button.addEventListener('click', () => load(item.id));
                }
                const title = document.createElement('span');
                title.textContent = item.title;
                button.append(title);
                results.append(button);
            }
            status.textContent = results.childElementCount
                ? (board ? 'Pilih gambar untuk kategori tujuan.' : 'Pilih papan Pinterest.')
                : (board ? 'Halaman ini tidak berisi Pin gambar.' : 'Tidak ada papan publik yang tersedia.');
            if (!append) (results.querySelector('button') || (bookmark ? more : back)).focus();
        });
    }

    function importPin(item) {
        const key = category.value;
        if (busy || !key) return;
        const previous = state.images[key];
        if (previous && !confirm('Ganti gambar di kategori ' + category.selectedOptions[0].text + '?')) return;
        run(async () => {
            const response = await request('image', { url: item.image });
            const blob = await response.blob();
            if (!dialog.open || state.images[key] !== previous) {
                status.textContent = 'Kategori berubah. Pilih ulang gambar.';
                return;
            }
            processImageFile(new File([blob], 'pinterest-' + item.id, { type: blob.type }), key);
            dialog.close();
            document.querySelector('[data-pinterest-open]')?.focus();
        });
    }

    function openPicker() {
        if (location.hostname.endsWith('.github.io')) {
            location.assign('https://atelier-fauzansatriar.vercel.app/');
            return;
        }
        category.replaceChildren(...Object.values(STEP_META)
            .filter(step => step.key !== 'result')
            .map(step => new Option(step.title, step.key)));
        category.value = STEP_META[state.currentStep]?.key || 'face';
        if (!category.value) category.selectedIndex = 0;
        dialog.showModal();
        load();
    }
    document.addEventListener('click', event => {
        if (event.target.closest('[data-pinterest-open]')) openPicker();
    });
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
        categoryBar.hidden = true;
        status.textContent = 'Pinterest sudah terputus dari Atelier.';
        login.focus();
    }));

    const callback = new URL(location.href);
    if (callback.searchParams.get('pinterest') === 'connected') {
        callback.searchParams.delete('pinterest');
        history.replaceState(null, '', callback);
        openPicker();
    } else {
        request('session').catch(error => {
            if (error.status === 401 && !document.querySelector('dialog[open]')) start.showModal();
        });
    }
})();
