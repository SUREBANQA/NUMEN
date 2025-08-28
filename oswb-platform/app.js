(() => {
  const TEST_USERS = [
    { email: 'admin@oswb.local', password: 'admin123', role: 'admin', displayName: 'Board Admin' },
    { email: 'trustee@oswb.local', password: 'trustee123', role: 'trustee', displayName: 'Trustee - Umuikuku', village: 'Umuikuku' },
    { email: 'user@oswb.local', password: 'user123', role: 'user', displayName: 'Member - Uhu-Na-Okwu', village: 'Uhu-Na-Okwu' },
  ];

  const VILLAGES = ['Uhu-Na-Okwu', 'Umuikuku', 'Umunzeagwu'];

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const storage = {
    get(key, fallback) {
      try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
    },
    set(key, value) { localStorage.setItem(key, JSON.stringify(value)); },
    remove(key) { localStorage.removeItem(key); },
  };

  function seedDataIfNeeded() {
    if (!storage.get('oswb.requests')) {
      const now = Date.now();
      const sample = [
        { id: 'REQ-1001', requester: 'Chinedu Okafor', village: 'Uhu-Na-Okwu', purpose: 'Medical', amount: 150000, status: 'pending', createdAt: now - 1000 * 60 * 60 * 24 * 10 },
        { id: 'REQ-1002', requester: 'Adaeze N.', village: 'Umuikuku', purpose: 'Funeral', amount: 200000, status: 'approved', createdAt: now - 1000 * 60 * 60 * 24 * 20, decidedAt: now - 1000 * 60 * 60 * 24 * 17 },
        { id: 'REQ-1003', requester: 'Ifeanyi E.', village: 'Umunzeagwu', purpose: 'Tuition', amount: 120000, status: 'disbursed', createdAt: now - 1000 * 60 * 60 * 24 * 40, decidedAt: now - 1000 * 60 * 60 * 24 * 35 },
        { id: 'REQ-1004', requester: 'Ngozi O.', village: 'Uhu-Na-Okwu', purpose: 'Surgery', amount: 350000, status: 'rejected', createdAt: now - 1000 * 60 * 60 * 24 * 15, decidedAt: now - 1000 * 60 * 60 * 24 * 13 },
      ];
      storage.set('oswb.requests', sample);
    }
  }

  function id() { return 'REQ-' + Math.floor(1000 + Math.random() * 9000); }

  function getRequests() { return storage.get('oswb.requests', []); }
  function saveRequests(list) { storage.set('oswb.requests', list); }

  function formatCurrency(naira) {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(naira);
  }
  function formatDate(ts) { return new Date(ts).toLocaleDateString(); }

  function computeKPIs(requests) {
    const assisted = requests.filter(r => ['approved','disbursed'].includes(r.status)).length;
    const responseDays = requests
      .filter(r => r.decidedAt && r.createdAt)
      .map(r => Math.max(0, Math.round((r.decidedAt - r.createdAt) / (1000*60*60*24))))
      .sort((a,b) => a - b);
    const medianResponse = responseDays.length ? responseDays[Math.floor(responseDays.length/2)] : 0;
    const raised = 1500000; // demo
    const disbursed = requests.filter(r => ['approved','disbursed'].includes(r.status)).reduce((s, r) => s + (r.amount || 0), 0);
    const satisfaction = 92; // demo
    return { assisted, medianResponse, satisfaction, raised, disbursed };
  }

  function updateAdminView() {
    const reqs = getRequests().slice().sort((a,b) => b.createdAt - a.createdAt);
    const k = computeKPIs(reqs);
    $('#kpi-assisted').textContent = String(k.assisted);
    $('#kpi-response').textContent = String(k.medianResponse);
    $('#kpi-satisfaction').textContent = `${k.satisfaction}%`;
    $('#kpi-raised').textContent = formatCurrency(k.raised);
    $('#kpi-disbursed').textContent = formatCurrency(k.disbursed);

    const tbody = $('#admin-requests-table tbody');
    tbody.innerHTML = '';
    reqs.slice(0, 15).forEach(r => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${r.id}</td>
        <td>${r.requester}</td>
        <td>${r.village}</td>
        <td>${formatCurrency(r.amount)}</td>
        <td><span class="pill ${r.status}">${r.status}</span></td>
        <td>${formatDate(r.createdAt)}</td>
        <td>${r.decidedAt ? formatDate(r.decidedAt) : '-'}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function updateTrusteeView(user) {
    const container = $('#trustee-pending');
    const all = getRequests();
    const pending = all.filter(r => r.village === (user.village || '') && r.status === 'pending');
    container.innerHTML = '';
    if (!pending.length) {
      container.innerHTML = '<p class="muted">No pending requests right now.</p>';
      return;
    }
    const list = document.createElement('div');
    list.className = 'list';
    pending.forEach(r => {
      const item = document.createElement('div');
      item.className = 'list-item';
      item.innerHTML = `
        <div>
          <div><strong>${r.requester}</strong> • <span class="pill pending">pending</span></div>
          <div class="muted">${r.purpose} • ${formatCurrency(r.amount)} • ${r.village}</div>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-success" data-act="approve" data-id="${r.id}">Approve</button>
          <button class="btn btn-danger" data-act="reject" data-id="${r.id}">Reject</button>
        </div>
      `;
      list.appendChild(item);
    });
    container.appendChild(list);

    container.onclick = (e) => {
      const btn = e.target.closest('button[data-id]');
      if (!btn) return;
      const act = btn.getAttribute('data-act');
      const reqId = btn.getAttribute('data-id');
      const items = getRequests();
      const idx = items.findIndex(x => x.id === reqId);
      if (idx === -1) return;
      items[idx].status = act === 'approve' ? 'approved' : 'rejected';
      items[idx].decidedAt = Date.now();
      saveRequests(items);
      updateTrusteeView(user);
      updateAdminView();
    };
  }

  function updateUserView(user) {
    const list = $('#user-requests');
    const all = getRequests();
    const mine = all.filter(r => r.requester === user.displayName);
    if (!mine.length) {
      list.innerHTML = '<p class="muted">No requests yet. Submit one using the form above.</p>';
      return;
    }
    const ul = document.createElement('div');
    ul.className = 'list';
    mine.sort((a,b) => b.createdAt - a.createdAt).forEach(r => {
      const li = document.createElement('div');
      li.className = 'list-item';
      li.innerHTML = `
        <div>
          <div><strong>${r.purpose}</strong> • <span class="pill ${r.status}">${r.status}</span></div>
          <div class="muted">${formatDate(r.createdAt)} • ${formatCurrency(r.amount)}</div>
        </div>
        <div>${r.id}</div>
      `;
      ul.appendChild(li);
    });
    list.innerHTML = '';
    list.appendChild(ul);
  }

  function showView(role) {
    $$('#admin, #trustee, #user').forEach(el => el.hidden = true);
    if (role === 'admin') $('#admin').hidden = false;
    if (role === 'trustee') $('#trustee').hidden = false;
    if (role === 'user') $('#user').hidden = false;
    $$('#nav .nav-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.target === role));
  }

  function renderAfterLogin(user) {
    $('#auth').hidden = true;
    $('#nav').hidden = false;
    document.title = `OSWB • ${user.displayName}`;
    // Nav visibility by role
    $('#nav-admin').hidden = user.role !== 'admin';
    $('#nav-trustee').hidden = user.role !== 'trustee';
    $('#nav-user').hidden = user.role !== 'user';
    if (user.role === 'admin') updateAdminView();
    if (user.role === 'trustee') updateTrusteeView(user);
    if (user.role === 'user') updateUserView(user);
    showView(user.role);
  }

  function logout() {
    storage.remove('oswb.session');
    $('#nav').hidden = true;
    $('#auth').hidden = false;
    document.title = 'OSWB Platform';
  }

  function registerSW() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./service-worker.js').catch(() => {});
      });
    }
  }

  function init() {
    seedDataIfNeeded();
    $('#year').textContent = String(new Date().getFullYear());
    registerSW();

    // Login form
    $('#loginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = $('#email').value.trim().toLowerCase();
      const password = $('#password').value;
      const user = TEST_USERS.find(u => u.email === email && u.password === password);
      if (!user) { $('#loginError').hidden = false; return; }
      $('#loginError').hidden = true;
      storage.set('oswb.session', user);
      renderAfterLogin(user);
    });

    // Logout
    $('#logoutBtn').addEventListener('click', () => { logout(); });

    // Nav buttons
    $$('#nav .nav-btn').forEach(btn => btn.addEventListener('click', () => {
      const sess = storage.get('oswb.session');
      if (!sess) return;
      const target = btn.dataset.target;
      if (sess.role !== target) return; // prevent switching to roles you don't have
      if (target === 'admin') updateAdminView();
      if (target === 'trustee') updateTrusteeView(sess);
      if (target === 'user') updateUserView(sess);
      showView(target);
    }));

    // User request form
    $('#requestForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const sess = storage.get('oswb.session');
      if (!sess || sess.role !== 'user') return;
      const purpose = $('#reqPurpose').value.trim();
      const amount = Number($('#reqAmount').value);
      if (!purpose || !amount) return;
      const list = getRequests();
      list.push({
        id: id(),
        requester: sess.displayName,
        village: sess.village || VILLAGES[0],
        purpose,
        amount,
        status: 'pending',
        createdAt: Date.now(),
      });
      saveRequests(list);
      $('#requestSuccess').hidden = false;
      setTimeout(() => { $('#requestSuccess').hidden = true; }, 2000);
      $('#reqPurpose').value = '';
      $('#reqAmount').value = '';
      updateUserView(sess);
      updateAdminView();
    });

    // Session restore
    const session = storage.get('oswb.session');
    if (session) { renderAfterLogin(session); }
  }

  document.addEventListener('DOMContentLoaded', init);
})();

