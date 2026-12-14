// Ilustrações do site. Tudo em SVG, sem imagens externas.
import { useId } from 'react';

/* ---------- cabeças (centro em 0,0; cerca de 200 unidades de altura) ---------- */
const Cao = () => (
  <g>
    <path d="M0-98C60-98 94-58 92-2 91 28 82 46 70 64 54 90 30 102 0 102S-54 90-70 64C-82 46-91 28-92-2-94-58-60-98 0-98Z" fill="#f3b454" />
    <path d="M0-98C14-98 25-96 35-92 22-70 18-40 22 0H-22C-18-40-22-70-35-92-25-96-14-98 0-98Z" fill="#fbd791" />
    <path d="M-58-84C-116-92-146-30-136 34-131 74-96 84-80 52-70 30-74-8-50-52Z" fill="#cf8427" />
    <path d="M58-84C116-92 146-30 136 34 131 74 96 84 80 52 70 30 74-8 50-52Z" fill="#cf8427" />
    <ellipse cy="46" rx="52" ry="43" fill="#fdeac6" />
    <path d="M-12 60Q0 55 12 60V76A12 12 0 0 1-12 76Z" fill="#f07f8a" />
    <path d="M0 34V50M-26 50Q-13 66 0 50 13 66 26 50" fill="none" stroke="#3b1712" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M-20 16Q-20 8-10 8H10Q20 8 20 16 18 34 0 36-18 34-20 16Z" fill="#3b1712" />
    <circle cx="-38" cy="-8" r="10" fill="#3b1712" /><circle cx="38" cy="-8" r="10" fill="#3b1712" />
    <circle cx="-35" cy="-12" r="3.4" fill="#fff" /><circle cx="41" cy="-12" r="3.4" fill="#fff" />
  </g>
);
const Gato = () => (
  <g>
    <path d="M-86-8-82-104Q-79-116-68-108L-16-66Z" fill="#8f8794" /><path d="M86-8 82-104Q79-116 68-108L16-66Z" fill="#8f8794" />
    <path d="M-74-40-70-84-44-62Z" fill="#f4a9ac" /><path d="M74-40 70-84 44-62Z" fill="#f4a9ac" />
    <path d="M0-76C54-76 94-44 94 6S50 86 0 86-94 56-94 6-54-76 0-76Z" fill="#aaa2ae" />
    <path d="M0-76V-44M-22-73-18-50M22-73 18-50" stroke="#7a727f" strokeWidth="9" strokeLinecap="round" />
    <path d="M0 14C32 14 54 30 54 50 54 72 30 86 0 86S-54 72-54 50C-54 30-32 14 0 14Z" fill="#f7f1f2" />
    <ellipse cx="-40" cy="0" rx="11" ry="14" fill="#2b1418" /><ellipse cx="40" cy="0" rx="11" ry="14" fill="#2b1418" />
    <circle cx="-37" cy="-5" r="3.8" fill="#fff" /><circle cx="43" cy="-5" r="3.8" fill="#fff" />
    <path d="M-10 26H10L0 37Z" fill="#e8717d" stroke="#e8717d" strokeWidth="4" strokeLinejoin="round" />
    <path d="M0 38V46M-18 48Q-8 58 0 46 8 58 18 48" fill="none" stroke="#2b1418" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M-62 34-104 26M-62 46-102 52M62 34 104 26M62 46 102 52" stroke="#f7f1f2" strokeWidth="4" strokeLinecap="round" />
  </g>
);
export const Rosto = ({ especie, className = 'rosto' }) => (
  <svg className={className} viewBox="-142 -122 284 244" aria-hidden="true">{especie === 'GATO' ? <g transform="scale(1.1)"><Gato /></g> : <Cao />}</svg>
);

const Pata = ({ fill = '#fff' }) => (
  <g fill={fill}><ellipse cy="14" rx="21" ry="17" /><ellipse cx="-27" cy="-7" rx="8.5" ry="11" transform="rotate(-24 -27 -7)" /><ellipse cx="-10" cy="-21" rx="9" ry="12" transform="rotate(-7 -10 -21)" /><ellipse cx="10" cy="-21" rx="9" ry="12" transform="rotate(7 10 -21)" /><ellipse cx="27" cy="-7" rx="8.5" ry="11" transform="rotate(24 27 -7)" /></g>
);

