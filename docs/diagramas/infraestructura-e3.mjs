#!/usr/bin/env node
/**
 * Diagrama de la infraestructura de AWS de Viaja Colombia con las zonas de la Entrega 3: el estado
 * después del corte de la spec 014 (main, commit 77b5eef) más la zona guías de la spec 015, que aún se
 * construye. Fuente: el Terraform de main (infra/live/zones.tf, cdn.tf, events.tf, web.tf, rum.tf,
 * deploy.tf y el módulo nextjs-zone). Genera un SVG editable y un PNG a doble resolución.
 *
 * Uso (desde la raíz del repositorio): node docs/diagramas/infraestructura-e3.mjs
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = import.meta.dirname;
const NAME = 'infraestructura-aws-con-las-zonas-de-la-e3';
const W = 1900;
const H = 1300;

const INK = '#232F3E';
const GRAY = '#6B7785';
const RED = '#DD344C';
const LAMBDA = '#ED7100';
const FONT = "'Segoe UI', Arial, sans-serif";

const esc = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/**
 * Tarjeta de un servicio: franja de color con el nombre y líneas de detalle. `planned` la dibuja con
 * borde punteado y franja tenue (lo que aún se construye).
 */
function card({ x, y, w, h, color, title, lines = [], columns, planned = false }) {
  const header = `M${x},${y + 30} V${y + 10} Q${x},${y} ${x + 10},${y} H${x + w - 10} Q${x + w},${y} ${x + w},${y + 10} V${y + 30} Z`;
  const border = planned
    ? `stroke="${color}" stroke-width="1.6" stroke-dasharray="7 4"`
    : 'stroke="#C9D1D9"';
  const parts = [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#FFFFFF"/>`,
    `<path d="${header}" fill="${color}"${planned ? ' fill-opacity="0.62"' : ''}/>`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="none" ${border}/>`,
    `<text x="${x + 12}" y="${y + 20}" font-size="13.5" font-weight="700" fill="#FFFFFF">${esc(title)}</text>`,
  ];
  const blocks = columns ?? [{ x: x + 12, lines }];
  for (const block of blocks) {
    block.lines.forEach((line, index) => {
      const strong = line.startsWith('*');
      const text = strong ? line.slice(1) : line;
      parts.push(
        `<text x="${block.x}" y="${y + 50 + index * 17}" font-size="12.5" fill="${INK}"${strong ? ' font-weight="700"' : ''}>${esc(text)}</text>`,
      );
    });
  }
  return parts.join('\n');
}

const STYLE = {
  solid: { color: INK, dash: '', marker: 'flecha-tinta' },
  dotted: {
    color: RED,
    dash: ' stroke-dasharray="2 5" stroke-linecap="round"',
    marker: 'flecha-roja',
  },
  dashed: { color: GRAY, dash: ' stroke-dasharray="8 6"', marker: 'flecha-gris' },
};

/** Flecha con número opcional. `halo` la dibuja sobre un trazo blanco: pasa por encima de las que cruza. */
function arrow({ d, style = 'solid', n, at, halo = false }) {
  const s = STYLE[style];
  const parts = [];
  if (halo) parts.push(`<path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="8"/>`);
  parts.push(
    `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2"${s.dash} marker-end="url(#${s.marker})"/>`,
  );
  if (n !== undefined) parts.push(badge(n, at[0], at[1], s.color));
  return parts.join('\n');
}

function badge(n, x, y, color) {
  return [
    `<circle cx="${x}" cy="${y}" r="11" fill="#FFFFFF" stroke="${color}" stroke-width="2"/>`,
    `<text x="${x}" y="${y + 4.5}" font-size="12" font-weight="700" fill="${color}" text-anchor="middle">${n}</text>`,
  ].join('\n');
}

const cards = [
  // Fuera de AWS
  {
    x: 40,
    y: 140,
    w: 240,
    h: 96,
    color: '#5A6B7B',
    title: 'Navegador',
    lines: ['Visitantes en español e inglés', 'https://aisergio.dev/ViajaCol'],
  },
  {
    x: 310,
    y: 120,
    w: 230,
    h: 232,
    color: '#F38020',
    title: 'Cloudflare',
    lines: [
      '*Worker viajacol-edge',
      'Ruta aisergio.dev/ViajaCol*',
      'Variantes /viajacol → 301',
      'Límite: 150 peticiones / 10 s',
      'por IP (regla gratuita)',
      'Agrega el secreto de origen',
      'y X-Forwarded-Host',
      'Calcula el hash del cuerpo de',
      'los POST (lo exige OAC)',
      'DNS del dominio fuera de AWS',
    ],
  },
  {
    x: 305,
    y: 395,
    w: 250,
    h: 205,
    color: '#0F7B6C',
    title: 'Mapa de zonas',
    lines: [
      '*packages/contracts/zones.json',
      'Fuente única del reparto: lo',
      'leen Terraform (orígenes y',
      'comportamientos), los enlaces',
      'entre zonas, las Speculation',
      'Rules, el pipeline y el',
      'enrutador local de desarrollo',
      'var.routed_zones activa el corte',
      'de cada zona (strangler fig)',
    ],
  },
  {
    x: 40,
    y: 868,
    w: 240,
    h: 180,
    color: '#24292F',
    title: 'GitHub',
    lines: [
      'Repositorio público',
      'aisergio/ViajaCol',
      'CI en ubuntu-24.04-arm: lint,',
      'pruebas, build, E2E con las',
      'zonas compuestas y escaneos',
      'deploy.yml: zonas que cambian,',
      'un paquete por zona y una sola',
      'aprobación de production',
    ],
  },
  {
    x: 1680,
    y: 420,
    w: 190,
    h: 86,
    color: '#3F8624',
    title: 'Open-Meteo',
    lines: ['Pronóstico y clima típico', '(API pública, sin clave)'],
  },
  {
    x: 1680,
    y: 670,
    w: 190,
    h: 104,
    color: '#5A6B7B',
    title: 'Correo del responsable',
    lines: ['Alarmas de las funciones', 'y alertas del presupuesto', '(fuera del repositorio)'],
  },
  // AWS · global
  {
    x: 590,
    y: 160,
    w: 1040,
    h: 175,
    color: '#8C4FFF',
    title:
      'Amazon CloudFront · distribución global (PriceClass_100, HTTP/2 y HTTP/3) · un origen por zona',
    columns: [
      {
        x: 602,
        lines: [
          'CloudFront Function origin-guard con KeyValueStore: rechaza',
          'lo que no trae el secreto del Worker (403)',
          'OAC con firma SigV4 hacia S3 y la Function URL de cada zona',
          'Caché dinámica (separa HTML y RSC), de imágenes e inmutable',
          'Cabeceras: HSTS, CSP, Permissions-Policy, Server-Timing',
          'Orígenes: S3, web, eventos y guías (spec 015)',
        ],
      },
      {
        x: 1080,
        lines: [
          '*Comportamientos que salen del mapa (bajo /ViajaCol)',
          '/_next/static/*, /media/* y /eventos-static/…  →  S3',
          '/fiestas* y /calendario* (también /en/…)  →  eventos',
          '/api/fiestas* y /api/eventos*  →  eventos',
          '/guias* (también /en/…) y /api/guias*  →  guías',
          'Todo lo demás (páginas, API, Server Actions)  →  web',
          '11 de 25 comportamientos; 15 cuando llegue guías',
        ],
      },
    ],
  },
  // AWS · us-east-2, fila de la petición: estáticos y zonas
  {
    x: 610,
    y: 410,
    w: 240,
    h: 165,
    color: '#7AA116',
    title: 'Amazon S3 · estáticos',
    lines: [
      '*viajacol-static-…',
      '/_next/static: recursos de web',
      '/eventos-static: los de eventos',
      '/guias-static: los de guías',
      '/media: fotos WebP del catálogo',
      'Privado: solo lo lee CloudFront',
      'Versionado y cifrado (SSE-S3)',
    ],
  },
  {
    x: 880,
    y: 410,
    w: 235,
    h: 165,
    color: LAMBDA,
    title: 'Zona web (por defecto)',
    lines: [
      '*Función viajacol-web',
      'Lo que no es de otra zona:',
      'portada, sitios, mapa, platos,',
      'Mi viaje, cuenta, recomendador',
      'API de Mi viaje para las zonas',
      'Fiestas: las pide a eventos',
      'Alias live y versiones propias',
    ],
  },
  {
    x: 1130,
    y: 410,
    w: 235,
    h: 165,
    color: LAMBDA,
    title: 'Zona eventos',
    lines: [
      '*Función viajacol-eventos',
      'Fiestas y calendario (ES y EN)',
      'API pública /api/fiestas con',
      'caché de 1 h en CloudFront',
      'Solo lee la tabla de fiestas',
      'Sin el secreto de la sesión',
      'Alias live y versiones propias',
    ],
  },
  {
    x: 1380,
    y: 410,
    w: 235,
    h: 165,
    color: LAMBDA,
    title: 'Zona guías (spec 015)',
    planned: true,
    lines: [
      '*Función viajacol-guias',
      'Zona nueva de otro equipo',
      'Mismo módulo nextjs-zone: se',
      'suma con una entrada en el',
      'mapa de zonas',
      'Se publica y se restaura sin',
      'tocar web ni eventos',
    ],
  },
  // AWS · us-east-2, datos, identidad y observabilidad
  {
    x: 610,
    y: 625,
    w: 240,
    h: 104,
    color: '#DD344C',
    title: 'Amazon Cognito',
    lines: [
      'Grupo viajacol-users (Essentials)',
      'Managed login v2 con la marca',
      'Cliente confidencial viajacol-web',
    ],
  },
  {
    x: 610,
    y: 739,
    w: 240,
    h: 86,
    color: '#E7157B',
    title: 'SSM Parameter Store',
    lines: ['SecureString: secreto de Better', 'Auth y del cliente de Cognito'],
  },
  {
    x: 880,
    y: 625,
    w: 485,
    h: 200,
    color: '#C925D1',
    title: 'Amazon DynamoDB (bajo demanda) · una tabla por dominio',
    columns: [
      {
        x: 892,
        lines: [
          '*viajacol-users',
          'perfiles de la cuenta',
          '*viajacol-trips',
          'viajes con versión e índice shareId',
          'Las usa solo la zona web',
        ],
      },
      {
        x: 1142,
        lines: [
          '*viajacol-events',
          'ediciones de las fiestas',
          '(semilla en Terraform)',
          'La lee solo la zona eventos:',
          'web usa su API pública',
        ],
      },
    ],
  },
  {
    x: 1380,
    y: 625,
    w: 235,
    h: 200,
    color: '#E7157B',
    title: 'CloudWatch · SNS · X-Ray',
    lines: [
      'Registros y alarmas por función',
      '(errores, estrangulamiento, 5xx)',
      'RUM distribuido: cada zona',
      'escribe EMF con su Zone',
      'Tablero viajacol-rum: una serie',
      'por zona; p75 por zona y ruta',
      'Alarmas → SNS viajacol-alertas',
    ],
  },
  // AWS · us-east-2, publicación, permisos, estado y costos
  {
    x: 610,
    y: 868,
    w: 240,
    h: 180,
    color: '#3B48CC',
    title: 'CodeBuild · viajacol-deploy',
    lines: [
      'Runner de GitHub Actions (solo',
      'jobs del responsable)',
      'Publica cada zona por separado:',
      'recursos en S3, versión y alias',
      'live de su función, invalidación',
      'de sus rutas y prueba de humo',
      'CodeConnections viajacol-github',
    ],
  },
  {
    x: 880,
    y: 868,
    w: 235,
    h: 180,
    color: '#7AA116',
    title: 'S3 · publicación y estado',
    lines: [
      '*viajacol-artifacts-…',
      'un paquete por zona: web/,',
      'eventos/ y guias/ (30 días)',
      '*viajacol-tfstate-…',
      'estado de Terraform con',
      'bloqueo nativo (bootstrap)',
    ],
  },
  {
    x: 1130,
    y: 868,
    w: 235,
    h: 180,
    color: '#DD344C',
    title: 'AWS IAM',
    lines: [
      'Un rol por zona con mínimo',
      'privilegio: web (tablas, SSM y',
      'Cognito), eventos (solo leer',
      'la tabla de fiestas)',
      'El rol del runner publica las',
      'funciones de todas las zonas',
      'Sin llaves de larga duración',
    ],
  },
  {
    x: 1380,
    y: 868,
    w: 235,
    h: 180,
    color: '#7AA116',
    title: 'AWS Budgets',
    lines: [
      '*viajacol-monthly: US$10 al mes',
      'Alertas reales al 60, 80 y 100 %',
      'y previsión al 100 %',
      'Proyecto sin funciones',
      'avanzadas de AWS',
    ],
  },
];

const arrows = [
  { d: 'M280,190 H306', n: 1, at: [295, 170] },
  { d: 'M540,240 H586', n: 2, at: [563, 222] },
  { d: 'M800,335 V406', n: 3, at: [800, 352] },
  { d: 'M1080,335 V406', n: 4, at: [1080, 352] },
  { d: 'M1248,335 V406', n: 5, at: [1248, 352] },
  { d: 'M1498,335 V406', n: 6, at: [1498, 352] },
  { d: 'M995,575 V621', n: 7, at: [1019, 600] },
  { d: 'M880,520 H859 V677 H854', n: 7, at: [859, 605] },
  { d: 'M859,677 V782 H854' },
  { d: 'M1050,410 V339', n: 8, at: [1050, 380] },
  { d: 'M1248,575 V621', n: 9, at: [1272, 600] },
  { d: 'M160,236 V677 H606', style: 'dotted', n: 10, at: [330, 677] },
  { d: 'M430,395 V372 H556 V305 H586', style: 'dashed', n: 11, at: [493, 372] },
  { d: 'M1498,585 V621', style: 'dashed', n: 12, at: [1522, 603] },
  { d: 'M1615,722 H1676', style: 'dashed' },
  { d: 'M1615,958 H1775 V778', style: 'dashed' },
  { d: 'M280,958 H606', style: 'dashed', n: 13, at: [445, 958] },
  { d: 'M850,958 H876', style: 'dashed' },
  // Al final: pasa por encima de las flechas de CloudFront a eventos y guías.
  { d: 'M1108,410 V373 H1775 V416', n: 7, at: [1665, 373], halo: true },
];

const legend = [
  'El visitante entra por https://aisergio.dev/ViajaCol y lo atiende el Worker de Cloudflare.',
  'El Worker reenvía a CloudFront con el secreto de origen; CloudFront manda cada ruta a su zona.',
  'Los JS, CSS y fotos de cada zona salen de S3 bajo su prefijo, con caché inmutable (OAC).',
  'Lo que no es de otra zona va a web, incluida la API de Mi viaje que usa el diálogo de eventos.',
  'Fiestas, calendario y sus API van a la función de eventos (Function URL del alias live).',
  'Guías llega como zona de un equipo nuevo: se publica y se restaura sin tocar las otras.',
  'Web guarda perfiles y viajes, valida la sesión con Cognito, lee SSM y pide el clima a Open-Meteo.',
  'Web pide las fechas a la API pública de eventos (contrato Zod, caché de 1 h, espera de 3 s y respaldo).',
  'Solo eventos lee la tabla de fiestas, y no tiene el secreto de la sesión.',
  'Para entrar, el navegador va al managed login de Cognito; la cookie de sesión sirve en todas las zonas.',
  'Terraform genera del mapa los orígenes y comportamientos; routed_zones activa el corte de cada zona.',
  'Cada zona escribe registros y RUM (EMF con Zone) en CloudWatch; alarmas y presupuesto avisan por correo.',
  'deploy.yml publica solo las zonas que cambian, con una aprobación, y restaura por zona (CodeBuild).',
];

const marker = (id, color) =>
  `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${color}"/></marker>`;

const keyItem = (x, y, style, label) => {
  const s = STYLE[style];
  return [
    `<line x1="${x}" y1="${y}" x2="${x + 46}" y2="${y}" stroke="${s.color}" stroke-width="2"${s.dash}/>`,
    `<text x="${x + 56}" y="${y + 4.5}" font-size="12.5" fill="${INK}">${esc(label)}</text>`,
  ].join('\n');
};

const legendColor = (index) => (index === 9 ? RED : index >= 10 ? GRAY : INK);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">
<defs>${marker('flecha-tinta', INK)}${marker('flecha-roja', RED)}${marker('flecha-gris', GRAY)}</defs>
<rect width="${W}" height="${H}" fill="#FFFFFF"/>
<text x="40" y="52" font-size="26" font-weight="700" fill="${INK}">Viaja Colombia · infraestructura en AWS con las zonas de la Entrega 3</text>
<text x="40" y="82" font-size="14" fill="${GRAY}">Después del corte de la spec 014 (main, commit 77b5eef): una función por zona detrás de la misma distribución; el mapa de zonas decide el reparto. Guías (spec 015) aún se construye.</text>
${keyItem(1450, 36, 'solid', 'Tráfico de los visitantes')}
${keyItem(1450, 58, 'dotted', 'Inicio de sesión')}
${keyItem(1450, 80, 'dashed', 'Operación y publicación')}
<rect x="570" y="110" width="1080" height="976" rx="14" fill="#F7F9FA" stroke="${INK}" stroke-width="1.5"/>
<text x="586" y="137" font-size="14" font-weight="700" fill="${INK}">AWS · cuenta del proyecto ViajaCol</text>
<rect x="590" y="352" width="1040" height="714" rx="12" fill="#FFFFFF" fill-opacity="0.55" stroke="#147EBA" stroke-width="1.5" stroke-dasharray="7 5"/>
<text x="606" y="375" font-size="13.5" font-weight="700" fill="#147EBA">Región us-east-2 (Ohio)</text>
<rect x="868" y="385" width="757" height="200" rx="12" fill="#FDF1E6" stroke="${LAMBDA}" stroke-width="1.2" stroke-dasharray="5 4"/>
<text x="880" y="401" font-size="11" font-weight="700" fill="${LAMBDA}" letter-spacing="0.4">ZONAS (MULTI-ZONES)</text>
<text x="612" y="858" font-size="12" font-weight="700" fill="${GRAY}" letter-spacing="0.6">PUBLICACIÓN, PERMISOS, ESTADO Y COSTOS</text>
${cards.map(card).join('\n')}
${arrows.map(arrow).join('\n')}
${legend
  .map((text, index) => {
    const column = index < 7 ? 0 : 1;
    const x = column === 0 ? 40 : 960;
    const y = 1125 + (index % 7) * 21;
    return `${badge(index + 1, x + 11, y - 4, legendColor(index))}<text x="${x + 30}" y="${y}" font-size="12.5" fill="${INK}">${esc(text)}</text>`;
  })
  .join('\n')}
<text x="40" y="${H - 12}" font-size="11.5" fill="${GRAY}">Cada zona: Next.js 16 standalone en Node 24 arm64, Lambda Web Adapter, Function URL con IAM y streaming, 1 GB y X-Ray.</text>
<text x="${W - 40}" y="${H - 12}" font-size="11.5" fill="${GRAY}" text-anchor="end">Fuente: Terraform de main (zones.tf, cdn.tf, events.tf y el módulo nextjs-zone). Sin datos personales.</text>
</svg>
`;

fs.writeFileSync(path.join(OUT, `${NAME}.svg`), svg);

// PNG a doble resolución con Chrome (las mismas fuentes de Windows que verá quien abra el SVG).
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
await page.setContent(`<!doctype html><html><body style="margin:0">${svg}</body></html>`);
await page.locator('svg').screenshot({ path: path.join(OUT, `${NAME}.png`) });
await browser.close();
console.log(`Listo: ${NAME}.svg y ${NAME}.png`);
