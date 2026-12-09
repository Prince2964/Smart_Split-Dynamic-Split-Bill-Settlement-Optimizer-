SS.invitationsPage = {
    async init() {
        if (!SS.requireAuth())
            return;
        SS.navigation.render();
        try { await SS.invitations.refresh(); }
        catch (error) {
            document.getElementById('invitationsList').innerHTML = `<div class="empty-state"><p>${SS.escape(error.message)}</p><button class="btn btn-primary" onclick="location.reload()">Try again</button></div>`;
            return;
        }
        this.render();
    },
    render() {
        const u = SS.currentUser();
        const incoming = SS.invitations.forUser(u.email);
        const sent = SS.invitations.sentBy(u.id);
        document.getElementById('receivedCount').textContent = incoming.filter(i => i.status === 'pending').length;
        document.getElementById('sentCount').textContent = sent.filter(i => i.status === 'pending').length;
        SS.render.invitations(incoming, sent, document.getElementById('invitationsList'));
    }
};

