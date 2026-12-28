import { cpSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
cpSync('public', 'dist', { recursive: true });
const copy = (pkg, dir, ...files) => files.forEach((f) => cpSync(`node_modules/@mercuryworkshop/${pkg}/dist/${f}`, `dist/${dir}/${f}`));
copy('scramjet', 'scramjet', 'scramjet.js', 'scramjet.wasm');
copy('scramjet-controller', 'controller', 'controller.api.js', 'controller.inject.js', 'controller.sw.js');
copy('libcurl-transport', 'libcurl', 'index.mjs');
