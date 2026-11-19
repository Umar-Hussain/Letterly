/* Letterly - reminders that help instead of annoy.
   At most ONE browser notification per day (or per week), only when something needs doing,
   only if the student has turned it on, and never for snoozed or dismissed suggestions. */
(function (g) {
  const LL = (g.LL = g.LL || {});
  const U = LL.util;
  const N = (LL.notify = {});

  N.MODES = {
    daily: 'Once a day, only when a follow-up is due',
    urgent: 'Only for urgent or high-risk letters',
    weekly: 'One summary a week',
    off: 'Never (I will check the app myself)'
  };

  N.supported = function () { return typeof Notification !== 'undefined'; };
  N.permission = function () { return N.supported() ? Notification.permission : 'unsupported'; };

  N.requestPermission = function () {
    if (!N.supported()) return Promise.resolve('unsupported');
    try { return Promise.resolve(Notification.requestPermission()); } catch (e) { return Promise.resolve('denied'); }
  };

  /** Decide whether to show today's reminder. Returns the message shown, or null. */
  N.check = function () {
    const st = LL.store.get();
    const s = st.settings;
    if (s.reminderMode === 'off' || !s.browserNotify || N.permission() !== 'granted') return null;
    const today = LL.store.today();
    const ranked = LL.engine.rankAll(st, today);
    let list = LL.engine.nudges(ranked);
    if (s.reminderMode === 'urgent') list = list.filter(function (i) { return i.level.key === 'urgent' || i.level.key === 'high'; });
    if (!list.length) return null;
    if (s.lastNudgeDay) {
      const gap = U.diffDays(today, s.lastNudgeDay);
      if (s.reminderMode === 'weekly' ? gap < 7 : gap < 1) return null;
    }
    const top = list[0];
    const body = list.length === 1
      ? U.recName(top.rec) + ': ' + top.action.label.toLowerCase() + '.'
      : list.length + ' letters need attention. Most at risk: ' + U.recName(top.rec) + '.';
    try { new Notification('Letterly', { body: body, tag: 'letterly-reminder' }); } catch (e) { return null; }
    LL.store.updateSettings({ lastNudgeDay: today });
    return body;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
