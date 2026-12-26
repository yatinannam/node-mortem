import type { Records } from './classify.ts';
import type { Source } from './types.ts';

const mdn = (text: string, path: string): Source => ({
  text,
  url: `https://developer.mozilla.org/en-US/docs/Web/${path}`,
});
const node = (text: string, path: string): Source => ({ text, url: `https://nodejs.org/api/${path}` });

const fetchApi = mdn('built-in fetch', 'API/Fetch_API/Using_Fetch');
const promise = mdn('built-in Promise', 'JavaScript/Reference/Global_Objects/Promise');
const optionalChaining = mdn('optional chaining', 'JavaScript/Reference/Operators/Optional_chaining');
const parseArgs = node('util.parseArgs in Node', 'util.html#utilparseargsconfig');
const assetModules: Source = { text: 'webpack asset modules', url: 'https://webpack.js.org/guides/asset-modules/' };
const createReactApp: Source = {
  text: 'The React team deprecated Create React App in February 2025.',
  url: 'https://react.dev/blog/2025/02/14/sunsetting-create-react-app',
};

/**
 * The hand-written list. `npm run check:records` verifies that every suggested
 * npm package exists, is not deprecated and had a release in the last two years.
 */
export const records: Records = {
  // Retired by their maintainers without a flag on npm.
  'create-react-app': { retired: createReactApp, use: ['vite', 'next'] },
  'react-scripts': { retired: createReactApp, use: ['vite', 'next'] },

  // Dates, ids, text
  moment: {
    use: ['date-fns', 'dayjs', 'luxon'],
    note: {
      text: 'Its maintainers call it a legacy project in maintenance mode.',
      url: 'https://momentjs.com/docs/#/-project-status/',
    },
  },
  'moment-timezone': { use: ['luxon', 'dayjs'] },
  'node-uuid': { use: ['uuid', node('crypto.randomUUID in Node', 'crypto.html#cryptorandomuuidoptions')] },
  shortid: { use: ['nanoid'] },
  'left-pad': { use: [mdn('String.prototype.padStart', 'JavaScript/Reference/Global_Objects/String/padStart')] },
  colors: { use: ['chalk', node('util.styleText in Node', 'util.html#utilstyletextformat-text-options')] },
  faker: { use: ['@faker-js/faker'] },

  // Requests
  request: { use: [fetchApi, 'ky', 'got'] },
  'request-promise': { use: [fetchApi, 'ky', 'got'] },
  'request-promise-native': { use: [fetchApi, 'ky', 'got'] },
  'isomorphic-fetch': { use: [fetchApi] },
  'whatwg-fetch': { use: [fetchApi] },
  querystring: { use: [mdn('URLSearchParams', 'API/URLSearchParams')] },

  // Now part of the language or platform
  q: { use: [promise] },
  bluebird: { use: [promise] },
  'es6-promise': { use: [promise] },
  'object-assign': { use: [mdn('Object.assign', 'JavaScript/Reference/Global_Objects/Object/assign')] },
  'array-flatten': { use: [mdn('Array.prototype.flat', 'JavaScript/Reference/Global_Objects/Array/flat')] },
  stable: { use: [mdn('Array.prototype.sort', 'JavaScript/Reference/Global_Objects/Array/sort')] },
  inherits: { use: [mdn('class extends', 'JavaScript/Reference/Classes/extends')] },
  'lodash.get': { use: [optionalChaining] },
  'lodash.isequal': { use: [node('util.isDeepStrictEqual in Node', 'util.html#utilisdeepstrictequalval1-val2-options')] },
  abab: { use: [mdn('atob and btoa', 'API/Window/atob')] },
  domexception: { use: [mdn('built-in DOMException', 'API/DOMException')] },
  'w3c-hr-time': { use: [mdn('performance.now', 'API/Performance/now')] },
  'crypto-js': { use: [mdn('Web Crypto', 'API/Web_Crypto_API')] },
  mkdirp: { use: [node('fs.mkdir with recursive in Node', 'fs.html#fspromisesmkdirpath-options')] },
  minimist: { use: [parseArgs] },
  optimist: { use: [parseArgs, 'yargs'] },
  nomnom: { use: [parseArgs, 'commander'] },

  // Linting and styles
  tslint: { use: ['eslint', 'typescript-eslint'] },
  'babel-eslint': { use: ['@babel/eslint-parser'] },
  'eslint-loader': { use: ['eslint-webpack-plugin'] },
  'eslint-plugin-node': { use: ['eslint-plugin-n'] },
  'node-sass': { use: ['sass'] },

  // Building
  bower: { use: ['npm', 'vite'] },
  'babel-core': { use: ['@babel/core'] },
  'babel-cli': { use: ['@babel/cli'] },
  'babel-polyfill': { use: ['core-js'] },
  '@babel/polyfill': { use: ['core-js'] },
  'babel-preset-env': { use: ['@babel/preset-env'] },
  'babel-preset-es2015': { use: ['@babel/preset-env'] },
  'babel-preset-react': { use: ['@babel/preset-react'] },
  'uglify-es': { use: ['terser'] },
  'uglifyjs-webpack-plugin': { use: ['terser-webpack-plugin'] },
  'extract-text-webpack-plugin': { use: ['mini-css-extract-plugin'] },
  'optimize-css-assets-webpack-plugin': { use: ['css-minimizer-webpack-plugin'] },
  'file-loader': { use: [assetModules] },
  'url-loader': { use: [assetModules] },
  'raw-loader': { use: [assetModules] },
  'rollup-plugin-babel': { use: ['@rollup/plugin-babel'] },
  'rollup-plugin-commonjs': { use: ['@rollup/plugin-commonjs'] },
  'rollup-plugin-node-resolve': { use: ['@rollup/plugin-node-resolve'] },
  'rollup-plugin-terser': { use: ['@rollup/plugin-terser'] },
  'sourcemap-codec': { use: ['@jridgewell/sourcemap-codec'] },
  '@vue/cli-service': { use: ['vite'] },
  jade: { use: ['pug'] },
  'coffee-script': { use: ['coffeescript'] },

  // Testing
  enzyme: { use: ['@testing-library/react'] },
  istanbul: { use: ['c8', 'nyc'] },
  karma: { use: ['vitest'] },
  protractor: { use: ['playwright', 'cypress'] },
  phantomjs: { use: ['playwright', 'puppeteer'] },
  'phantomjs-prebuilt': { use: ['playwright', 'puppeteer'] },
  nightmare: { use: ['playwright', 'puppeteer'] },

  // React and friends
  recompose: { use: [{ text: 'React Hooks', url: 'https://react.dev/reference/react/hooks' }] },
  'react-query': { use: ['@tanstack/react-query'] },
  'react-table': { use: ['@tanstack/react-table'] },
  'react-helmet': { use: ['react-helmet-async'] },
  'react-loadable': { use: ['@loadable/component', { text: 'React.lazy', url: 'https://react.dev/reference/react/lazy' }] },
  'react-beautiful-dnd': { use: ['@hello-pangea/dnd'] },
  'react-virtualized': { use: ['@tanstack/react-virtual', 'react-window'] },
  'redux-devtools-extension': { use: ['@redux-devtools/extension'] },
  '@material-ui/core': { use: ['@mui/material'] },
  '@material-ui/icons': { use: ['@mui/icons-material'] },
  'popper.js': { use: ['@floating-ui/dom'] },
  '@popperjs/core': { use: ['@floating-ui/dom'] },
  vuex: { use: ['pinia'] },

  // Servers and data
  'apollo-server': { use: ['@apollo/server'] },
  'apollo-server-express': { use: ['@apollo/server'] },
  'apollo-boost': { use: ['@apollo/client'] },
  'apollo-client': { use: ['@apollo/client'] },
  'react-apollo': { use: ['@apollo/client'] },
  'graphql-tools': { use: ['@graphql-tools/schema'] },
  'express-graphql': { use: ['graphql-http'] },
  'subscriptions-transport-ws': { use: ['graphql-ws'] },
  'aws-sdk': {
    use: [{ text: 'AWS SDK for JavaScript v3', url: 'https://github.com/aws/aws-sdk-js-v3' }],
  },
  csurf: { use: ['csrf-csrf'] },
  xmldom: { use: ['@xmldom/xmldom'] },
  kue: { use: ['bullmq'] },
  bull: { use: ['bullmq'] },
};
