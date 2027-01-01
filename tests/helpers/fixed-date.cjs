const vm = require('node:vm');

// テストの固定データと時計を同じ年にする。ホストや実際のサイトの Date は変更しない。
module.exports = function setTestYear(context, year = 2026) {
  const timestamp = Date.UTC(year, 8, 27, 3);
  vm.runInContext(`
    globalThis.Date = class extends Date {
      constructor(...args) { super(...(args.length ? args : [${timestamp}])); }
      static now() { return ${timestamp}; }
    };
  `, context);
};
