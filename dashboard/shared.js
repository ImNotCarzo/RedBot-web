// RedBot Shared Studio Runtime & Helpers
(function () {
  const { escapeHtml, copyText } = window.RedBotUtils || {
    escapeHtml: (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    copyText: async (text) => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
  };

  const DEFAULT_API_BASE = window.location.origin;
  const GUILD_STORAGE_KEY = 'redbot_selected_guild';
  const PRESET_EMOJIS = ['🎯', '⚽', '⚡', '📋', '🎮', '🔴', '🟢', '🔵', '⭐', '💎', '🛡️', '🎵'];
  const EMBED_SWATCHES = ['#ff383d', '#23a55a', '#5865f2', '#eb459e', '#9b59b6', '#f0b132', '#e67e22', '#2b2d31', '#ffffff'];

  const BG_PRESETS = {
    obsidian: { a: '#161820', b: '#232734', glow: 'rgba(88, 101, 242, 0.28)' },
    crimson:  { a: '#1c1114', b: '#3b151a', glow: 'rgba(255, 56, 61, 0.34)' },
    indigo:   { a: '#13162b', b: '#272f66', glow: 'rgba(88, 101, 242, 0.42)' },
    emerald:  { a: '#0f1c17', b: '#16382b', glow: 'rgba(35, 165, 90, 0.32)' },
    sunset:   { a: '#24151c', b: '#4a232b', glow: 'rgba(240, 177, 50, 0.28)' },
    slate:    { a: '#181b20', b: '#2b303a', glow: 'rgba(148, 163, 184, 0.22)' }
  };

  const DEMO_SNAPSHOT = {
    guild: { id: '000000000000000000', name: 'RedBot Demo Server', icon: null },
    channels: {
      categories: [{ id: 'cat-1', name: 'Comunidad' }],
      text: [
        { id: 'ch-general', name: 'general' },
        { id: 'ch-welcome', name: 'bienvenidas' },
        { id: 'ch-roles', name: 'auto-roles' },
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
      message: '{user.mention} ¡bienvenid@ a **{server.name}**!',
      templateName: null,
      dmEnabled: false,
      dmMessage: '¡Hola {user.name}! Pásate por #auto-roles para elegir tus juegos.',
      embed: {
        enabled: true,
        color: '#ff383d',
        authorName: '{server.name}',
        title: 'Nuevo miembro en la comunidad',
        description: 'Ya somos **{memberCount}** miembros. Lee las normas y elige tus roles en #auto-roles.',
        thumbnail: '{user.avatar}',
        image: '',
        footer: 'Invitado por {inviter}',
        timestamp: true,
        fields: [
          { name: 'Usuario', value: '{user.tag}', inline: true },
          { name: 'Miembros', value: '#{memberCount}', inline: true }
        ]
      },
      card: {
        enabled: true,
        layout: 'classic',
        avatarShape: 'circle',
        font: 'Plus Jakarta Sans',
        bgImage: '',
        bgPreset: 'crimson',
        bgColor: '#1b1e25',
        overlayColor: '#000000',
        overlayOpacity: 25,
        title: 'WELCOME',
        subtitle: 'Contigo somos #{memberCount}',
        titleColor: '#ffffff',
        usernameColor: '#f3f4f6',
        subtitleColor: '#b5bac1',
        ringColor: '#ffffff',
        position: 'auto'
      }
    },
    goodbyeConfig: {
      enabled: true,
      channelId: 'ch-welcome',
      message: '**{user.tag}** ha salido de **{server}**.',
      templateName: null,
      embed: {
        enabled: false,
        color: '#2b2d31',
        authorName: '',
        title: '',
        description: '',
        thumbnail: '',
        image: '',
        footer: '',
        timestamp: false,
        fields: []
      },
      card: {
        enabled: false,
        layout: 'classic',
        avatarShape: 'circle',
        font: 'Plus Jakarta Sans',
        bgImage: '',
        bgPreset: 'obsidian',
        bgColor: '#1b1e25',
        overlayColor: '#000000',
        overlayOpacity: 25,
        title: 'GOODBYE',
        subtitle: 'Te esperamos de vuelta',
        titleColor: '#ffffff',
        usernameColor: '#f3f4f6',
        subtitleColor: '#b5bac1',
        ringColor: '#ffffff',
        position: 'auto'
      }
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
      customMessage: '{user}, evita enlaces externos o spam en este canal.',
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

  function isEn() {
    return Boolean(window.RedBotI18n && window.RedBotI18n.getLang() === 'en');
  }

  function t(esText, enText) {
    return isEn() ? enText : esText;
  }

  function $(id) {
    return document.getElementById(id);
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

  function setStatus(node, msg, kind = '') {
    if (!node) return;
    node.textContent = msg || '';
    node.className = 'status-msg' + (kind ? ` ${kind}` : '');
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

  function renderVarValues(raw, snapshot, user) {
    const gName = snapshot?.guild?.name || 'RedBot Server';
    const userDisplay = user ? (user.globalName || user.username) : 'carzo.';
    const userHandle = user?.username || 'carzo.';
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

  function getActiveBotColor(snapshot) {
    const saved = snapshot?.general?.botColor;
    return /^#[0-9a-f]{6}$/i.test(saved || '') ? saved.toLowerCase() : '#ff383d';
  }

  function applyAccentCssVar(snapshot) {
    document.documentElement.style.setProperty('--dash-accent', getActiveBotColor(snapshot));
  }

  function renderEmbedMockHtml(tpl, { snapshot, user } = {}) {
    if (!tpl) return '';
    const color = /^#[0-9a-f]{6}$/i.test(tpl.color || '') ? tpl.color : getActiveBotColor(snapshot);
    const userAvatar = 'https://cdn.discordapp.com/embed/avatars/0.png';
    const resolveImg = (u) => {
      const clean = String(u || '').trim();
      if (!clean) return '';
      if (clean === '{user.avatar}') return userAvatar;
      if (/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(clean)) return clean;
      return /^https?:\/\//i.test(clean) ? clean : '';
    };
    const thumb = resolveImg(tpl.thumbnail);
    const img = resolveImg(tpl.image);
    const varsArgs = [snapshot, user];
    const fields = Array.isArray(tpl.fields)
      ? tpl.fields.filter((f) => f && (f.name || f.value))
      : [];

    const fieldsHtml = fields.length
      ? `<div class="dc-embed-fields">${fields.map((f) => `
          <div class="dc-embed-field${f.inline ? '' : ' is-block'}">
            <div class="dc-embed-field-name">${formatDiscordInline(renderVarValues(f.name || '', ...varsArgs))}</div>
            <div class="dc-embed-field-val">${formatDiscordInline(renderVarValues(f.value || '', ...varsArgs))}</div>
          </div>
        `).join('')}</div>`
      : '';

    const footerText = tpl.footer ? formatDiscordInline(renderVarValues(tpl.footer, ...varsArgs)) : '';
    const footerLine = [footerText, tpl.timestamp ? t('Hoy a las 12:00', 'Today at 12:00') : ''].filter(Boolean).join(' • ');

    return `
      <div class="dc-embed" style="border-left-color:${escapeHtml(color)};">
        <div class="dc-embed-body-wrap">
          <div class="dc-embed-main">
            ${tpl.authorName ? `<div class="dc-embed-author">${formatDiscordInline(renderVarValues(tpl.authorName, ...varsArgs))}</div>` : ''}
            ${tpl.title ? `<div class="dc-embed-title">${formatDiscordInline(renderVarValues(tpl.title, ...varsArgs))}</div>` : ''}
            ${tpl.description ? `<div class="dc-embed-desc">${formatDiscordInline(renderVarValues(tpl.description, ...varsArgs))}</div>` : ''}
            ${fieldsHtml}
          </div>
          ${thumb ? `<img src="${escapeHtml(thumb)}" alt="" class="dc-embed-thumb">` : ''}
        </div>
        ${img ? `<img src="${escapeHtml(img)}" alt="" class="dc-embed-img">` : ''}
        ${footerLine ? `<div class="dc-embed-footer">${footerLine}</div>` : ''}
      </div>
    `;
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || '#000000').replace('#', '');
    if (!/^[0-9a-f]{6}$/i.test(clean)) return `rgba(0,0,0,${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function fitFontSize(ctx, text, maxWidth, weight, maxSize, minSize, fontFamily) {
    let size = maxSize;
    const label = String(text || '');
    while (size > minSize) {
      ctx.font = `${weight} ${size}px "${fontFamily}", sans-serif`;
      if (ctx.measureText(label).width <= maxWidth) return size;
      size -= 2;
    }
    ctx.font = `${weight} ${minSize}px "${fontFamily}", sans-serif`;
    return minSize;
  }

  function drawCardText(ctx, text, x, y, maxWidth, weight, maxSize, minSize, fontFamily, color) {
    fitFontSize(ctx, text, maxWidth, weight, maxSize, minSize, fontFamily);
    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    ctx.fillText(text, x, y, maxWidth);
    ctx.restore();
  }

  function renderWelcomeCardCanvas(canvas, cardCfg, { snapshot, user, avatarImg, bgImg } = {}) {
    if (!canvas) return;
    const W = 900;
    const H = 400;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Background
    const preset = BG_PRESETS[cardCfg.bgPreset] || BG_PRESETS.obsidian;
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const scale = Math.max(W / bgImg.naturalWidth, H / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * scale;
      const dh = bgImg.naturalHeight * scale;
      ctx.drawImage(bgImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } else if (/^#[0-9a-f]{6}$/i.test(cardCfg.bgColor || '') && cardCfg.bgColor.toLowerCase() !== '#1b1e25') {
      ctx.fillStyle = cardCfg.bgColor;
      ctx.fillRect(0, 0, W, H);
    } else {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, preset.a);
      grad.addColorStop(1, preset.b);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      const rad = ctx.createRadialGradient(W * 0.5, H * 0.42, 20, W * 0.5, H * 0.42, W * 0.55);
      rad.addColorStop(0, preset.glow);
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, W, H);
    }

    // 2. Overlay
    const op = Math.max(0, Math.min(90, Number(cardCfg.overlayOpacity) || 0)) / 100;
    if (op > 0) {
      ctx.fillStyle = hexToRgba(cardCfg.overlayColor || '#000000', op);
      ctx.fillRect(0, 0, W, H);
    }

    const layout = cardCfg.layout || 'classic';
    const fontFamily = cardCfg.font || 'Plus Jakarta Sans';
    const usernameText = (user?.globalName || user?.username || 'carzo.').toUpperCase();
    const titleText = renderVarValues(cardCfg.title || 'WELCOME', snapshot, user);
    const subText = renderVarValues(cardCfg.subtitle || '', snapshot, user);

    const drawAvatar = (cx, cy, size) => {
      const r = size / 2;
      const isSq = cardCfg.avatarShape === 'square';
      const corner = isSq ? 22 : r;

      ctx.save();
      ctx.beginPath();
      if (isSq && ctx.roundRect) ctx.roundRect(cx - r, cy - r, size, size, corner);
      else if (isSq) ctx.rect(cx - r, cy - r, size, size);
      else ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      if (avatarImg && avatarImg.complete && avatarImg.naturalWidth > 0) {
        ctx.drawImage(avatarImg, cx - r, cy - r, size, size);
      } else {
        ctx.fillStyle = '#5865f2';
        ctx.fillRect(cx - r, cy - r, size, size);
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${Math.round(size * 0.42)}px "${fontFamily}", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(usernameText.slice(0, 2), cx, cy + 2);
      }
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      if (isSq && ctx.roundRect) ctx.roundRect(cx - r, cy - r, size, size, corner);
      else if (isSq) ctx.rect(cx - r, cy - r, size, size);
      else ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.lineWidth = 6;
      ctx.strokeStyle = cardCfg.ringColor || '#ffffff';
      ctx.stroke();
      ctx.restore();
    };

    ctx.textBaseline = 'middle';

    if (layout === 'classic') {
      drawAvatar(W / 2, 134, 152);
      ctx.textAlign = 'center';
      drawCardText(ctx, titleText.slice(0, 34), W / 2, 266, 780, 800, 54, 28, fontFamily, cardCfg.titleColor || '#ffffff');
      drawCardText(ctx, usernameText.slice(0, 36), W / 2, 316, 760, 700, 28, 18, fontFamily, cardCfg.usernameColor || '#f3f4f6');
      if (subText) {
        drawCardText(ctx, subText.slice(0, 72), W / 2, 354, 780, 500, 20, 14, fontFamily, cardCfg.subtitleColor || '#b5bac1');
      }
    } else if (layout === 'text') {
      ctx.textAlign = 'center';
      const yTitle = subText ? 148 : 172;
      const yUser = subText ? 212 : 236;
      drawCardText(ctx, titleText.slice(0, 32), W / 2, yTitle, 780, 800, 62, 30, fontFamily, cardCfg.titleColor || '#ffffff');
      drawCardText(ctx, usernameText.slice(0, 36), W / 2, yUser, 760, 700, 32, 20, fontFamily, cardCfg.usernameColor || '#f3f4f6');
      if (subText) {
        drawCardText(ctx, subText.slice(0, 72), W / 2, 266, 780, 500, 22, 15, fontFamily, cardCfg.subtitleColor || '#b5bac1');
      }
    } else if (layout === 'left') {
      drawAvatar(168, H / 2, 168);
      ctx.textAlign = 'left';
      drawCardText(ctx, titleText.slice(0, 28), 290, 154, 550, 800, 50, 26, fontFamily, cardCfg.titleColor || '#ffffff');
      drawCardText(ctx, usernameText.slice(0, 32), 290, 210, 550, 700, 30, 18, fontFamily, cardCfg.usernameColor || '#f3f4f6');
      if (subText) {
        drawCardText(ctx, subText.slice(0, 64), 290, 256, 550, 500, 20, 14, fontFamily, cardCfg.subtitleColor || '#b5bac1');
      }
    } else if (layout === 'right') {
      drawAvatar(W - 168, H / 2, 168);
      ctx.textAlign = 'right';
      drawCardText(ctx, titleText.slice(0, 28), W - 290, 154, 550, 800, 50, 26, fontFamily, cardCfg.titleColor || '#ffffff');
      drawCardText(ctx, usernameText.slice(0, 32), W - 290, 210, 550, 700, 30, 18, fontFamily, cardCfg.usernameColor || '#f3f4f6');
      if (subText) {
        drawCardText(ctx, subText.slice(0, 64), W - 290, 256, 550, 500, 20, 14, fontFamily, cardCfg.subtitleColor || '#b5bac1');
      }
    }

    ctx.restore();
  }

  function createSaveDock({ onSave, onDiscard } = {}) {
    const dock = $('saveDock');
    const saveBtn = $('dockSaveBtn');
    const discardBtn = $('dockDiscardBtn');
    let dirty = false;

    const api = {
      setDirty(next) {
        dirty = Boolean(next);
        if (dock) dock.classList.toggle('visible', dirty);
      },
      isDirty() {
        return dirty;
      }
    };

    if (saveBtn) {
      saveBtn.addEventListener('click', async () => {
        if (typeof onSave === 'function') await onSave(api);
      });
    }
    if (discardBtn) {
      discardBtn.addEventListener('click', () => {
        if (typeof onDiscard === 'function') onDiscard(api);
        api.setDirty(false);
      });
    }
    return api;
  }

  function initStudio({ onSnapshot, onLangChange, onGuildChange } = {}) {
    const urlParams = new URLSearchParams(window.location.search);
    const savedGuild = (() => {
      try { return sessionStorage.getItem(GUILD_STORAGE_KEY); } catch { return null; }
    })();

    const ctx = {
      authenticated: false,
      user: null,
      guilds: [],
      selectedGuildId: urlParams.get('guild') || savedGuild || null,
      snapshot: structuredClone(DEMO_SNAPSHOT),
      loadSeq: 0,
      reloadCurrentGuild
    };

    function syncLinksWithGuild() {
      const q = ctx.selectedGuildId ? `?guild=${encodeURIComponent(ctx.selectedGuildId)}` : '';
      try {
        if (ctx.selectedGuildId) sessionStorage.setItem(GUILD_STORAGE_KEY, ctx.selectedGuildId);
        const curParams = new URLSearchParams(window.location.search);
        if (ctx.selectedGuildId) curParams.set('guild', ctx.selectedGuildId);
        const qs = curParams.toString();
        window.history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
      } catch {}

      document.querySelectorAll('[data-keep-guild]').forEach((a) => {
        const base = a.dataset.baseHref || a.getAttribute('href').split('?')[0];
        a.dataset.baseHref = base;
        a.setAttribute('href', `${base}${q}`);
      });
    }

    function resolveUserAvatarUrl(user) {
      if (window.RedBotAuth && typeof window.RedBotAuth.getAvatarUrl === 'function') {
        return window.RedBotAuth.getAvatarUrl(user);
      }
      if (user && user.avatar && user.id) {
        const ext = String(user.avatar).startsWith('a_') ? 'gif' : 'png';
        return `https://cdn.discordapp.com/avatars/${encodeURIComponent(user.id)}/${encodeURIComponent(user.avatar)}.${ext}?size=128`;
      }
      if (user && user.id) {
        try {
          const idx = Number((BigInt(user.id) >> 22n) % 6n);
          return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
        } catch {}
      }
      return '/android-chrome-192x192.png';
    }

    function renderAuthBar() {
      const loginBtn = $('loginBtn');
      const demoNote = $('demoModeNote');
      const guildControls = $('guildControls');
      const inviteBanner = $('inviteBanner');

      if (loginBtn) {
        loginBtn.href = window.RedBotAuth?.buildLoginHref
          ? window.RedBotAuth.buildLoginHref(`${window.location.pathname}${window.location.search}`)
          : `${DEFAULT_API_BASE}/api/auth/login`;
      }
      if (demoNote) demoNote.hidden = Boolean(ctx.authenticated);

      if (ctx.authenticated && ctx.user) {
        const display = ctx.user.globalName || ctx.user.username || 'Discord';
        if ($('userName')) $('userName').textContent = display;
        if ($('userSub')) $('userSub').textContent = `@${ctx.user.username || ctx.user.id}`;
        if ($('userAvatar')) {
          $('userAvatar').src = resolveUserAvatarUrl(ctx.user);
        }
        if (loginBtn) loginBtn.hidden = true;
        if (guildControls) guildControls.hidden = false;
      } else {
        if ($('userName')) $('userName').textContent = t('Conecta tu cuenta de Discord', 'Connect your Discord account');
        if ($('userSub')) $('userSub').textContent = t('Inicia sesión para cargar tus servidores o prueba los editores en modo demo.', 'Sign in to load your servers or try the builders in demo mode.');
        if ($('userAvatar')) $('userAvatar').src = '/android-chrome-192x192.png';
        if (loginBtn) loginBtn.hidden = false;
        if (guildControls) guildControls.hidden = true;
        if (inviteBanner) inviteBanner.classList.remove('visible');
      }
    }

    function renderGuildDropdown() {
      const sel = $('guildSelect');
      if (!sel) return;
      sel.innerHTML = '';
      if (!ctx.guilds.length) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = t('Sin servidores con ManageGuild', 'No ManageGuild servers');
        sel.appendChild(opt);
        ctx.selectedGuildId = null;
        return;
      }
      for (const g of ctx.guilds) {
        const opt = document.createElement('option');
        opt.value = g.id;
        opt.textContent = g.botPresent ? g.name : `${g.name}${t(' (invitar)', ' (invite)')}`;
        sel.appendChild(opt);
      }
      const matched = ctx.guilds.find((g) => g.id === ctx.selectedGuildId) || ctx.guilds[0];
      ctx.selectedGuildId = matched.id;
      sel.value = matched.id;
      syncLinksWithGuild();
    }

    async function loadGuildSnapshot(guildId) {
      if (!guildId) return;
      const guild = ctx.guilds.find((g) => g.id === guildId);
      const inviteBanner = $('inviteBanner');
      if (guild && !guild.botPresent) {
        if (inviteBanner) inviteBanner.classList.add('visible');
        if ($('inviteGuildLink')) $('inviteGuildLink').href = `https://redbot.me/invite?guild_id=${encodeURIComponent(guildId)}`;
        return;
      }
      if (inviteBanner) inviteBanner.classList.remove('visible');

      const seq = ++ctx.loadSeq;
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(guildId)}`);
      if (seq !== ctx.loadSeq) return;
      if (res.ok && res.data) {
        ctx.snapshot = res.data;
        applyAccentCssVar(ctx.snapshot);
        if (typeof onSnapshot === 'function') onSnapshot(ctx.snapshot, ctx);
      }
    }

    async function reloadCurrentGuild() {
      if (ctx.authenticated && ctx.selectedGuildId) {
        await loadGuildSnapshot(ctx.selectedGuildId);
      }
    }

    async function boot() {
      renderAuthBar();
      applyAccentCssVar(ctx.snapshot);
      syncLinksWithGuild();
      if (typeof onSnapshot === 'function') onSnapshot(ctx.snapshot, ctx);

      const res = await apiFetch('/api/auth/me');
      if (res.ok && res.data?.authenticated) {
        ctx.authenticated = true;
        ctx.user = res.data.user;
        ctx.guilds = res.data.guilds || [];
        renderAuthBar();
        renderGuildDropdown();
        if (ctx.selectedGuildId) {
          await loadGuildSnapshot(ctx.selectedGuildId);
        }
      }
    }

    $('guildSelect')?.addEventListener('change', async (e) => {
      ctx.selectedGuildId = e.target.value || null;
      syncLinksWithGuild();
      if (typeof onGuildChange === 'function') onGuildChange(ctx.selectedGuildId, ctx);
      await loadGuildSnapshot(ctx.selectedGuildId);
    });

    $('reloadGuildBtn')?.addEventListener('click', reloadCurrentGuild);

    document.addEventListener('redbot:langchange', () => {
      renderAuthBar();
      if (ctx.guilds.length) renderGuildDropdown();
      if (typeof onLangChange === 'function') onLangChange(ctx);
    });

    document.addEventListener('redbot:authchange', (e) => {
      if (e.detail && e.detail.authenticated === false && ctx.authenticated) {
        ctx.authenticated = false;
        ctx.user = null;
        ctx.guilds = [];
        ctx.selectedGuildId = null;
        ctx.snapshot = structuredClone(DEMO_SNAPSHOT);
        renderAuthBar();
        applyAccentCssVar(ctx.snapshot);
        if (typeof onSnapshot === 'function') onSnapshot(ctx.snapshot, ctx);
      }
    });

    boot();
    return ctx;
  }

  window.RedBotDash = {
    PRESET_EMOJIS,
    EMBED_SWATCHES,
    BG_PRESETS,
    DEMO_SNAPSHOT,
    $,
    t,
    isEn,
    escapeHtml,
    copyText,
    sanitizeSlug,
    setStatus,
    apiFetch,
    populateSelect,
    populateMultiSelect,
    getSelectedValues,
    formatEmojiHtml,
    formatDiscordInline,
    renderVarValues,
    getActiveBotColor,
    applyAccentCssVar,
    renderEmbedMockHtml,
    renderWelcomeCardCanvas,
    createSaveDock,
    initStudio
  };
})();