/* ---------- bolsa de sangue; nivel vai de 0 a 1 ---------- */
const ONDA = 'M-60 66Q-30 54 0 66T60 66 120 66 180 66 240 66V420H-60Z';
function Corpo({ nivel = 1 }) {
  const id = useId().replace(/:/g, ''); const nivelado = { transform: `translateY(${(1 - nivel) * 172}px)` };
  return (
    <g>
      <clipPath id={id}><path d="M28 60Q28 46 42 46H158Q172 46 172 60V196Q172 228 140 228H60Q28 228 28 196Z" /></clipPath>
      <clipPath id={id + 's'}><path className="sangue" style={nivelado} d={ONDA} /></clipPath>
      <path d="M78 236H92V266H78ZM108 236H122V258H108Z" fill="#f2c3c5" />
      <path d="M16 52Q16 22 46 22H154Q184 22 184 52V200Q184 240 144 240H56Q16 240 16 200Z" fill="#fff" stroke="#f2c3c5" strokeWidth="5" />
      <rect x="78" y="30" width="44" height="9" rx="4.5" fill="#f2c3c5" />
      <g clipPath={`url(#${id})`}>
        <rect x="28" y="46" width="144" height="182" fill="#fdecec" />
        <g transform="translate(100 146) scale(1.25)"><Pata fill="#f2c3c5" /></g>
        <path className="sangue" style={nivelado} d={ONDA} fill="#c4152f" />
      </g>
      <g clipPath={`url(#${id}s)`}><g transform="translate(100 146) scale(1.25)"><Pata /></g></g>
    </g>
  );
}
export const Bolsa = ({ nivel, className = 'bolsa', rotulo }) => (
  <svg className={className} viewBox="0 0 200 270" {...(rotulo ? { role: 'img', 'aria-label': rotulo } : { 'aria-hidden': true })}><Corpo nivel={nivel} /></svg>
);

/* ---------- cena do topo: o cão doa, a bolsa enche, o gato recebe ---------- */
export const CenaHero = () => (
  <svg className="cena" viewBox="0 0 640 540" role="img" aria-label="Um golden retriever e um gato ligados por um tubo a uma bolsa de sangue">
    {/* cão */}
    <path d="M66 540C50 470 78 424 116 380 92 330 100 300 130 290H288C318 300 322 332 304 380 340 424 356 474 344 540Z" fill="#f3b454" />
    <path d="M142 322C170 352 250 352 278 322 296 376 280 440 210 462 140 440 124 376 142 322Z" fill="#fbd791" />
    <path d="M148 540C142 500 144 470 156 440M268 540C276 500 274 470 262 440" stroke="#cf8427" strokeWidth="6" strokeLinecap="round" fill="none" />
    <path className="tubo" d="M262 470C350 486 372 420 350 352 330 286 366 236 424 226 452 220 459 206 459 178" />
    <g transform="translate(210 206) scale(1.34)"><Cao /></g>
    <path d="M222 452Q250 462 282 450L286 484Q252 498 218 486Z" fill="#fff" /><path d="M252 480C238 470 242 460 252 467 262 460 266 470 252 480Z" fill="#c4152f" />
    {/* gato */}
    <path d="M556 540C640 530 644 450 606 438 586 432 576 452 592 462" fill="none" stroke="#8f8794" strokeWidth="24" strokeLinecap="round" />
    <path d="M386 540C378 490 394 446 420 420H532C560 446 574 490 568 540Z" fill="#aaa2ae" />
    <path d="M440 426H512C522 460 510 500 476 510 442 500 430 460 440 426Z" fill="#f7f1f2" />
    <path className="tubo t2" d="M481 178C482 222 596 214 604 312 610 392 590 456 528 474" />
    <g transform="translate(476 366) scale(.98)"><Gato /></g>
    <path d="M500 458Q522 466 552 456L558 488Q528 498 500 490Z" fill="#fff" />
    {/* bolsa */}
    <path d="M470 0V22" stroke="#fff" strokeWidth="6" />
    <g transform="translate(396 14) scale(.74)"><Corpo /></g>
  </svg>
);

/* ---------- quatro doações por ano, até três vidas em cada ---------- */
export const DozeVidas = () => (
  <svg className="doze" viewBox="0 0 560 250" role="img" aria-label="Quatro bolsas de sangue, cada uma ligada a três patas: até doze vidas em um ano">
    {[0, 1, 2, 3].map(i => (
      <g key={i} transform={`translate(${i * 142} 0)`}>
        <g transform="translate(24 0) scale(.43)"><Corpo /></g>
        <path d="M67 110V144M67 126Q67 144 23 146M67 126Q67 144 111 146" transform="translate(0 4)" fill="none" stroke="#c4152f" strokeWidth="4" strokeLinecap="round" />
        {[23, 67, 111].map((x, k) => <g key={k} transform={`translate(${x} 178) scale(.56)`}><Pata fill={['#f3b454', '#8f8794', '#cf8427'][(k + i) % 3]} /></g>)}
      </g>
    ))}
  </svg>
);
