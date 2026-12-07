(function () {
  const { $, t, escapeHtml, initStudio } = window.RedBotDash;

  const ICONS = {
    welcomes: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>',
    roles: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h4"/><path d="M7 14h10"/></svg>',
    tickets: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/></svg>',
    embeds: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="9" x2="17" y2="9"/><line x1="7" y1="13" x2="14" y2="13"/></svg>',
    commands: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>',
    feeds: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/></svg>',
    automation: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>',
    custombot: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M12 8V4H8"/><line x1="2" y1="14" x2="3" y2="14"/><line x1="21" y1="14" x2="22" y2="14"/><path d="M9 13v2"/><path d="M15 13v2"/></svg>',
    automod: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/></svg>',
    server: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.4 1.12H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>'
  };

  function renderCards(snap, ctx) {
    const rrCount = Array.isArray(snap.reactionPanels) ? snap.reactionPanels.length : 0;
    const tplCount = Array.isArray(snap.embedTemplates) ? snap.embedTemplates.length : 0;
    const cmdCount = Array.isArray(snap.customCommands) ? snap.customCommands.length : 0;
    const feedCount = Array.isArray(snap.socialFeeds) ? snap.socialFeeds.length : 0;
    const timerCount = Array.isArray(snap.autoTimers) ? snap.autoTimers.length : 0;
    const stickyCount = Array.isArray(snap.stickyMessages) ? snap.stickyMessages.length : 0;
    const openTickets = snap.ticketStats?.open ?? 0;
    const tktCats = snap.ticketConfig?.categoriesCount ?? 0;
    const gQuery = ctx.selectedGuildId ? `?guild=${encodeURIComponent(ctx.selectedGuildId)}` : '';

    const builders = [
      {
        href: `/dashboard/welcomes${gQuery}`,
        icon: ICONS.welcomes,
        title: t('Bienvenidas y Despedidas', 'Welcomes & Goodbyes'),
        desc: t('Constructor visual con mensaje en vivo, embed inline, tarjeta con imagen, MD, autorole y cumpleaños.', 'Visual builder with live message, inline embed, welcome image card, DM, autorole, and birthdays.'),
        active: Boolean(snap.welcomeConfig?.enabled || snap.goodbyeConfig?.enabled || snap.joinRole?.roleId),
        status: snap.welcomeConfig?.enabled ? t('Bienvenidas activas', 'Welcomes active') : t('Desactivado', 'Disabled')
      },
      {
        href: `/dashboard/reaction-roles${gQuery}`,
        icon: ICONS.roles,
        title: t('Reaction Roles', 'Reaction Roles'),
        desc: t('Crea paneles de botones con múltiples roles a la vez (normal, único, verificación o temporal) y publícalos directo.', 'Build button panels with bulk role import (normal, unique, verify, or temp) and publish straight to Discord.'),
        active: rrCount > 0,
        status: rrCount ? (rrCount === 1 ? t('1 panel', '1 panel') : t(`${rrCount} paneles`, `${rrCount} panels`)) : t('Sin paneles', 'No panels')
      },
      {
        href: `/dashboard/tickets${gQuery}`,
        icon: ICONS.tickets,
        title: t('Tickets de Soporte', 'Support Tickets'),
        desc: t('Diseña paneles con botones o menús desplegables por categoría, transcripciones y roles de staff.', 'Design button or dropdown ticket panels per category, transcripts, and support roles.'),
        active: Boolean(snap.ticketConfig?.enabled || openTickets > 0),
        status: t(
          `${openTickets} ${openTickets === 1 ? 'abierto' : 'abiertos'} · ${tktCats} ${tktCats === 1 ? 'categoría' : 'categorías'}`,
          `${openTickets} open · ${tktCats} ${tktCats === 1 ? 'category' : 'categories'}`
        )
      },
      {
        href: `/dashboard/embeds${gQuery}`,
        icon: ICONS.embeds,
        title: t('Plantillas Embed', 'Embed Templates'),
        desc: t('Diseñador de embeds reutilizables para anuncios, reglas, comandos custom y envíos al instante.', 'Visual designer for reusable announcements, rules, custom commands, and instant channel delivery.'),
        active: tplCount > 0,
        status: tplCount ? (tplCount === 1 ? t('1 guardada', '1 saved') : t(`${tplCount} guardadas`, `${tplCount} saved`)) : t('Sin plantillas', 'No templates')
      }
    ];

    const automation = [
      {
        href: `/dashboard/commands${gQuery}`,
        icon: ICONS.commands,
        title: t('Comandos Custom y TagScript', 'Custom Commands & TagScript'),
        desc: t('Disparadores exactos o regex, variables dinámicas, lógica condicional y evaluador en tiempo real.', 'Exact or regex triggers, dynamic variables, conditional logic, and live TagScript tester.'),
        active: cmdCount > 0,
        status: cmdCount ? (cmdCount === 1 ? t('1 comando', '1 command') : t(`${cmdCount} comandos`, `${cmdCount} commands`)) : t('Sin comandos', 'No commands')
      },
      {
        href: `/dashboard/feeds${gQuery}`,
        icon: ICONS.feeds,
        title: t('Alertas Sociales', 'Social Alerts'),
        desc: t('Notificaciones gratuitas de YouTube, Twitch, Kick, TikTok y Reddit con mensaje personalizable.', 'Free notifications for YouTube, Twitch, Kick, TikTok, and Reddit with custom templates.'),
        active: feedCount > 0,
        status: feedCount ? (feedCount === 1 ? t('1 alerta activa', '1 active alert') : t(`${feedCount} alertas activas`, `${feedCount} active alerts`)) : t('Sin alertas', 'No alerts')
      },
      {
        href: `/dashboard/automation${gQuery}`,
        icon: ICONS.automation,
        title: t('Temporizadores y Sticky', 'Timers & Sticky Messages'),
        desc: t('Mensajes recurrentes programados y mensajes anclados que reaparecen siempre al final del canal.', 'Scheduled recurring messages and pinned sticky messages that stay at the bottom of channels.'),
        active: timerCount + stickyCount > 0,
        status: t(`${timerCount} timers · ${stickyCount} sticky`, `${timerCount} timers · ${stickyCount} sticky`)
      }
    ];

    const cb = snap.customBot || {};
    const cbActive = Boolean(cb.hasCustomAvatar || cb.hasCustomBanner || cb.nickname || cb.bio || snap.general?.botColor);
    const system = [
      {
        href: `/dashboard/custombot${gQuery}`,
        icon: ICONS.custombot,
        title: t('Perfil CustomBot', 'CustomBot Profile'),
        desc: t('Cambia el avatar, banner, apodo, biografía y color de acento global de RedBot en este servidor.', 'Customize RedBot’s server avatar, banner, nickname, bio, and global accent color.'),
        active: cbActive,
        status: cb.nickname ? cb.nickname : (snap.general?.botColor ? snap.general.botColor.toUpperCase() : t('Perfil por defecto', 'Default profile'))
      },
      {
        href: `/dashboard/automod${gQuery}`,
        icon: ICONS.automod,
        title: t('AutoMod', 'AutoMod'),
        desc: t('Filtros automáticos en tiempo real, palabras bloqueadas, sanciones configurables y canales o roles inmunes.', 'Real-time message filters, blocked words, configurable punishments, and immune channels or roles.'),
        active: Boolean(snap.automodConfig?.enabled),
        status: snap.automodConfig?.enabled ? t(`Activo · ${snap.automodConfig?.action || 'warn'}`, `Active · ${snap.automodConfig?.action || 'warn'}`) : t('Desactivado', 'Disabled')
      },
      {
        href: `/dashboard/server${gQuery}`,
        icon: ICONS.server,
        title: t('Ajustes del Servidor', 'Server Settings'),
        desc: t('Prefijo, idioma, canal de logs, Drama Watcher, auto-estado de voz y contexto de IA.', 'Prefix, language, audit logs, Drama Watcher, voice auto-status, and AI context.'),
        active: Boolean(snap.general?.logChannelId || snap.general?.botColor),
        status: `${snap.general?.prefix || '.'} · ${(snap.general?.lang || 'es').toUpperCase()}${snap.general?.botColor ? ` · ${snap.general.botColor.toUpperCase()}` : ''}`
      }
    ];

    const renderGroup = (list) => list.map((item) => `
      <a class="hub-card" href="${escapeHtml(item.href)}" data-keep-guild>
        <div class="hub-card-top">
          <div class="hub-icon">${item.icon}</div>
          <div>
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.desc)}</p>
          </div>
        </div>
        <div class="hub-card-foot">
          <span class="hub-status${item.active ? ' is-active' : ''}">
            <span class="hub-status-dot" aria-hidden="true"></span>
            <span>${escapeHtml(item.status)}</span>
          </span>
          <span class="hub-cta">${escapeHtml(t('Abrir constructor →', 'Open studio →'))}</span>
        </div>
      </a>
    `).join('');

    $('hubBuildersGrid').innerHTML = renderGroup(builders);
    $('hubAutomationGrid').innerHTML = renderGroup(automation);
    $('hubSystemGrid').innerHTML = renderGroup(system);
  }

  initStudio({
    onSnapshot(snap, ctx) {
      renderCards(snap, ctx);
    },
    onLangChange(ctx) {
      renderCards(ctx.snapshot, ctx);
    }
  });
})();
