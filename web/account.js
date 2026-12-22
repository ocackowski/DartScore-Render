(() => {
  'use strict';
  const config = window.DARTSCORE_SUPABASE;
  const supabaseLib = window.supabase;
  const button = document.getElementById('account-open');
  if (!button) {
    console.error('DartScore: account-open button is missing.');
    return;
  }

  const dialog = document.createElement('dialog');
  dialog.className = 'account-dialog';
  dialog.setAttribute('aria-labelledby', 'account-title');
  dialog.innerHTML = `
    <div class="account-head">
      <div><div class="eyebrow">DART SCORE CLUB</div><h2 id="account-title">Compte joueur</h2></div>
      <button type="button" class="secondary small" data-account-close aria-label="Fermer">Fermer</button>
    </div>
    <div id="account-content"></div>
    <p id="account-message" class="notice" role="status" hidden></p>`;
  document.body.appendChild(dialog);
  const content = dialog.querySelector('#account-content');
  const message = dialog.querySelector('#account-message');

  function showMessage(text, isError = false) {
    message.hidden = !text;
    message.textContent = text || '';
    message.classList.toggle('error', isError);
  }

  // Always make the button responsive, even if a remote dependency failed to load.
  if (!config || !supabaseLib?.createClient) {
    content.innerHTML = '<p>Le service de compte ne s’est pas chargé correctement. Vérifie ta connexion Internet puis actualise la page. Si le problème persiste, contacte-nous.</p>';
    button.addEventListener('click', () => {
      showMessage('Configuration Supabase ou bibliothèque de connexion indisponible.', true);
      if (!dialog.open) dialog.showModal();
    });
    console.error('DartScore: Supabase configuration or library is missing.', {
      configLoaded: Boolean(config),
      libraryLoaded: Boolean(supabaseLib)
    });
    return;
  }

  const client = supabaseLib.createClient(config.url, config.publishableKey);
  let currentUser = null;
  let busy = false;

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function render() {
    button.textContent = currentUser ? 'Mon compte' : 'Connexion';
    if (!currentUser) {
      content.innerHTML = `
        <form id="account-form" class="form">
          <label>Adresse e-mail<input name="email" type="email" autocomplete="email" required maxlength="254" placeholder="toi@exemple.fr"></label>
          <label>Mot de passe<input name="password" type="password" autocomplete="current-password" minlength="8" required></label>
          <label>Nom de joueur <span class="muted">(pour l'inscription)</span><input name="displayName" maxlength="30" autocomplete="nickname" placeholder="Ton pseudo"></label>
          <div class="account-actions">
            <button class="primary" type="submit" name="intent" value="login">Se connecter</button>
            <button class="secondary" type="submit" name="intent" value="signup">Créer un compte</button>
          </div>
        </form>
        <p class="muted account-note">La création du compte peut nécessiter une confirmation par e-mail selon les réglages du projet.</p>`;
    } else {
      content.innerHTML = `
        <section class="panel">
          <div class="eyebrow">CONNECTÉ</div>
          <h3>${escapeHtml(currentUser.user_metadata?.display_name || currentUser.email || 'Joueur')}</h3>
          <p class="muted">${escapeHtml(currentUser.email || '')}</p>
          <button type="button" class="danger" data-account-signout>Se déconnecter</button>
        </section>`;
    }
  }

  async function refreshUser() {
    try {
      const { data, error } = await client.auth.getUser();
      if (error) throw error;
      currentUser = data?.user || null;
      render();
    } catch (error) {
      showMessage(error?.message || 'Impossible de vérifier la session.', true);
    }
  }

  async function signOut() {
    if (busy) return;
    busy = true;
    showMessage('Déconnexion…');
    try {
      const { error } = await client.auth.signOut();
      if (error) throw error;
      currentUser = null;
      render();
      showMessage('Tu es déconnecté.');
    } catch (error) {
      showMessage(error?.message || 'Erreur pendant la déconnexion.', true);
    } finally {
      busy = false;
    }
  }

  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target.closest('[data-account-close]')) dialog.close();
    if (event.target.closest('[data-account-signout]')) signOut();
  });

  dialog.addEventListener('submit', async event => {
    if (event.target.id !== 'account-form') return;
    event.preventDefault();
    if (busy) return;
    const form = event.target;
    const data = new FormData(form);
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');
    const displayName = String(data.get('displayName') || '').trim().slice(0, 30);
    const intent = event.submitter?.value || 'login';
    if (intent === 'signup' && !displayName) {
      showMessage('Indique un nom de joueur pour créer ton compte.', true);
      return;
    }
    busy = true;
    form.querySelectorAll('button').forEach(item => item.disabled = true);
    showMessage(intent === 'signup' ? 'Création du compte…' : 'Connexion…');
    try {
      if (intent === 'signup') {
        const { data: result, error } = await client.auth.signUp({
          email, password, options: { data: { display_name: displayName } }
        });
        if (error) throw error;
        if (result.session) {
          currentUser = result.user;
          render();
          showMessage('Compte créé et connecté. Bienvenue !');
        } else {
          showMessage('Compte créé. Consulte ta boîte e-mail pour confirmer ton adresse, puis connecte-toi.');
        }
      } else {
        const { data: result, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        currentUser = result.user;
        render();
        showMessage('Connexion réussie. Bienvenue !');
      }
    } catch (error) {
      showMessage(error?.message || 'Une erreur est survenue. Réessaie.', true);
    } finally {
      busy = false;
      form.querySelectorAll('button').forEach(item => item.disabled = false);
    }
  });

  button.addEventListener('click', () => {
    // Open the dialog immediately: network checks must never block the UI.
    showMessage('');
    if (!dialog.open) dialog.showModal();
    refreshUser();
  });

  client.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;
    render();
  });

  render();
  refreshUser();
  window.DartScoreAuth = Object.freeze({
    getUser: () => currentUser,
    getClient: () => client
  });
})();