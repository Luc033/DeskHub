import {Bell,CalendarDays,CircleHelp,Ellipsis,EllipsisVertical,ExternalLink,Filter,Info,LayoutGrid,LogOut,Printer,Settings,ShoppingCart,Trash2,TriangleAlert} from 'lucide-react';
// A chave é literal. Somente assets empacotados e revisados podem fornecer src.
export const iconRegistry = new Map([
['images/cog.png',{label:'preferencias',icon:Settings,tone:'neutral'}],
['https://i.imgur.com/QrLDGGi.png',{label:'central',icon:LayoutGrid,tone:'neutral'}],
['https://i.imgur.com/nMDpGVa.png',{label:'carrinho_multi',icon:ShoppingCart,tone:'neutral'}],
['https://i.imgur.com/ByqZL9P.png',{label:'lixeiraC',icon:Trash2,tone:'neutral'}],
['https://i.imgur.com/WQNuHi9.png',{label:'3_pontos_h',icon:Ellipsis,tone:'neutral'}],
['https://i.imgur.com/l4UXENt.png',{label:'3_pontos_v',icon:EllipsisVertical,tone:'neutral'}],
['https://i.imgur.com/hBDNcCj.png',{label:'calendario',icon:CalendarDays,tone:'info'}],
['https://i.imgur.com/pzSZY86.png',{label:'central_de_ajuda',icon:CircleHelp,tone:'info'}],
['https://i.imgur.com/rFEAmVU.png',{label:'filtro',icon:Filter,tone:'neutral'}],
['https://i.imgur.com/aunjIrz.png',{label:'impressao',icon:Printer,tone:'neutral'}],
['https://i.imgur.com/T645Hry.png',{label:'lixeiraV',icon:Trash2,tone:'danger'}],
['https://i.imgur.com/0n7oVZu.png',{label:'notificacoes',icon:Bell,tone:'neutral'}],
['https://i.imgur.com/31vsBxp.png',{label:'OBS',icon:TriangleAlert,tone:'warning'}],
['https://i.imgur.com/SB3UPqf.png',{label:'AVISO',icon:TriangleAlert,tone:'warning'}],
['https://i.imgur.com/r5k6yyb.png',{label:'ATENÇÃO',icon:TriangleAlert,tone:'warning'}],
['https://i.imgur.com/V0FRmo0.png',{label:'DICA',icon:Info,tone:'info'}],
['https://i.imgur.com/nNLVZJT.png',{label:'link-externo',icon:ExternalLink,tone:'info'}],
['https://i.imgur.com/Le8CcsI.png',{label:'preferencias',icon:Settings,tone:'neutral'}],
['https://i.imgur.com/eFyEeE0.png',{label:'central_de_extensoes',icon:LayoutGrid,tone:'neutral'}],
['images/sign-out.png',{label:'sair',icon:LogOut,tone:'danger'}],
]);
