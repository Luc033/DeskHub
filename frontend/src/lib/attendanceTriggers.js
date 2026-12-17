import { MessageSquare, Smile, Route, Link } from 'lucide-react';

const messages = {
  dataKey: 'messages',
  insertField: 'content',
  hint: 'topic',
  icon: MessageSquare,
  label: 'Mensagens',
  color: 'text-teal-600',
};
export const triggers = {
  '/': messages,
  '|': messages,
  ':': {
    dataKey: 'emojis',
    insertField: 'value',
    hint: 'value',
    icon: Smile,
    label: 'Emojis',
    color: 'text-amber-500',
  },
  '<': {
    dataKey: 'shortcuts',
    insertField: 'content',
    hint: 'content',
    icon: Route,
    label: 'Rotas',
    color: 'text-purple-500',
  },
  '&': {
    dataKey: 'links',
    insertField: 'url',
    hint: 'url',
    icon: Link,
    label: 'Links',
    color: 'text-teal-500',
  },
};

export function findTrigger(text, head) {
  const before = text.slice(0, head);
  const match = before.match(/(?:^|\s)([|/:<&])([\p{L}\p{N}_.-]*)$/u);
  if (!match) return null;
  const [, trigger, query] = match;
  const start = head - 1 - query.length;
  const line = before.slice(before.lastIndexOf('\n') + 1);
  if ((line.match(/`/g)?.length ?? 0) % 2 || /\[[^\]]*$|\]\([^)]*$/.test(line)) return null;
  if (/[<&|]/.test(trigger) && /\d\s+$/.test(before.slice(0, start))) return null;
  return { trigger, query, start, head };
}
