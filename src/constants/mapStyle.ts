/**
 * Exact Careem-inspired clean navigation map style identical to Ma Der Rider app.
 *
 * Characteristics:
 * - Subtle cool-tinted road network (#DEE4EC / #D7DFEB / #E7ECF2) providing clear road definition and contrast for vehicles.
 * - Monochromatic / grayscale POI landmark icons (hotels, dining, businesses, attractions).
 * - Vivid full-color road signs and shields (e.g. green [D94] highway badges, transit badges).
 * - Vibrant pastel sky-blue river and water bodies (#9ED6FA).
 * - Gentle pastel sage green for parks and natural areas (#D7EDD9).
 * - Slate/charcoal legible typography with crisp white halo strokes.
 */
export const CAREEM_MAP_STYLE = [
  // 1. Overall Land Geometry (Clean modern off-white / pale silver grey)
  {
    elementType: 'geometry',
    stylers: [{ color: '#f3f5f8' }],
  },
  // 2. Base Typography & Halo Strokes
  {
    elementType: 'labels.text.fill',
    stylers: [{ color: '#525e6f' }],
  },
  {
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#ffffff' }, { weight: 3 }],
  },
  // 3. Administrative Boundaries
  {
    featureType: 'administrative',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#cbd5e1' }, { weight: 1 }],
  },
  {
    featureType: 'administrative.country',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#1e293b' }],
  },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#334155' }],
  },
  {
    featureType: 'administrative.neighborhood',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#64748b' }],
  },
  {
    featureType: 'administrative.land_parcel',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#94a3b8' }],
  },
  // 4. Parks & Natural Greenery (Soft gentle sage green matching reference images)
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#d7edd9' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#4a7559' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#ffffff' }, { weight: 2 }],
  },
  // 5. Commercial, Business & General POI Landmarks - Grayscale Icons
  {
    featureType: 'poi',
    elementType: 'geometry',
    stylers: [{ color: '#eaedf3' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#525e6f' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#ffffff' }, { weight: 2.5 }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.icon',
    stylers: [{ saturation: -100 }, { lightness: 15 }],
  },
  {
    featureType: 'poi.attraction',
    elementType: 'labels.icon',
    stylers: [{ saturation: -100 }, { lightness: 15 }],
  },
  {
    featureType: 'poi.business',
    elementType: 'labels.icon',
    stylers: [{ saturation: -100 }, { lightness: 15 }],
  },
  {
    featureType: 'poi.food_and_drink',
    elementType: 'labels.icon',
    stylers: [{ saturation: -100 }, { lightness: 15 }],
  },
  {
    featureType: 'poi.place_of_worship',
    elementType: 'labels.icon',
    stylers: [{ saturation: -100 }, { lightness: 15 }],
  },
  {
    featureType: 'poi.sports_complex',
    elementType: 'labels.icon',
    stylers: [{ saturation: -100 }, { lightness: 15 }],
  },
  {
    featureType: 'poi.medical',
    elementType: 'geometry',
    stylers: [{ color: '#f5eaeb' }],
  },
  {
    featureType: 'poi.medical',
    elementType: 'labels.icon',
    stylers: [{ saturation: -100 }, { lightness: 15 }],
  },
  {
    featureType: 'poi.school',
    elementType: 'geometry',
    stylers: [{ color: '#f3eee9' }],
  },
  {
    featureType: 'poi.school',
    elementType: 'labels.icon',
    stylers: [{ saturation: -100 }, { lightness: 15 }],
  },
  // 6. Roads - Changed Color (Soft cool slate-blue/periwinkle fill & subtle crisp borders)
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#dee4ec' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#cbd3df' }, { weight: 1 }],
  },
  {
    featureType: 'road',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#4b5563' }],
  },
  {
    featureType: 'road',
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#ffffff' }, { weight: 2.5 }],
  },
  // Road signs & route shields in color (e.g. green highway shields like [D94], route badges)
  {
    featureType: 'road',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'on' }, { saturation: 15 }],
  },
  // 7. Highways & Expressways (Slightly deeper cool slate fill for visual hierarchy)
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#d7dfeb' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#c0cad8' }, { weight: 1.5 }],
  },
  {
    featureType: 'road.highway',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#374151' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'on' }, { saturation: 15 }],
  },
  // 8. Arterial Roads (Prominent curved streets where vehicles navigate)
  {
    featureType: 'road.arterial',
    elementType: 'geometry',
    stylers: [{ color: '#dee4ec' }],
  },
  {
    featureType: 'road.arterial',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#cad3de' }, { weight: 1 }],
  },
  {
    featureType: 'road.arterial',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#4b5563' }],
  },
  {
    featureType: 'road.arterial',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'on' }],
  },
  // 9. Local Neighborhood Roads (Subtle lighter slate fill)
  {
    featureType: 'road.local',
    elementType: 'geometry',
    stylers: [{ color: '#e7ecf2' }],
  },
  {
    featureType: 'road.local',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#d8dfe7' }, { weight: 0.8 }],
  },
  {
    featureType: 'road.local',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#6b7280' }],
  },
  // 10. Transit Lines & Stations (Clear visible icons for tram, metro, bus in color)
  {
    featureType: 'transit',
    elementType: 'geometry',
    stylers: [{ color: '#e6ebf1' }],
  },
  {
    featureType: 'transit.line',
    elementType: 'geometry',
    stylers: [{ color: '#d3dbe6' }],
  },
  {
    featureType: 'transit.station',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'on' }, { saturation: 10 }],
  },
  {
    featureType: 'transit.station',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#4b5563' }],
  },
  // 11. Water Bodies (Mekong River, Canals, Gulf) - Signature Careem Vibrant Sky/Cyan Blue
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#9ed6fa' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#1e5f99' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#ffffff' }, { weight: 2.5 }],
  },
];

