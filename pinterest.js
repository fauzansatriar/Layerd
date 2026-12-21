(() => {
    const dialog = document.getElementById('pinterest-picker');
    const status = document.getElementById('pinterest-status');
    const results = document.getElementById('pinterest-results');
    const heading = document.getElementById('pinterest-heading');
    const start = document.getElementById('pinterest-start');
    const login = document.getElementById('pinterest-login');
    const disconnect = document.getElementById('pinterest-disconnect');
    const more = document.getElementById('pinterest-more');
    const refresh = document.getElementById('pinterest-refresh');
    let category;
    const boardControl = document.getElementById('pinterest-board-control');
    const boardSelect = document.getElementById('pinterest-board');
    let boards = [];
    let pending = [];
    let seen = new Set();
    let selection = '';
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
                refresh.hidden = true;
                disconnect.hidden = true;
                results.replaceChildren();
                more.hidden = true;
                boardControl.hidden = true;

            }
        } finally {
            busy = false;
            dialog.removeAttribute('aria-busy');
            if (dialog.open && !boardControl.hidden && boardSelect.value !== selection) load();
        }
    }

    async function readBoards() {
        const list = [];
        let bookmark;
        do {
            const response = await request('boards', bookmark ? { bookmark } : {});
            const page = await response.json();
            list.push(...page.items);
            bookmark = page.bookmark;
        } while (bookmark && dialog.open);
        return list;
    }

    async function load(append = false, reloadBoards = false) {
        await run(async () => {
            if (!category) {
                await request('session');
                login.hidden = true;
                disconnect.hidden = false;
                status.textContent = 'Akun Pinterest terhubung.';
                return;
            }
            if (reloadBoards) {
                boards = await readBoards();
                boardSelect.replaceChildren(new Option('Semua papan', ''),
                    ...boards.map(board => new Option(board.title, board.id)));
                if (boards.some(board => board.id === selection)) boardSelect.value = selection;
            }
            boardControl.hidden = false;
            refresh.hidden = false;
            login.hidden = true;
            if (!append) {
                selection = boardSelect.value;
                pending = boards.filter(board => !selection || selection === board.id)
                    .map(board => ({ board: board.id }));
                seen = new Set();
                results.replaceChildren();
                results.scrollLeft = 0;
            }
            const batch = pending.slice(0, 4);
            const pages = await Promise.all(batch.map(async params => {
                const response = await request('board-pins', params);
                return response.json();
            }));
            pending.splice(0, batch.length);
            const items = [];
            pages.forEach((page, index) => {
                if (page.bookmark) pending.push({ board: batch[index].board, bookmark: page.bookmark });
                for (const item of page.items) {
                    if (seen.has(item.id)) continue;
                    seen.add(item.id);
                    items.push(item);
                }
            });
            items.sort((first, second) => (Date.parse(second.createdAt) || 0) - (Date.parse(first.createdAt) || 0));
            results.append(...items.map(item => itemButton(item, () => importPin(item))));
            more.hidden = !pending.length;
            status.textContent = results.childElementCount
                ? results.childElementCount + ' Pin gambar'
                : (pending.length ? 'Belum ada gambar di halaman ini. Pilih Muat lagi.' : 'Belum ada Pin gambar.');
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
        if (item.title === 'Gambar Pin') {
            button.setAttribute('aria-label', 'Pilih gambar Pin');
        } else {
            const title = document.createElement('span');
            title.textContent = item.title;
            button.append(title);
        }
        button.addEventListener('click', action);
        return button;
    }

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
            requestAnimationFrame(() => document.querySelector('[data-photo-source=' + key + ']')?.focus());
        });
    }

    function openPicker(key) {
        if (busy || dialog.open) return;
        if (location.hostname.endsWith('.github.io')) {
            location.assign('https://atelier-fauzansatriar.vercel.app/');
            return;
        }
        category = Object.values(STEP_META).find(step => step.key === key);
        if (!category && key !== 'account') return;
        heading.textContent = category ? 'Pin untuk ' + category.title : 'Pinterest';
        refresh.hidden = true;
        login.hidden = true;
        disconnect.hidden = true;
        results.replaceChildren();
        results.scrollLeft = 0;
        more.hidden = true;
        boardControl.hidden = true;
        selection = '';
        dialog.showModal();
        load(false, true);
    }
    const sourceDialog = document.getElementById('photo-source');
    let sourceKey;

    document.getElementById('photo-source-device').addEventListener('click', () => {
        prepareFileInput(sourceKey);
        sourceDialog.close();
        document.getElementById('atelier-file-input').click();
    });

    document.getElementById('photo-source-pinterest').addEventListener('click', () => {
        sourceDialog.close();
        openPicker(sourceKey);
    });

    document.addEventListener('click', event => {
        const source = event.target.closest('[data-photo-source]');
        if (source) {
            sourceKey = source.dataset.photoSource;
            const step = Object.values(STEP_META).find(item => item.key === sourceKey);
            document.getElementById('photo-source-heading').textContent = 'Pilih foto untuk ' + step.title;
            sourceDialog.showModal();
            return;
        }
        const trigger = event.target.closest('[data-pinterest-open]');
        if (trigger) openPicker(trigger.dataset.pinterestOpen);
    });
    login.addEventListener('click', () => sessionStorage.setItem('atelier-pinterest-category', category?.key || 'account'));
    more.addEventListener('click', () => load(true));
    refresh.addEventListener('click', () => load(false, true));
    boardSelect.addEventListener('change', () => load());
    disconnect.addEventListener('click', () => run(async () => {
        await request('disconnect', {}, 'POST');
        results.replaceChildren();

        more.hidden = true;
        disconnect.hidden = true;
        login.hidden = false;
        refresh.hidden = true;
        status.textContent = 'Pinterest sudah terputus dari Layer’d.';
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
