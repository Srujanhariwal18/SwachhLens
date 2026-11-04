/**
 * Local SVG Placeholder Generator
 * Generates lightweight, crisp SVG Data URIs for civic waste photos,
 * collection proofs, and avatars. Completely offline and reliable.
 */

export function generateWastePhotoSvg(category: string, reportNumber: string, status: string): string {
  const catColors: Record<string, { bg: string; icon: string; title: string }> = {
    ORGANIC: { bg: '#ECFDF5', icon: '#059669', title: 'Wet Waste / Food Scraps' },
    RECYCLABLE: { bg: '#EFF6FF', icon: '#2563EB', title: 'Dry Recyclables / Packaging' },
    HAZARDOUS: { bg: '#FEF2F2', icon: '#DC2626', title: 'E-Waste & Hazardous' },
    SANITARY: { bg: '#FFFBEB', icon: '#D97706', title: 'Sanitary Waste' },
    CONSTRUCTION: { bg: '#F5F3FF', icon: '#7C3AED', title: 'C&D Debris / Rubble' },
    GENERAL: { bg: '#F1F5F9', icon: '#475569', title: 'Mixed Refuse' },
  };

  const scheme = catColors[category] || catColors.GENERAL;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400" fill="none">
    <rect width="600" height="400" fill="${scheme.bg}"/>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="${scheme.icon}" stroke-opacity="0.08" stroke-width="1"/>
    </pattern>
    <rect width="600" height="400" fill="url(#grid)" />
    
    <!-- Central Photographic Evidence Symbol -->
    <circle cx="300" cy="180" r="64" fill="${scheme.icon}" fill-opacity="0.12"/>
    <path d="M280 148h40l8 12h20c6.6 0 12 5.4 12 12v48c0 6.6-5.4 12-12 12H252c-6.6 0-12-5.4-12-12v-48c0-6.6 5.4-12 12-12h20l8-12z" stroke="${scheme.icon}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="300" cy="184" r="20" stroke="${scheme.icon}" stroke-width="4"/>
    
    <!-- Metadata Overlay Bar -->
    <rect x="24" y="320" width="552" height="56" rx="8" fill="#0F172A" fill-opacity="0.85"/>
    <text x="44" y="346" font-family="system-ui, sans-serif" font-size="14" font-weight="600" fill="#F8FAFC">${scheme.title}</text>
    <text x="44" y="364" font-family="system-ui, sans-serif" font-size="12" fill="#94A3B8">Report: ${reportNumber} • Status: ${status.toUpperCase()}</text>
    <text x="556" y="354" font-family="system-ui, sans-serif" font-size="12" font-weight="500" fill="#34D399" text-anchor="end">Civic GPS Timestamped</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function generateProofPhotoSvg(reportNumber: string, notes: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400" fill="none">
    <rect width="600" height="400" fill="#F0FDF4"/>
    <pattern id="proof-grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#16A34A" stroke-opacity="0.08" stroke-width="1"/>
    </pattern>
    <rect width="600" height="400" fill="url(#proof-grid)" />
    
    <!-- Clean Perimeter Stamp -->
    <circle cx="300" cy="180" r="70" fill="#16A34A" fill-opacity="0.15"/>
    <circle cx="300" cy="180" r="50" stroke="#16A34A" stroke-width="4" stroke-dasharray="6 6"/>
    <path d="M280 180l14 14 28-28" stroke="#16A34A" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    
    <!-- Verified Clearance Badge -->
    <rect x="24" y="320" width="552" height="56" rx="8" fill="#14532D" fill-opacity="0.95"/>
    <text x="44" y="346" font-family="system-ui, sans-serif" font-size="14" font-weight="600" fill="#F0FDF4">CLEANUP COMPLETED - DRIVER PROOF</text>
    <text x="44" y="364" font-family="system-ui, sans-serif" font-size="12" fill="#BBF7D0">${notes || 'Perimeter swept and container sanitized.'}</text>
    <text x="556" y="354" font-family="system-ui, sans-serif" font-size="12" font-weight="600" fill="#4ADE80" text-anchor="end">Ref: ${reportNumber}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

