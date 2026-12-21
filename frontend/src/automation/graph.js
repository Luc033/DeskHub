// Connections, rather than the storage order, determine neighbours.
function redirect(flow, from, to) {
  const swap = (id) => (id === from ? to : id);
  return {
    ...flow,
    first: swap(flow.first),
    nodes: flow.nodes.map((n) => ({
      ...n,
      next: swap(n.next),
      ...(n.kind === 'switch' ? { cases: n.cases.map((c) => ({ ...c, to: swap(c.to) })) } : {}),
      ...(n.kind === 'if' ? { no: swap(n.no) } : {}),
    })),
  };
}
export function without(flow, id, target) {
  return redirect({ ...flow, nodes: flow.nodes.filter((n) => n.id !== id) }, id, target);
}
export function moveLinear(flow, id, delta) {
  const incoming = (to) =>
    flow.nodes.filter((n) => n.next === to || n.no === to || n.cases?.some((c) => c.to === to));
  const node = flow.nodes.find((n) => n.id === id);
  if (!node) return null;
  const a = delta === 1 ? node : incoming(id)[0];
  const b = flow.nodes.find((n) => n.id === a?.next);
  if (
    !a ||
    !b ||
    ['if', 'switch', 'stop'].includes(a.kind) ||
    ['if', 'switch', 'stop'].includes(b.kind) ||
    (delta === -1 && b !== node) ||
    b.id === flow.first ||
    incoming(b.id).length !== 1 ||
    incoming(a.id).length + Number(flow.first === a.id) !== 1 ||
    [a.id, b.id].includes(b.next)
  )
    return null;
  const result = redirect(flow, a.id, b.id);
  const swap = (n) => (n === a ? { ...b, next: a.id } : n === b ? { ...a, next: b.next } : n);
  return {
    ...result,
    nodes: result.nodes.map((n, i) => ([a, b].includes(flow.nodes[i]) ? swap(flow.nodes[i]) : n)),
  };
}
export function safeTarget(flow, source, target) {
  const pending = [target],
    seen = new Set();
  while (pending.length) {
    const id = pending.pop();
    if (id === source || id === 'root') return false;
    if (id === 'end' || seen.has(id)) continue;
    seen.add(id);
    const n = flow.nodes.find((x) => x.id === id);
    if (!n) return false;
    pending.push(n.next, ...(n.cases || []).map((c) => c.to));
    if (n.kind === 'if') pending.push(n.no);
  }
  return true;
}
