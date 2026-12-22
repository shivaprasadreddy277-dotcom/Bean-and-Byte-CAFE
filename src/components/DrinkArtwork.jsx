import { useEffect, useState } from 'react';
const CATEGORY_PALETTE = {
  'Coffee & Beverages': { bg: '#EDE9E3', stroke: '#3B2B22', accent: '#6B4226' },
  'Tea & Hot Drinks': { bg: '#EBF0E8', stroke: '#2F3E2E', accent: '#556B4E' },
  'Milkshakes & Juices': { bg: '#F7EAE5', stroke: '#6B4226', accent: '#C56A4A' },
  'Burgers & Sandwiches': { bg: '#F1E9DD', stroke: '#503A28', accent: '#A56835' },
  'Pizza & Pasta': { bg: '#F7E8DE', stroke: '#603A2A', accent: '#C85736' },
  'Snacks & Sides': { bg: '#EEECE4', stroke: '#4C4739', accent: '#9B844D' },
  'Cakes & Desserts': { bg: '#F4E8EB', stroke: '#5B3846', accent: '#A85D73' },
};

function VesselSvg({ category, isIced }) {
  const palette = CATEGORY_PALETTE[category] ?? CATEGORY_PALETTE['Coffee & Beverages'];

  if (['Burgers & Sandwiches', 'Pizza & Pasta', 'Snacks & Sides', 'Cakes & Desserts'].includes(category)) {
    return (
      <svg viewBox="0 0 120 100" className="h-24 w-24" fill="none" aria-hidden="true">
        <ellipse cx="60" cy="58" rx="38" ry="25" stroke={palette.stroke} strokeWidth="2" />
        <ellipse cx="60" cy="58" rx="28" ry="16" fill={palette.accent} fillOpacity="0.28" />
        <path d="M37 58H83M60 42V74" stroke={palette.stroke} strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="49" cy="53" r="3" fill={palette.accent} />
        <circle cx="68" cy="63" r="3" fill={palette.accent} />
      </svg>
    );
  }

  if (category === 'Pour-Over') {
    return (
      <svg viewBox="0 0 120 100" className="h-24 w-24" fill="none" aria-hidden="true">
        <path
          d="M36 22H84L68 48H52L36 22Z"
          stroke={palette.stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M44 48H76" stroke={palette.stroke} strokeWidth="1.8" strokeLinecap="round" />
        <path
          d="M48 48L40 82C39.2 85.4 41.8 88 45.3 88H74.7C78.2 88 80.8 85.4 80 82L72 48"
          stroke={palette.stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M44 68H76L79 81C79.5 83.2 77.8 85 75.5 85H44.5C42.2 85 40.5 83.2 41 81L44 68Z"
          fill={palette.accent}
          fillOpacity="0.28"
        />
        <path
          d="M55 15C55 12 58 10 58 7M64 15C64 12 67 10 67 7"
          stroke={palette.accent}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (isIced || category === 'Cold Coffee') {
    return (
      <svg viewBox="0 0 120 100" className="h-24 w-24" fill="none" aria-hidden="true">
        <path
          d="M42 22H78L73 84C72.7 86.8 70.3 89 67.5 89H52.5C49.7 89 47.3 86.8 47 84L42 22Z"
          stroke={palette.stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M45 48H75L72.6 82C72.3 84.5 70.2 86.5 67.6 86.5H52.4C49.8 86.5 47.7 84.5 47.4 82L45 48Z"
          fill={palette.accent}
          fillOpacity="0.26"
        />
        <rect
          x="49"
          y="35"
          width="11"
          height="11"
          rx="2"
          transform="rotate(-8 49 35)"
          stroke={palette.stroke}
          strokeWidth="1.4"
          fill="#FFFFFF"
          fillOpacity="0.6"
        />
        <rect
          x="61"
          y="40"
          width="10"
          height="10"
          rx="2"
          transform="rotate(10 61 40)"
          stroke={palette.stroke}
          strokeWidth="1.4"
          fill="#FFFFFF"
          fillOpacity="0.6"
        />
        <path d="M68 12L58 58" stroke={palette.stroke} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 100" className="h-24 w-24" fill="none" aria-hidden="true">
      <path
        d="M34 38H80V60C80 72.7 69.7 83 57 83C44.3 83 34 72.7 34 60V38Z"
        stroke={palette.stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M80 44H86C91.5 44 96 48.5 96 54C96 59.5 91.5 64 86 64H80"
        stroke={palette.stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M26 86H88" stroke={palette.stroke} strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M37 46H77V60C77 70.5 68.5 79 58 79C46.4 79 37 69.6 37 58V46Z"
        fill={palette.accent}
        fillOpacity="0.22"
      />
      <path
        d="M49 28C49 23 53 21 53 16M61 28C61 23 65 21 65 16"
        stroke={palette.accent}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DrinkArtwork({ drink, className = '' }) {
  const [failed, setFailed] = useState(false);
  const palette = CATEGORY_PALETTE[drink.category] ?? CATEGORY_PALETTE['Coffee & Beverages'];
  const image = drink.imageUrl || drink.image;

  useEffect(() => setFailed(false), [drink._id, image]);

  const hasValidImage = Boolean(image && image.trim().length > 0 && !failed);

  if (hasValidImage) {
    return (
      <div className={`relative aspect-[4/3] w-full overflow-hidden bg-[#F2F0EC] ${className}`}>
        <img
          src={image}
          alt={drink.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden border-b border-[#E5E2DC] ${className}`}
      style={{ backgroundColor: palette.bg }}
    >
      <VesselSvg category={drink.category} isIced={drink.isIced} />
      <span className="mt-1 font-mono text-[11px] tracking-[0.08em] text-[#57534E]">
        {drink.isIced ? 'Chilled Reserve' : 'House Pour'}
        {drink.sizeOz ? ` · ${drink.sizeOz} oz` : ''}
      </span>
    </div>
  );
}
