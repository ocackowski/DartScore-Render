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

    dialog.addEventListener('change', event => {
    if (event.target.id !== 'account-profile-photo') return;
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) {
      showMessage('Choisis une image de moins de 8 Mo.', true); event.target.value = ''; return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 384 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const context = canvas.getContext('2d');
        if (!context) { showMessage('Impossible de préparer cette photo.', true); return; }
        context.drawImage(img, 0, 0, canvas.width, canvas.height);
        let encoded = '';
        for (const quality of [0.72, 0.62, 0.52, 0.42, 0.32]) {
          encoded = canvas.toDataURL('image/jpeg', quality);
          if (encoded.length <= 280000) break;
        }
        if (!encoded || encoded.length > 280000) {
          showMessage('Cette photo est trop volumineuse. Essaie une autre image.', true);
          return;
        }
        const hidden = content.querySelector('#player-profile-form input[name="photo_data"]');
        if (hidden) hidden.value = encoded;
        const preview = content.querySelector('#account-profile-preview');
        if (preview) preview.innerHTML = '<img src="' + encoded + '" alt="Aperçu" style="width:88px;height:88px;border-radius:50%;object-fit:cover">';
        showMessage('Photo prête. Enregistre ton profil pour la partager.');
      };
      img.onerror = () => showMessage('Impossible de lire cette image.', true);
      img.src = String(reader.result || '');
    };
    reader.onerror = () => showMessage('Impossible de charger cette photo.', true);
    reader.readAsDataURL(file);
  });

  const client = supabaseLib.createClient(config.url, config.publishableKey);
  let currentUser = null;
  let busy = false;
  let playerProfile = { display_name: '', nickname: '', bio: '', photo_data: '' };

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
        <section class="panel account-summary">
          <div class="eyebrow">COMPTE</div>
          <h3>${escapeHtml(currentUser.user_metadata?.display_name || currentUser.email || 'Joueur')}</h3>
          <p class="muted">${escapeHtml(currentUser.email || '')}</p>
          <div class="account-actions">
            <button type="button" class="primary" data-account-history>Mes parties sauvegardées</button>
            <button type="button" class="danger" data-account-signout>Se déconnecter</button>
          </div>
          </section>
          <form id="player-profile-form" class="form account-player-profile panel">
            <div class="account-section-heading"><div class="eyebrow">PERSONNALISATION</div><h3>Mon profil joueur</h3><p class="muted">Les informations visibles par les autres joueurs.</p></div>
            <label>Nom public<input name="display_name" maxlength="30" required value="${escapeHtml(playerProfile.display_name || currentUser.user_metadata?.display_name || '')}" placeholder="Ton nom public"></label>
            <label>Pseudo dans le club <span class="muted">(facultatif)</span><input name="nickname" maxlength="30" value="${escapeHtml(playerProfile.nickname || '')}" placeholder="Par défaut : ton nom public"></label>
            <label>Présentation<textarea name="bio" maxlength="240" rows="3">${escapeHtml(playerProfile.bio || '')}</textarea></label>
            <div class="profile-photo-editor"><label>Photo de profil</label><div id="account-profile-preview">${playerProfile.photo_data ? '<img src="' + escapeHtml(playerProfile.photo_data) + '" alt="Photo de profil" style="width:88px;height:88px;border-radius:50%;object-fit:cover">' : '<span class="football-badge">DS</span>'}</div>
              <input type="hidden" name="photo_data" value="${escapeHtml(playerProfile.photo_data || '')}">
              <label>Choisir une photo<input id="account-profile-photo" type="file" accept="image/*"></label>
            </div>
            <button class="primary profile-save" type="submit">Enregistrer mon profil</button>
            <p class="muted">Ce profil sera visible par les autres joueurs.</p>
          </form>
          <div id="account-history" class="account-history" aria-live="polite"></div>`;
    }
  }

  async function loadCloudHistory() {
    const target = content.querySelector('#account-history');
    if (!target || !currentUser) return;
    target.innerHTML = '<p class="muted">Chargement de ton historique…</p>';
    try {
      const { data, error } = await client
        .from('match_history')
        .select('id, game_mode, completed_at, created_at, extra, match_players(player_name, team_name, final_score, is_winner, three_dart_average, darts_thrown, legs_won, sets_won)')
        .eq('created_by', currentUser.id)
        .eq('status', 'completed')
        .order('completed_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      if (!data?.length) {
        target.innerHTML = '<p class="muted">Aucune partie sauvegardée dans ton compte pour le moment.</p>';
        return;
      }
      target.innerHTML = '<p class="space-bottom"><button type="button" class="primary" data-account-statistics>Statistiques détaillées</button></p><h3>Dernières parties</h3>' + data.map((match, index) => {
        const players = Array.isArray(match.match_players) ? match.match_players : [];
        const winner = players.find(player => player.is_winner);
        const date = match.completed_at || match.created_at;
        const dateLabel = date ? new Date(date).toLocaleString('fr-FR', {
          day: '2-digit', month: '2-digit', year: 'numeric',
          hour: '2-digit', minute: '2-digit'
        }) : 'Date inconnue';
        const detailBySeat = Array.isArray(match.extra?.player_throws) ? match.extra.player_throws : [];
        const rows = players.map((player, seat) => {
          const average = player.three_dart_average == null ? '—' :
            Number(player.three_dart_average).toFixed(2);
          const team = player.team_name
            ? '<span class="muted"> · ' + escapeHtml(player.team_name) + '</span>' : '';
          const detail = detailBySeat[seat] || {};
          const darts = Array.isArray(detail.darts) ? detail.darts : [];
          const dartLabel = hit => {
            const n = Number(hit?.[0] || 0), m = Number(hit?.[1] || 1);
            if (!n) return 'Raté';
            if (n === 25) return m === 2 ? 'Double bull' : 'Bull';
            return (m === 3 ? 'T' : m === 2 ? 'D' : 'S') + n;
          };
          const dartList = darts.length
            ? '<ol class="cloud-dart-list">' + darts.map((hit, i) =>
                '<li><span>Fléchette ' + (i + 1) + '</span><b>' + escapeHtml(dartLabel(hit)) +
                '</b><small>' + (Number(hit?.[0] || 0) * Number(hit?.[1] || 1)) + ' pts</small></li>'
              ).join('') + '</ol>'
            : '';
          const manual = Number(detail.manual_darts || 0)
            ? '<p class="muted">Saisie par volée : ' + Number(detail.manual_points || 0) +
              ' points en ' + Number(detail.manual_darts || 0) + ' fléchettes (détail individuel non disponible).</p>'
            : '';
          const sequence = dartList || manual ||
            '<p class="muted">Le détail des fléchettes n’était pas enregistré pour cette ancienne partie.</p>';
          return '<div class="cloud-player' + (player.is_winner ? ' is-winner' : '') + '">' +
            '<div><b>' + escapeHtml(player.player_name || 'Joueur') + '</b>' +
            (player.is_winner ? ' 🏆' : '') + team + '</div>' +
            '<div class="cloud-player-stats">' +
            '<span>Score <b>' + escapeHtml(player.final_score ?? '—') + '</b></span>' +
            '<span>Moy. <b>' + average + '</b></span>' +
            '<span>Fléchettes <b>' + escapeHtml(player.darts_thrown ?? '—') + '</b></span>' +
            '<span>Legs <b>' + escapeHtml(player.legs_won ?? 0) + '</b></span>' +
            '<span>Sets <b>' + escapeHtml(player.sets_won ?? 0) + '</b></span>' +
            '</div><details class="cloud-dart-details"><summary>Déroulement des fléchettes</summary>' +
            sequence + '</details></div>';
        }).join('');
        return '<article class="history-item cloud-history-item">' +
          '<div class="cloud-history-summary"><b>' + escapeHtml(match.game_mode) + '</b>' +
          '<p class="muted">' + (winner ? escapeHtml(winner.player_name) + ' gagne' : 'Partie terminée') + '</p>' +
          '<p class="muted">' + dateLabel + '</p></div>' +
          '<details class="cloud-match-details"><summary>Voir les scores</summary>' +
          (rows || '<p class="muted">Aucun détail joueur disponible.</p>') +
          '</details></article>';
      }).join('');
    } catch (error) {
      target.innerHTML = '<p class="muted">Impossible de charger l’historique : ' +
        escapeHtml(error?.message || 'Erreur Supabase') + '</p>';
    }
  }

  async function loadPlayerProfile() {
    if (!currentUser) return;
    try {
      const { data, error } = await client.from('player_profiles')
        .select('user_id, display_name, nickname, bio, photo_data')
        .eq('user_id', currentUser.id).maybeSingle();
      if (error) throw error;
      playerProfile = data || { display_name: currentUser.user_metadata?.display_name || '', nickname: '', bio: '', photo_data: '' };
      // Reuse a photo already selected in the local "Mon club" profile when
      // this account has not yet saved a cloud profile photo on this device.
      if (!playerProfile.photo_data) {
        try {
          const localProfile = JSON.parse(localStorage.getItem('dartFootballProfile') || '{}');
          if (typeof localProfile.photo === 'string' &&
              /^data:image\/(jpeg|png|webp);base64,/i.test(localProfile.photo)) {
            playerProfile.photo_data = localProfile.photo;
          }
        } catch (_) {}
      }
      if (dialog.open) render();
    } catch (error) {
      showMessage('Le profil en ligne n’est pas encore configuré. Une mise à jour de la base est nécessaire.', true);
      console.warn('DartScore profile load:', error?.message);
    }
  }

  async function savePlayerProfile(form) {
    if (!currentUser || busy) return;
    const data = new FormData(form);
    const displayName = String(data.get('display_name') || '').trim().slice(0, 30);
    const nickname = String(data.get('nickname') || '').trim().slice(0, 30);
    const bio = String(data.get('bio') || '').trim().slice(0, 240);
    const photoData = String(data.get('photo_data') || '');
    if (!displayName) { showMessage('Indique ton nom public.', true); return; }
    if (photoData && !/^data:image\/(jpeg|png|webp);base64,/i.test(photoData)) {
      showMessage('Le format de la photo n’est pas valide.', true); return;
    }
    busy = true;
    form.querySelectorAll('button').forEach(item => item.disabled = true);
    showMessage('Enregistrement du profil…');
    try {
      const { error: authError } = await client.auth.updateUser({ data: { display_name: displayName } });
      if (authError) throw authError;
      const row = { user_id: currentUser.id, display_name: displayName, nickname, bio, photo_data: photoData, updated_at: new Date().toISOString() };
      const { error } = await client.from('player_profiles').upsert(row, { onConflict: 'user_id' });
      if (error) throw error;
      playerProfile = row;
      currentUser = { ...currentUser, user_metadata: { ...(currentUser.user_metadata || {}), display_name: displayName } };
      render();
      showMessage('Profil enregistré et partagé avec les autres joueurs.');
    } catch (error) {
      showMessage(error?.message || 'Impossible d’enregistrer le profil.', true);
    } finally {
      busy = false;
      form.querySelectorAll('button').forEach(item => item.disabled = false);
    }
  }

  async function refreshUser() {
    try {
      const { data, error } = await client.auth.getUser();
      if (error) throw error;
      currentUser = data?.user || null;
      render();
      if (currentUser) await loadPlayerProfile();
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
    if (event.target.closest('[data-account-history]')) loadCloudHistory();
    if (event.target.closest('[data-account-statistics]')) {
      dialog.close();
      if (typeof window.DartScoreNavigate === 'function') window.DartScoreNavigate('stats');
    }
  });

  dialog.addEventListener('submit', async event => {
    if (event.target.id === 'player-profile-form') {
      event.preventDefault();
      await savePlayerProfile(event.target);
      return;
    }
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
          await loadPlayerProfile();
          showMessage('Compte créé et connecté. Bienvenue !');
        } else {
          showMessage('Compte créé. Consulte ta boîte e-mail pour confirmer ton adresse, puis connecte-toi.');
        }
      } else {
        const { data: result, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        currentUser = result.user;
        render();
        await loadPlayerProfile();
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

  async function saveCompletedMatch(game) {
    if (!currentUser) return { saved: false, reason: 'not_signed_in' };
    if (!game || game.winner == null || !Array.isArray(game.members) ||
        !Array.isArray(game.hits) || !Array.isArray(game.totals)) {
      return { saved: false, reason: 'invalid_match' };
    }
    if (!game.cloudIdempotencyKey) {
      if (!window.crypto?.randomUUID) {
        return { saved: false, error: 'Ce navigateur ne permet pas de générer une clé de sauvegarde sécurisée.' };
      }
      game.cloudIdempotencyKey = window.crypto.randomUUID();
    }
    const players = [];
    let seat = 0;
    for (let side = 0; side < game.members.length; side++) {
      const members = game.members[side] || [];
      for (let member = 0; member < members.length; member++) {
        const throws = game.hits?.[side]?.[member] || [];
        const totals = game.totals?.[side]?.[member] || { points: 0, darts: 0 };
        const points = throws.reduce((sum, hit) =>
          sum + (Number(hit?.[0] || 0) * Number(hit?.[1] || 0)), 0) + Number(totals.points || 0);
        const darts = throws.length + Number(totals.darts || 0);
        players.push({
          seat: seat++,
          player_name: String(members[member] || ('Joueur ' + seat)).slice(0, 30),
          team_name: game.teams ? String(game.names?.[side] || '').slice(0, 80) : null,
          final_score: Number(game.scores?.[side] || 0),
          darts_thrown: darts,
          three_dart_average: darts ? Number((points * 3 / darts).toFixed(2)) : null,
          legs_won: Number(game.legs?.[side] || 0),
          sets_won: Number(game.sets?.[side] || 0),
          is_winner: side === game.winner
        });
      }
    }
    const payload = {
      idempotency_key: game.cloudIdempotencyKey,
      game_mode: game.mode,
      double_out: game.doubleOut !== false,
      legs_to_win: Number(game.legsToWin || 1),
      sets_to_win: Number(game.setsToWin || 1),
      players,
      extra: {
        teams: Boolean(game.teams),
        bot_level: Number(game.bot || 0),
        side_names: game.names || [],
        members: game.members || [],
        scores: game.scores || [],
        legs: game.legs || [],
        sets: game.sets || [],
        clubs: game.clubs || [],
        player_throws: game.members.flatMap((members, side) =>
          members.map((_, member) => ({
            darts: game.hits?.[side]?.[member] || [],
            manual_points: Number(game.totals?.[side]?.[member]?.points || 0),
            manual_darts: Number(game.totals?.[side]?.[member]?.darts || 0)
          }))
        ),
        local_record_id: String(game.recordId || '')
      }
    };
    const { data, error } = await client.rpc('save_completed_match', { match_data: payload });
    if (error) return { saved: false, error: error.message || 'Erreur Supabase' };
    return { saved: true, matchId: data };
  }

  render();
  refreshUser();
  window.DartScoreAuth = Object.freeze({
    getUser: () => currentUser,
    getClient: () => client,
    saveCompletedMatch
  });
})();