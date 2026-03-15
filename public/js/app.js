const socket = io();

// Ambil API key dari server agar sinkron dengan .env (diload bersama templates)
let API_KEY = '';


// DOM Elements
const menuItems = document.querySelectorAll('.menu-item');
const views = document.querySelectorAll('.view');
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const qrCanvas = document.getElementById('qr-canvas');
const qrLoading = document.getElementById('qr-loading');
const qrOverlay = document.getElementById('qr-overlay');
const userInfo = document.getElementById('user-info');
const userName = userInfo.querySelector('.userName') || userInfo.querySelector('span');
const logoutBtn = document.getElementById('logout-btn');
const sendForm = document.getElementById('send-form');
const mediaForm = document.getElementById('media-form');
const mediaFileInput = document.getElementById('media-file');
const fileDropArea = document.getElementById('file-drop-area');
const filePreview = document.getElementById('file-preview');
const converterFileInput = document.getElementById('converter-file');
const converterDropArea = document.getElementById('converter-drop-area');
const converterPreview = document.getElementById('converter-preview');
const converterPreviewImage = document.getElementById('converter-preview-image');
const converterFileName = document.getElementById('converter-file-name');
const converterFileInfo = document.getElementById('converter-file-info');
const converterOutput = document.getElementById('converter-output');
const converterStats = document.getElementById('converter-stats');
const converterAlert = document.getElementById('converter-alert');
const copyBase64Btn = document.getElementById('copy-base64-btn');
const clearBase64Btn = document.getElementById('clear-base64-btn');
const terminal = document.getElementById('terminal');
const clearLogsBtn = document.getElementById('clear-logs');

// Send Tab Switching
document.querySelectorAll('.send-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.send-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(tab.dataset.tab).classList.add('active');
    });
});

// File picker — klik area untuk buka dialog
fileDropArea.addEventListener('click', () => mediaFileInput.click());

// Drag & drop support
fileDropArea.addEventListener('dragover', (e) => { e.preventDefault(); fileDropArea.classList.add('dragover'); });
fileDropArea.addEventListener('dragleave', () => fileDropArea.classList.remove('dragover'));
fileDropArea.addEventListener('drop', (e) => {
    e.preventDefault();
    fileDropArea.classList.remove('dragover');
    if (e.dataTransfer.files.length) {
        mediaFileInput.files = e.dataTransfer.files;
        handleFilePreview(e.dataTransfer.files[0]);
    }
});

mediaFileInput.addEventListener('change', () => {
    if (mediaFileInput.files.length) handleFilePreview(mediaFileInput.files[0]);
});

if (converterDropArea && converterFileInput) {
    converterDropArea.addEventListener('click', () => converterFileInput.click());
    converterDropArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        converterDropArea.classList.add('dragover');
    });
    converterDropArea.addEventListener('dragleave', () => converterDropArea.classList.remove('dragover'));
    converterDropArea.addEventListener('drop', (e) => {
        e.preventDefault();
        converterDropArea.classList.remove('dragover');
        if (e.dataTransfer.files.length) {
            converterFileInput.files = e.dataTransfer.files;
            handleBase64Conversion(e.dataTransfer.files[0]);
        }
    });
    converterFileInput.addEventListener('change', () => {
        if (converterFileInput.files.length) handleBase64Conversion(converterFileInput.files[0]);
    });
}

function handleFilePreview(file) {
    filePreview.classList.remove('hidden');
    filePreview.innerHTML = '';
    if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => {
            filePreview.innerHTML = `<img src="${e.target.result}" alt="preview"><p class="file-name">${escapeHTML(file.name)}</p>`;
        };
        reader.readAsDataURL(file);
    } else {
        const icon = file.type === 'application/pdf' ? 'document-text-outline' : 'document-outline';
        filePreview.innerHTML = `<div class="file-icon"><ion-icon name="${icon}"></ion-icon></div><p class="file-name">${escapeHTML(file.name)}<br><small>${(file.size / 1024).toFixed(1)} KB</small></p>`;
    }
}

function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let index = 0;
    let size = bytes;
    while (size >= 1024 && index < units.length - 1) {
        size /= 1024;
        index += 1;
    }
    return `${size.toFixed(index === 0 ? 0 : 2)} ${units[index]}`;
}

function setConverterAlert(message = '', type = '') {
    if (!converterAlert) return;
    if (!message) {
        converterAlert.className = 'alert hidden';
        converterAlert.textContent = '';
        return;
    }
    converterAlert.className = `alert ${type}`;
    converterAlert.textContent = message;
}

