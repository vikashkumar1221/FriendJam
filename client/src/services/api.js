const getToken = () => localStorage.getItem('musiccollab_token');

const getAuthHeaders = () => {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

async function handleResponse(res, fallbackMessage) {
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) {
    throw new Error(data.error || fallbackMessage);
  }
  return data;
}

/**
 * Append JWT token query parameter to protected /uploads/audio/* URLs so <audio> tags
 * and fetch() can play private repository stems securely.
 */
export function getAudioStreamUrl(audioUrl) {
  if (!audioUrl) return '';
  if (audioUrl.startsWith('data:') || audioUrl.startsWith('blob:')) return audioUrl;
  const token = getToken();
  if (!token || !audioUrl.startsWith('/uploads/audio/')) return audioUrl;
  const sep = audioUrl.includes('?') ? '&' : '?';
  return `${audioUrl}${sep}token=${encodeURIComponent(token)}`;
}

export const api = {
  // Auth & Profile
  async updateProfile(data) {
    const res = await fetch('/api/auth/me', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res, 'Failed to update profile');
  },

  async searchUsers(q = '') {
    const res = await fetch(`/api/auth/users?q=${encodeURIComponent(q)}`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to search users');
  },

  async getDirectory(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/auth/directory${query ? `?${query}` : ''}`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load musician directory');
  },

  async googleAuth(idToken) {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken })
    });
    return handleResponse(res, 'Google sign-in unavailable');
  },

  async forgotPassword(email) {
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    return handleResponse(res, 'Failed to request password reset');
  },

  async resetPassword(token, newPassword) {
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, newPassword })
    });
    return handleResponse(res, 'Failed to reset password');
  },

  async changePassword(currentPassword, newPassword) {
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ currentPassword, newPassword })
    });
    return handleResponse(res, 'Failed to update password');
  },

  async verifyEmail(token) {
    const res = await fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token })
    });
    return handleResponse(res, 'Failed to verify email');
  },

  async resendVerification() {
    const res = await fetch('/api/auth/resend-verification', {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to resend verification');
  },

  async completeOnboarding(data) {
    const res = await fetch('/api/auth/onboarding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res, 'Failed to save onboarding profile');
  },

  async deleteAccount(password) {
    const res = await fetch('/api/auth/me', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ password })
    });
    return handleResponse(res, 'Failed to delete account');
  },

  async toggleFollow(username) {
    const res = await fetch(`/api/auth/users/${encodeURIComponent(username)}/follow`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to update follow status');
  },

  async toggleSaveArtist(username) {
    const res = await fetch(`/api/auth/users/${encodeURIComponent(username)}/save`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to save artist');
  },

  async toggleBlockUser(username) {
    const res = await fetch(`/api/auth/users/${encodeURIComponent(username)}/block`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to block user');
  },

  async getSavedArtists() {
    const res = await fetch('/api/auth/saved-artists', { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load saved artists');
  },

  async getBlockedUsers() {
    const res = await fetch('/api/auth/blocked-users', { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load blocked users');
  },

  async recordListeningHistory(payload) {
    const res = await fetch('/api/auth/listening-history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res, 'Failed to record listening history');
  },

  async getListeningHistory() {
    const res = await fetch('/api/auth/listening-history', { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load listening history');
  },

  // Direct Project Invitations, Reports, Tasks, Credits, Agreements & Project Chat
  async getMyInvitations() {
    const res = await fetch('/api/collab/invitations/mine', { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load invitations');
  },

  async sendProjectInvitation(payload) {
    const res = await fetch('/api/collab/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res, 'Failed to send invitation');
  },

  async respondInvitation(invitationId, action) {
    const res = await fetch(`/api/collab/invitations/${invitationId}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ action })
    });
    return handleResponse(res, 'Failed to respond to invitation');
  },

  async submitReport(payload) {
    const res = await fetch('/api/collab/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res, 'Failed to submit report');
  },

  async getProjectTasks(repoId) {
    const res = await fetch(`/api/collab/repos/${repoId}/tasks`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load tasks');
  },

  async createProjectTask(repoId, payload) {
    const res = await fetch(`/api/collab/repos/${repoId}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res, 'Failed to create task');
  },

  async updateProjectTask(repoId, taskId, payload) {
    const res = await fetch(`/api/collab/repos/${repoId}/tasks/${taskId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res, 'Failed to update task');
  },

  async deleteProjectTask(repoId, taskId) {
    const res = await fetch(`/api/collab/repos/${repoId}/tasks/${taskId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to delete task');
  },

  async getProjectCredits(repoId) {
    const res = await fetch(`/api/collab/repos/${repoId}/credits`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load credits');
  },

  async addProjectCredit(repoId, payload) {
    const res = await fetch(`/api/collab/repos/${repoId}/credits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res, 'Failed to add credit');
  },

  async confirmProjectCredit(repoId, creditId) {
    const res = await fetch(`/api/collab/repos/${repoId}/credits/${creditId}/confirm`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to confirm credit');
  },

  async createAgreement(repoId, payload) {
    const res = await fetch(`/api/collab/repos/${repoId}/agreements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res, 'Failed to create agreement proposal');
  },

  async acceptAgreement(repoId, agreementId) {
    const res = await fetch(`/api/collab/repos/${repoId}/agreements/${agreementId}/accept`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to accept agreement split');
  },

  async getProjectChat(repoId) {
    const res = await fetch(`/api/collab/repos/${repoId}/chat`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load project chat');
  },

  async sendProjectChatMessage(repoId, content, stemRef = '') {
    const res = await fetch(`/api/collab/repos/${repoId}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ content, stemRef })
    });
    return handleResponse(res, 'Failed to send project chat message');
  },

  async editComment(repoId, commentId, content) {
    const res = await fetch(`/api/repos/${repoId}/comments/${commentId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ content })
    });
    return handleResponse(res, 'Failed to edit comment');
  },

  // Repositories
  async getRepos(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/repos${query ? `?${query}` : ''}`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to fetch repositories');
  },

  async discoverPublic(params = {}) {
    const queryObj = typeof params === 'string' ? (params ? { q: params } : {}) : params;
    const cleaned = Object.fromEntries(
      Object.entries(queryObj).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'all')
    );
    const query = new URLSearchParams(cleaned).toString();
    const res = await fetch(`/api/repos/public/discover${query ? `?${query}` : ''}`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load public catalog');
  },

  async forkRepo(repoId) {
    const res = await fetch(`/api/repos/${repoId}/fork`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to fork repository');
  },

  async requestCollab(repoId, data) {
    const res = await fetch(`/api/repos/${repoId}/collab-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res, 'Failed to submit collaboration request');
  },

  async getCollabRequests() {
    const res = await fetch('/api/repos/collab-requests/mine', { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load collaboration requests');
  },

  async respondCollabRequest(requestId, action, memberRole = 'contributor') {
    const res = await fetch(`/api/repos/collab-requests/${requestId}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ action, memberRole })
    });
    return handleResponse(res, 'Failed to respond to collaboration request');
  },

  async getAnalytics() {
    const res = await fetch('/api/repos/analytics/overview', { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load studio analytics');
  },

  async getGlobalActivities() {
    const res = await fetch('/api/repos/global/activities', { headers: getAuthHeaders() });
    if (!res.ok) return { activities: [] };
    return res.json();
  },

  async createRepo(data) {
    const res = await fetch('/api/repos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res, 'Failed to create repository');
  },

  async getRepoBySlug(username, slug) {
    const res = await fetch(`/api/repos/by-slug/${encodeURIComponent(username)}/${encodeURIComponent(slug)}`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load repository');
  },

  async getPublicProfile(username) {
    const res = await fetch(`/api/repos/user/${encodeURIComponent(username)}/public`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load musician portfolio');
  },

  async updateRepo(repoId, data) {
    const res = await fetch(`/api/repos/${repoId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res, 'Failed to update repository settings');
  },

  async deleteRepo(repoId, permanent = false) {
    const res = await fetch(`/api/repos/${repoId}${permanent ? '?permanent=true' : ''}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to delete repository');
  },

  async toggleStar(repoId) {
    const res = await fetch(`/api/repos/${repoId}/star`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to toggle favorite');
  },

  async inviteMember(repoId, data) {
    const res = await fetch(`/api/repos/${repoId}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res, 'Failed to invite member');
  },

  async updateMemberRole(repoId, userId, data) {
    const res = await fetch(`/api/repos/${repoId}/members/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res, 'Failed to update member role');
  },

  async removeMember(repoId, userId) {
    const res = await fetch(`/api/repos/${repoId}/members/${userId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to remove member');
  },

  async getAuditLog(repoId, page = 1, limit = 100) {
    const res = await fetch(`/api/repos/${repoId}/audit-log?page=${page}&limit=${limit}`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load audit logs');
  },

  async getTrash(repoId) {
    const res = await fetch(`/api/repos/${repoId}/trash`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load trash');
  },

  async restoreTrashAsset(repoId, assetId) {
    const res = await fetch(`/api/repos/${repoId}/trash/${assetId}/restore`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to restore asset');
  },

  // Branches
  async getBranches(repoId) {
    const res = await fetch(`/api/repos/${repoId}/branches`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to fetch branches');
  },

  async createBranch(repoId, name, fromBranch) {
    const res = await fetch(`/api/repos/${repoId}/branches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ name, fromBranch })
    });
    return handleResponse(res, 'Failed to create branch');
  },

  async compareBranches(repoId, base, head) {
    const res = await fetch(`/api/repos/${repoId}/branches/compare?base=${encodeURIComponent(base)}&head=${encodeURIComponent(head)}`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to compare branches');
  },

  async deleteBranch(repoId, branchName) {
    const res = await fetch(`/api/repos/${repoId}/branches/${encodeURIComponent(branchName)}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to delete branch');
  },

  // Commits
  async getCommits(repoId, branch, page = 1, limit = 50) {
    const res = await fetch(`/api/repos/${repoId}/commits?branch=${encodeURIComponent(branch)}&page=${page}&limit=${limit}`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to fetch commits');
  },

  async getCommitGraph(repoId) {
    const res = await fetch(`/api/repos/${repoId}/commits/graph`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load commit graph');
  },

  async compareCommits(repoId, baseHash, headHash) {
    const res = await fetch(`/api/repos/${repoId}/commits/compare?base=${encodeURIComponent(baseHash)}&head=${encodeURIComponent(headHash)}`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to compare commits');
  },

  async createCommit(repoId, branch, message, lyricsChanged = false) {
    const res = await fetch(`/api/repos/${repoId}/commits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ branch, message, lyricsChanged })
    });
    return handleResponse(res, 'Failed to create commit');
  },

  async getCommit(repoId, commitHash) {
    const res = await fetch(`/api/repos/${repoId}/commits/${commitHash}`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to fetch commit details');
  },

  async revertCommit(repoId, commitHash) {
    const res = await fetch(`/api/repos/${repoId}/commits/${commitHash}/revert`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to revert commit');
  },

  async restoreCommit(repoId, commitHash, branch) {
    const res = await fetch(`/api/repos/${repoId}/commits/${commitHash}/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ branch })
    });
    return handleResponse(res, 'Failed to restore commit');
  },

  // Audio Tracks & Takes
  async getTracks(repoId, branch) {
    const res = await fetch(`/api/repos/${repoId}/tracks?branch=${encodeURIComponent(branch)}`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to fetch tracks');
  },

  async createTrack(repoId, trackName, category, branch) {
    const res = await fetch(`/api/repos/${repoId}/tracks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ trackName, category, branch })
    });
    return handleResponse(res, 'Failed to create track');
  },

  async uploadTake(repoId, trackId, formData) {
    const res = await fetch(`/api/repos/${repoId}/tracks/${trackId}/takes`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData
    });
    return handleResponse(res, 'Failed to upload take');
  },

  async switchActiveTake(repoId, trackId, takeId) {
    const res = await fetch(`/api/repos/${repoId}/tracks/${trackId}/active-take`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ takeId })
    });
    return handleResponse(res, 'Failed to switch take');
  },

  async updateTrackMix(repoId, trackId, mixData) {
    const res = await fetch(`/api/repos/${repoId}/tracks/${trackId}/mix`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(mixData)
    });
    return handleResponse(res, 'Failed to update mix');
  },

  async deleteTrack(repoId, trackId) {
    const res = await fetch(`/api/repos/${repoId}/tracks/${trackId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to delete track');
  },

  // Full Songs Upload, Library & Playback Queue
  async getPlayableSongs(repoId = '') {
    const query = repoId ? `?repoId=${encodeURIComponent(repoId)}` : '';
    const res = await fetch(`/api/songs/playable${query}`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load playable songs');
  },

  async getRepoSongs(repoId, branch = 'main') {
    const res = await fetch(`/api/repos/${repoId}/songs?branch=${encodeURIComponent(branch)}`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to fetch uploaded songs');
  },

  uploadSong(repoId, formData, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/api/repos/${repoId}/songs`);
      const token = getToken();
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      if (xhr.upload && typeof onProgress === 'function') {
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
        };
      }

      xhr.onload = () => {
        let data = {};
        try { data = JSON.parse(xhr.responseText || '{}'); } catch {}
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(data.error || `Upload failed (${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error('Network error during song upload.'));
      xhr.send(formData);
    });
  },

  replaceSongAudio(repoId, songId, formData, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/api/repos/${repoId}/songs/${songId}/replace`);
      const token = getToken();
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      if (xhr.upload && typeof onProgress === 'function') {
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
        };
      }

      xhr.onload = () => {
        let data = {};
        try { data = JSON.parse(xhr.responseText || '{}'); } catch {}
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(data.error || `Replace failed (${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error('Network error during audio replacement.'));
      xhr.send(formData);
    });
  },

  async updateSong(repoId, songId, data) {
    const res = await fetch(`/api/repos/${repoId}/songs/${songId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res, 'Failed to update song');
  },

  async deleteSong(repoId, songId, permanent = false) {
    const res = await fetch(`/api/repos/${repoId}/songs/${songId}${permanent ? '?permanent=true' : ''}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to delete song');
  },

  getSongDownloadUrl(repoId, songId) {
    const token = getToken();
    return `/api/repos/${repoId}/songs/${songId}/download${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },

  // Lyrics
  async getLyrics(repoId, branch) {
    const res = await fetch(`/api/repos/${repoId}/lyrics?branch=${encodeURIComponent(branch)}`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to fetch lyrics');
  },

  async autosaveDraft(repoId, branch, rawText, expectedVersion) {
    const res = await fetch(`/api/repos/${repoId}/lyrics/draft`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ branch, rawText, expectedVersion })
    });
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 409) return { isConflict: true, data };
      throw new Error(data.error || 'Autosave failed');
    }
    return { isConflict: false, data };
  },

  async commitLyrics(repoId, branch, commitMessage, rawText) {
    const res = await fetch(`/api/repos/${repoId}/lyrics/commit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ branch, commitMessage, rawText })
    });
    return handleResponse(res, 'Failed to commit lyrics');
  },

  async resolveLyricsConflict(repoId, branch, resolvedText, commitMessage) {
    const res = await fetch(`/api/repos/${repoId}/lyrics/resolve-conflict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ branch, resolvedText, commitMessage })
    });
    return handleResponse(res, 'Failed to resolve conflict');
  },

  // Pull Requests
  async getPullRequests(repoId, status = 'all') {
    const res = await fetch(`/api/repos/${repoId}/pulls?status=${status}`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to fetch pull requests');
  },

  async createPullRequest(repoId, data) {
    const res = await fetch(`/api/repos/${repoId}/pulls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res, 'Failed to create pull request');
  },

  async getPullRequest(repoId, prNumber) {
    const res = await fetch(`/api/repos/${repoId}/pulls/${prNumber}`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load pull request');
  },

  async submitReview(repoId, prNumber, status, note) {
    const res = await fetch(`/api/repos/${repoId}/pulls/${prNumber}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ status, note })
    });
    return handleResponse(res, 'Failed to record review');
  },

  async resolvePullRequestConflict(repoId, prNumber, resolvedText, commitMessage) {
    const res = await fetch(`/api/repos/${repoId}/pulls/${prNumber}/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ resolvedText, commitMessage })
    });
    return handleResponse(res, 'Failed to resolve pull request conflict');
  },

  async mergePullRequest(repoId, prNumber) {
    const res = await fetch(`/api/repos/${repoId}/pulls/${prNumber}/merge`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to merge pull request');
  },

  async closePullRequest(repoId, prNumber) {
    const res = await fetch(`/api/repos/${repoId}/pulls/${prNumber}/close`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to close pull request');
  },

  // Comments
  async getComments(repoId, params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/repos/${repoId}/comments?${query}`, { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to fetch comments');
  },

  async postComment(repoId, data) {
    const res = await fetch(`/api/repos/${repoId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res, 'Failed to post comment');
  },

  async deleteComment(repoId, commentId) {
    const res = await fetch(`/api/repos/${repoId}/comments/${commentId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to delete comment');
  },

  async toggleResolveComment(repoId, commentId) {
    const res = await fetch(`/api/repos/${repoId}/comments/${commentId}/resolve`, {
      method: 'PUT',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to resolve comment');
  },

  // Notifications
  async getNotifications() {
    const res = await fetch('/api/notifications', { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load notifications');
  },

  async markNotificationRead(id) {
    const res = await fetch(`/api/notifications/${id}/read`, {
      method: 'PUT',
      headers: getAuthHeaders()
    });
    return res.json();
  },

  async markAllNotificationsRead() {
    const res = await fetch('/api/notifications/mark-all-read', {
      method: 'PUT',
      headers: getAuthHeaders()
    });
    return res.json();
  },

  // Direct Messages
  async getMessageThreads() {
    const res = await fetch('/api/messages/threads', { headers: getAuthHeaders() });
    return handleResponse(res, 'Failed to load messages');
  },

  async sendMessage(recipientUsername, content, stemRef = '') {
    const res = await fetch('/api/messages/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ recipientUsername, content, stemRef })
    });
    return handleResponse(res, 'Failed to send message');
  },

  async markThreadRead(username) {
    const res = await fetch(`/api/messages/read/${encodeURIComponent(username)}`, {
      method: 'PUT',
      headers: getAuthHeaders()
    });
    return res.json();
  },

  // Intelligent Features (AI + Audio DSP)
  async getAiStatus() {
    const res = await fetch('/api/ai/status');
    return handleResponse(res, 'Failed to check AI status');
  },

  async suggestRhymes(word, context = '') {
    const res = await fetch('/api/ai/rhymes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ word, context })
    });
    return handleResponse(res, 'Failed to get rhyme suggestions');
  },

  async suggestLyrics(payload) {
    const res = await fetch('/api/ai/lyrics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res, 'Failed to get lyrics suggestions');
  },

  async suggestTitles(payload) {
    const res = await fetch('/api/ai/titles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res, 'Failed to get title suggestions');
  },

  async suggestGenreMood(payload) {
    const res = await fetch('/api/ai/genre-mood', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res, 'Failed to analyze genre & mood');
  },

  async aiResolveConflict(payload) {
    const res = await fetch('/api/ai/resolve-conflict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res, 'Failed to assist conflict resolution');
  },

  async analyzeAudio(repoId, takeId) {
    const res = await fetch(`/api/ai/analyze-audio/${repoId}/${encodeURIComponent(takeId)}`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res, 'Failed to analyze audio file');
  }
};
