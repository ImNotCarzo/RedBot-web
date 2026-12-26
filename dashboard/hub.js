(function () {
  const { $, t, escapeHtml, GUILD_STORAGE_KEY, initStudio } = window.RedBotDash;
  const LEGACY_GUILD_KEY = 'redbot_dash_guild';

  // Migrar clave antigua de sesión si existe
  try {
    const legacy = sessionStorage.getItem(LEGACY_GUILD_KEY);
    if (legacy && !sessionStorage.getItem(GUILD_STORAGE_KEY)) {
      sessionStorage.setItem(GUILD_STORAGE_KEY, legacy);
    }
    if (legacy) sessionStorage.removeItem(LEGACY_GUILD_KEY);
  } catch {}

  let latestCtx = null;
  const hadPriorSelection = (() => {
    try {
      return Boolean(new URLSearchParams(window.location.search).get('guild') || sessionStorage.getItem(GUILD_STORAGE_KEY));
    } catch {
      return false;
    }
  })();

  function initials(name) {
    const words = String(name || 'S').trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    return String(name || 'S').slice(0, 2).toUpperCase();
  }

  function renderPicker(ctx) {
    latestCtx = ctx;
    const guestEl = $('pickerAuthGuest');
    const stageEl = $('pickerGuildStage');
    const gridEl = $('pickerGrid');
    const countEl = $('pickerCount');
    if (!guestEl || !stageEl || !gridEl) return;

    if (!ctx.authenticated) {
      guestEl.hidden = false;
      stageEl.hidden = true;
      return;
    }

    guestEl.hidden = true;
    stageEl.hidden = false;

    const query = ($('pickerSearch')?.value || '').trim().toLowerCase();
    const sorted = [...(ctx.guilds || [])].sort((a, b) => Number(Boolean(b.botPresent)) - Number(Boolean(a.botPresent)));
    const filtered = query ? sorted.filter((g) => String(g.name || '').toLowerCase().includes(query)) : sorted;

    if (countEl) {
      countEl.textContent = ctx.authPending
        ? t('Cargando servidores...', 'Loading servers...')
        : t(
            `${filtered.length} ${filtered.length === 1 ? 'servidor' : 'servidores'}`,
            `${filtered.length} ${filtered.length === 1 ? 'server' : 'servers'}`
          );
    }

    if (!filtered.length) {
      gridEl.innerHTML = `<div class="studio-empty" style="grid-column:1/-1;">${escapeHtml(
        ctx.guilds.length
          ? t('Ningún servidor coincide con tu búsqueda.', 'No servers match your search.')
          : t('No se encontraron servidores con permiso para administrar el servidor.', 'No servers found with Manage Server permission.')
      )}</div>`;
      return;
    }

    gridEl.innerHTML = filtered.map((g) => {
      const active = Boolean(g.botPresent);
      const href = active
        ? `/dashboard/server?guild=${encodeURIComponent(g.id)}`
        : `https://redbot.me/invite?guild_id=${encodeURIComponent(g.id)}`;
      const attrs = active ? '' : ' target="_blank" rel="noopener noreferrer"';
      const subText = active
        ? (g.memberCount ? t(`${Number(g.memberCount).toLocaleString()} miembros`, `${Number(g.memberCount).toLocaleString()} members`) : t('Abrir panel', 'Open panel'))
        : t('Añadir bot al servidor', 'Add bot to server');
      const pillHtml = active
        ? `<span class="picker-pill is-active">${escapeHtml(t('Activo', 'Active'))}</span>`
        : `<span class="picker-pill is-invite">${escapeHtml(t('Invitar', 'Invite'))}</span>`;
      const iconHtml = g.icon
        ? `<img src="${escapeHtml(g.icon)}" alt="" class="picker-card-icon">`
        : `<span class="picker-card-icon">${escapeHtml(initials(g.name))}</span>`;

      return (
        `<a class="picker-card" href="${href}"${attrs} data-pick-guild="${escapeHtml(g.id)}" data-bot-present="${active ? '1' : '0'}">` +
          iconHtml +
          `<div class="picker-card-body">` +
            `<div class="picker-card-name">${escapeHtml(g.name)}</div>` +
            `<div class="picker-card-meta">${pillHtml}<span>${escapeHtml(subText)}</span></div>` +
          `</div>` +
        `</a>`
      );
    }).join('');
  }

  $('pickerGrid')?.addEventListener('click', (e) => {
    const card = e.target.closest('[data-pick-guild]');
    if (!card || card.dataset.botPresent !== '1') return;
    try {
      sessionStorage.setItem(GUILD_STORAGE_KEY, card.dataset.pickGuild);
    } catch {}
  });

  $('pickerSearch')?.addEventListener('input', () => {
    if (latestCtx) renderPicker(latestCtx);
  });

  initStudio({
    sidebar: false,
    onSnapshot(_, ctx) {
      renderPicker(ctx);
    },
    onLangChange(ctx) {
      renderPicker(ctx);
    },
    onAuthReady(ctx) {
      const params = new URLSearchParams(window.location.search);
      const explicitPick = params.get('pick') === '1';
      if (ctx.authenticated && !explicitPick) {
        const activeGuilds = (ctx.guilds || []).filter((g) => g.botPresent);
        const chosen = activeGuilds.find((g) => g.id === ctx.selectedGuildId)
          || (activeGuilds.length === 1 ? activeGuilds[0] : null);
        if (chosen && (hadPriorSelection || activeGuilds.length === 1)) {
          try { sessionStorage.setItem(GUILD_STORAGE_KEY, chosen.id); } catch {}
          window.location.replace(`/dashboard/server?guild=${encodeURIComponent(chosen.id)}`);
          return;
        }
      }
      renderPicker(ctx);
    }
  });
})();
