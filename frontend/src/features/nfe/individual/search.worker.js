import { engine } from './terms.js';
const run = engine();
self.onmessage = ({ data }) => {
  const { session, request, type } = data;
  const hits = run(data);
  if (type !== 'append') self.postMessage({ session, request, type, hits }, hits ? [hits.buffer] : []);
};
