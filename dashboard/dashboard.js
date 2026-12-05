(function () {
  const { escapeHtml, copyText } = window.RedBotUtils;

  const PRESET_EMOJIS = ['🎯', '⚽', '⚡', '📋', '🎮', '🔴', '🟢', '🔵', '⭐', '💎', '🛡️', '🎵'];
  const DEFAULT_API_BASE = window.location.origin;
  const urlParams = new URLSearchParams(window.location.search);

  const DEMO_SNAPSHOT = {
    guild: { id: '000000000000000000', name: 'RedBot Demo Server', icon: null },
    channels: {
      categories: [{ id: 'cat-1', name: 'Comunidad' }],
      text: [
        { id: 'ch-roles', name: 'auto-roles' },
        { id: 'ch-welcome', name: 'bienvenidas' },
        { id: 'ch-logs', name: 'logs-staff' },
        { id: 'ch-drama', name: 'drama-watcher' },
        { id: 'ch-anuncios', name: 'anuncios' }
      ]
    },
    roles: [
      { id: '1578648638765142129', name: 'Shooters', color: '#ff5a5e', position: 6, manageable: true },
      { id: '1578648666795806814', name: 'Futbol', color: '#23a55a', position: 5, manageable: true },
      { id: '1578648696525029476', name: 'Pokemon', color: '#f0b132', position: 4, manageable: true },
      { id: '1578648773821866000', name: 'Football Manager', color: '#5865f2', position: 3, manageable: true },
      { id: 'role-member', name: 'Miembro', color: '#99aab5', position: 2, manageable: true },
      { id: 'role-bday', name: 'Cumpleañero', color: '#eb459e', position: 1, manageable: true }
    ],
    emojis: [],
    general: {
      prefix: '.',
      lang: 'es',
      botColor: null,
      logChannelId: 'ch-logs',
      dramaChannelId: 'ch-drama',
      warnThreshold: 3,
      warnMuteMs: 600000,
      aiContext: 'Servidor gaming y comunidad hispana. Respeta los canales temáticos.',
      voiceAutoStatus: true
    },
    joinRole: { roleId: 'role-member', ignoreBots: true },
    welcomeConfig: {
      enabled: true,
      channelId: 'ch-welcome',
      message: '¡Bienvenido {user} a **{server}**! Contigo somos {memberCount} miembros.',
      templateName: 'bienvenida',
      dmEnabled: false,
      dmMessage: '¡Hola {user.name}! Revisa las reglas y elige tus roles en #auto-roles.'
    },
    goodbyeConfig: {
      enabled: true,
      channelId: 'ch-welcome',
      message: '**{user.tag}** ha salido de **{server}**.',
      templateName: null
    },
    birthdayConfig: {
      enabled: true,
      channelId: 'ch-anuncios',
      roleId: 'role-bday',
      message: '🎂 ¡Feliz cumpleaños {user}! Que tengas un gran día en **{server}**.'
    },
    automodConfig: {
      enabled: true,
      antiSpam: true,
      antiLinks: false,
      antiInvites: true,
      antiCaps: false,
      antiMentions: true,
      blockedWords: ['nitro gratis', 'free steam'],
      action: 'warn',
      muteMs: 600000,
      customMessage: '{user}, por favor evita enlaces externos o spam en el chat.',
      ignoredChannels: ['ch-logs'],
      ignoredRoles: []
    },
    ticketConfig: { enabled: true, categoriesCount: 3 },
    ticketStats: { open: 3, closed: 42 },
    reactionPanels: [
      {
        panelId: 'juegos',
        channelId: 'ch-roles',
        messageId: null,
        title: 'Roles de Juegos',
        description: 'Elige tus juegos favoritos para recibir menciones cuando armemos partida.',
        mode: 'normal',
        durationMs: null,
        entries: [
          { key: 'r1', emoji: '🎯', label: 'Shooters', roleId: '1578648638765142129' },
          { key: 'r2', emoji: '⚽', label: 'Futbol', roleId: '1578648666795806814' },
          { key: 'r3', emoji: '⚡', label: 'Pokemon', roleId: '1578648696525029476' },
          { key: 'r4', emoji: '📋', label: 'Football Manager', roleId: '1578648773821866000' }
        ]
      }
    ],
    embedTemplates: [
      {
        name: 'bienvenida',
        title: '¡Nuevo miembro en {server}!',
        description: 'Pásate por #auto-roles para escoger tus juegos y personalizar tu perfil.',
        color: '#ff383d',
        image: '',
        thumbnail: '',
        footer: 'RedBot · {date}',
        authorName: 'Comunidad'
      }
    ],
    limits: { maxPanels: 40, maxRoles: 1000, maxTemplates: 50 }
  };

  const ALLOWED_TABS = new Set(['overview', 'reaction-roles', 'welcomes', 'embeds', 'automod', 'general']);
  const state = {
    authenticated: false,
    user: null,
    guilds: [],
    selectedGuildId: null,
    snapshot: structuredClone(DEMO_SNAPSHOT),
    activeTab: ALLOWED_TABS.has(urlParams.get('tab')) ? urlParams.get('tab') : 'overview',
    selectedPanelId: urlParams.get('panel') || 'juegos',
    currentPanel: structuredClone(DEMO_SNAPSHOT.reactionPanels[0]),
    simRoles: new Set(),
    welPreviewKind: 'welcome',
    selectedTemplateName: 'bienvenida',
    currentEmbed: structuredClone(DEMO_SNAPSHOT.embedTemplates[0]),
    previewInView: false,
    savedScrollY: 0
  };

  let guildLoadSeq = 0;

  const $ = (id) => document.getElementById(id);

  function isEn() {
    return Boolean(window.RedBotI18n && window.RedBotI18n.getLang() === 'en');
  }

  function t(esText, enText) {
    return isEn() ? enText : esText;
  }

  function setStatus(node, msg, kind = '') {
    if (!node) return;
    node.textContent = msg || '';
    node.className = 'status-msg' + (kind ? ` ${kind}` : '');
  }

  function sanitizeSlug(raw, maxLen = 32) {
    return String(raw || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, maxLen);
  }

  function formatEmojiHtml(rawEmoji) {
    const s = String(rawEmoji || '').trim();
    if (!s) return '';
    const custom = s.match(/^<(a)?:([a-zA-Z0-9_~]+):(\d{15,22})>$/) || s.match(/^(?:(a):)?([a-zA-Z0-9_~]+):(\d{15,22})$/);
    if (custom) {
      const animated = Boolean(custom[1]);
      const name = escapeHtml(custom[2]);
      const url = `https://cdn.discordapp.com/emojis/${custom[3]}.${animated ? 'gif' : 'png'}?size=48`;
      return `<img src="${url}" alt=":${name}:" class="dc-custom-emoji">`;
    }
    return escapeHtml(s);
  }

  function formatDiscordInline(raw) {
    let html = escapeHtml(raw || '');
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/`([^`]+)`/g, '<code class="dc-code">$1</code>');
    return html;
  }

  function renderVarValues(raw) {
    const gName = state.snapshot.guild?.name || 'RedBot Server';
    const userDisplay = state.user ? (state.user.globalName || state.user.username) : 'carzo.';
    const userHandle = state.user?.username || 'carzo.';
    const map = {
      '{user}': `@${userDisplay}`,
      '{user.mention}': `@${userDisplay}`,
      '{user.name}': userDisplay,
      '{user.username}': userHandle,
      '{user.tag}': userHandle,
      '{server}': gName,
      '{server.name}': gName,
      '{memberCount}': '1,248',
      '{server.members}': '1,248',
      '{inviter}': '@Moderator',
      '{invites}': '14',
      '{age}': '21',
      '{date}': new Date().toLocaleDateString(isEn() ? 'en-US' : 'es-ES'),
      '{time}': '12:00'
    };
    let out = String(raw || '');
    for (const [k, v] of Object.entries(map)) {
      out = out.split(k).join(v);
    }
    return out;
  }

  function syncUrlParams() {
    try {
      const params = new URLSearchParams(window.location.search);
      params.set('tab', state.activeTab);
      if (state.selectedGuildId) params.set('guild', state.selectedGuildId);
      if (state.activeTab === 'reaction-roles' && state.currentPanel?.panelId) {
        params.set('panel', state.currentPanel.panelId);
      } else {
        params.delete('panel');
      }
      window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);
    } catch {}
  }

  function updateTicketLinks() {
    const guildQuery = state.selectedGuildId ? `?guild=${encodeURIComponent(state.selectedGuildId)}` : '';
    const href = `/tickets${guildQuery}`;
    if ($('headTicketsLink')) $('headTicketsLink').href = href;
    if ($('tabTicketsLink')) $('tabTicketsLink').href = href;
  }

  function populateSelect(selectEl, items, currentValue, emptyLabel, prefix = '') {
    if (!selectEl) return;
    selectEl.innerHTML = '';
    const emptyOpt = document.createElement('option');
    emptyOpt.value = '';
    emptyOpt.textContent = emptyLabel;
    selectEl.appendChild(emptyOpt);

    for (const item of items || []) {
      const opt = document.createElement('option');
      opt.value = item.id ?? item.name;
      const warnTag = item.manageable === false ? t(' (sobre RedBot)', ' (above RedBot)') : '';
      opt.textContent = `${prefix}${item.name}${warnTag}`;
      selectEl.appendChild(opt);
    }
    selectEl.value = currentValue || '';
    if (currentValue && selectEl.value !== currentValue) {
      selectEl.value = '';
    }
  }

  function populateMultiSelect(selectEl, items, selectedValues, prefix = '') {
    if (!selectEl) return;
    const selectedSet = new Set(Array.isArray(selectedValues) ? selectedValues : []);
    selectEl.innerHTML = '';
    for (const item of items || []) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = `${prefix}${item.name}`;
      opt.selected = selectedSet.has(item.id);
      selectEl.appendChild(opt);
    }
  }

  function getSelectedValues(selectEl) {
    if (!selectEl) return [];
    return Array.from(selectEl.selectedOptions || []).map((o) => o.value).filter(Boolean);
  }

  async function apiFetch(path, opts = {}) {
    const token = window.RedBotAuth ? window.RedBotAuth.getToken() : null;
    const headers = { ...(opts.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (opts.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
    try {
      const res = await fetch(`${DEFAULT_API_BASE}${path}`, { ...opts, headers });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, data };
    } catch {
      return { ok: false, status: 0, data: { error: t('Error de conexión con el servidor.', 'Server connection error.') } };
    }
  }

  function setActiveTab(tabName) {
    const target = ALLOWED_TABS.has(tabName) ? tabName : 'overview';
    state.activeTab = target;
    document.querySelectorAll('.module-tab-btn[data-tab]').forEach((btn) => {
      const active = btn.dataset.tab === target;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    for (const name of ALLOWED_TABS) {
      const sec = $(`panel-${name}`);
      if (sec) sec.hidden = name !== target;
    }
    if ($('mobilePreviewBar')) {
      $('mobilePreviewBar').hidden = target === 'overview';
    }
    syncUrlParams();
  }

  function renderAuthHeader() {
    const loginBtn = $('loginBtn');
    const demoBadge = $('demoModeBadge');
    const guildControls = $('guildControls');
    const inviteBanner = $('inviteBanner');

    if (loginBtn) {
      loginBtn.href = window.RedBotAuth?.buildLoginHref
        ? window.RedBotAuth.buildLoginHref(`/dashboard${window.location.search}`)
        : `${DEFAULT_API_BASE}/api/auth/login`;
    }
    if (demoBadge) demoBadge.hidden = Boolean(state.authenticated);

    if (state.authenticated && state.user) {
      const display = state.user.globalName || state.user.username || 'Discord User';
      $('userName').textContent = display;
      $('userSub').textContent = `@${state.user.username || state.user.id}`;
      if (state.user.avatar && state.user.id) {
        const ext = String(state.user.avatar).startsWith('a_') ? 'gif' : 'png';
        $('userAvatar').onerror = function () {
          this.onerror = null;
          this.src = '/android-chrome-192x192.png';
        };
        $('userAvatar').src = `https://cdn.discordapp.com/avatars/${encodeURIComponent(state.user.id)}/${encodeURIComponent(state.user.avatar)}.${ext}?size=128`;
      } else {
        $('userAvatar').src = '/android-chrome-192x192.png';
      }
      if (loginBtn) loginBtn.style.display = 'none';
      if (guildControls) guildControls.style.display = 'flex';
    } else {
      $('userAvatar').src = '/android-chrome-192x192.png';
      $('userName').textContent = t('Conecta tu cuenta de Discord', 'Connect your Discord account');
      $('userSub').textContent = t('Inicia sesión para cargar tus servidores o prueba los editores en modo demo.', 'Sign in to load your servers or test the builders in demo mode.');
      if (loginBtn) loginBtn.style.display = 'inline-flex';
      if (guildControls) guildControls.style.display = 'none';
      if (inviteBanner) inviteBanner.classList.remove('visible');
    }
  }

  function renderGuildSelector() {
    const sel = $('guildSelect');
    if (!sel) return;
    sel.innerHTML = '';
    if (!state.guilds.length) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = t('Sin servidores con ManageGuild', 'No ManageGuild servers found');
      sel.appendChild(opt);
      return;
    }
    for (const g of state.guilds) {
      const opt = document.createElement('option');
      opt.value = g.id;
      opt.textContent = g.botPresent ? g.name : `${g.name} (${t('Sin RedBot', 'No RedBot')})`;
      sel.appendChild(opt);
    }
    const preferred = urlParams.get('guild');
    const firstPresent = state.guilds.find((g) => g.botPresent) || state.guilds[0];
    if (preferred && state.guilds.some((g) => g.id === preferred)) {
      state.selectedGuildId = preferred;
    } else if (!state.selectedGuildId || !state.guilds.some((g) => g.id === state.selectedGuildId)) {
      state.selectedGuildId = firstPresent.id;
    }
    sel.value = state.selectedGuildId;
    updateTicketLinks();
  }

  function setWriteButtonsDisabled(disabled) {
    for (const id of ['rrSavePublishBtn', 'rrSaveOnlyBtn', 'rrDeleteBtn', 'welSaveBtn', 'embSaveBtn', 'embSendBtn', 'embDeleteBtn', 'amSaveBtn', 'genSaveBtn']) {
      if ($(id)) $(id).disabled = disabled;
    }
  }

  // ---------- OVERVIEW ----------
  function renderOverview() {
    const snap = state.snapshot;
    const panelsCount = snap.reactionPanels?.length ?? 0;
    const rrRolesCount = (snap.reactionPanels || []).reduce((acc, p) => acc + (p.entries?.length ?? 0), 0);
    const tplCount = snap.embedTemplates?.length ?? 0;

    if ($('navRrCount')) $('navRrCount').textContent = String(panelsCount);
    if ($('navEmbedsCount')) $('navEmbedsCount').textContent = String(tplCount);

    const cards = [
      {
        title: t('Reaction Roles', 'Reaction Roles'),
        badge: t(`${panelsCount} paneles`, `${panelsCount} panels`),
        on: panelsCount > 0,
        desc: t('Diseña paneles con botones y emojis, importa listas enteras y publícalos en un clic.', 'Build button & emoji role panels, bulk-paste roles, and publish in one click.'),
        meta: t(`${rrRolesCount} roles activos`, `${rrRolesCount} active roles`),
        actionType: 'tab',
        actionTarget: 'reaction-roles',
        cta: t('Configurar →', 'Configure →')
      },
      {
        title: t('Panel de Tickets', 'Tickets Panel'),
        badge: snap.ticketConfig?.enabled ? t('Activo', 'Enabled') : t('Desactivado', 'Disabled'),
        on: Boolean(snap.ticketConfig?.enabled),
        desc: t('Categorías desplegables, canal de logs, rol de soporte y transcripciones HTML.', 'Dropdown categories, log channel, support role, and HTML transcripts.'),
        meta: t(`${snap.ticketStats?.open ?? 0} abiertos · ${snap.ticketStats?.closed ?? 0} cerrados`, `${snap.ticketStats?.open ?? 0} open · ${snap.ticketStats?.closed ?? 0} closed`),
        actionType: 'link',
        actionTarget: `/tickets${state.selectedGuildId ? `?guild=${encodeURIComponent(state.selectedGuildId)}` : ''}`,
        cta: t('Abrir editor ↗', 'Open editor ↗')
      },
      {
        title: t('Bienvenidas y Autorole', 'Welcomes & Autorole'),
        badge: snap.welcomeConfig?.enabled ? t('Activo', 'Enabled') : t('Inactivo', 'Inactive'),
        on: Boolean(snap.welcomeConfig?.enabled || snap.joinRole?.roleId),
        desc: t('Mensajes de entrada/salida con TagScript, DM al entrar, autorole y cumpleaños.', 'Join/leave messages with TagScript, welcome DM, autorole, and birthdays.'),
        meta: snap.joinRole?.roleId ? t('Autorole configurado', 'Autorole set') : t('Sin autorole', 'No autorole'),
        actionType: 'tab',
        actionTarget: 'welcomes',
        cta: t('Editar →', 'Edit →')
      },
      {
        title: t('Plantillas Embed', 'Embed Templates'),
        badge: t(`${tplCount} guardadas`, `${tplCount} saved`),
        on: tplCount > 0,
        desc: t('Crea embeds visuales reutilizables para anuncios, reglas o bienvenidas y envíalos directo.', 'Build reusable visual embeds for announcements, rules, or welcomes and send live.'),
        meta: t(`Máx. ${snap.limits?.maxTemplates ?? 50} plantillas`, `Max ${snap.limits?.maxTemplates ?? 50} templates`),
        actionType: 'tab',
        actionTarget: 'embeds',
        cta: t('Diseñar →', 'Design →')
      },
      {
        title: t('AutoMod', 'AutoMod'),
        badge: snap.automodConfig?.enabled ? t('Activo', 'Enabled') : t('Desactivado', 'Disabled'),
        on: Boolean(snap.automodConfig?.enabled),
        desc: t('Anti-spam, anti-links, anti-invites, palabras bloqueadas y canales/roles inmunes.', 'Anti-spam, anti-links, anti-invites, blocked words, and immune targets.'),
        meta: t(`Acción: ${snap.automodConfig?.action || 'warn'}`, `Action: ${snap.automodConfig?.action || 'warn'}`),
        actionType: 'tab',
        actionTarget: 'automod',
        cta: t('Ajustar →', 'Configure →')
      },
      {
        title: t('Ajustes del Servidor', 'Server Settings'),
        badge: `${snap.general?.prefix || '.'} · ${(snap.general?.lang || 'es').toUpperCase()}`,
        on: Boolean(snap.general?.logChannelId),
        desc: t('Prefijo, idioma, canal de logs, Drama Watcher, auto-mute por warns y contexto IA.', 'Prefix, language, audit logs, Drama Watcher, warn auto-mute, and AI context.'),
        meta: snap.general?.logChannelId ? t('Logs activos', 'Logs active') : t('Sin canal de logs', 'No log channel'),
        actionType: 'tab',
        actionTarget: 'general',
        cta: t('Abrir →', 'Open →')
      }
    ];

    $('overviewGrid').innerHTML = cards.map((c) => `
      <article class="ov-card">
        <div>
          <div class="ov-card-top">
            <h2>${escapeHtml(c.title)}</h2>
            <span class="ov-badge${c.on ? ' is-on' : ''}">${escapeHtml(c.badge)}</span>
          </div>
          <p>${escapeHtml(c.desc)}</p>
        </div>
        <div class="ov-card-foot">
          <span class="ov-meta">${escapeHtml(c.meta)}</span>
          ${c.actionType === 'link'
            ? `<a class="btn btn-secondary btn-sm" href="${escapeHtml(c.actionTarget)}">${escapeHtml(c.cta)}</a>`
            : `<button type="button" class="btn btn-secondary btn-sm" data-jump-tab="${escapeHtml(c.actionTarget)}">${escapeHtml(c.cta)}</button>`}
        </div>
      </article>
    `).join('');
  }

  // ---------- REACTION ROLES ----------
  function findRoleMeta(roleId) {
    return (state.snapshot.roles || []).find((r) => r.id === roleId) || null;
  }

  function renderReactionPanelList() {
    const panels = state.snapshot.reactionPanels || [];
    const list = $('rrPanelList');
    if (!list) return;
    list.innerHTML = panels.map((p) => {
      const active = p.panelId === state.currentPanel.panelId;
      return `<button type="button" class="item-chip${active ? ' active' : ''}" data-rr-select="${escapeHtml(p.panelId)}">${escapeHtml(p.panelId)} · ${p.entries?.length ?? 0}</button>`;
    }).join('');
  }

  function syncReactionFormFromState() {
    const p = state.currentPanel;
    $('rrPanelId').value = p.panelId || '';
    $('rrMode').value = p.mode || 'normal';
    $('rrDurationField').hidden = p.mode !== 'temp';
    $('rrDuration').value = String(p.durationMs || 3600000);
    populateSelect($('rrChannel'), state.snapshot.channels?.text, p.channelId || '', t('Selecciona un canal', 'Select a channel'), '#');
    $('rrTitle').value = p.title || '';
    $('rrMessageId').value = p.messageId || '';
    $('rrDescription').value = p.description || '';
    renderReactionPanelList();
    renderReactionRoleRows();
    renderReactionPreview();
  }

  function buildEmojiOptionsHtml(selectedEmoji) {
    const customEmojis = state.snapshot.emojis || [];
    let html = `<option value="">${escapeHtml(t('Elegir emoji...', 'Pick emoji...'))}</option>`;
    for (const em of PRESET_EMOJIS) {
      html += `<option value="${em}"${selectedEmoji === em ? ' selected' : ''}>${em}</option>`;
    }
    for (const ce of customEmojis) {
      html += `<option value="${escapeHtml(ce.identifier)}"${selectedEmoji === ce.identifier ? ' selected' : ''}>:${escapeHtml(ce.name)}:</option>`;
    }
    return html;
  }

  function renderReactionRoleRows() {
    const entries = state.currentPanel.entries || [];
    $('rrCountNum').textContent = String(entries.length);
    const container = $('rrItems');
    if (!container) return;

    if (!entries.length) {
      container.innerHTML = `<p class="field-hint">${escapeHtml(t('Este panel no tiene roles todavía. Pulsa "+ Añadir rol" o "Pegar roles en lote".', 'No roles in this panel yet. Click "+ Add role" or "Paste bulk roles".'))}</p>`;
      return;
    }

    const roles = state.snapshot.roles || [];
    container.innerHTML = entries.map((entry, idx) => {
      const roleMeta = findRoleMeta(entry.roleId);
      const roleMissingOrHigh = roleMeta && roleMeta.manageable === false;
      const roleOptions = [`<option value="">${escapeHtml(t('Selecciona un rol...', 'Select a role...'))}</option>`]
        .concat(
          roles.map((r) => `<option value="${escapeHtml(r.id)}"${entry.roleId === r.id ? ' selected' : ''}>@${escapeHtml(r.name)}${r.manageable === false ? ' ⚠️' : ''}</option>`)
        )
        .join('');

      return `
        <div class="rr-row-card" data-rr-idx="${idx}">
          <div class="rr-row-top">
            <span class="rr-row-badge">
              <span>#${idx + 1}</span>
              ${roleMissingOrHigh ? `<span class="rr-warn-pill">⚠️ ${escapeHtml(t('Por encima de RedBot', 'Above RedBot role'))}</span>` : ''}
            </span>
            <div class="rr-row-btns">
              <button type="button" class="icon-btn" data-rr-move="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="${escapeHtml(t('Subir', 'Move up'))}">▲</button>
              <button type="button" class="icon-btn" data-rr-move="down" data-idx="${idx}" ${idx === entries.length - 1 ? 'disabled' : ''} title="${escapeHtml(t('Bajar', 'Move down'))}">▼</button>
              <button type="button" class="icon-btn danger" data-rr-del="${idx}" title="${escapeHtml(t('Quitar', 'Remove'))}">✕</button>
            </div>
          </div>
          <div class="rr-fields-grid">
            <div class="field">
              <label>${escapeHtml(t('Rol de Discord', 'Discord role'))}</label>
              <select class="ctrl-select" data-rr-field="roleId" data-idx="${idx}">${roleOptions}</select>
            </div>
            <div class="field">
              <label>${escapeHtml(t('Etiqueta del botón', 'Button label'))}</label>
              <input type="text" class="ctrl-input" maxlength="80" data-rr-field="label" data-idx="${idx}" value="${escapeHtml(entry.label || '')}">
            </div>
            <div class="field full">
              <label>${escapeHtml(t('Emoji (opcional)', 'Emoji (optional)'))}</label>
              <div class="emoji-row">
                <input type="text" class="ctrl-input" maxlength="64" data-rr-field="emoji" data-idx="${idx}" value="${escapeHtml(entry.emoji || '')}" placeholder="🎯">
                <select class="ctrl-select" data-rr-emoji-pick="${idx}">${buildEmojiOptionsHtml(entry.emoji || '')}</select>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function getActiveBotColor() {
    const raw = ($('genBotColorHex')?.value || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
    const saved = state.snapshot.general?.botColor;
    return /^#[0-9a-f]{6}$/i.test(saved || '') ? saved.toLowerCase() : '#ff383d';
  }

  function renderReactionPreview() {
    const p = state.currentPanel;
    const entries = p.entries || [];
    const title = escapeHtml(p.title || 'Roles');
    const desc = p.description ? `<div class="dc-v2-text">${formatDiscordInline(p.description)}</div>` : '';
    const rrCard = $('rrPreviewCard');
    if (rrCard) rrCard.style.borderLeftColor = getActiveBotColor();

    const listHtml = entries.length
      ? entries.map((e) => {
          const meta = findRoleMeta(e.roleId);
          const rName = meta ? meta.name : (e.label || e.roleId || 'Rol');
          const rColor = meta?.color || '#99aab5';
          const emojiPart = e.emoji ? `${formatEmojiHtml(e.emoji)} ` : '• ';
          return `<div class="dc-v2-line">${emojiPart}<strong>${escapeHtml(e.label || rName)}</strong> → <span class="dc-role-pill" style="background:${rColor}24;color:${rColor};">@${escapeHtml(rName)}</span></div>`;
        }).join('')
      : `<div class="dc-v2-sub">${escapeHtml(t('Añade roles para ver cómo lucirá el panel.', 'Add roles to preview the panel.'))}</div>`;

    const rowsHtml = [];
    for (let i = 0; i < entries.length; i += 5) {
      const chunk = entries.slice(i, i + 5);
      rowsHtml.push(
        `<div class="dc-btn-row">${chunk.map((entry) => {
          const active = state.simRoles.has(entry.roleId);
          return `<button type="button" class="dc-btn${active ? ' is-active' : ''}" data-sim-role="${escapeHtml(entry.roleId)}">${entry.emoji ? `${formatEmojiHtml(entry.emoji)} ` : ''}${escapeHtml(entry.label || 'Rol')}</button>`;
        }).join('')}</div>`
      );
    }

    $('rrPreviewCard').innerHTML = `
      <div class="dc-v2-h3">${title}</div>
      ${desc}
      <div class="dc-v2-sep"></div>
      <div class="dc-v2-text">${listHtml}</div>
      ${rowsHtml.join('')}
    `;

    const simBox = $('rrSimRoles');
    if (simBox) {
      if (!state.simRoles.size) {
        simBox.textContent = t('Roles simulados activos: ninguno', 'Simulated active roles: none');
      } else {
        const pills = [...state.simRoles].map((rid) => {
          const meta = findRoleMeta(rid);
          return `<span class="dc-role-pill" style="background:${meta?.color || '#5865f2'}24;color:${meta?.color || '#c9cdfb'};">@${escapeHtml(meta?.name || rid)}</span>`;
        }).join(' ');
        simBox.innerHTML = `<span>${escapeHtml(t('Tus roles:', 'Your roles:'))}</span> ${pills}`;
      }
    }
  }

  function resolveClientRoleToken(token) {
    const clean = String(token || '').trim();
    if (!clean) return null;
    const mentionOrId = clean.match(/^<@&(\d{17,22})>$/)?.[1] || (/^\d{17,22}$/.test(clean) ? clean : null);
    const roles = state.snapshot.roles || [];
    if (mentionOrId) return roles.find((r) => r.id === mentionOrId) || { id: mentionOrId, name: mentionOrId, color: '#99aab5' };
    const low = clean.toLowerCase();
    return roles.find((r) => r.name.toLowerCase() === low) || roles.find((r) => r.name.toLowerCase().includes(low)) || null;
  }

  function importBulkTextIntoPanel() {
    const raw = $('rrBulkText').value || '';
    const lines = raw.split(/\r?\n|;/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return;

    const entries = [...(state.currentPanel.entries || [])];
    const usedIds = new Set(entries.map((e) => e.roleId));
    let added = 0;

    for (const line of lines) {
      if (entries.length >= 25) break;
      let emoji = null;
      let role = null;
      let label = null;

      if (line.includes('|')) {
        const parts = line.split('|').map((p) => p.trim()).filter(Boolean);
        const firstIsId = /^\d{17,22}$/.test(parts[0] || '') || /^<@&\d{17,22}>$/.test(parts[0] || '');
        if (parts.length >= 2 && !firstIsId && !/[a-zA-Z0-9]{2,}/.test(parts[0])) {
          emoji = parts[0];
          role = resolveClientRoleToken(parts[1]);
          label = parts.slice(2).join(' | ').trim() || null;
        } else {
          role = resolveClientRoleToken(parts[0]);
          label = parts.slice(1).join(' | ').trim() || null;
        }
      } else {
        const toks = line.split(/\s+/).filter(Boolean);
        const isRoleTok = (s) => /^<@&\d{17,22}>$/.test(s) || /^\d{17,22}$/.test(s);
        if (toks.length >= 2 && !isRoleTok(toks[0]) && !/[a-zA-Z0-9]{2,}/.test(toks[0])) {
          emoji = toks[0];
          role = resolveClientRoleToken(toks[1]) || resolveClientRoleToken(toks.slice(1).join(' '));
          label = isRoleTok(toks[1]) ? (toks.slice(2).join(' ').trim() || null) : null;
        } else if (toks.length >= 1 && isRoleTok(toks[0])) {
          role = resolveClientRoleToken(toks[0]);
          label = toks.slice(1).join(' ').trim() || null;
        } else {
          role = resolveClientRoleToken(line);
        }
      }

      if (!role || usedIds.has(role.id)) continue;
      usedIds.add(role.id);
      entries.push({
        key: `r_${Date.now().toString(36)}_${entries.length}`,
        emoji,
        label: String(label || role.name || 'Rol').slice(0, 80),
        roleId: role.id
      });
      added += 1;
    }

    state.currentPanel.entries = entries;
    renderReactionRoleRows();
    renderReactionPreview();
    setStatus($('rrStatus'), added ? t(`Se importaron ${added} rol(es) al panel.`, `Imported ${added} role(s) into panel.`) : t('No se encontraron roles válidos nuevos en el texto.', 'No new valid roles found in text.'), added ? 'ok' : 'err');
  }

  function generateRrPrefixCommand() {
    const p = state.currentPanel;
    const prefix = state.snapshot.general?.prefix || '.';
    const panelSlug = sanitizeSlug(p.panelId || 'roles', 32) || 'roles';
    const mode = p.mode || 'normal';
    const title = p.title || `Roles: ${panelSlug}`;
    const firstLine = `${prefix}rr quick ${panelSlug} ${mode} ${title}`.trim();
    const roleLines = (p.entries || []).map((e) => `${e.emoji ? `${e.emoji} | ` : ''}${e.roleId} | ${e.label || 'Rol'}`);
    return [firstLine, ...roleLines].join('\n');
  }

  // ---------- WELCOMES ----------
  function syncWelcomesFromState() {
    const snap = state.snapshot;
    const w = snap.welcomeConfig || {};
    const g = snap.goodbyeConfig || {};
    const b = snap.birthdayConfig || {};
    const jr = snap.joinRole || {};
    const tpls = snap.embedTemplates || [];

    $('welEnabled').checked = Boolean(w.enabled);
    $('welDmEnabled').checked = Boolean(w.dmEnabled);
    $('byeEnabled').checked = Boolean(g.enabled);
    $('bdayEnabled').checked = Boolean(b.enabled);

    populateSelect($('welChannel'), snap.channels?.text, w.channelId || '', t('Sin canal', 'No channel'), '#');
    populateSelect($('welTemplate'), tpls, w.templateName || '', t('Sin embed', 'No embed'));
    $('welMessage').value = w.message || '';
    $('welDmMessage').value = w.dmMessage || '';

    populateSelect($('byeChannel'), snap.channels?.text, g.channelId || '', t('Sin canal', 'No channel'), '#');
    populateSelect($('byeTemplate'), tpls, g.templateName || '', t('Sin embed', 'No embed'));
    $('byeMessage').value = g.message || '';

    populateSelect($('jrRole'), snap.roles, jr.roleId || '', t('Desactivado', 'Disabled'), '@');
    $('jrIgnoreBots').value = jr.ignoreBots ? 'true' : 'false';

    populateSelect($('bdayChannel'), snap.channels?.text, b.channelId || '', t('Sin canal', 'No channel'), '#');
    populateSelect($('bdayRole'), snap.roles, b.roleId || '', t('Ninguno', 'None'), '@');
    $('bdayMessage').value = b.message || '';

    renderWelcomesPreview();
  }

  function renderEmbedMockHtml(tpl) {
    if (!tpl) return '';
    const color = /^#[0-9a-f]{6}$/i.test(tpl.color || '') ? tpl.color : '#ff383d';
    const userAvatar = 'https://cdn.discordapp.com/embed/avatars/0.png';
    const resolveImg = (u) => {
      if (!u) return '';
      if (u.trim() === '{user.avatar}') return userAvatar;
      return /^https?:\/\//i.test(u.trim()) ? u.trim() : '';
    };
    const thumb = resolveImg(tpl.thumbnail);
    const img = resolveImg(tpl.image);

    return `
      <div class="dc-embed" style="border-left-color:${escapeHtml(color)};">
        <div class="dc-embed-body-wrap">
          <div class="dc-embed-main">
            ${tpl.authorName ? `<div class="dc-embed-author">${formatDiscordInline(renderVarValues(tpl.authorName))}</div>` : ''}
            ${tpl.title ? `<div class="dc-embed-title">${formatDiscordInline(renderVarValues(tpl.title))}</div>` : ''}
            ${tpl.description ? `<div class="dc-embed-desc">${formatDiscordInline(renderVarValues(tpl.description))}</div>` : ''}
          </div>
          ${thumb ? `<img src="${escapeHtml(thumb)}" alt="" class="dc-embed-thumb">` : ''}
        </div>
        ${img ? `<img src="${escapeHtml(img)}" alt="" class="dc-embed-img">` : ''}
        ${tpl.footer ? `<div class="dc-embed-footer">${formatDiscordInline(renderVarValues(tpl.footer))}</div>` : ''}
      </div>
    `;
  }

  function renderWelcomesPreview() {
    const kind = state.welPreviewKind;
    let text = '';
    let tplName = null;
    if (kind === 'welcome') {
      text = $('welMessage').value;
      tplName = $('welTemplate').value;
    } else if (kind === 'goodbye') {
      text = $('byeMessage').value;
      tplName = $('byeTemplate').value;
    } else if (kind === 'dm') {
      text = $('welDmMessage').value || t('(Sin mensaje DM configurado)', '(No DM message set)');
    } else {
      text = $('bdayMessage').value;
    }

    const tpl = tplName ? (state.snapshot.embedTemplates || []).find((x) => x.name === tplName) : null;
    $('welPreviewContent').innerHTML = `
      ${text ? `<div class="dc-plain-content">${formatDiscordInline(renderVarValues(text))}</div>` : ''}
      ${tpl ? renderEmbedMockHtml(tpl) : ''}
    `;
  }

  // ---------- EMBEDS ----------
  function renderEmbedList() {
    const list = $('embList');
    if (!list) return;
    const tpls = state.snapshot.embedTemplates || [];
    list.innerHTML = tpls.map((item) => {
      const active = item.name === state.currentEmbed.name;
      return `<button type="button" class="item-chip${active ? ' active' : ''}" data-emb-select="${escapeHtml(item.name)}">${escapeHtml(item.name)}</button>`;
    }).join('');
  }

  function syncEmbedFormFromState() {
    const e = state.currentEmbed;
    $('embName').value = e.name || '';
    const color = /^#[0-9a-f]{6}$/i.test(e.color || '') ? e.color : '#ff383d';
    $('embColorPicker').value = color;
    $('embColorHex').value = color;
    $('embAuthor').value = e.authorName || '';
    $('embTitle').value = e.title || '';
    $('embDescription').value = e.description || '';
    $('embThumb').value = e.thumbnail || '';
    $('embImage').value = e.image || '';
    $('embFooter').value = e.footer || '';
    populateSelect($('embSendChannel'), state.snapshot.channels?.text, state.snapshot.channels?.text?.[0]?.id || '', t('Selecciona canal', 'Select channel'), '#');
    renderEmbedList();
    renderEmbedPreview();
  }

  function renderEmbedPreview() {
    const draft = {
      color: $('embColorHex').value,
      authorName: $('embAuthor').value,
      title: $('embTitle').value,
      description: $('embDescription').value,
      thumbnail: $('embThumb').value,
      image: $('embImage').value,
      footer: $('embFooter').value
    };
    const empty = !draft.title && !draft.description && !draft.image && !draft.authorName;
    $('embPreviewBox').innerHTML = empty
      ? `<div class="dc-v2-card"><div class="dc-v2-sub">${escapeHtml(t('Escribe un título o descripción para ver el embed.', 'Enter a title or description to preview the embed.'))}</div></div>`
      : renderEmbedMockHtml(draft);
  }

  // ---------- AUTOMOD ----------
  function syncAutomodFromState() {
    const am = state.snapshot.automodConfig || {};
    $('amEnabled').checked = Boolean(am.enabled);
    $('amSpam').checked = Boolean(am.antiSpam);
    $('amLinks').checked = Boolean(am.antiLinks);
    $('amInvites').checked = Boolean(am.antiInvites);
    $('amCaps').checked = Boolean(am.antiCaps);
    $('amMentions').checked = Boolean(am.antiMentions);
    $('amAction').value = am.action || 'warn';
    $('amMuteMs').value = String(am.muteMs || 600000);
    $('amWords').value = Array.isArray(am.blockedWords) ? am.blockedWords.join(', ') : '';
    $('amCustomMsg').value = am.customMessage || '';
    populateMultiSelect($('amIgnoredChannels'), state.snapshot.channels?.text, am.ignoredChannels, '#');
    populateMultiSelect($('amIgnoredRoles'), state.snapshot.roles, am.ignoredRoles, '@');
    renderAutomodPreview();
  }

  function renderAutomodPreview() {
    const enabled = $('amEnabled').checked;
    const action = $('amAction').value;
    const customMsg = $('amCustomMsg').value.trim() || t('{user}, este mensaje infringe las normas automáticas del servidor.', '{user}, this message violates server AutoMod rules.');
    const activeFilters = [
      $('amSpam').checked && 'Anti-Spam',
      $('amLinks').checked && 'Anti-Links',
      $('amInvites').checked && 'Anti-Invites',
      $('amCaps').checked && t('Anti-Mayúsculas', 'Anti-Caps'),
      $('amMentions').checked && t('Anti-Menciones', 'Anti-Mentions')
    ].filter(Boolean);

    $('amPreviewCard').innerHTML = `
      <div class="dc-plain-content">${formatDiscordInline(renderVarValues(customMsg))}</div>
      <div class="dc-v2-card" style="border-left-color:#f0b132;">
        <div class="dc-v2-h3">AutoMod · ${enabled ? escapeHtml(t('Activo', 'Active')) : escapeHtml(t('Pausado', 'Paused'))}</div>
        <div class="dc-fields">
          <div><div class="dc-field-name">${escapeHtml(t('Acción', 'Action'))}</div><div class="dc-field-val"><code class="dc-code">${escapeHtml(action)}</code></div></div>
          <div><div class="dc-field-name">${escapeHtml(t('Filtros', 'Filters'))}</div><div class="dc-field-val">${escapeHtml(activeFilters.length ? activeFilters.join(', ') : t('Ninguno', 'None'))}</div></div>
        </div>
      </div>
    `;
  }

  // ---------- GENERAL ----------
  function syncGeneralFromState() {
    const gen = state.snapshot.general || {};
    $('genPrefix').value = gen.prefix || '.';
    $('genLang').value = gen.lang === 'en' ? 'en' : 'es';
    const customHex = /^#[0-9a-f]{6}$/i.test(gen.botColor || '') ? gen.botColor.toLowerCase() : '';
    $('genBotColorHex').value = customHex;
    $('genBotColorPicker').value = customHex || '#ff383d';
    populateSelect($('genLogChannel'), state.snapshot.channels?.text, gen.logChannelId || '', t('Desactivado', 'Disabled'), '#');
    populateSelect($('genDramaChannel'), state.snapshot.channels?.text, gen.dramaChannelId || '', t('Desactivado', 'Disabled'), '#');
    $('genWarnThreshold').value = String(gen.warnThreshold ?? 0);
    $('genWarnMuteMs').value = String(gen.warnMuteMs || 600000);
    $('genAiContext').value = gen.aiContext || '';
    $('genAiCounter').textContent = `${$('genAiContext').value.length}/1000`;
    $('genVoiceAutoStatus').checked = Boolean(gen.voiceAutoStatus);
    renderGeneralPreview();
  }

  function renderGeneralPreview() {
    const gName = state.snapshot.guild?.name || 'Discord Server';
    const prefix = $('genPrefix').value.trim() || '.';
    const lang = $('genLang').value;
    const activeColor = getActiveBotColor();
    const isDefaultColor = !$('genBotColorHex')?.value?.trim() || activeColor === '#ff383d';
    const logId = $('genLogChannel').value;
    const dramaId = $('genDramaChannel').value;
    const warnTh = Number($('genWarnThreshold').value) || 0;
    const aiCtx = $('genAiContext').value.trim();

    const chName = (id) => {
      const ch = (state.snapshot.channels?.text || []).find((c) => c.id === id);
      return ch ? `#${ch.name}` : t('Desactivado', 'Disabled');
    };

    const cardEl = $('genPreviewCard');
    cardEl.style.borderLeftColor = activeColor;
    cardEl.innerHTML = `
      <div class="dc-v2-h3">${escapeHtml(t('Configuración del servidor', 'Server setup'))}</div>
      <div class="dc-v2-sub">${escapeHtml(gName)}</div>
      <div class="dc-v2-sep"></div>
      <div class="dc-fields">
        <div><div class="dc-field-name">${escapeHtml(t('Prefijo', 'Prefix'))}</div><div class="dc-field-val"><code class="dc-code">${escapeHtml(prefix)}</code></div></div>
        <div><div class="dc-field-name">${escapeHtml(t('Idioma', 'Language'))}</div><div class="dc-field-val">${lang === 'en' ? 'English (en)' : 'Español (es)'}</div></div>
        <div><div class="dc-field-name">${escapeHtml(t('Color del bot', 'Bot color'))}</div><div class="dc-field-val"><code class="dc-code">${escapeHtml(isDefaultColor ? t('Por defecto (#FF383D)', 'Default (#FF383D)') : activeColor.toUpperCase())}</code></div></div>
        <div><div class="dc-field-name">${escapeHtml(t('Logs', 'Logs'))}</div><div class="dc-field-val">${escapeHtml(chName(logId))}</div></div>
        <div><div class="dc-field-name">Drama Watcher</div><div class="dc-field-val">${escapeHtml(chName(dramaId))}</div></div>
        <div><div class="dc-field-name">${escapeHtml(t('Auto-mute warns', 'Warn auto-mute'))}</div><div class="dc-field-val">${warnTh > 0 ? `${warnTh} warns` : t('Desactivado', 'Disabled')}</div></div>
        <div><div class="dc-field-name">${escapeHtml(t('Contexto IA', 'AI Context'))}</div><div class="dc-field-val">${escapeHtml(aiCtx ? aiCtx.slice(0, 48) : t('Sin definir', 'Not set'))}</div></div>
      </div>
    `;
    renderReactionPreview();
  }

  function applySnapshot(snapshot) {
    state.snapshot = snapshot;
    const panels = snapshot.reactionPanels || [];
    const matchedPanel = panels.find((p) => p.panelId === state.selectedPanelId) || panels[0] || {
      panelId: 'roles',
      channelId: snapshot.channels?.text?.[0]?.id || '',
      messageId: null,
      title: 'Roles',
      description: '',
      mode: 'normal',
      durationMs: null,
      entries: []
    };
    state.currentPanel = structuredClone(matchedPanel);
    state.selectedPanelId = state.currentPanel.panelId;
    state.simRoles.clear();

    const tpls = snapshot.embedTemplates || [];
    const matchedTpl = tpls.find((e) => e.name === state.selectedTemplateName) || tpls[0] || {
      name: 'anuncio',
      title: '',
      description: '',
      color: '#ff383d',
      image: '',
      thumbnail: '',
      footer: '',
      authorName: ''
    };
    state.currentEmbed = structuredClone(matchedTpl);
    state.selectedTemplateName = state.currentEmbed.name;

    renderOverview();
    syncReactionFormFromState();
    syncWelcomesFromState();
    syncEmbedFormFromState();
    syncAutomodFromState();
    syncGeneralFromState();
  }

  async function loadSelectedGuildData() {
    const seq = ++guildLoadSeq;
    const selected = state.guilds.find((g) => g.id === state.selectedGuildId);
    updateTicketLinks();
    syncUrlParams();

    if (!selected) {
      setWriteButtonsDisabled(false);
      return;
    }
    if (!selected.botPresent) {
      $('inviteBanner').classList.add('visible');
      $('inviteGuildLink').href = `${DEFAULT_API_BASE}/api/invite?guild_id=${encodeURIComponent(selected.id)}`;
      setWriteButtonsDisabled(true);
      return;
    }

    $('inviteBanner').classList.remove('visible');
    setWriteButtonsDisabled(false);
    setStatus($('rrStatus'), t('Cargando datos del servidor...', 'Loading server data...'));

    const res = await apiFetch(`/api/dashboard/${encodeURIComponent(selected.id)}`);
    if (seq !== guildLoadSeq) return;
    if (res.ok && res.data) {
      setStatus($('rrStatus'), '');
      applySnapshot(res.data);
    } else {
      setStatus($('rrStatus'), res.data?.error || t('No se pudieron cargar los datos del servidor.', 'Failed to load server data.'), 'err');
    }
  }

  async function initSession() {
    renderAuthHeader();
    applySnapshot(structuredClone(DEMO_SNAPSHOT));
    setActiveTab(state.activeTab);

    const token = window.RedBotAuth ? window.RedBotAuth.getToken() : null;
    if (!token) return;

    const res = await apiFetch('/api/auth/me');
    if (!res.ok || !res.data?.authenticated) {
      state.authenticated = false;
      state.user = null;
      window.RedBotAuth?.clearToken();
      renderAuthHeader();
      window.RedBotAuth?.refreshHeader?.();
      return;
    }

    state.authenticated = true;
    state.user = res.data.user;
    state.guilds = Array.isArray(res.data.guilds) ? res.data.guilds : [];
    renderAuthHeader();
    renderGuildSelector();
    await loadSelectedGuildData();
  }

  function wireEvents() {
    document.querySelectorAll('.module-tab-btn[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
    });

    $('overviewGrid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-jump-tab]');
      if (btn) setActiveTab(btn.dataset.jumpTab);
    });

    $('guildSelect')?.addEventListener('change', (e) => {
      state.selectedGuildId = e.target.value;
      loadSelectedGuildData();
    });

    $('reloadGuildBtn')?.addEventListener('click', () => loadSelectedGuildData());

    // Variable tag chips insertion
    document.querySelectorAll('.var-chips').forEach((wrap) => {
      wrap.addEventListener('click', (e) => {
        const chip = e.target.closest('.var-chip');
        const target = $(wrap.dataset.target);
        if (!chip || !target) return;
        const val = chip.textContent || '';
        const start = target.selectionStart ?? target.value.length;
        const end = target.selectionEnd ?? target.value.length;
        target.value = target.value.slice(0, start) + val + target.value.slice(end);
        target.focus();
        target.dispatchEvent(new Event('input', { bubbles: true }));
      });
    });

    // Reaction roles events
    $('rrPanelList')?.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-rr-select]');
      if (!chip) return;
      const found = (state.snapshot.reactionPanels || []).find((p) => p.panelId === chip.dataset.rrSelect);
      if (found) {
        state.currentPanel = structuredClone(found);
        state.selectedPanelId = found.panelId;
        state.simRoles.clear();
        syncReactionFormFromState();
        syncUrlParams();
      }
    });

    $('rrNewBtn')?.addEventListener('click', () => {
      let idx = (state.snapshot.reactionPanels?.length || 0) + 1;
      let slug = `panel-${idx}`;
      while ((state.snapshot.reactionPanels || []).some((p) => p.panelId === slug)) {
        idx += 1;
        slug = `panel-${idx}`;
      }
      state.currentPanel = {
        panelId: slug,
        channelId: state.snapshot.channels?.text?.[0]?.id || '',
        messageId: null,
        title: `Roles ${idx}`,
        description: '',
        mode: 'normal',
        durationMs: null,
        entries: []
      };
      state.selectedPanelId = slug;
      state.simRoles.clear();
      syncReactionFormFromState();
      setStatus($('rrStatus'), t('Panel nuevo listo para editar.', 'New panel ready to edit.'));
    });

    $('rrPanelId')?.addEventListener('input', (e) => { state.currentPanel.panelId = e.target.value; });
    $('rrMode')?.addEventListener('change', (e) => {
      state.currentPanel.mode = e.target.value;
      $('rrDurationField').hidden = e.target.value !== 'temp';
      state.simRoles.clear();
      renderReactionPreview();
    });
    $('rrDuration')?.addEventListener('change', (e) => { state.currentPanel.durationMs = Number(e.target.value) || 3600000; });
    $('rrChannel')?.addEventListener('change', (e) => { state.currentPanel.channelId = e.target.value; });
    $('rrTitle')?.addEventListener('input', (e) => { state.currentPanel.title = e.target.value; renderReactionPreview(); });
    $('rrMessageId')?.addEventListener('input', (e) => { state.currentPanel.messageId = e.target.value.trim() || null; });
    $('rrDescription')?.addEventListener('input', (e) => { state.currentPanel.description = e.target.value; renderReactionPreview(); });

    $('rrAddRowBtn')?.addEventListener('click', () => {
      if ((state.currentPanel.entries?.length || 0) >= 25) return;
      const used = new Set((state.currentPanel.entries || []).map((x) => x.roleId));
      const candidate = (state.snapshot.roles || []).find((r) => !used.has(r.id) && r.manageable !== false) || state.snapshot.roles?.[0];
      state.currentPanel.entries.push({
        key: `r_${Date.now().toString(36)}_${state.currentPanel.entries.length}`,
        emoji: '',
        label: candidate ? candidate.name : 'Rol',
        roleId: candidate ? candidate.id : ''
      });
      renderReactionRoleRows();
      renderReactionPreview();
    });

    $('rrToggleBulkBtn')?.addEventListener('click', () => {
      $('rrBulkBox').classList.toggle('open');
    });

    $('rrApplyBulkBtn')?.addEventListener('click', () => importBulkTextIntoPanel());

    $('rrItems')?.addEventListener('input', (e) => {
      const idx = Number(e.target.dataset.idx);
      const field = e.target.dataset.rrField;
      if (!Number.isInteger(idx) || !field || !state.currentPanel.entries[idx]) return;
      state.currentPanel.entries[idx][field] = e.target.value;
      renderReactionPreview();
    });

    $('rrItems')?.addEventListener('change', (e) => {
      const pickIdx = e.target.dataset.rrEmojiPick;
      if (pickIdx !== undefined) {
        const idx = Number(pickIdx);
        if (state.currentPanel.entries[idx] && e.target.value) {
          state.currentPanel.entries[idx].emoji = e.target.value;
          renderReactionRoleRows();
          renderReactionPreview();
        }
        return;
      }
      const idx = Number(e.target.dataset.idx);
      const field = e.target.dataset.rrField;
      if (field === 'roleId' && state.currentPanel.entries[idx]) {
        const prevRoleId = state.currentPanel.entries[idx].roleId;
        const prevMeta = findRoleMeta(prevRoleId);
        state.currentPanel.entries[idx].roleId = e.target.value;
        const nextMeta = findRoleMeta(e.target.value);
        if (nextMeta && (!state.currentPanel.entries[idx].label || state.currentPanel.entries[idx].label === prevMeta?.name || state.currentPanel.entries[idx].label === 'Rol')) {
          state.currentPanel.entries[idx].label = nextMeta.name.slice(0, 80);
        }
        renderReactionRoleRows();
        renderReactionPreview();
      }
    });

    $('rrItems')?.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-rr-del]');
      if (delBtn) {
        state.currentPanel.entries.splice(Number(delBtn.dataset.rrDel), 1);
        renderReactionRoleRows();
        renderReactionPreview();
        return;
      }
      const moveBtn = e.target.closest('[data-rr-move]');
      if (moveBtn) {
        const idx = Number(moveBtn.dataset.idx);
        const dir = moveBtn.dataset.rrMove === 'up' ? -1 : 1;
        const next = idx + dir;
        const list = state.currentPanel.entries;
        if (next >= 0 && next < list.length) {
          [list[idx], list[next]] = [list[next], list[idx]];
          renderReactionRoleRows();
          renderReactionPreview();
        }
      }
    });

    $('rrPreviewCard')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sim-role]');
      if (!btn) return;
      const rid = btn.dataset.simRole;
      const mode = state.currentPanel.mode || 'normal';
      if (state.simRoles.has(rid)) {
        if (mode !== 'verify') state.simRoles.delete(rid);
      } else {
        if (mode === 'unique') state.simRoles.clear();
        state.simRoles.add(rid);
      }
      renderReactionPreview();
    });

    async function saveReactionPanel(publish) {
      if (!state.authenticated || !state.selectedGuildId) {
        setStatus($('rrStatus'), t('Modo Demo activo. Inicia sesión arriba para guardar y publicar en tu servidor real.', 'Demo Mode active. Sign in above to save & publish to your live server.'), 'ok');
        return;
      }
      const panelId = sanitizeSlug(state.currentPanel.panelId, 32);
      if (!panelId) {
        setStatus($('rrStatus'), t('Indica un ID corto válido (ej. juegos).', 'Enter a valid short panel ID (e.g. games).'), 'err');
        return;
      }
      const cleanEntries = (state.currentPanel.entries || []).filter((e) => e.roleId);
      if (publish && !cleanEntries.length) {
        setStatus($('rrStatus'), t('Añade al menos un rol antes de publicar.', 'Add at least one role before publishing.'), 'err');
        return;
      }

      setStatus($('rrStatus'), publish ? t('Guardando y publicando en Discord...', 'Saving & publishing to Discord...') : t('Guardando panel...', 'Saving panel...'));
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(state.selectedGuildId)}/reaction-roles`, {
        method: 'POST',
        body: JSON.stringify({
          panelId,
          mode: state.currentPanel.mode || 'normal',
          durationMs: state.currentPanel.mode === 'temp' ? (Number($('rrDuration').value) || 3600000) : null,
          channelId: $('rrChannel').value,
          messageId: $('rrMessageId').value.trim() || undefined,
          title: $('rrTitle').value.trim() || `Roles: ${panelId}`,
          description: $('rrDescription').value.trim(),
          entries: cleanEntries,
          publish
        })
      });

      if (res.ok && res.data?.panel) {
        state.currentPanel = structuredClone(res.data.panel);
        state.selectedPanelId = state.currentPanel.panelId;
        const idx = state.snapshot.reactionPanels.findIndex((p) => p.panelId === state.currentPanel.panelId);
        if (idx >= 0) state.snapshot.reactionPanels[idx] = structuredClone(state.currentPanel);
        else state.snapshot.reactionPanels.push(structuredClone(state.currentPanel));
        syncReactionFormFromState();
        renderOverview();
        setStatus(
          $('rrStatus'),
          publish
            ? t(`Panel "${panelId}" publicado en Discord.`, `Panel "${panelId}" published to Discord.`)
            : t(`Panel "${panelId}" guardado correctamente.`, `Panel "${panelId}" saved.`),
          'ok'
        );
      } else {
        setStatus($('rrStatus'), res.data?.error || t('No se pudo guardar el panel.', 'Failed to save panel.'), 'err');
      }
    }

    $('rrSavePublishBtn')?.addEventListener('click', () => saveReactionPanel(true));
    $('rrSaveOnlyBtn')?.addEventListener('click', () => saveReactionPanel(false));

    $('rrDeleteBtn')?.addEventListener('click', async () => {
      if (!state.authenticated || !state.selectedGuildId) {
        setStatus($('rrStatus'), t('Modo Demo activo: inicia sesión para borrar paneles reales.', 'Demo Mode: sign in to delete live panels.'), 'ok');
        return;
      }
      const panelId = sanitizeSlug(state.currentPanel.panelId, 32);
      if (!panelId) return;
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(state.selectedGuildId)}/reaction-roles/${encodeURIComponent(panelId)}/delete`, { method: 'POST' });
      if (res.ok) {
        state.snapshot.reactionPanels = state.snapshot.reactionPanels.filter((p) => p.panelId !== panelId);
        applySnapshot(state.snapshot);
        setStatus($('rrStatus'), t(`Panel "${panelId}" eliminado.`, `Panel "${panelId}" deleted.`), 'ok');
      } else {
        setStatus($('rrStatus'), res.data?.error || t('No se pudo eliminar el panel.', 'Could not delete panel.'), 'err');
      }
    });

    $('rrCopyPrefixBtn')?.addEventListener('click', async () => {
      const ok = await copyText(generateRrPrefixCommand());
      setStatus($('rrStatus'), ok ? t('Comando .rr copiado al portapapeles (listo para pegar en Discord).', '.rr command copied to clipboard (ready to paste in Discord).') : t('No se pudo copiar.', 'Could not copy.'), ok ? 'ok' : 'err');
    });

    // Welcomes events
    document.querySelectorAll('[data-wel-prev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.welPreviewKind = btn.dataset.welPrev;
        document.querySelectorAll('[data-wel-prev]').forEach((b) => b.classList.toggle('active', b === btn));
        renderWelcomesPreview();
      });
    });

    for (const id of ['welMessage', 'welTemplate', 'welDmMessage', 'byeMessage', 'byeTemplate', 'bdayMessage']) {
      $(id)?.addEventListener('input', renderWelcomesPreview);
      $(id)?.addEventListener('change', renderWelcomesPreview);
    }

    $('welSaveBtn')?.addEventListener('click', async () => {
      if (!state.authenticated || !state.selectedGuildId) {
        setStatus($('welStatus'), t('Modo Demo activo. Inicia sesión arriba para guardar en tu servidor.', 'Demo Mode active. Sign in above to save to your server.'), 'ok');
        return;
      }
      setStatus($('welStatus'), t('Guardando bienvenidas...', 'Saving welcome settings...'));
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(state.selectedGuildId)}/welcomes`, {
        method: 'PUT',
        body: JSON.stringify({
          welcome: {
            enabled: $('welEnabled').checked,
            channelId: $('welChannel').value || null,
            templateName: $('welTemplate').value || null,
            message: $('welMessage').value,
            dmEnabled: $('welDmEnabled').checked,
            dmMessage: $('welDmMessage').value
          },
          goodbye: {
            enabled: $('byeEnabled').checked,
            channelId: $('byeChannel').value || null,
            templateName: $('byeTemplate').value || null,
            message: $('byeMessage').value
          },
          birthday: {
            enabled: $('bdayEnabled').checked,
            channelId: $('bdayChannel').value || null,
            roleId: $('bdayRole').value || null,
            message: $('bdayMessage').value
          },
          joinRole: {
            roleId: $('jrRole').value || null,
            ignoreBots: $('jrIgnoreBots').value === 'true'
          }
        })
      });
      if (res.ok) {
        state.snapshot.welcomeConfig = res.data.welcomeConfig;
        state.snapshot.goodbyeConfig = res.data.goodbyeConfig;
        state.snapshot.birthdayConfig = res.data.birthdayConfig;
        state.snapshot.joinRole = res.data.joinRole;
        renderOverview();
        setStatus($('welStatus'), t('Configuración guardada correctamente.', 'Settings saved.'), 'ok');
      } else {
        setStatus($('welStatus'), res.data?.error || t('Error al guardar.', 'Failed to save.'), 'err');
      }
    });

    // Embeds events
    $('embList')?.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-emb-select]');
      if (!chip) return;
      const found = (state.snapshot.embedTemplates || []).find((x) => x.name === chip.dataset.embSelect);
      if (found) {
        state.currentEmbed = structuredClone(found);
        state.selectedTemplateName = found.name;
        syncEmbedFormFromState();
      }
    });

    $('embNewBtn')?.addEventListener('click', () => {
      const idx = (state.snapshot.embedTemplates?.length || 0) + 1;
      state.currentEmbed = {
        name: `plantilla-${idx}`,
        title: '',
        description: '',
        color: '#ff383d',
        image: '',
        thumbnail: '',
        footer: '',
        authorName: ''
      };
      state.selectedTemplateName = state.currentEmbed.name;
      syncEmbedFormFromState();
    });

    $('embColorPicker')?.addEventListener('input', (e) => { $('embColorHex').value = e.target.value; renderEmbedPreview(); });
    $('embColorHex')?.addEventListener('input', (e) => {
      if (/^#[0-9a-f]{6}$/i.test(e.target.value)) $('embColorPicker').value = e.target.value;
      renderEmbedPreview();
    });
    for (const id of ['embAuthor', 'embTitle', 'embDescription', 'embThumb', 'embImage', 'embFooter']) {
      $(id)?.addEventListener('input', renderEmbedPreview);
    }

    async function saveEmbedTemplate(andSend) {
      if (!state.authenticated || !state.selectedGuildId) {
        setStatus($('embStatus'), t('Modo Demo activo. Inicia sesión arriba para guardar plantillas reales.', 'Demo Mode active. Sign in above to save live templates.'), 'ok');
        return;
      }
      const name = sanitizeSlug($('embName').value, 64);
      if (!name) {
        setStatus($('embStatus'), t('Indica un nombre clave válido.', 'Enter a valid template key name.'), 'err');
        return;
      }
      setStatus($('embStatus'), t('Guardando plantilla...', 'Saving template...'));
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(state.selectedGuildId)}/embeds`, {
        method: 'POST',
        body: JSON.stringify({
          name,
          color: $('embColorHex').value,
          authorName: $('embAuthor').value,
          title: $('embTitle').value,
          description: $('embDescription').value,
          thumbnail: $('embThumb').value,
          image: $('embImage').value,
          footer: $('embFooter').value
        })
      });
      if (!res.ok || !res.data?.template) {
        setStatus($('embStatus'), res.data?.error || t('Error guardando plantilla.', 'Failed to save template.'), 'err');
        return;
      }
      const savedTpl = res.data.template;
      const idx = state.snapshot.embedTemplates.findIndex((x) => x.name === savedTpl.name);
      if (idx >= 0) state.snapshot.embedTemplates[idx] = savedTpl;
      else state.snapshot.embedTemplates.push(savedTpl);
      state.currentEmbed = structuredClone(savedTpl);
      state.selectedTemplateName = savedTpl.name;
      syncEmbedFormFromState();
      syncWelcomesFromState();
      renderOverview();

      if (andSend) {
        const channelId = $('embSendChannel').value;
        if (!channelId) {
          setStatus($('embStatus'), t('Plantilla guardada. Selecciona un canal para enviarla.', 'Template saved. Select a channel to send it.'), 'err');
          return;
        }
        const sendRes = await apiFetch(`/api/dashboard/${encodeURIComponent(state.selectedGuildId)}/embeds/${encodeURIComponent(savedTpl.name)}/send`, {
          method: 'POST',
          body: JSON.stringify({ channelId })
        });
        if (sendRes.ok) {
          setStatus($('embStatus'), t(`Plantilla "${savedTpl.name}" guardada y enviada al canal.`, `Template "${savedTpl.name}" saved and sent to channel.`), 'ok');
        } else {
          setStatus($('embStatus'), sendRes.data?.error || t('No se pudo enviar al canal.', 'Could not send to channel.'), 'err');
        }
      } else {
        setStatus($('embStatus'), t(`Plantilla "${savedTpl.name}" guardada.`, `Template "${savedTpl.name}" saved.`), 'ok');
      }
    }

    $('embSaveBtn')?.addEventListener('click', () => saveEmbedTemplate(false));
    $('embSendBtn')?.addEventListener('click', () => saveEmbedTemplate(true));

    $('embDeleteBtn')?.addEventListener('click', async () => {
      if (!state.authenticated || !state.selectedGuildId) return;
      const name = sanitizeSlug($('embName').value, 64);
      if (!name) return;
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(state.selectedGuildId)}/embeds/${encodeURIComponent(name)}/delete`, { method: 'POST' });
      if (res.ok) {
        state.snapshot.embedTemplates = state.snapshot.embedTemplates.filter((x) => x.name !== name);
        applySnapshot(state.snapshot);
        setStatus($('embStatus'), t(`Plantilla "${name}" eliminada.`, `Template "${name}" deleted.`), 'ok');
      } else {
        setStatus($('embStatus'), res.data?.error || t('No se pudo eliminar.', 'Could not delete.'), 'err');
      }
    });

    // AutoMod events
    for (const id of ['amEnabled', 'amSpam', 'amLinks', 'amInvites', 'amCaps', 'amMentions', 'amAction', 'amCustomMsg']) {
      $(id)?.addEventListener('input', renderAutomodPreview);
      $(id)?.addEventListener('change', renderAutomodPreview);
    }

    $('amSaveBtn')?.addEventListener('click', async () => {
      if (!state.authenticated || !state.selectedGuildId) {
        setStatus($('amStatus'), t('Modo Demo activo. Inicia sesión arriba para guardar en tu servidor.', 'Demo Mode active. Sign in above to save to your server.'), 'ok');
        return;
      }
      setStatus($('amStatus'), t('Guardando AutoMod...', 'Saving AutoMod...'));
      const blockedWords = ($('amWords').value || '').split(',').map((s) => s.trim()).filter(Boolean);
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(state.selectedGuildId)}/automod`, {
        method: 'PUT',
        body: JSON.stringify({
          enabled: $('amEnabled').checked,
          antiSpam: $('amSpam').checked,
          antiLinks: $('amLinks').checked,
          antiInvites: $('amInvites').checked,
          antiCaps: $('amCaps').checked,
          antiMentions: $('amMentions').checked,
          action: $('amAction').value,
          muteMs: Number($('amMuteMs').value) || 600000,
          blockedWords,
          customMessage: $('amCustomMsg').value,
          ignoredChannels: getSelectedValues($('amIgnoredChannels')),
          ignoredRoles: getSelectedValues($('amIgnoredRoles'))
        })
      });
      if (res.ok) {
        state.snapshot.automodConfig = res.data.automodConfig;
        renderOverview();
        setStatus($('amStatus'), t('AutoMod actualizado.', 'AutoMod updated.'), 'ok');
      } else {
        setStatus($('amStatus'), res.data?.error || t('Error al guardar AutoMod.', 'Failed to save AutoMod.'), 'err');
      }
    });

    // General events
    $('genBotColorPicker')?.addEventListener('input', (e) => {
      $('genBotColorHex').value = e.target.value;
      renderGeneralPreview();
    });
    $('genBotColorHex')?.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      if (/^#[0-9a-f]{6}$/i.test(val)) $('genBotColorPicker').value = val;
      renderGeneralPreview();
    });
    $('genBotColorReset')?.addEventListener('click', () => {
      $('genBotColorHex').value = '';
      $('genBotColorPicker').value = '#ff383d';
      renderGeneralPreview();
    });

    for (const id of ['genPrefix', 'genLang', 'genLogChannel', 'genDramaChannel', 'genWarnThreshold', 'genAiContext']) {
      $(id)?.addEventListener('input', () => {
        if (id === 'genAiContext') $('genAiCounter').textContent = `${$('genAiContext').value.length}/1000`;
        renderGeneralPreview();
      });
      $(id)?.addEventListener('change', renderGeneralPreview);
    }

    $('genSaveBtn')?.addEventListener('click', async () => {
      if (!state.authenticated || !state.selectedGuildId) {
        setStatus($('genStatus'), t('Modo Demo activo. Inicia sesión arriba para guardar ajustes reales.', 'Demo Mode active. Sign in above to save live settings.'), 'ok');
        return;
      }
      const rawColor = ($('genBotColorHex')?.value || '').trim();
      const botColorPayload = !rawColor || rawColor.toLowerCase() === '#ff383d' ? null : rawColor;
      setStatus($('genStatus'), t('Guardando ajustes...', 'Saving settings...'));
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(state.selectedGuildId)}/general`, {
        method: 'PUT',
        body: JSON.stringify({
          prefix: $('genPrefix').value.trim(),
          lang: $('genLang').value,
          botColor: botColorPayload,
          logChannelId: $('genLogChannel').value || null,
          dramaChannelId: $('genDramaChannel').value || null,
          warnThreshold: Number($('genWarnThreshold').value) || 0,
          warnMuteMs: Number($('genWarnMuteMs').value) || 600000,
          aiContext: $('genAiContext').value,
          voiceAutoStatus: $('genVoiceAutoStatus').checked
        })
      });
      if (res.ok) {
        state.snapshot.general = res.data.general;
        syncGeneralFromState();
        renderOverview();
        setStatus($('genStatus'), t('Ajustes del servidor guardados.', 'Server settings saved.'), 'ok');
      } else {
        setStatus($('genStatus'), res.data?.error || t('No se pudieron guardar los ajustes.', 'Failed to save settings.'), 'err');
      }
    });

    $('jumpPreviewBtn')?.addEventListener('click', () => {
      const aside = $(`previewAside-${state.activeTab}`);
      if (!aside) return;
      if (state.previewInView) {
        window.scrollTo({ top: state.savedScrollY, behavior: 'smooth' });
        state.previewInView = false;
      } else {
        state.savedScrollY = window.scrollY;
        aside.scrollIntoView({ behavior: 'smooth', block: 'start' });
        state.previewInView = true;
      }
      $('jumpPreviewBtn').textContent = state.previewInView ? t('↑ Volver al editor', '↑ Back to editor') : t('Ver vista previa', 'View preview');
    });

    document.addEventListener('redbot:langchange', () => {
      renderAuthHeader();
      if (state.guilds.length) renderGuildSelector();
      renderOverview();
      syncReactionFormFromState();
      syncWelcomesFromState();
      syncEmbedFormFromState();
      syncAutomodFromState();
      syncGeneralFromState();
    });

    document.addEventListener('redbot:authchange', (e) => {
      if (e.detail && e.detail.authenticated === false && state.authenticated) {
        state.authenticated = false;
        state.user = null;
        state.guilds = [];
        state.selectedGuildId = null;
        renderAuthHeader();
        applySnapshot(structuredClone(DEMO_SNAPSHOT));
      }
    });
  }

  wireEvents();
  initSession();
})();