function resetBase64Converter() {
    if (!converterFileInput) return;
    converterFileInput.value = '';
    converterOutput.value = '';
    converterStats.textContent = 'Belum ada gambar dipilih.';
    converterPreview.classList.add('hidden');
    converterPreviewImage.removeAttribute('src');
    converterFileName.textContent = '-';
    converterFileInfo.textContent = '-';
    setConverterAlert();
}

function handleBase64Conversion(file) {
    setConverterAlert();

    if (!file) {
        resetBase64Converter();
        return;
    }

    if (!file.type.startsWith('image/')) {
        resetBase64Converter();
        setConverterAlert('File harus berupa gambar.', 'error');
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        const base64Value = e.target.result || '';
        converterOutput.value = base64Value;
        converterPreviewImage.src = base64Value;
        converterFileName.textContent = file.name;
        converterFileInfo.textContent = `${file.type || 'image'} • ${formatBytes(file.size)}`;
        converterPreview.classList.remove('hidden');
        converterStats.textContent = `Panjang output: ${base64Value.length.toLocaleString()} karakter`;
        setConverterAlert('Gambar berhasil dikonversi ke Base64.', 'success');
    };
    reader.onerror = () => {
        resetBase64Converter();
        setConverterAlert('Gagal membaca file gambar.', 'error');
    };
    reader.readAsDataURL(file);
}

// Navigation
menuItems.forEach(item => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        const target = item.getAttribute('data-target');

        // Update active menu
        menuItems.forEach(i => i.classList.remove('active'));
        item.classList.add('active');

        // Update active view
        views.forEach(v => v.classList.remove('active'));
        document.getElementById(target).classList.add('active');
    });
});

// Socket Events
socket.on('connect', () => {
    appendLog('Connected to Gateway server', 'success');
});

socket.on('status', (status) => {
    // Update status indicator
    statusDot.className = `status-dot ${status}`;

    if (status === 'connected') {
        statusText.textContent = 'Connected';
        qrLoading.classList.add('hidden');
        qrCanvas.classList.add('hidden');
        qrOverlay.classList.remove('hidden');
        logoutBtn.classList.remove('hidden');
    } else if (status === 'qr') {
        statusText.textContent = 'Scan QR';
        qrLoading.classList.add('hidden');
        qrCanvas.classList.remove('hidden');
        qrOverlay.classList.add('hidden');
        logoutBtn.classList.add('hidden');
        userName.textContent = 'Not logged in';
    } else {
        statusText.textContent = 'Disconnected';
        qrLoading.classList.remove('hidden');
        qrCanvas.classList.add('hidden');
        qrOverlay.classList.add('hidden');
        logoutBtn.classList.add('hidden');
        userName.textContent = 'Not logged in';
    }
});

socket.on('qr', (qrData) => {
    QRCode.toCanvas(qrCanvas, qrData, {
        width: 250,
        margin: 2,
        color: {
            dark: '#0f172a',
            light: '#ffffff'
        }
    }, function (error) {
        if (error) console.error(error);
    });
});

socket.on('user', (user) => {
    if (user && user.id) {
        const id = user.id.split(':')[0];
        userName.textContent = `+${id}`;
    }
});

socket.on('log', (data) => {
    appendLog(data.message, data.type, data.time);
});

// UI Actions
logoutBtn.addEventListener('click', async () => {
    try {
        const res = await fetch('/api/logout', {
            method: 'POST',
            headers: { 'x-api-key': API_KEY }
        });
        if (res.ok) {
            appendLog('Requested logout successfully', 'info');
            qrLoading.classList.remove('hidden');
            qrOverlay.classList.add('hidden');
        }
    } catch (e) {
        console.error("Logout failed", e);
    }
});

sendForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const phone = document.getElementById('phone').value;
    const message = document.getElementById('message').value;
    const btn = document.getElementById('send-btn');
    const alertBox = document.getElementById('send-alert');

    btn.disabled = true;
    btn.innerHTML = '<ion-icon name="hourglass-outline"></ion-icon> Sending...';
    alertBox.className = 'alert hidden';

    try {
        const res = await fetch('/api/send', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': API_KEY
            },
            body: JSON.stringify({ phone, message })
        });

        const data = await res.json();

        alertBox.textContent = data.message;
        alertBox.classList.remove('hidden');

        if (data.status) {
            alertBox.classList.add('success');
            sendForm.reset();
        } else {
            alertBox.classList.add('error');
        }
    } catch (err) {
        alertBox.className = 'alert error';
        alertBox.textContent = 'Network error: Failed to connect to server';
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<ion-icon name="send"></ion-icon> Send Message';
    }
});

mediaForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const phone = document.getElementById('media-phone').value;
    const caption = document.getElementById('media-caption').value;
    const file = mediaFileInput.files[0];
    const btn = document.getElementById('send-media-btn');
    const alertBox = document.getElementById('media-alert');

    if (!file) {
        alertBox.className = 'alert error';
        alertBox.textContent = 'Please select a file first';
        return;
    }

    btn.disabled = true;
    btn.innerHTML = '<ion-icon name="hourglass-outline"></ion-icon> Sending...';
    alertBox.className = 'alert hidden';

    try {
        const formData = new FormData();
        formData.append('phone', phone);
        formData.append('caption', caption);
        formData.append('file', file);

        const res = await fetch('/api/send-media', {
            method: 'POST',
            headers: { 'x-api-key': API_KEY },
            body: formData
        });

        const data = await res.json();
        alertBox.textContent = data.message;
        alertBox.classList.remove('hidden');
        if (data.status) {
            alertBox.classList.add('success');
            mediaForm.reset();
            filePreview.classList.add('hidden');
        } else {
            alertBox.classList.add('error');
        }
    } catch (err) {
        alertBox.className = 'alert error';
        alertBox.textContent = 'Network error: Failed to connect to server';
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<ion-icon name="cloud-upload-outline"></ion-icon> Send Media';
    }
});

clearLogsBtn.addEventListener('click', () => {
    terminal.innerHTML = '';
});

if (copyBase64Btn) {
    copyBase64Btn.addEventListener('click', async () => {
        if (!converterOutput.value) {
            setConverterAlert('Belum ada hasil Base64 untuk dicopy.', 'error');
            return;
        }

        try {
            await navigator.clipboard.writeText(converterOutput.value);
            setConverterAlert('Base64 berhasil dicopy ke clipboard.', 'success');
        } catch {
            converterOutput.select();
            document.execCommand('copy');
            setConverterAlert('Base64 berhasil dicopy ke clipboard.', 'success');
        }
    });
}

if (clearBase64Btn) {
    clearBase64Btn.addEventListener('click', () => resetBase64Converter());
}

// Helper functions
function appendLog(message, type = 'info', time = null) {
    const timeStr = time ? new Date(time).toLocaleTimeString() : new Date().toLocaleTimeString();

    const logEl = document.createElement('div');
    logEl.className = `log-entry log-${type}`;

    let prefix = '[INFO]';
    if (type === 'error') prefix = '[ERROR]';
    if (type === 'success') prefix = '[OK]';

    logEl.innerHTML = `<span class="log-time">[${timeStr}]</span> <strong>${prefix}</strong> ${escapeHTML(message)}`;

    terminal.appendChild(logEl);
    terminal.scrollTop = terminal.scrollHeight;
}

function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, match => {
        switch (match) {
            case '&': return '&amp;';
            case '<': return '&lt;';
            case '>': return '&gt;';
            case "'": return '&#39;';
            case '"': return '&quot;';
            default: return match;
        }
    });
}

// Uptime Counter
const startTime = Date.now();
setInterval(() => {
    const diff = Math.floor((Date.now() - startTime) / 1000);
    const h = Math.floor(diff / 3600);
    const m = Math.floor((diff % 3600) / 60);
    document.getElementById('uptime').textContent = `${h}h ${m}m`;
}, 60000);

// ─── Templates ───────────────────────────────────────────────────────────────
let templates = [];

const templateModal = document.getElementById('template-modal');
const modalTitle = document.getElementById('modal-title');
const modalTemplateId = document.getElementById('modal-template-id');
const modalName = document.getElementById('modal-name');
const modalMessage = document.getElementById('modal-message');
const modalError = document.getElementById('modal-error');
const modalSave = document.getElementById('modal-save');
const textTplSelect = document.getElementById('text-template-select');
const mediaTplSelect = document.getElementById('media-template-select');

async function loadTemplates() {
    try {
        const res = await fetch('/api/templates', { headers: { 'x-api-key': API_KEY } });
        const data = await res.json();
        templates = data.status ? data.data : [];
    } catch { templates = []; }
    renderTemplates();
    populateTemplateDropdowns();
}

