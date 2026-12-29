// Karma config that runs a project's own karma.conf.js in headless Chrome with extensions off.
// Managed Chrome extensions on some machines make green specs fail; this keeps them out.
// Local use only: never copy it into a repository.
//
// Run from the Angular workspace folder (the one with angular.json):
//   bash:       NG_PROJECT=<project> npx ng test --project <project> --watch=false --karma-config "<this file>" --browsers=NoExt
//   PowerShell: $env:NG_PROJECT='<project>'; npx ng test --project <project> --watch=false --karma-config "<this file>" --browsers=NoExt
// The base config is KARMA_BASE_CONFIG if set, else the karmaConfig of NG_PROJECT's test target in angular.json,
// else the only project in angular.json that has one.
const fs = require('fs');
const path = require('path');

function baseConfigPath() {
  if (process.env.KARMA_BASE_CONFIG) return path.resolve(process.env.KARMA_BASE_CONFIG);
  const ng = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'angular.json'), 'utf8'));
  const withKarma = Object.entries(ng.projects || {})
    .map(([name, p]) => [name, p?.architect?.test?.options?.karmaConfig])
    .filter(([, k]) => k);
  const pick = process.env.NG_PROJECT
    ? withKarma.find(([name]) => name === process.env.NG_PROJECT)
    : withKarma.length === 1 ? withKarma[0] : undefined;
  if (!pick) {
    throw new Error('karma.noext.js: set NG_PROJECT to one of ' + withKarma.map(([n]) => n).join(', ') + ', or KARMA_BASE_CONFIG');
  }
  return path.join(process.cwd(), pick[1]);
}

module.exports = function (config) {
  require(baseConfigPath())(config);
  config.set({
    customLaunchers: { NoExt: { base: 'ChromeHeadless', flags: ['--disable-extensions'] } },
    browsers: ['NoExt'],
    singleRun: true,
    restartOnFileChange: false,
  });
};
