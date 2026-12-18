/* 백업 내보내기 · 읽기 */
'use strict';

function exportBackup() {
  var names = ['settings', 'categories', 'menu_items', 'option_groups', 'options', 'orders',
    'order_items', 'order_item_options', 'payment_intents', 'payments', 'discounts',
    'daily_closings', 'staff', 'audit_log', 'counters'];
  var jobs = [];
  for (var i = 0; i < names.length; i++) { jobs.push(dbAll(names[i])); }
  return Promise.all(jobs).then(function (res) {
    var data = { app: APP_ID, version: APP_VERSION, exported_at: new Date().toISOString() };
    for (var j = 0; j < names.length; j++) { data[names[j]] = res[j]; }
    var name = 'pos-backup-' + ymd(new Date()) + '-' + pad2(new Date().getHours()) + pad2(new Date().getMinutes()) + '.json';
    downloadText(name, JSON.stringify(data, null, 1), 'application/json');
    return name;
  });
}

function importBackup(file) {
  return new Promise(function (resolve, reject) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var data = JSON.parse(String(fr.result));
        if (!data || !data.settings) { reject(new Error('bad')); return; }
        resolve(data);
      } catch (e) { reject(e); }
    };
    fr.onerror = function () { reject(new Error('read')); };
    fr.readAsText(file);
  });
}