function renderTemplates() {
    const grid = document.getElementById('templates-grid');
    const empty = document.getElementById('templates-empty');
    grid.innerHTML = '';

    if (templates.length === 0) {
        empty.classList.remove('hidden');
        return;
    }
    empty.classList.add('hidden');

    templates.forEach(t => {
        const card = document.createElement('div');
        card.className = 'template-card';
        card.innerHTML = `
            <div class="template-card-header">
                <span class="template-name">${escapeHTML(t.name)}</span>
                <div class="template-actions">
                    <button class="btn-icon" data-action="edit" data-id="${t.id}" title="Edit">
                        <ion-icon name="create-outline"></ion-icon>
                    </button>
                    <button class="btn-icon danger" data-action="delete" data-id="${t.id}" title="Delete">
                        <ion-icon name="trash-outline"></ion-icon>
                    </button>
                </div>
            </div>
            <p class="template-preview">${escapeHTML(t.message)}</p>
        `;
        card.querySelector('[data-action="edit"]').addEventListener('click', () => openModal(t));
        card.querySelector('[data-action="delete"]').addEventListener('click', () => deleteTemplate(t.id, t.name));
        grid.appendChild(card);
    });
}

function populateTemplateDropdowns() {
    [textTplSelect, mediaTplSelect].forEach(select => {
        const current = select.value;
        select.innerHTML = '<option value="">— Use Template —</option>';
        templates.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t.id;
            opt.textContent = t.name;
            select.appendChild(opt);
        });
        select.value = current;
    });
}

function openModal(template = null) {
    modalError.classList.add('hidden');
    if (template) {
        modalTitle.textContent = 'Edit Template';
        modalTemplateId.value = template.id;
        modalName.value = template.name;
        modalMessage.value = template.message;
    } else {
        modalTitle.textContent = 'New Template';
        modalTemplateId.value = '';
        modalName.value = '';
        modalMessage.value = '';
    }
    templateModal.classList.remove('hidden');
    setTimeout(() => modalName.focus(), 50);
}

function closeModal() { templateModal.classList.add('hidden'); }

document.getElementById('new-template-btn').addEventListener('click', () => openModal());
document.getElementById('modal-close').addEventListener('click', closeModal);
document.getElementById('modal-cancel').addEventListener('click', closeModal);
templateModal.addEventListener('click', (e) => { if (e.target === templateModal) closeModal(); });

modalSave.addEventListener('click', async () => {
    const name = modalName.value.trim();
    const message = modalMessage.value.trim();
    if (!name || !message) {
        modalError.textContent = 'Nama dan pesan tidak boleh kosong.';
        modalError.classList.remove('hidden');
        return;
    }
    const id = modalTemplateId.value;
    const method = id ? 'PUT' : 'POST';
    const url = id ? `/api/templates/${id}` : '/api/templates';

    modalSave.disabled = true;
    modalSave.innerHTML = '<ion-icon name="hourglass-outline"></ion-icon> Saving...';

    try {
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
            body: JSON.stringify({ name, message })
        });
        const data = await res.json();
        if (data.status) {
            closeModal();
            await loadTemplates();
        } else {
            modalError.textContent = data.message || 'Gagal menyimpan template.';
            modalError.classList.remove('hidden');
        }
    } catch {
        modalError.textContent = 'Network error.';
        modalError.classList.remove('hidden');
    } finally {
        modalSave.disabled = false;
        modalSave.innerHTML = '<ion-icon name="save-outline"></ion-icon> Save';
    }
});

async function deleteTemplate(id, name) {
    if (!confirm(`Hapus template "${name}"?`)) return;
    try {
        const res = await fetch(`/api/templates/${id}`, {
            method: 'DELETE',
            headers: { 'x-api-key': API_KEY }
        });
        const data = await res.json();
        if (data.status) await loadTemplates();
    } catch { alert('Gagal menghapus template.'); }
}

// Dropdown templates → auto-fill textarea
textTplSelect.addEventListener('change', () => {
    if (!textTplSelect.value) return;
    const t = templates.find(t => t.id === textTplSelect.value);
    if (t) {
        document.getElementById('message').value = t.message;
        textTplSelect.value = '';
    }
});

mediaTplSelect.addEventListener('change', () => {
    if (!mediaTplSelect.value) return;
    const t = templates.find(t => t.id === mediaTplSelect.value);
    if (t) {
        document.getElementById('media-caption').value = t.message;
        mediaTplSelect.value = '';
    }
});

// Load templates setelah API_KEY tersedia
fetch('/api/config')
    .then(r => r.json())
    .then(data => { API_KEY = data.apiKey || ''; loadTemplates(); })
    .catch(() => { console.warn('Could not load API config'); });
