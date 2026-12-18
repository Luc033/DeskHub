import { symbols } from './iconRegistry';
import { useId } from 'react';
import {
  Settings,
  Trash2,
  CalendarDays,
  CircleHelp,
  TriangleAlert,
  Info,
  Printer,
  Image,
  ExternalLink,
  LogOut,
  ShoppingCart,
} from 'lucide-react';

// Recortes na malha 24 × 24 do Lucide. A máscara deixa o próprio fundo
// do editor aparecer nos detalhes, inclusive em seleções e no tema escuro.
const details = new Map([
  [
    Settings,
    <circle key="gear" cx="12" cy="12" r="3.5" fill="black" stroke="none" />,
  ],
  [Trash2, <path key="bin" d="M5 8h14M10 11v6M14 11v6" />],
  [
    CalendarDays,
    <path
      key="dates"
      d="M4 9h16M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01"
    />,
  ],
  [
    CircleHelp,
    <path
      key="help"
      d="M9 9a3 3 0 1 1 5 2.2Q12 12.5 12 14M12 17h.01"
      strokeWidth="2.5"
    />,
  ],
  [TriangleAlert, <path key="warn" d="M12 9v4M12 17h.01" strokeWidth="2.5" />],
  [Info, <path key="info" d="M12 8h.01M12 12v4" strokeWidth="2.5" />],
  [Printer, <path key="print" d="M7 7.5h10M7 15h10M9 19h6M18 11.5h.01" />],
  [
    Image,
    <g key="image">
      <circle cx="9" cy="9" r="2.3" stroke="none" fill="black" />
      <path d="M7 20l8-8q1-1 2 0l3 3" />
    </g>,
  ],
  [ExternalLink, <path key="link" d="M8 12L15 5M12 16L19 9" />],
  [LogOut, <path key="exit" d="M9 9.5h3M9 14.5h3" />],
]);

const cuts = {
  CircleCheck: 'M7 12l3 3 7-7',
  CircleX: 'M8 8l8 8M16 8l-8 8',
  Clock: 'M12 6v6l4 2',
  House: 'M10 21v-8h4v8',
  Lock: 'M7 10h10M12 14v2',
  ShoppingBag: 'M5 6h14M8 10a4 4 0 0 0 8 0',
  Tag: 'M7 7h.1',
  Archive: 'M3 8h18M10 12h4',
  Package: 'M3 7l9 5 9-5M12 12v9M8 5l8 4',
  Truck: 'M14 5v12M6 18h.1M18 18h.1',
  FileText: 'M14 3v5h5M8 12h8M8 16h6',
  ClipboardList: 'M9 5h6M8 11h.1M12 11h4M8 15h.1M12 15h4',
  CreditCard: 'M3 9h18M6 14h4',
  Banknote: 'M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M5 12h.1M19 12h.1',
  Mail: 'M3 7l9 6 9-6',
  Pencil: 'M14 6l4 4',
  Save: 'M8 3v5h7M7 21v-7h10v7',
  UserRound: 'M6 13h12',
  Folder: 'M3 9h18',
};
for (const [key, d] of Object.entries(cuts))
  details.set(symbols[key], <path key={key} d={d} />);
const linear = [
  'Search',
  'Menu',
  'Download',
  'Upload',
  'Plus',
  'Minus',
  'Check',
].map((k) => symbols[k]);
export default function SolidIcon({ icon: Icon = Image, size = 16 }) {
  const id = useId();
  const cutout = details.get(Icon);
  const arrow = Icon === ExternalLink || Icon === LogOut;
  return (
    <svg viewBox="0 0 24 24" height={size} width={size} aria-hidden="true">
      {cutout && (
        <defs>
          <mask
            id={id}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="24"
            height="24"
          >
            <rect width="24" height="24" fill="white" />
            <g stroke="black" strokeWidth="2" strokeLinecap="round" fill="none">
              {cutout}
            </g>
          </mask>
        </defs>
      )}
      <g mask={cutout ? 'url(#' + id + ')' : undefined}>
        <Icon
          size={24}
          strokeWidth={
            linear.includes(Icon)
              ? 3
              : arrow
                ? 2.7
                : Icon === ShoppingCart
                  ? 2
                  : 1.6
          }
          fill={linear.includes(Icon) ? 'none' : 'currentColor'}
        />
      </g>
    </svg>
  );
}
