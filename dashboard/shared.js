// RedBot Shared Studio Runtime & Helpers
(function () {
  const { escapeHtml, copyText } = window.RedBotUtils || {
    escapeHtml: (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    copyText: async (text) => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
  };

  const DEFAULT_API_BASE = window.location.origin;
  const GUILD_STORAGE_KEY = 'redbot_selected_guild';
  const GUILDS_CACHE_KEY = 'redbot_guilds_cache';
  const SNAP_CACHE_PREFIX = 'redbot_snap_cache_';
  const GUILDS_CACHE_TTL_MS = 5 * 60_000;
  const SNAP_CACHE_TTL_MS = 60_000;
  const PRESET_EMOJIS = ['🎯', '⚽', '⚡', '📋', '🎮', '🔴', '🟢', '🔵', '⭐', '💎', '🛡️', '🎵'];
  const EMBED_SWATCHES = ['#ff383d', '#23a55a', '#5865f2', '#eb459e', '#9b59b6', '#f0b132', '#e67e22', '#2b2d31', '#ffffff'];

  const BG_PRESETS = {
    obsidian: { label: 'Obsidian Studio', a: '#161820', b: '#232734', glow: 'rgba(88, 101, 242, 0.28)' },
    crimson:  { label: 'Crimson RedBot', a: '#1c1114', b: '#3b151a', glow: 'rgba(255, 56, 61, 0.34)' },
    indigo:   { label: 'Discord Indigo', a: '#13162b', b: '#272f66', glow: 'rgba(88, 101, 242, 0.42)' },
    emerald:  { label: 'Emerald Forest', a: '#0f1c17', b: '#16382b', glow: 'rgba(35, 165, 90, 0.32)' },
    sunset:   { label: 'Warm Sunset', a: '#24151c', b: '#4a232b', glow: 'rgba(240, 177, 50, 0.28)' },
    slate:    { label: 'Architectural Slate', a: '#181b20', b: '#2b303a', glow: 'rgba(148, 163, 184, 0.22)' }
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
    ticketConfig: {
      enabled: true,
      categoryId: 'cat-1',
      logChannelId: 'ch-logs',
      supportRoleId: 'role-member',
      welcomeMessage: 'Describe tu consulta con el mayor detalle posible y un miembro del equipo te atenderá pronto.',
      panelPlaceholder: 'Abrir Tickets',
      formEnabled: false,
      formQuestions: [],
      categories: [
        { id: 'soporte-general', emoji: '🛠️', label: 'Soporte General', description: 'Dudas del servidor y ayuda técnica', bodyText: 'Resuelve dudas sobre comandos, errores o funcionamiento del servidor.', categoryId: '', supportRoleId: '' },
        { id: 'reportes', emoji: '⛔', label: 'Reportes', description: 'Reporta usuarios o bugs con pruebas', bodyText: 'Reporta a un usuario o incidente adjuntando capturas o clips como prueba.', categoryId: '', supportRoleId: '' },
        { id: 'tienda-vip', emoji: '💎', label: 'Compras y VIP', description: 'Consultas de rangos, pagos o beneficios', bodyText: 'Atención directa para dudas sobre rangos VIP, compras o entregas.', categoryId: '', supportRoleId: '' }
      ],
      categoriesCount: 3
    },
    ticketStats: { open: 3, closed: 42 },
    customBot: {
      nickname: 'RedBot Studio',
      bio: 'Asistente oficial de Comunidad RedBot · /help para comandos.',
      avatarUrl: null,
      displayAvatarUrl: '/android-chrome-192x192.png',
      hasCustomAvatar: false,
      bannerUrl: null,
      displayBannerUrl: null,
      hasCustomBanner: false,
      botColor: '#ff383d',
      canChangeNickname: true
    },
    customCommands: [
      {
        trigger: 'reglas',
        matchType: 'exact',
        response: '{user.mention} lee las normas en #reglas antes de participar.\n{react:✅}',
        templateName: null,
        grantRoleAllowed: false
      },
      {
        trigger: 'suerte',
        matchType: 'exact',
        response: '🎲 {user.name}, tu número de la suerte hoy es **{rand:1..100}** · {choose:Épico|Legendario|Raro}',
        templateName: null,
        grantRoleAllowed: false
      }
    ],
    socialFeeds: [
      {
        id: 'demo-feed-1',
        platform: 'youtube',
        account: '@RedBotOfficial',
        channelId: 'ch-anuncios',
        mentionRoleId: null,
        customMessage: '📺 Nuevo video de **{author}**: {title}\n{url}',
        isLive: false,
        lastItemId: 'dQw4w9WgXcQ'
      },
      {
        id: 'demo-feed-2',
        platform: 'twitch',
        account: 'carzo_dev',
        channelId: 'ch-anuncios',
        mentionRoleId: null,
        customMessage: '🔴 ¡**{author}** está en directo! {url}',
        isLive: true,
        lastItemId: 'live-1'
      }
    ],
    autoTimers: [
      {
        timerId: 'TIP101',
        channelId: 'ch-general',
        intervalMs: 3600000,
        nextRunAt: new Date(Date.now() + 3600000).toISOString(),
        message: 'Recuerda elegir tus roles en #auto-roles y usar `/help` para ver comandos.',
        templateName: null,
        enabled: true
      }
    ],
    stickyMessages: [
      {
        channelId: 'ch-general',
        content: '📌 **Norma rápida:** Mantén la conversación en el tema correcto y evita spam.',
        templateName: null,
        lastMessageId: null,
        enabled: true
      }
    ],
    reactionPanels: [
      {
        panelId: 'juegos',
        channelId: 'ch-roles',
        messageId: null,
        title: 'Roles de Juegos',
        description: 'Elige tus juegos favoritos para recibir menciones cuando armemos partida.',
        color: '#ff383d',
        displayType: 'buttons',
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
    limits: {
      maxPanels: 40,
      maxRoles: 1000,
      maxTemplates: 500,
      maxCustomCommands: 500,
      maxTimers: 100,
      socialLimits: { youtube: 20, twitch: 5, tiktok: 10, reddit: 15, kick: 10 }
    }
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

  let confirmModalEl = null;
  let confirmResolve = null;
  let lastConfirmTrigger = null;

  function closeConfirmModal(result) {
    if (confirmModalEl && !confirmModalEl.hidden) {
      confirmModalEl.hidden = true;
    }
    const resolver = confirmResolve;
    confirmResolve = null;
    if (lastConfirmTrigger && document.contains(lastConfirmTrigger) && typeof lastConfirmTrigger.focus === 'function') {
      lastConfirmTrigger.focus();
    }
    lastConfirmTrigger = null;
    if (resolver) resolver(Boolean(result));
  }

  function ensureConfirmModal() {
    if (confirmModalEl) return confirmModalEl;
    const backdrop = document.createElement('div');
    backdrop.id = 'redbot-dash-confirm-modal';
    backdrop.className = 'rb-modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'rb-dash-confirm-title');
    backdrop.hidden = true;
    backdrop.innerHTML =
      '<div class="rb-modal-box">' +
        '<h2 id="rb-dash-confirm-title" class="rb-modal-title"></h2>' +
        '<p class="rb-modal-desc"></p>' +
        '<div class="rb-modal-actions">' +
          '<button type="button" class="btn btn-secondary rb-modal-btn" data-rb-cancel></button>' +
          '<button type="button" class="btn btn-primary rb-modal-btn" data-rb-ok></button>' +
        '</div>' +
      '</div>';

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeConfirmModal(false);
    });
    backdrop.addEventListener('keydown', (e) => {
      if (backdrop.hidden || e.key !== 'Tab') return;
      const focusables = Array.from(backdrop.querySelectorAll('button:not([disabled])'));
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
    backdrop.querySelector('[data-rb-cancel]').addEventListener('click', () => closeConfirmModal(false));
    backdrop.querySelector('[data-rb-ok]').addEventListener('click', () => closeConfirmModal(true));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && confirmModalEl && !confirmModalEl.hidden) {
        e.preventDefault();
        e.stopPropagation();
        closeConfirmModal(false);
      }
    }, true);

    document.body.appendChild(backdrop);
    confirmModalEl = backdrop;
    return backdrop;
  }

  function openConfirmModal({ title, desc, confirmLabel, cancelLabel } = {}) {
    if (confirmResolve) closeConfirmModal(false);
    lastConfirmTrigger = document.activeElement;
    const modal = ensureConfirmModal();
    modal.querySelector('#rb-dash-confirm-title').textContent = title || t('¿Confirmar acción?', 'Confirm action?');
    modal.querySelector('.rb-modal-desc').textContent = desc || '';
    const cancelBtn = modal.querySelector('[data-rb-cancel]');
    const okBtn = modal.querySelector('[data-rb-ok]');
    cancelBtn.textContent = cancelLabel || t('Cancelar', 'Cancel');
    okBtn.textContent = confirmLabel || t('Confirmar', 'Confirm');
    modal.hidden = false;
    cancelBtn.focus();
    return new Promise((resolve) => {
      confirmResolve = resolve;
    });
  }

  function isExpiringDiscordCdnUrl(raw) {
    const clean = String(raw || '').trim();
    if (!/^https?:\/\//i.test(clean)) return false;
    try {
      const u = new URL(clean);
      const host = u.hostname.toLowerCase();
      if ((host === 'cdn.discordapp.com' || host === 'media.discordapp.net') && /\/attachments\//i.test(u.pathname)) {
        return true;
      }
      if ((host.endsWith('discordapp.com') || host.endsWith('discordapp.net')) && u.searchParams.has('ex')) {
        return true;
      }
    } catch {}
    return false;
  }

  function syncMediaUrlHint(inputEl) {
    if (!inputEl || !inputEl.parentNode) return;
    const nextEl = inputEl.nextElementSibling;
    const existingHint = nextEl && nextEl.classList?.contains('url-warn-hint') ? nextEl : null;
    if (isExpiringDiscordCdnUrl(inputEl.value)) {
      const msg = t(
        'Los enlaces de adjuntos de Discord caducan tras unas horas (?ex=). Usa un host permanente (ej. Imgur o Catbox) para evitar imágenes rotas.',
        'Discord attachment links expire after a few hours (?ex=). Use a permanent host (e.g., Imgur or Catbox) so images do not break.'
      );
      if (existingHint) {
        existingHint.textContent = msg;
      } else {
        const p = document.createElement('p');
        p.className = 'url-warn-hint';
        p.setAttribute('role', 'note');
        p.textContent = msg;
        inputEl.insertAdjacentElement('afterend', p);
      }
    } else if (existingHint) {
      existingHint.remove();
    }
  }

  function attachMediaUrlHint(inputEl) {
    if (!inputEl || inputEl.dataset.mediaHintWired) return;
    inputEl.dataset.mediaHintWired = '1';
    inputEl.addEventListener('input', () => syncMediaUrlHint(inputEl));
    inputEl.addEventListener('change', () => syncMediaUrlHint(inputEl));
    document.addEventListener('redbot:langchange', () => syncMediaUrlHint(inputEl));
    syncMediaUrlHint(inputEl);
  }

  const activeDirtyCheckers = new Set();
  let beforeUnloadBound = false;
  let skipBeforeUnload = false;

  function registerDirtyChecker(fn) {
    if (typeof fn !== 'function') return () => {};
    activeDirtyCheckers.add(fn);
    if (!beforeUnloadBound) {
      beforeUnloadBound = true;
      window.addEventListener('beforeunload', (e) => {
        if (skipBeforeUnload) return;
        for (const check of activeDirtyCheckers) {
          try {
            if (check()) {
              e.preventDefault();
              e.returnValue = '';
              return;
            }
          } catch {}
        }
      });
    }
    return () => activeDirtyCheckers.delete(fn);
  }

  function hasAnyUnsavedChanges() {
    for (const check of activeDirtyCheckers) {
      try {
        if (check()) return true;
      } catch {}
    }
    return false;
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

    registerDirtyChecker(() => dirty);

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

  function readCachedGuilds(uid) {
    if (!uid) return null;
    try {
      const raw = sessionStorage.getItem(GUILDS_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.uid === uid && Array.isArray(parsed.guilds) && Date.now() - Number(parsed.ts || 0) < GUILDS_CACHE_TTL_MS) {
        return parsed.guilds;
      }
    } catch {}
    return null;
  }

  function writeCachedGuilds(uid, guilds) {
    if (!uid || !Array.isArray(guilds)) return;
    try {
      sessionStorage.setItem(GUILDS_CACHE_KEY, JSON.stringify({ uid, ts: Date.now(), guilds }));
    } catch {}
  }

  function readCachedSnapshot(uid, guildId) {
    if (!uid || !guildId) return null;
    try {
      const raw = sessionStorage.getItem(`${SNAP_CACHE_PREFIX}${guildId}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.uid === uid && parsed.snapshot && Date.now() - Number(parsed.ts || 0) < SNAP_CACHE_TTL_MS) {
        return parsed.snapshot;
      }
    } catch {}
    return null;
  }

  function writeCachedSnapshot(uid, guildId, snapshot) {
    if (!uid || !guildId || !snapshot) return;
    try {
      sessionStorage.setItem(`${SNAP_CACHE_PREFIX}${guildId}`, JSON.stringify({ uid, ts: Date.now(), snapshot }));
    } catch {}
  }

  function guildInitials(name) {
    const words = String(name || 'S').trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    return String(name || 'S').slice(0, 2).toUpperCase();
  }

  const SIDEBAR_STORAGE_KEY = 'redbot_dash_sidebar_v1';
  const SB_COLLAPSED_W = 64;
  const SB_DEFAULT_W = 228;
  const SB_MIN_EXPANDED_W = 192;
  const SB_MAX_EXPANDED_W = 288;
  const SB_SNAP_THRESHOLD = 145;

  const SIDEBAR_GROUPS = [
    [
      {
        key: 'server',
        href: '/dashboard/server',
        es: 'Servidor',
        en: 'Server',
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'
      }
    ],
    [
      {
        key: 'welcomes',
        href: '/dashboard/welcomes',
        es: 'Bienvenidas',
        en: 'Welcomes',
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M16 11h6"/></svg>',
        badge: (snap) => ((snap?.welcomeConfig?.enabled || snap?.goodbyeConfig?.enabled) ? { dot: true } : null)
      },
      {
        key: 'tickets',
        href: '/dashboard/tickets',
        es: 'Tickets',
        en: 'Tickets',
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V9z"/><path d="M13 7v10"/></svg>',
        badge: (snap) => {
          const cats = Number(snap?.ticketConfig?.categoriesCount ?? snap?.ticketConfig?.categories?.length ?? 0);
          return snap?.ticketConfig?.enabled && cats ? { text: String(cats) } : (snap?.ticketConfig?.enabled ? { dot: true } : null);
        }
      },
      {
        key: 'reaction-roles',
        href: '/dashboard/reaction-roles',
        es: 'Reaction Roles',
        en: 'Reaction Roles',
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5s1.3 2 3.5 2 3.5-2 3.5-2"/><line x1="9" y1="9.5" x2="9.01" y2="9.5"/><line x1="15" y1="9.5" x2="15.01" y2="9.5"/></svg>',
        badge: (snap) => {
          const n = snap?.reactionPanels?.length || 0;
          return n ? { text: String(n) } : null;
        }
      },
      {
        key: 'embeds',
        href: '/dashboard/embeds',
        es: 'Embeds',
        en: 'Embeds',
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="9" x2="17" y2="9"/><line x1="7" y1="13" x2="13" y2="13"/></svg>',
        badge: (snap) => {
          const n = snap?.embedTemplates?.length || 0;
          return n ? { text: String(n) } : null;
        }
      }
    ],
    [
      {
        key: 'commands',
        href: '/dashboard/commands',
        es: 'Comandos / TagScript',
        en: 'Commands / TagScript',
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>',
        badge: (snap) => {
          const n = snap?.customCommands?.length || 0;
          return n ? { text: String(n) } : null;
        }
      },
      {
        key: 'feeds',
        href: '/dashboard/feeds',
        es: 'Alertas Sociales',
        en: 'Social Feeds',
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1.5"/></svg>',
        badge: (snap) => {
          const n = snap?.socialFeeds?.length || 0;
          return n ? { text: String(n) } : null;
        }
      },
      {
        key: 'automation',
        href: '/dashboard/automation',
        es: 'Timers y Sticky',
        en: 'Timers & Sticky',
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 3h6"/></svg>',
        badge: (snap) => {
          const n = (snap?.autoTimers?.length || 0) + (snap?.stickyMessages?.length || 0);
          return n ? { text: String(n) } : null;
        }
      }
    ],
    [
      {
        key: 'custombot',
        href: '/dashboard/custombot',
        es: 'Perfil del Bot',
        en: 'Bot Profile',
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 3v4"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/><path d="M9.5 16.5h5"/></svg>',
        badge: (snap) => ((snap?.customBot?.botColor || snap?.customBot?.nickname || snap?.customBot?.bio) ? { dot: true } : null)
      },
      {
        key: 'automod',
        href: '/dashboard/automod',
        es: 'AutoMod',
        en: 'AutoMod',
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 5-3.5 8-7 9-3.5-1-7-4-7-9V6l7-3z"/><path d="M9.5 12l1.8 1.8L15 10"/></svg>',
        badge: (snap) => {
          const am = snap?.automodConfig;
          const hasFilter = Boolean(am?.antiSpam || am?.antiLinks || am?.antiInvites || am?.antiCaps || am?.antiMentions || (am?.blockedWords?.length > 0));
          return am?.enabled && hasFilter ? { dot: true } : null;
        }
      }
    ]
  ];

  function initDashboardSidebar(ctx, onReloadClick) {
    const mainEl = document.getElementById('contenido');
    if (!mainEl || document.getElementById('fmSidebar')) {
      return { enabled: false, updateBadges() {}, refreshLang() {}, syncAuth() {} };
    }

    const footerEl = document.querySelector('body > footer');
    const shell = document.createElement('div');
    shell.className = 'dash-shell';
    const contentPane = document.createElement('div');
    contentPane.className = 'dash-content';

    mainEl.parentNode.insertBefore(shell, mainEl);
    contentPane.appendChild(mainEl);
    if (footerEl) contentPane.appendChild(footerEl);

    const aside = document.createElement('aside');
    aside.id = 'fmSidebar';
    aside.className = 'fm-sidebar';
    aside.setAttribute('aria-label', t('Navegación de estudios', 'Studio navigation'));

    const normalizedPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    const isItemActive = (item) => normalizedPath === item.href || normalizedPath.startsWith(`${item.href}/`);

    const groupsHtml = SIDEBAR_GROUPS.map((group, idx) => {
      const links = group.map((item) => {
        const active = isItemActive(item);
        const label = isEn() ? item.en : item.es;
        return `<a href="${item.href}" class="fm-item${active ? ' is-active' : ''}" data-keep-guild data-sb-key="${item.key}"${active ? ' aria-current="page"' : ''}>` +
          `<span class="fm-icon">${item.icon}</span>` +
          `<span class="fm-label">${escapeHtml(label)}</span>` +
          `<span class="fm-badge" data-sb-badge="${item.key}" hidden></span>` +
        `</a>`;
      }).join('');
      return `${idx > 0 ? '<div class="fm-sep" role="separator"></div>' : ''}<div class="fm-group">${links}</div>`;
    }).join('');

    aside.innerHTML =
      '<div class="fm-head">' +
        '<div class="fm-guild-slot" id="fmGuildSlot">' +
          '<div class="fm-demo-pill" id="fmDemoPill">' +
            '<img src="/android-chrome-192x192.png" alt="" class="fm-demo-ico" aria-hidden="true">' +
            `<span class="fm-demo-label">${escapeHtml(t('Modo demo', 'Demo mode'))}</span>` +
          '</div>' +
        '</div>' +
        `<button type="button" class="fm-reload-btn" id="fmReloadBtn" aria-label="${escapeHtml(t('Recargar datos del servidor', 'Reload server data'))}" title="${escapeHtml(t('Recargar servidor', 'Reload server'))}">` +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>' +
        '</button>' +
        `<button type="button" class="fm-mobile-close" id="fmMobileClose" aria-label="${escapeHtml(t('Cerrar menú', 'Close menu'))}">` +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
        '</button>' +
      '</div>' +
      `<div class="fm-nav" role="navigation" aria-label="Estudios">${groupsHtml}</div>` +
      '<div class="fm-resizer" id="fmResizer" role="separator" aria-orientation="vertical" title="Arrastra para ajustar o colapsar"></div>';

    shell.appendChild(aside);
    shell.appendChild(contentPane);
    document.body.classList.add('has-fm-sidebar');

    // Mover el selector de servidor dentro de la cabecera de la sidebar
    const guildSlot = $('fmGuildSlot');
    const existingGuildSel = $('guildSelect');
    if (guildSlot && existingGuildSel) {
      guildSlot.appendChild(existingGuildSel);
    }
    const legacyGuildControls = $('guildControls');
    if (legacyGuildControls) legacyGuildControls.hidden = true;

    // Hacer que las migas de "Dashboard" apunten al selector de servidor si se entra a cambiar de servidor
    mainEl.querySelectorAll('a.studio-crumb-link[href="/dashboard"]').forEach((a) => {
      a.setAttribute('href', '/dashboard?pick=1');
      a.dataset.baseHref = '/dashboard?pick=1';
    });

    const backdrop = document.createElement('div');
    backdrop.id = 'fmBackdrop';
    backdrop.className = 'fm-backdrop';
    backdrop.hidden = true;
    document.body.appendChild(backdrop);

    const tooltip = document.createElement('div');
    tooltip.id = 'fmTooltip';
    tooltip.className = 'fm-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    document.body.appendChild(tooltip);

    // Botón drawer móvil al principio de las migas de pan
    const crumbs = mainEl.querySelector('.studio-crumbs');
    let mobileBtn = null;
    if (crumbs) {
      mobileBtn = document.createElement('button');
      mobileBtn.type = 'button';
      mobileBtn.id = 'fmMobileBtn';
      mobileBtn.className = 'fm-mobile-btn';
      mobileBtn.setAttribute('aria-controls', 'fmSidebar');
      mobileBtn.setAttribute('aria-expanded', 'false');
      mobileBtn.setAttribute('aria-label', t('Abrir menú de estudios', 'Open studio menu'));
      mobileBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/></svg>';
      crumbs.prepend(mobileBtn);
    }

    const syncNavHeight = () => {
      const topNav = document.querySelector('body > nav');
      const h = topNav ? Math.round(topNav.getBoundingClientRect().height) : 66;
      document.documentElement.style.setProperty('--nav-h', `${Math.max(48, h)}px`);
    };
    syncNavHeight();

    let state = { collapsed: false, width: SB_DEFAULT_W, explicit: false };
    try {
      const saved = JSON.parse(localStorage.getItem(SIDEBAR_STORAGE_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        state.explicit = true;
        state.collapsed = Boolean(saved.collapsed);
        if (Number.isFinite(Number(saved.width))) {
          state.width = Math.min(SB_MAX_EXPANDED_W, Math.max(SB_MIN_EXPANDED_W, Number(saved.width)));
        }
      } else if (window.innerWidth > 960 && window.innerWidth <= 1260) {
        state.collapsed = true;
      }
    } catch {}

    function persistState() {
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, JSON.stringify({ collapsed: state.collapsed, width: state.width }));
      } catch {}
    }

    function applySidebarState() {
      const isMobile = window.innerWidth <= 960;
      const w = state.collapsed ? SB_COLLAPSED_W : state.width;
      document.documentElement.style.setProperty('--sb-w', `${w}px`);
      aside.classList.toggle('is-collapsed', !isMobile && state.collapsed);
      document.body.classList.toggle('fm-sb-collapsed', !isMobile && state.collapsed);
    }

    function syncAuth() {
      const demoPill = $('fmDemoPill');
      const reloadBtn = $('fmReloadBtn');
      const combo = aside.querySelector('.guild-combo');
      if (demoPill) demoPill.hidden = Boolean(ctx.authenticated);
      if (reloadBtn) reloadBtn.hidden = !ctx.authenticated;
      if (combo) combo.hidden = !ctx.authenticated;
      if (existingGuildSel) existingGuildSel.hidden = !ctx.authenticated;
      if (legacyGuildControls) legacyGuildControls.hidden = true;
    }

    function hideTooltip() {
      tooltip.classList.remove('visible');
    }

    function showTooltipFor(link) {
      if (!state.collapsed || window.innerWidth <= 960) return;
      const item = SIDEBAR_GROUPS.flat().find((x) => x.key === link.dataset.sbKey);
      if (!item) return;
      const rect = link.getBoundingClientRect();
      tooltip.textContent = isEn() ? item.en : item.es;
      tooltip.style.left = `${Math.round(rect.right + 10)}px`;
      tooltip.style.top = `${Math.round(rect.top + rect.height / 2 - 14)}px`;
      tooltip.classList.add('visible');
    }

    function setMobileOpen(open) {
      const next = Boolean(open && window.innerWidth <= 960);
      aside.classList.toggle('is-mobile-open', next);
      backdrop.hidden = !next;
      if (mobileBtn) mobileBtn.setAttribute('aria-expanded', String(next));
      if (next) hideTooltip();
    }

    applySidebarState();
    syncAuth();

    $('fmReloadBtn')?.addEventListener('click', async () => {
      const btn = $('fmReloadBtn');
      if (typeof onReloadClick !== 'function') return;
      if (btn) {
        btn.disabled = true;
        btn.classList.add('is-spinning');
      }
      try {
        await onReloadClick();
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.classList.remove('is-spinning');
        }
      }
    });

    $('fmMobileClose')?.addEventListener('click', () => setMobileOpen(false));

    mobileBtn?.addEventListener('click', () => {
      setMobileOpen(!aside.classList.contains('is-mobile-open'));
    });
    backdrop.addEventListener('click', () => setMobileOpen(false));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && aside.classList.contains('is-mobile-open')) {
        setMobileOpen(false);
        mobileBtn?.focus();
      }
    });

    // Arrastre con snap limpio a solo iconos
    const resizer = $('fmResizer');
    if (resizer) {
      resizer.addEventListener('dblclick', () => {
        if (window.innerWidth <= 960) return;
        state.collapsed = !state.collapsed;
        state.explicit = true;
        hideTooltip();
        applySidebarState();
        persistState();
      });

      resizer.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || window.innerWidth <= 960) return;
        e.preventDefault();
        hideTooltip();
        document.body.classList.add('is-resizing-sb');

        const onMove = (ev) => {
          const rect = aside.getBoundingClientRect();
          const rawW = ev.clientX - rect.left;
          if (rawW < SB_SNAP_THRESHOLD) {
            state.collapsed = true;
          } else {
            state.collapsed = false;
            state.width = Math.min(SB_MAX_EXPANDED_W, Math.max(SB_MIN_EXPANDED_W, Math.round(rawW)));
          }
          applySidebarState();
        };

        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          document.body.classList.remove('is-resizing-sb');
          state.explicit = true;
          applySidebarState();
          persistState();
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });
    }

    // Tooltips flotantes cuando está colapsada y confirmación de cambios sin guardar al navegar
    aside.querySelectorAll('.fm-item').forEach((link) => {
      link.addEventListener('mouseenter', () => showTooltipFor(link));
      link.addEventListener('pointerenter', () => showTooltipFor(link));
      link.addEventListener('focus', () => showTooltipFor(link));
      link.addEventListener('mouseleave', hideTooltip);
      link.addEventListener('pointerleave', hideTooltip);
      link.addEventListener('blur', hideTooltip);

      link.addEventListener('click', async (e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        setMobileOpen(false);
        const rawHref = link.getAttribute('href');
        if (!rawHref) return;
        const targetPath = rawHref.split('?')[0].replace(/\/+$/, '') || '/';
        if (targetPath === normalizedPath) return;
        if (ctx.authenticated && hasAnyUnsavedChanges()) {
          e.preventDefault();
          const ok = await openConfirmModal({
            title: t('¿Salir sin guardar cambios?', 'Leave without saving?'),
            desc: t('Tienes modificaciones pendientes en este estudio. Si cambias de sección se perderán.', 'You have unsaved edits in this studio. Switching now will discard them.'),
            confirmLabel: t('Salir igualmente', 'Leave anyway')
          });
          if (ok) {
            skipBeforeUnload = true;
            window.location.href = rawHref;
          }
        }
      });
    });

    aside.querySelector('.fm-nav')?.addEventListener('scroll', hideTooltip, { passive: true });
    window.addEventListener('resize', () => {
      syncNavHeight();
      if (!state.explicit && window.innerWidth > 960) {
        state.collapsed = window.innerWidth <= 1260;
      }
      if (window.innerWidth > 960) {
        setMobileOpen(false);
      }
      applySidebarState();
    });

    function updateBadges(snap) {
      for (const group of SIDEBAR_GROUPS) {
        for (const item of group) {
          const el = aside.querySelector(`[data-sb-badge="${item.key}"]`);
          if (!el || typeof item.badge !== 'function') continue;
          const info = item.badge(snap);
          if (!info) {
            el.hidden = true;
            el.textContent = '';
            el.classList.remove('is-dot');
          } else if (info.dot) {
            el.hidden = false;
            el.textContent = '';
            el.classList.add('is-dot');
          } else {
            el.hidden = false;
            el.textContent = info.text || '';
            el.classList.remove('is-dot');
          }
        }
      }
    }

    function refreshLang() {
      aside.setAttribute('aria-label', t('Navegación de estudios', 'Studio navigation'));
      for (const group of SIDEBAR_GROUPS) {
        for (const item of group) {
          const link = aside.querySelector(`[data-sb-key="${item.key}"]`);
          const lbl = link?.querySelector('.fm-label');
          if (lbl) lbl.textContent = isEn() ? item.en : item.es;
        }
      }
      const demoLbl = aside.querySelector('.fm-demo-label');
      if (demoLbl) demoLbl.textContent = t('Modo demo', 'Demo mode');
      const reloadBtn = $('fmReloadBtn');
      if (reloadBtn) {
        reloadBtn.setAttribute('aria-label', t('Recargar datos del servidor', 'Reload server data'));
        reloadBtn.title = t('Recargar servidor', 'Reload server');
      }
      const closeMobBtn = $('fmMobileClose');
      if (closeMobBtn) closeMobBtn.setAttribute('aria-label', t('Cerrar menú', 'Close menu'));
      if (mobileBtn) mobileBtn.setAttribute('aria-label', t('Abrir menú de estudios', 'Open studio menu'));
      if (resizer) resizer.title = t('Arrastra para ajustar o colapsar', 'Drag to resize or collapse');
      applySidebarState();
    }

    return { enabled: true, updateBadges, refreshLang, syncAuth };
  }

  function initStudio({ onSnapshot, onLangChange, onGuildChange, onAuthReady, sidebar = true } = {}) {
    const urlParams = new URLSearchParams(window.location.search);
    const savedGuild = (() => {
      try { return sessionStorage.getItem(GUILD_STORAGE_KEY); } catch { return null; }
    })();

    const ctx = {
      authenticated: false,
      authPending: false,
      user: null,
      guilds: [],
      selectedGuildId: urlParams.get('guild') || savedGuild || null,
      snapshot: structuredClone(DEMO_SNAPSHOT),
      loadSeq: 0,
      reloadCurrentGuild,
      isDirty: hasAnyUnsavedChanges,
      syncSnapshotCache() {
        applyAccentCssVar(ctx.snapshot);
        sidebarCtrl.updateBadges(ctx.snapshot);
        if (ctx.user?.id && ctx.selectedGuildId) {
          writeCachedSnapshot(ctx.user.id, ctx.selectedGuildId, ctx.snapshot);
        }
      }
    };

    const sidebarCtrl = sidebar
      ? initDashboardSidebar(ctx, reloadCurrentGuild)
      : { enabled: false, updateBadges() {}, refreshLang() {}, syncAuth() {} };

    function applySnapshotUpdate(snap) {
      applyAccentCssVar(snap);
      sidebarCtrl.updateBadges(snap);
      if (typeof onSnapshot === 'function') onSnapshot(snap, ctx);
    }

    function syncLinksWithGuild() {
      try {
        if (ctx.selectedGuildId) sessionStorage.setItem(GUILD_STORAGE_KEY, ctx.selectedGuildId);
        const curParams = new URLSearchParams(window.location.search);
        if (ctx.selectedGuildId) curParams.set('guild', ctx.selectedGuildId);
        const qs = curParams.toString();
        window.history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
      } catch {}

      document.querySelectorAll('[data-keep-guild]').forEach((a) => {
        const rawBase = a.dataset.baseHref || a.getAttribute('href') || '';
        a.dataset.baseHref = rawBase;
        try {
          const urlObj = new URL(rawBase, window.location.origin);
          if (ctx.selectedGuildId) urlObj.searchParams.set('guild', ctx.selectedGuildId);
          else urlObj.searchParams.delete('guild');
          const nextQs = urlObj.searchParams.toString();
          a.setAttribute('href', nextQs ? `${urlObj.pathname}?${nextQs}` : urlObj.pathname);
        } catch {}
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
      sidebarCtrl.syncAuth();
    }

    let comboWrap = null;
    let comboTrigger = null;
    let comboMenu = null;
    let comboSearch = null;
    let comboList = null;
    let comboOpen = false;
    let comboFocusIdx = -1;

    function closeGuildCombo(restoreFocus = false) {
      if (!comboWrap || !comboOpen) return;
      comboOpen = false;
      if (comboMenu) comboMenu.hidden = true;
      if (comboTrigger) comboTrigger.setAttribute('aria-expanded', 'false');
      if (restoreFocus && comboTrigger) comboTrigger.focus();
    }

    function renderComboOptions(filterText = '') {
      if (!comboList) return;
      const q = String(filterText || '').trim().toLowerCase();
      const filtered = q
        ? ctx.guilds.filter((g) => String(g.name || '').toLowerCase().includes(q))
        : ctx.guilds;

      comboList.innerHTML = '';
      comboFocusIdx = -1;

      if (!filtered.length) {
        const empty = document.createElement('div');
        empty.className = 'guild-combo-empty';
        empty.textContent = ctx.guilds.length
          ? t('Sin coincidencias', 'No matching servers')
          : (ctx.authPending ? t('Cargando servidores...', 'Loading servers...') : t('Sin servidores con ManageGuild', 'No ManageGuild servers'));
        comboList.appendChild(empty);
        return;
      }

      filtered.forEach((g, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'guild-combo-opt' + (g.id === ctx.selectedGuildId ? ' is-selected' : '');
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', g.id === ctx.selectedGuildId ? 'true' : 'false');
        btn.dataset.guildId = g.id;

        if (g.icon) {
          const img = document.createElement('img');
          img.className = 'guild-combo-opt-icon';
          img.src = g.icon;
          img.alt = '';
          img.onerror = function () {
            const fb = document.createElement('span');
            fb.className = 'guild-combo-opt-icon guild-combo-fallback';
            fb.textContent = guildInitials(g.name);
            this.replaceWith(fb);
          };
          btn.appendChild(img);
        } else {
          const fb = document.createElement('span');
          fb.className = 'guild-combo-opt-icon guild-combo-fallback';
          fb.textContent = guildInitials(g.name);
          btn.appendChild(fb);
        }

        const info = document.createElement('span');
        info.className = 'guild-combo-opt-info';
        const nm = document.createElement('span');
        nm.className = 'guild-combo-opt-name';
        nm.textContent = g.name;
        const sub = document.createElement('span');
        sub.className = 'guild-combo-opt-sub';
        sub.textContent = g.botPresent
          ? (g.memberCount ? t(`${Number(g.memberCount).toLocaleString()} miembros`, `${Number(g.memberCount).toLocaleString()} members`) : t('RedBot activo', 'RedBot active'))
          : t('Invitar a RedBot', 'Invite RedBot');
        info.appendChild(nm);
        info.appendChild(sub);
        btn.appendChild(info);

        btn.addEventListener('click', () => {
          closeGuildCombo(true);
          selectGuild(g.id);
        });
        btn.addEventListener('mouseenter', () => { comboFocusIdx = idx; });

        comboList.appendChild(btn);
      });
    }

    function updateComboTrigger() {
      if (!comboTrigger) return;
      const current = ctx.guilds.find((g) => g.id === ctx.selectedGuildId) || null;
      const left = comboTrigger.querySelector('.guild-combo-trigger-left');
      if (!left) return;
      left.innerHTML = '';

      if (current) {
        if (current.icon) {
          const img = document.createElement('img');
          img.className = 'guild-combo-icon';
          img.src = current.icon;
          img.alt = '';
          img.onerror = function () {
            const fb = document.createElement('span');
            fb.className = 'guild-combo-fallback';
            fb.textContent = guildInitials(current.name);
            this.replaceWith(fb);
          };
          left.appendChild(img);
        } else {
          const fb = document.createElement('span');
          fb.className = 'guild-combo-fallback';
          fb.textContent = guildInitials(current.name);
          left.appendChild(fb);
        }
        const span = document.createElement('span');
        span.className = 'guild-combo-name';
        span.textContent = current.botPresent ? current.name : `${current.name} ${t('(invitar)', '(invite)')}`;
        left.appendChild(span);
      } else {
        const span = document.createElement('span');
        span.className = 'guild-combo-name';
        span.textContent = ctx.authPending
          ? t('Cargando servidores...', 'Loading servers...')
          : t('Sin servidores con ManageGuild', 'No ManageGuild servers');
        left.appendChild(span);
      }
    }

    function ensureGuildCombo(sel) {
      if (!sel || comboWrap) return;
      sel.hidden = true;

      comboWrap = document.createElement('div');
      comboWrap.className = 'guild-combo';
      comboWrap.hidden = sidebarCtrl.enabled && !ctx.authenticated;

      comboTrigger = document.createElement('button');
      comboTrigger.type = 'button';
      comboTrigger.id = 'guildComboBtn';
      comboTrigger.className = 'guild-combo-trigger';
      comboTrigger.setAttribute('aria-haspopup', 'listbox');
      comboTrigger.setAttribute('aria-expanded', 'false');
      comboTrigger.setAttribute('aria-label', sel.getAttribute('aria-label') || t('Seleccionar servidor', 'Select server'));
      comboTrigger.innerHTML =
        '<span class="guild-combo-trigger-left"></span>' +
        '<svg class="guild-combo-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

      comboMenu = document.createElement('div');
      comboMenu.className = 'guild-combo-menu';
      comboMenu.hidden = true;
      comboMenu.innerHTML =
        '<div class="guild-combo-search-wrap">' +
          `<input type="search" class="guild-combo-search" placeholder="${escapeHtml(t('Buscar servidor...', 'Search server...'))}" aria-label="${escapeHtml(t('Buscar servidor', 'Search server'))}">` +
        '</div>' +
        '<div class="guild-combo-list" role="listbox"></div>';

      comboSearch = comboMenu.querySelector('.guild-combo-search');
      comboList = comboMenu.querySelector('.guild-combo-list');

      comboTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        comboOpen = !comboOpen;
        comboMenu.hidden = !comboOpen;
        comboTrigger.setAttribute('aria-expanded', String(comboOpen));
        if (comboOpen) {
          comboSearch.value = '';
          renderComboOptions('');
          comboSearch.focus();
        }
      });

      comboSearch.addEventListener('input', () => renderComboOptions(comboSearch.value));

      comboMenu.addEventListener('keydown', (e) => {
        const opts = Array.from(comboList.querySelectorAll('.guild-combo-opt'));
        if (e.key === 'Escape') {
          e.preventDefault();
          closeGuildCombo(true);
          return;
        }
        if (!opts.length) return;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          comboFocusIdx = (comboFocusIdx + 1) % opts.length;
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          comboFocusIdx = comboFocusIdx <= 0 ? opts.length - 1 : comboFocusIdx - 1;
        } else if (e.key === 'Enter' && comboFocusIdx >= 0 && opts[comboFocusIdx]) {
          e.preventDefault();
          opts[comboFocusIdx].click();
          return;
        } else {
          return;
        }
        opts.forEach((o, i) => o.classList.toggle('is-focused', i === comboFocusIdx));
        opts[comboFocusIdx]?.scrollIntoView({ block: 'nearest' });
      });

      document.addEventListener('click', (e) => {
        if (comboWrap && !comboWrap.contains(e.target)) closeGuildCombo(false);
      });

      comboWrap.appendChild(comboTrigger);
      comboWrap.appendChild(comboMenu);
      sel.insertAdjacentElement('afterend', comboWrap);
    }

    async function selectGuild(nextId) {
      if (!nextId || nextId === ctx.selectedGuildId) return;
      if (ctx.authenticated && hasAnyUnsavedChanges()) {
        const ok = await openConfirmModal({
          title: t('¿Descartar cambios sin guardar?', 'Discard unsaved changes?'),
          desc: t('Tienes cambios sin guardar en este servidor. Si cambias ahora, se perderán.', 'You have unsaved edits on this server. Switching now will discard them.'),
          confirmLabel: t('Cambiar de servidor', 'Switch server')
        });
        if (!ok) {
          if ($('guildSelect')) $('guildSelect').value = ctx.selectedGuildId || '';
          return;
        }
      }
      ctx.selectedGuildId = nextId;
      if ($('guildSelect')) $('guildSelect').value = nextId;
      updateComboTrigger();
      syncLinksWithGuild();
      if (typeof onGuildChange === 'function') await onGuildChange(ctx.selectedGuildId, ctx);
      await loadGuildSnapshot(ctx.selectedGuildId);
    }

    function renderGuildDropdown() {
      const sel = $('guildSelect');
      if (!sel) return;
      ensureGuildCombo(sel);
      sel.innerHTML = '';
      if (!ctx.guilds.length) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = ctx.authPending
          ? t('Cargando servidores...', 'Loading servers...')
          : t('Sin servidores con ManageGuild', 'No ManageGuild servers');
        sel.appendChild(opt);
        if (!ctx.authPending) ctx.selectedGuildId = null;
        updateComboTrigger();
        return;
      }
      for (const g of ctx.guilds) {
        const opt = document.createElement('option');
        opt.value = g.id;
        opt.textContent = g.botPresent ? g.name : `${g.name}${t(' (invitar)', ' (invite)')}`;
        sel.appendChild(opt);
      }
      const matched = ctx.guilds.find((g) => g.id === ctx.selectedGuildId) || ctx.guilds.find((g) => g.botPresent) || ctx.guilds[0];
      ctx.selectedGuildId = matched.id;
      sel.value = matched.id;
      updateComboTrigger();
      syncLinksWithGuild();
    }

    async function loadGuildSnapshot(guildId, { skipCache = false } = {}) {
      if (!guildId) return;
      const guild = ctx.guilds.find((g) => g.id === guildId);
      const inviteBanner = $('inviteBanner');
      if (guild && !guild.botPresent) {
        if (inviteBanner) inviteBanner.classList.add('visible');
        if ($('inviteGuildLink')) $('inviteGuildLink').href = `https://redbot.me/invite?guild_id=${encodeURIComponent(guildId)}`;
        return;
      }
      if (inviteBanner) inviteBanner.classList.remove('visible');

      if (!skipCache && ctx.user?.id) {
        const cachedSnap = readCachedSnapshot(ctx.user.id, guildId);
        if (cachedSnap) {
          ctx.snapshot = cachedSnap;
          applySnapshotUpdate(ctx.snapshot);
        }
      }

      const seq = ++ctx.loadSeq;
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(guildId)}`);
      if (seq !== ctx.loadSeq) return;
      if (res.ok && res.data) {
        ctx.snapshot = res.data;
        if (ctx.user?.id) writeCachedSnapshot(ctx.user.id, guildId, res.data);
        applySnapshotUpdate(ctx.snapshot);
      }
    }

    async function reloadCurrentGuild() {
      if (!ctx.authenticated || !ctx.selectedGuildId) return;
      if (hasAnyUnsavedChanges()) {
        const ok = await openConfirmModal({
          title: t('¿Recargar datos del servidor?', 'Reload server data?'),
          desc: t('Tienes cambios sin guardar. Si recargas ahora, se perderán.', 'You have unsaved changes. Reloading now will discard them.'),
          confirmLabel: t('Recargar', 'Reload')
        });
        if (!ok) return;
      }
      await loadGuildSnapshot(ctx.selectedGuildId, { skipCache: true });
    }

    async function boot() {
      const decoded = window.RedBotAuth?.getDecodedUser?.() || null;
      let hydratedFromCache = false;

      if (decoded) {
        ctx.authenticated = true;
        ctx.user = decoded;
        ctx.authPending = true;
        const cachedGuilds = readCachedGuilds(decoded.id);
        if (cachedGuilds && cachedGuilds.length) {
          ctx.guilds = cachedGuilds;
        }
        renderAuthBar();
        renderGuildDropdown();
        if (ctx.selectedGuildId) {
          const cachedSnap = readCachedSnapshot(decoded.id, ctx.selectedGuildId);
          if (cachedSnap) {
            ctx.snapshot = cachedSnap;
            hydratedFromCache = true;
          }
        }
      } else {
        renderAuthBar();
      }

      applySnapshotUpdate(ctx.snapshot);
      syncLinksWithGuild();

      const res = window.RedBotAuth?.fetchMe
        ? await window.RedBotAuth.fetchMe()
        : await apiFetch('/api/auth/me');

      ctx.authPending = false;
      if (res.ok && res.data?.authenticated) {
        ctx.authenticated = true;
        ctx.user = res.data.user;
        ctx.guilds = res.data.guilds || [];
        if (ctx.user?.id) writeCachedGuilds(ctx.user.id, ctx.guilds);
        renderAuthBar();
        renderGuildDropdown();
        if (ctx.selectedGuildId) {
          await loadGuildSnapshot(ctx.selectedGuildId, { skipCache: hydratedFromCache });
        }
      } else if (ctx.authenticated) {
        ctx.authenticated = false;
        ctx.user = null;
        ctx.guilds = [];
        renderAuthBar();
        renderGuildDropdown();
        ctx.snapshot = structuredClone(DEMO_SNAPSHOT);
        applySnapshotUpdate(ctx.snapshot);
      }
      if (typeof onAuthReady === 'function') await onAuthReady(ctx);
    }

    $('guildSelect')?.addEventListener('change', async (e) => {
      await selectGuild(e.target.value || null);
    });

    $('reloadGuildBtn')?.addEventListener('click', reloadCurrentGuild);

    document.addEventListener('redbot:langchange', () => {
      renderAuthBar();
      sidebarCtrl.refreshLang();
      if (comboSearch) {
        comboSearch.placeholder = t('Buscar servidor...', 'Search server...');
        comboSearch.setAttribute('aria-label', t('Buscar servidor', 'Search server'));
      }
      if (ctx.guilds.length || ctx.authenticated) renderGuildDropdown();
      if (typeof onLangChange === 'function') onLangChange(ctx);
    });

    document.addEventListener('redbot:authchange', (e) => {
      if (e.detail && e.detail.authenticated === false && ctx.authenticated) {
        ctx.authenticated = false;
        ctx.authPending = false;
        ctx.user = null;
        ctx.guilds = [];
        ctx.selectedGuildId = null;
        ctx.snapshot = structuredClone(DEMO_SNAPSHOT);
        renderAuthBar();
        renderGuildDropdown();
        applySnapshotUpdate(ctx.snapshot);
      }
    });

    boot();
    return ctx;
  }

  window.RedBotDash = {
    GUILD_STORAGE_KEY,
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
    openConfirmModal,
    attachMediaUrlHint,
    registerDirtyChecker,
    createSaveDock,
    initStudio
  };
})();
