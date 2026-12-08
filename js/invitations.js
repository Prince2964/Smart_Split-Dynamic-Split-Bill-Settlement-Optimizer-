SS.invitations = {
    incoming: [], sent: [],
    async refresh() {
        const data = await SS.api.request('/groups/invitations/mine');
        this.incoming = data.incoming || []; this.sent = data.sent || [];
        return data;
    },
    forUser(email, status = null) { return this.incoming.filter(i => !status || i.status === status); },
    sentBy(userId, status = null) { return this.sent.filter(i => !status || i.status === status); },
    async accept(id) {
        const response = await SS.api.request('/groups/invitations/' + encodeURIComponent(id) + '/respond', { method: 'POST', body: JSON.stringify({ action: 'accept' }) });
        return { id: response.groupId };
    },
    async decline(id) {
        return SS.api.request('/groups/invitations/' + encodeURIComponent(id) + '/respond', { method: 'POST', body: JSON.stringify({ action: 'decline' }) });
    }
};
