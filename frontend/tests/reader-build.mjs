import {build} from 'vite';
import {resolve} from 'node:path';
await build({base:'./',build:{outDir:'../report/311/screen',emptyOutDir:false,
  rollupOptions:{input:resolve('tests/reader.html')}}});
