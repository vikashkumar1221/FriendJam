const scriptPromises = new Map();

function loadScript(src) {
  if (scriptPromises.has(src)) return scriptPromises.get(src);
  const promise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === 'true') return resolve();
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    script.onerror = () => {
      scriptPromises.delete(src);
      reject(new Error(`Failed to load SDK script: ${src}`));
    };
    document.head.appendChild(script);
  });
  scriptPromises.set(src, promise);
  return promise;
}

export async function fetchOAuthConfig() {
  const res = await fetch('/api/auth/oauth/config');
  if (!res.ok) throw new Error('Unable to load OAuth configuration.');
  return res.json();
}

export async function requestGoogleAccessToken(clientId) {
  await loadScript('https://accounts.google.com/gsi/client');
  if (!window.google?.accounts?.oauth2) {
    throw new Error('Google Identity Services failed to initialize.');
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: (response) => {
        if (settled) return;
        settled = true;
        if (response?.error) {
          return reject(new Error(response.error_description || response.error || 'Google sign-in cancelled.'));
        }
        if (!response?.access_token) {
          return reject(new Error('Google did not return an access token.'));
        }
        resolve(response.access_token);
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        reject(new Error(err?.message || 'Google sign-in popup was closed or blocked.'));
      }
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });
}

export async function requestAppleIdToken(clientId, redirectUri) {
  await loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js');
  if (!window.AppleID?.auth) {
    throw new Error('Apple Sign-In SDK failed to initialize.');
  }
  window.AppleID.auth.init({
    clientId,
    scope: 'name email',
    redirectURI: redirectUri || `${window.location.origin}/signup`,
    usePopup: true
  });
  const response = await window.AppleID.auth.signIn();
  const idToken = response?.authorization?.id_token;
  if (!idToken) {
    throw new Error('Apple did not return an ID token.');
  }
  return {
    idToken,
    user: response?.user || null
  };
}