export const DARK_MAP_STYLE = [
  // 1. Overall Land Geometry (Deep OLED-friendly charcoal)
  {
    elementType: 'geometry',
    stylers: [{ color: '#181a1f' }],
  },
  // 2. Base Typography & Halo Strokes
  {
    elementType: 'labels.text.fill',
    stylers: [{ color: '#9ca3af' }],
  },
  {
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#121317' }, { weight: 2.5 }],
  },
  // 3. Administrative Boundaries
  {
    featureType: 'administrative',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#2b303a' }, { weight: 1 }],
  },
  {
    featureType: 'administrative.country',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#d1d5db' }],
  },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#cbd5e1' }],
  },
  {
    featureType: 'administrative.neighborhood',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#94a3b8' }],
  },
  {
    featureType: 'administrative.land_parcel',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#64748b' }],
  },
  // 4. Parks & Natural Greenery
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#1a2822' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#5b8a70' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#121317' }, { weight: 2 }],
  },
  // 5. POI Landmarks (Muted monochrome icons & dark surface)
  {
    featureType: 'poi',
    elementType: 'geometry',
    stylers: [{ color: '#1e2128' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#8b95a5' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#121317' }, { weight: 2 }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.icon',
    stylers: [{ saturation: -100 }, { lightness: -30 }],
  },
  {
    featureType: 'poi.medical',
    elementType: 'geometry',
    stylers: [{ color: '#241e22' }],
  },
  {
    featureType: 'poi.school',
    elementType: 'geometry',
    stylers: [{ color: '#212228' }],
  },
  // 6. Roads
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#262a33' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#1c1f26' }, { weight: 1 }],
  },
  {
    featureType: 'road',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#a1a9b8' }],
  },
  {
    featureType: 'road',
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#121317' }, { weight: 2.5 }],
  },
  {
    featureType: 'road',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'on' }, { saturation: -60 }, { lightness: -15 }],
  },
  // 7. Highways & Expressways (Clearer night navigation contrast)
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#343b48' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#222731' }, { weight: 1.5 }],
  },
  {
    featureType: 'road.highway',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#e2e8f0' }],
  },
  // 8. Arterial Roads
  {
    featureType: 'road.arterial',
    elementType: 'geometry',
    stylers: [{ color: '#2b303b' }],
  },
  {
    featureType: 'road.arterial',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#1e222b' }, { weight: 1 }],
  },
  // 9. Local Neighborhood Roads
  {
    featureType: 'road.local',
    elementType: 'geometry',
    stylers: [{ color: '#21252d' }],
  },
  {
    featureType: 'road.local',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#181b21' }, { weight: 0.8 }],
  },
  {
    featureType: 'road.local',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#7e8796' }],
  },
  // 10. Transit Lines & Stations
  {
    featureType: 'transit',
    elementType: 'geometry',
    stylers: [{ color: '#20242d' }],
  },
  {
    featureType: 'transit.line',
    elementType: 'geometry',
    stylers: [{ color: '#2c3340' }],
  },
  {
    featureType: 'transit.station',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#9ca3af' }],
  },
  // 11. Water Bodies (Deep midnight navy)
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#0f1f30' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#5d91ba' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#0b1520' }, { weight: 2.5 }],
  },
];

export const lightMapStyle = CAREEM_MAP_STYLE;
export const darkMapStyle = DARK_MAP_STYLE;
