import { useId } from 'react';

/** Illustration schématique du réseau, indépendante de la tournée calculée. */
export function NetworkArt() {
  const id = useId();
  return <svg className="network-art" viewBox="0 0 520 305" fill="none" aria-hidden="true">
    <defs>
      <pattern id={id} width="86" height="46" patternUnits="userSpaceOnUse">
        <path d="M0 0 86 46M86 0 0 46" stroke="#8ae5cf" strokeOpacity=".14" />
      </pattern>
      <g id={id + 'hospital'}>
        <path d="M-52 0 0-27 52 0 0 27Z" fill="#103e43" stroke="#68bcae"/>
        <path d="M-34-36 0-54 34-36 0-18Z" fill="#fff"/>
        <path d="M-34-36 0-18V17L-34 0Z" fill="#b9eadd"/>
        <path d="M0-18 34-36V0L0 17Z" fill="#68c9b8"/>
        <path d="M-17-26V-72L0-81 17-72V-26L0-17Z" fill="#effff9"/>
        <path d="M0-63 17-72V-26L0-17Z" fill="#84d9cb"/>
        <path d="M-17-72 0-81 17-72 0-63Z" fill="#fff"/>
        <path d="M-8-56V-41M-14-52L-2-46" stroke="#df5e60" strokeWidth="4"/>
        <path d="M-25-22V-9M-16-17V-4M-7-12V1M8-12V1M17-17V-4M26-22V-9" stroke="#16626b" strokeWidth="4"/>
      </g>
    </defs>
    <rect width="520" height="305" fill={'url(#'+id+')'}/>
    <path d="M0 145 168 235 414 103 520 160M85 0 520 233M62 300 465 84" stroke="#69c5b0" strokeWidth="12" opacity=".13"/>
    <path d="M89 138 260 230 429 140 316 80 144 172" stroke="#8ff5cd" strokeWidth="3" strokeLinejoin="round" strokeDasharray="7 5"/>
    {[[89,138],[260,230],[429,140]].map(([x,y]) =>
      <use key={x} href={'#'+id+'hospital'} x={x} y={y} />)}
    {[[170,182],[316,80],[347,184]].map(([cx,cy]) =>
      <circle key={cx} cx={cx} cy={cy} r="6" stroke="#d2fff4" strokeWidth="3" fill="#078572"/>)}
    <g transform="translate(260 110)">
      <path d="M0-41C-5-30-26-12-26 3a26 26 0 0 0 52 0C26-12 5-30 0-41" fill="#ff8177"/>
      <path d="M-14 2Q-14 13-4 16" stroke="#ffe0d7" strokeWidth="5" strokeLinecap="round"/>
    </g>
  </svg>;
}

export function BrandMark() {
  return <span className="sidebar-logo" aria-hidden="true">
    <svg width="28" height="30" viewBox="0 0 28 32">
      <path fill="currentColor" d="M14 1C10 8 2 13 2 20a12 12 0 0 0 24 0C26 13 18 8 14 1Z"/>
      <path d="M14 13v13m-6.5-6.5h13" stroke="#123b3c" strokeWidth="3.5"/>
    </svg>
  </span>;
}
