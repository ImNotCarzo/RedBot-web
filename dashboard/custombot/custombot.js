(function () {
  const {
    $,
    t,
    escapeHtml,
    EMBED_SWATCHES,
    attachMediaUrlHint,
    openConfirmModal,
    setStatus,
    apiFetch,
    createSaveDock,
    initStudio
  } = window.RedBotDash;

  const MAX_BYTES = 8 * 1024 * 1024;
  let studioCtx = null;
  let saveDock = null;
  let draft = null;

  function makeDraftFromSnapshot(snap) {
    const cb = snap?.customBot || {};
    const color = /^#[0-9a-f]{6}$/i.test(cb.botColor || snap?.general?.botColor || '')
      ? (cb.botColor || snap.general.botColor).toLowerCase()
      : '';
    return {
      nickname: cb.nickname || '',
      bio: cb.bio || '',
      botColor: color,
      avatarData: undefined, // undefined = keep current; null = reset; string = new URL or data URI
      bannerData: undefined,
      avatarUrlInput: '',
      bannerUrlInput: '',
      previewAvatar: cb.displayAvatarUrl || '/android-chrome-192x192.png',
      previewBanner: cb.displayBannerUrl || ''
    };
  }

  function activeHex() {
    const raw = (draft?.botColor || '').trim();
    return /^#[0-9a-f]{6}$/i.test(raw) ? raw.toLowerCase() : '#ff383d';
  }

  function renderSwatches() {
    const cur = activeHex();
    const box = $('cbColorSwatches');
    if (!box) return;
    box.innerHTML = EMBED_SWATCHES.map((hex) => `
      <button type="button" class="swatch-dot${hex === cur ? ' active' : ''}" data-cbswatch="${hex}" style="background:${hex};" aria-label="Color ${hex}"></button>
    `).join('');
  }

  function renderPreview() {
    if (!draft) return;
    const snap = studioCtx?.snapshot;
    const hex = activeHex();
    const nick = draft.nickname.trim() || 'RedBot';
    const bio = draft.bio.trim() || t('Sin biografía personalizada.', 'No custom server bio.');

    $('cbPrevNick').textContent = nick;
    $('cbPrevServerSub').textContent = `@RedBot · ${snap?.guild?.name || 'Discord Server'}`;
    $('cbPrevBio').textContent = bio;
    $('cbPrevAvatar').src = draft.previewAvatar || '/android-chrome-192x192.png';

    const bannerEl = $('cbPrevBanner');
    if (draft.previewBanner) {
      bannerEl.style.backgroundImage = `url("${draft.previewBanner.replace(/"/g, '%22')}")`;
    } else {
      bannerEl.style.backgroundImage = `linear-gradient(135deg, ${hex}55, #181a20)`;
    }

    const v2 = $('cbPrevV2');
    v2.style.borderLeftColor = hex;
    v2.innerHTML = `
      <div class="dc-v2-h3">${escapeHtml(t('Color de acento en comandos', 'Accent color in commands'))}</div>
      <div class="dc-v2-text">${escapeHtml(t('Todas las tarjetas y respuestas de RedBot usarán este color en este servidor.', 'All RedBot cards and embeds will use this accent in this server.'))}</div>
      <div class="dc-fields" style="margin-top:10px;">
        <div><div class="dc-field-name">${escapeHtml(t('Apodo', 'Nickname'))}</div><div class="dc-field-val"><code class="dc-code">${escapeHtml(nick)}</code></div></div>
        <div><div class="dc-field-name">${escapeHtml(t('Color', 'Color'))}</div><div class="dc-field-val"><code class="dc-code">${escapeHtml(hex.toUpperCase())}</code></div></div>
      </div>
    `;
  }

  function syncForm() {
    const snap = studioCtx?.snapshot;
    if (!draft) draft = makeDraftFromSnapshot(snap);
    $('cbNickname').value = draft.nickname;
    $('cbBio').value = draft.bio;
    $('cbBioCounter').textContent = `${draft.bio.length}/190`;
    $('cbColorHex').value = draft.botColor;
    $('cbColorPicker').value = activeHex();
    $('cbAvatarUrl').value = draft.avatarUrlInput;
    $('cbBannerUrl').value = draft.bannerUrlInput;
    $('cbNickPermWarn').hidden = snap?.customBot?.canChangeNickname !== false;
    renderSwatches();
    renderPreview();
  }

  function readLocalImageFile(file, kind) {
    if (!file) return;
    if (!/^image\/(jpeg|png|gif|webp)$/i.test(file.type)) {
      setStatus($('cbStatus'), t('Formato inválido. Usa PNG, JPG, GIF o WEBP.', 'Invalid format. Use PNG, JPG, GIF, or WEBP.'), 'err');
      return;
    }
    if (file.size > MAX_BYTES) {
      setStatus($('cbStatus'), t('La imagen supera el límite de 8 MB.', 'Image exceeds the 8 MB limit.'), 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      if (kind === 'avatar') {
        draft.avatarData = result;
        draft.previewAvatar = result;
        draft.avatarUrlInput = '';
        $('cbAvatarUrl').value = '';
      } else {
        draft.bannerData = result;
        draft.previewBanner = result;
        draft.bannerUrlInput = '';
        $('cbBannerUrl').value = '';
      }
      saveDock?.setDirty(true);
      setStatus($('cbStatus'), t('Imagen cargada. Guarda cambios para aplicarla en Discord.', 'Image loaded. Save changes to apply on Discord.'), 'ok');
      renderPreview();
    };
    reader.readAsDataURL(file);
  }

  $('cbNickname')?.addEventListener('input', (e) => {
    draft.nickname = e.target.value;
    saveDock?.setDirty(true);
    renderPreview();
  });

  $('cbBio')?.addEventListener('input', (e) => {
    draft.bio = e.target.value;
    $('cbBioCounter').textContent = `${draft.bio.length}/190`;
    saveDock?.setDirty(true);
    renderPreview();
  });

  $('cbColorSwatches')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cbswatch]');
    if (!btn) return;
    const hex = btn.dataset.cbswatch;
    draft.botColor = hex === '#ff383d' ? '' : hex;
    $('cbColorHex').value = draft.botColor;
    $('cbColorPicker').value = hex;
    renderSwatches();
    renderPreview();
    saveDock?.setDirty(true);
  });

  $('cbColorPicker')?.addEventListener('input', (e) => {
    draft.botColor = e.target.value;
    $('cbColorHex').value = e.target.value;
    renderSwatches();
    renderPreview();
    saveDock?.setDirty(true);
  });

  $('cbColorHex')?.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    draft.botColor = val;
    if (/^#[0-9a-f]{6}$/i.test(val)) $('cbColorPicker').value = val;
    renderSwatches();
    renderPreview();
    saveDock?.setDirty(true);
  });

  $('cbColorResetBtn')?.addEventListener('click', () => {
    draft.botColor = '';
    $('cbColorHex').value = '';
    $('cbColorPicker').value = '#ff383d';
    renderSwatches();
    renderPreview();
    saveDock?.setDirty(true);
  });

  $('cbAvatarPickBtn')?.addEventListener('click', () => $('cbAvatarFile')?.click());
  $('cbBannerPickBtn')?.addEventListener('click', () => $('cbBannerFile')?.click());

  $('cbAvatarFile')?.addEventListener('change', (e) => {
    readLocalImageFile(e.target.files?.[0], 'avatar');
    e.target.value = '';
  });
  $('cbBannerFile')?.addEventListener('change', (e) => {
    readLocalImageFile(e.target.files?.[0], 'banner');
    e.target.value = '';
  });

  $('cbAvatarUrl')?.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    draft.avatarUrlInput = val;
    draft.avatarData = /^https?:\/\//i.test(val) ? val : undefined;
    if (/^https?:\/\//i.test(val)) draft.previewAvatar = val;
    saveDock?.setDirty(true);
    renderPreview();
  });

  $('cbBannerUrl')?.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    draft.bannerUrlInput = val;
    draft.bannerData = /^https?:\/\//i.test(val) ? val : undefined;
    if (/^https?:\/\//i.test(val)) draft.previewBanner = val;
    saveDock?.setDirty(true);
    renderPreview();
  });

  $('cbAvatarClearBtn')?.addEventListener('click', () => {
    draft.avatarData = null;
    draft.avatarUrlInput = '';
    draft.previewAvatar = '/android-chrome-192x192.png';
    $('cbAvatarUrl').value = '';
    saveDock?.setDirty(true);
    renderPreview();
  });

  $('cbBannerClearBtn')?.addEventListener('click', () => {
    draft.bannerData = null;
    draft.bannerUrlInput = '';
    draft.previewBanner = '';
    $('cbBannerUrl').value = '';
    saveDock?.setDirty(true);
    renderPreview();
  });

  $('cbResetAllBtn')?.addEventListener('click', async () => {
    const ok = await openConfirmModal({
      title: t('¿Restablecer todo el perfil CustomBot?', 'Reset entire CustomBot profile?'),
      desc: t('Se quitarán apodo, biografía, avatar, banner y color personalizado en este servidor.', 'Nickname, bio, avatar, banner, and custom accent color will be reset in this server.'),
      confirmLabel: t('Restablecer todo', 'Reset all')
    });
    if (!ok) return;

    if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
      draft = makeDraftFromSnapshot({ customBot: { nickname: null, bio: null, botColor: null }, general: {} });
      syncForm();
      saveDock?.setDirty(false);
      setStatus($('cbStatus'), t('Modo demo: perfil restablecido.', 'Demo mode: profile reset.'), 'ok');
      return;
    }

    setStatus($('cbStatus'), t('Restableciendo perfil...', 'Resetting profile...'));
    const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/custombot/reset`, {
      method: 'POST',
      body: JSON.stringify({ scopes: ['avatar', 'banner', 'bio', 'nickname', 'color'] })
    });
    if (res.ok && res.data?.customBot) {
      studioCtx.snapshot.customBot = res.data.customBot;
      studioCtx.snapshot.general.botColor = res.data.customBot.botColor;
      window.RedBotDash.applyAccentCssVar(studioCtx.snapshot);
      draft = makeDraftFromSnapshot(studioCtx.snapshot);
      syncForm();
      saveDock?.setDirty(false);
      setStatus($('cbStatus'), t('Perfil restablecido.', 'Profile reset.'), 'ok');
    } else {
      setStatus($('cbStatus'), res.data?.error || t('No se pudo restablecer.', 'Could not reset profile.'), 'err');
    }
  });

  saveDock = createSaveDock({
    async onSave(dock) {
      if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
        setStatus($('cbStatus'), t('Modo demo: inicia sesión para guardar.', 'Demo mode: sign in to save.'), 'ok');
        dock.setDirty(false);
        return;
      }
      setStatus($('cbStatus'), t('Aplicando cambios en Discord...', 'Applying changes on Discord...'));
      const rawColor = (draft.botColor || '').trim();
      const body = {
        nickname: draft.nickname.trim() || null,
        bio: draft.bio.trim() || null,
        botColor: !rawColor || rawColor.toLowerCase() === '#ff383d' ? null : rawColor
      };
      if (draft.avatarData !== undefined) body.avatar = draft.avatarData;
      if (draft.bannerData !== undefined) body.banner = draft.bannerData;

      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/custombot`, {
        method: 'PUT',
        body: JSON.stringify(body)
      });
      if (res.ok && res.data?.customBot) {
        studioCtx.snapshot.customBot = res.data.customBot;
        studioCtx.snapshot.general.botColor = res.data.customBot.botColor;
        window.RedBotDash.applyAccentCssVar(studioCtx.snapshot);
        draft = makeDraftFromSnapshot(studioCtx.snapshot);
        syncForm();
        dock.setDirty(false);
        setStatus($('cbStatus'), t('Perfil CustomBot actualizado.', 'CustomBot profile updated.'), 'ok');
      } else {
        setStatus($('cbStatus'), res.data?.error || t('No se pudo guardar CustomBot.', 'Could not save CustomBot.'), 'err');
      }
    },
    onDiscard() {
      draft = makeDraftFromSnapshot(studioCtx?.snapshot);
      syncForm();
      setStatus($('cbStatus'), '');
    }
  });

  attachMediaUrlHint($('cbAvatarUrl'));
  attachMediaUrlHint($('cbBannerUrl'));

  studioCtx = initStudio({
    onSnapshot(snap) {
      draft = makeDraftFromSnapshot(snap);
      syncForm();
      saveDock.setDirty(false);
    },
    onLangChange() {
      syncForm();
    }
  });
})();
