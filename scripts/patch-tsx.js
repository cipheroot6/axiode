/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs');
const path = require('path');

// Patch tsx to use module.registerHooks when available
const tsxFiles = [
  path.join(__dirname, '../node_modules/tsx/dist/register-2sWVXuRQ.cjs'),
  path.join(__dirname, '../node_modules/tsx/dist/register-B7jrtLTO.mjs')
];

for (const file of tsxFiles) {
  if (fs.existsSync(file)) {
    let content = fs.readFileSync(file, 'utf8');
    let modified = false;

    if (content.includes('p.register(')) {
      content = content.replace(/p\.register\(/g, '(p.registerHooks || p.register)(');
      content = content.replace(/if\(!p\.register\)/g, 'if(!p.registerHooks && !p.register)');
      modified = true;
    }

    if (content.includes('m.register(')) {
      content = content.replace(/m\.register\(/g, '(m.registerHooks || m.register)(');
      content = content.replace(/if\(!m\.register\)/g, 'if(!m.registerHooks && !m.register)');
      modified = true;
    }

    if (modified) {
      fs.writeFileSync(file, content, 'utf8');
    }
  }
}

// Patch @tailwindcss/node to avoid DEP0205 warning on newer Node versions
const jsFile = path.join(__dirname, '../node_modules/@tailwindcss/node/dist/index.js');
const mjsFile = path.join(__dirname, '../node_modules/@tailwindcss/node/dist/index.mjs');

const jsOriginal = 'process.versions.bun||_t.register?.((0,Dt.pathToFileURL)(require.resolve("@tailwindcss/node/esm-cache-loader")));';
const jsOldPatch = `if (!process.versions.bun) {
  if (typeof _t.registerHooks === 'function') {
    _t.registerHooks({
      resolve(specifier, context, nextResolve) {
        const r = nextResolve(specifier, context);
        const { isBuiltin: i } = require("module");
        const loaderUrl = (0,Dt.pathToFileURL)(require.resolve("@tailwindcss/node/esm-cache-loader")).toString();
        if (r.url === loaderUrl || i(r.url) || !context.parentURL) return r;
        let t = new URL(context.parentURL).searchParams.get("id");
        if (t === null) return r;
        let l = new URL(r.url);
        l.searchParams.set("id", t);
        return { ...r, url: \`\${l}\` };
      }
    });
  } else {
    _t.register?.((0,Dt.pathToFileURL)(require.resolve("@tailwindcss/node/esm-cache-loader")));
  }
}`;

const jsNewPatch = `if (!process.versions.bun) {
  if (typeof _t.registerHooks === 'function') {
    const { isBuiltin: i } = require("module");
    const loaderUrl = (0,Dt.pathToFileURL)(require.resolve("@tailwindcss/node/esm-cache-loader")).toString();
    _t.registerHooks({
      resolve(specifier, context, nextResolve) {
        const r = nextResolve(specifier, context);
        if (r.url === loaderUrl || i(r.url) || !context.parentURL) return r;
        let t = new URL(context.parentURL).searchParams.get("id");
        if (t === null) return r;
        let l = new URL(r.url);
        l.searchParams.set("id", t);
        return { ...r, url: \`\${l}\` };
      }
    });
  } else {
    _t.register?.((0,Dt.pathToFileURL)(require.resolve("@tailwindcss/node/esm-cache-loader")));
  }
}`;

const mjsOriginal = 'if(!process.versions.bun){let e=fe.createRequire(import.meta.url);fe.register?.(Xr(e.resolve("@tailwindcss/node/esm-cache-loader")))}';
const mjsOldPatch = `if(!process.versions.bun){
  let e=fe.createRequire(import.meta.url);
  if (typeof fe.registerHooks === 'function') {
    fe.registerHooks({
      resolve(specifier, context, nextResolve) {
        const r = nextResolve(specifier, context);
        const { isBuiltin: i } = fe;
        const loaderUrl = Xr(e.resolve("@tailwindcss/node/esm-cache-loader")).toString();
        if (r.url === loaderUrl || i(r.url) || !context.parentURL) return r;
        let t = new URL(context.parentURL).searchParams.get("id");
        if (t === null) return r;
        let l = new URL(r.url);
        l.searchParams.set("id", t);
        return { ...r, url: \`\${l}\` };
      }
    });
  } else {
    fe.register?.(Xr(e.resolve("@tailwindcss/node/esm-cache-loader")));
  }
}`;

const mjsNewPatch = `if(!process.versions.bun){
  let e=fe.createRequire(import.meta.url);
  if (typeof fe.registerHooks === 'function') {
    const { isBuiltin: i } = fe;
    const loaderUrl = Xr(e.resolve("@tailwindcss/node/esm-cache-loader")).toString();
    fe.registerHooks({
      resolve(specifier, context, nextResolve) {
        const r = nextResolve(specifier, context);
        if (r.url === loaderUrl || i(r.url) || !context.parentURL) return r;
        let t = new URL(context.parentURL).searchParams.get("id");
        if (t === null) return r;
        let l = new URL(r.url);
        l.searchParams.set("id", t);
        return { ...r, url: \`\${l}\` };
      }
    });
  } else {
    fe.register?.(Xr(e.resolve("@tailwindcss/node/esm-cache-loader")));
  }
}`;

if (fs.existsSync(jsFile)) {
  let content = fs.readFileSync(jsFile, 'utf8');
  if (content.includes(jsOriginal)) {
    content = content.replace(jsOriginal, jsNewPatch);
    fs.writeFileSync(jsFile, content, 'utf8');
  } else if (content.includes(jsOldPatch)) {
    content = content.replace(jsOldPatch, jsNewPatch);
    fs.writeFileSync(jsFile, content, 'utf8');
  }
}

if (fs.existsSync(mjsFile)) {
  let content = fs.readFileSync(mjsFile, 'utf8');
  if (content.includes(mjsOriginal)) {
    content = content.replace(mjsOriginal, mjsNewPatch);
    fs.writeFileSync(mjsFile, content, 'utf8');
  } else if (content.includes(mjsOldPatch)) {
    content = content.replace(mjsOldPatch, mjsNewPatch);
    fs.writeFileSync(mjsFile, content, 'utf8');
  }
}
