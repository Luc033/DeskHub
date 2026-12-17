import { indexRows, search } from './search.js';
let index = [];
self.onmessage = ({ data }) => {
  if (data.rows) {
    index = indexRows(data.rows);
    return;
  }
  const { id, query, filters } = data;
  self.postMessage({ id, results: search(index, query, filters) });
};
