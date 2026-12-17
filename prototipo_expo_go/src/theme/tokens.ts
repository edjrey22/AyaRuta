/**
 * Tokens del sistema de diseño de AyaRuta (los mismos del aplicativo).
 * Marca: colores del Arco del Triunfo de Ayacucho. La ruta conserva el azul retablo porque es el color
 * que más contrasta con el tráfico y con la paleta cálida de la marca.
 */
export const color = {
  arco: '#B83A2E',
  arcoDeep: '#A12C22',
  moldura: '#F4F0EA',
  fachada: '#E2AE34',
  fachadaText: '#8A5E0A',
  cerro: '#3F6B4A',
  cielo: '#3D7CB0',
  mist: '#F3F1EC',
  surface: '#FFFFFF',
  ink: '#14213D',
  inkMuted: '#4A5671',
  line: '#DDD8CF',
  route: '#2B50AA',
  routeBright: '#3D6BE0',
  ok: '#3F6B4A',
  heat: ['#FBEFCB', '#F2C35A', '#E07B3C', '#B83A2E', '#6B1A14'],
  traffic: ['#1E9E5A', '#9CC93B', '#F2A900', '#E8541E', '#A3141B'],
};

export const font = {
  regular: 'AtkinsonHyperlegible_400Regular',
  bold: 'AtkinsonHyperlegible_700Bold',
};

/** Escala tipográfica 13/16/20/25/39 (razón 1,25). */
export const size = { xs: 13, sm: 16, md: 20, lg: 25, xl: 39 };

export const radius = { pill: 28, card: 16, sheet: 22 };
export const touch = 48;

export const shadow = {
  shadowColor: '#14213D',
  shadowOpacity: 0.16,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 5,
};
