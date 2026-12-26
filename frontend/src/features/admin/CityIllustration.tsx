function Tower({ x, y, floors }: { x: number; y: number; floors: number }) {
  const h = floors * 10 + 6;
  return (
    <g transform={`translate(${x} ${y - h})`}>
      <path d={`M-20 0l20 10v${h}l-20-10Z`} fill="#79d9bb" />
      <path d={`M20 0L0 10v${h}l20-10Z`} fill="#22977f" />
      <path d="M-20 0L0-10 20 0 0 10Z" fill="#e2fff1" />
      <path d="M-12 0L0-6 12 0 0 6Z" fill="#abead4" />
      {Array.from({ length: floors }, (_, i) => (
        <g key={i} transform={`translate(0 ${6 + i * 10})`} strokeWidth="5" strokeDasharray="4 2">
          <path d="M-17 0l15 7.5" stroke="#267e78" />
          <path d="M17 0L2 7.5" stroke={i === 1 ? '#ffe89a' : '#155d5d'} />
        </g>
      ))}
    </g>
  );
}

export function CityIllustration() {
  return (
    <svg className="ops-city" viewBox="0 0 320 205" aria-hidden="true">
      <defs>
        <linearGradient id="district" x2="1" y2="1">
          <stop stopColor="#78e7b1" /><stop offset="1" stopColor="#15a582" />
        </linearGradient>
        <g id="sapling">
          <ellipse rx="10" ry="4" fill="#065e54" opacity=".45" />
          <path d="M0 0v-12" stroke="#114b3c" strokeWidth="3" />
          <ellipse cy="-17" rx="8" ry="13" fill="#128258" />
          <ellipse cx="-2" cy="-20" rx="6" ry="10" fill="#bbef7a" />
        </g>
      </defs>
      <path d="M12 118l148-74 148 74-148 74Z" fill="#082f30" />
      <path d="M12 106v10l148 74 148-74v-10" fill="#0c7460" />
      <path d="M160 180v10l148-74v-10" fill="#0d4947" />
      <path d="M12 106l148-74 148 74-148 74Z" fill="url(#district)" stroke="#93f8cc" />
      <path d="M90 67l140 70-14 7L76 74ZM238 71L90 145l-14-7 148-74Z" fill="#196565" />
      <path d="M83 71l140 70M231 67L83 141" stroke="#efffe6" strokeDasharray="5 4" fill="none" />
      <Tower x={139} y={78} floors={4} />
      <Tower x={182} y={80} floors={6} />
      <Tower x={157} y={92} floors={3} />
      <Tower x={82} y={119} floors={3} />
      <Tower x={221} y={121} floors={4} />
      <Tower x={251} y={108} floors={2} />
      {[[47,110],[110,106],[115,119],[266,115],[201,131],[136,148],[153,156],[182,150]].map(([x,y]) =>
        <use key={x} href="#sapling" x={x} y={y} />
      )}
      <g transform="translate(108 128)">
        <ellipse rx="12" ry="6" fill="#fef08a" opacity=".5" />
        <path d="M0 0C-4-8-17-19-17-29a17 17 0 1 1 34 0C17-19 4-8 0 0Z" fill="#ffc552" stroke="#ffedaa" strokeWidth="2" />
        <circle cy="-29" r="7" fill="#764015" />
      </g>
    </svg>
  );
}
