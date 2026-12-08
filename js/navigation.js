SS.navigation = {
    render() {
        const host = document.getElementById('siteNav');
        if (!host) return;
        const user = SS.currentUser(), page = document.body.dataset.page;
        const workspace = !['landing', 'login', 'signup', 'invitation'].includes(page);
        document.body.classList.toggle('workspace-layout', workspace);
        const icons = {dashboard:'▦',groups:'◫',invitations:'✉',history:'◷',create:'＋'};
        const links = [['dashboard','dashboard.html','Overview'],['groups','my-groups.html','My groups'],['invitations','invitations.html','Invitations'],['history','settlement-history.html','Payment history'],['create','create-group.html','Create a group']];
        const active = {dashboard:'dashboard','my-groups':'groups',group:'groups',invitations:'invitations','settlement-history':'history','create-group':'create'}[page];
        host.innerHTML = `<a class="skip-link" href="#mainContent">Skip to content</a><div class="container nav-inner" id="navInner">
          <a class="brand" href="${user ? 'dashboard.html' : 'index.html'}" aria-label="SplitSmart home"><span class="brand-mark">s</span><span>SplitSmart<small>SHARED MONEY, SIMPLIFIED</small></span></a>
          <button class="mobile-toggle" id="mobileToggle" aria-controls="navCollapse" aria-label="Toggle navigation" aria-expanded="false">☰</button>
          <div class="nav-collapse" id="navCollapse">
            ${workspace ? '<span class="nav-caption">WORKSPACE</span>' : ''}
            <nav class="nav-links" aria-label="Main navigation">${workspace ? links.map(([key,url,label]) => `<a href="${url}" ${key === active ? 'class="active" aria-current="page"' : ''}><span class="nav-icon" aria-hidden="true">${icons[key]}</span><span>${label}</span></a>`).join('') : '<a href="index.html#how">How it works</a><a href="my-groups.html">Your groups</a>'}</nav>
            ${workspace ? '<div class="sidebar-note"><span class="sidebar-note-icon">✓</span><strong>A little clarity.<br>For every shared bill.</strong><p>Add an expense, split it fairly, and keep moving.</p></div>' : ''}
            <div class="nav-actions">${user ? `<span class="nav-user"><span class="avatar">${SS.escape(SS.initials(user.name))}</span><span>${SS.escape(user.name)}<small>Your personal workspace</small></span></span><button class="logout-button" id="logoutBtn" title="Sign out" aria-label="Sign out">↪</button>` : '<a class="btn btn-soft" href="login.html">Log in</a><a class="btn btn-primary" href="signup.html">Get started</a>'}</div>
          </div></div>`;
        const main = document.querySelector('main');
        if (main) { main.id = 'mainContent'; main.tabIndex = -1; }
        document.getElementById('logoutBtn')?.addEventListener('click', () => SS.auth.logout());
        const toggle = document.getElementById('mobileToggle'), inner = document.getElementById('navInner');
        const close = () => { inner.classList.remove('menu-open'); toggle.setAttribute('aria-expanded', 'false'); };
        toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(inner.classList.toggle('menu-open'))));
        document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
        document.addEventListener('click', e => { if (!host.contains(e.target)) close(); });
    }
};
