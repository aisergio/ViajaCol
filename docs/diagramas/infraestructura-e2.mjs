#!/usr/bin/env node
/**
 * Diagrama de la infraestructura de AWS de Viaja Colombia al cierre de la Entrega 2 (etiqueta e2,
 * commit fdee168). Fuente: el Terraform de esa etiqueta (infra/bootstrap, infra/live y el módulo
 * nextjs-zone). Genera un SVG editable y un PNG a doble resolución para el documento.
 *
 * Uso (desde la raíz del repositorio): node docs/diagramas/infraestructura-e2.mjs
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = import.meta.dirname;
const NAME = 'infraestructura-aws-al-cierre-de-la-e2';
const W = 1800;
const H = 1195;

const INK = '#232F3E';
const GRAY = '#6B7785';
const RED = '#DD344C';
const FONT = "'Segoe UI', Arial, sans-serif";

const esc = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** Tarjeta de un servicio: franja de color con el nombre y líneas de detalle. */
function card({ x, y, w, h, color, title, lines = [], columns }) {
  const parts = [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#FFFFFF" stroke="#C9D1D9"/>`,
    `<rect x="${x}" y="${y}" width="${w}" height="30" rx="10" fill="${color}"/>`,
    `<rect x="${x}" y="${y + 16}" width="${w}" height="14" fill="${color}"/>`,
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

function arrow({ d, style = 'solid', n, at }) {
  const s = STYLE[style];
  const parts = [
    `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2"${s.dash} marker-end="url(#${s.marker})"/>`,
  ];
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
    x: 40,
    y: 828,
    w: 240,
    h: 162,
    color: '#24292F',
    title: 'GitHub',
    lines: [
      'Repositorio público',
      'aisergio/ViajaCol',
      'Actions: CI en ubuntu-24.04-arm',
      '(lint, pruebas, build, E2E con',
      'axe, Lighthouse y escaneos)',
      'Entorno production con aprobación',
    ],
  },
  {
    x: 1570,
    y: 470,
    w: 190,
    h: 86,
    color: '#3F8624',
    title: 'Open-Meteo',
    lines: ['Pronóstico y clima típico', '(API pública, sin clave)'],
  },
  {
    x: 1570,
    y: 620,
    w: 190,
    h: 104,
    color: '#5A6B7B',
    title: 'Correo del responsable',
    lines: ['Alarmas de la función', 'y alertas del presupuesto', '(fuera del repositorio)'],
  },
  // AWS · global
  {
    x: 590,
    y: 165,
    w: 930,
    h: 150,
    color: '#8C4FFF',
    title: 'Amazon CloudFront · distribución global (PriceClass_100, HTTP/2 y HTTP/3)',
    columns: [
      {
        x: 602,
        lines: [
          'CloudFront Function origin-guard con KeyValueStore: rechaza',
          'lo que no trae el secreto del Worker (403)',
          'OAC con firma SigV4 hacia Lambda y S3',
          'Caché dinámica (separa HTML y RSC), de imágenes e inmutable',
          'Cabeceras: HSTS, CSP, Permissions-Policy, Server-Timing',
        ],
      },
      {
        x: 1062,
        lines: [
          '*Comportamientos por ruta',
          '/ViajaCol/_next/static/*  →  S3 (caché inmutable)',
          '/ViajaCol/media/*  →  S3 (caché inmutable)',
          '/ViajaCol/_next/image*  →  Lambda',
          'Todo lo demás (páginas, API, Server Actions)  →  Lambda',
        ],
      },
    ],
  },
  // AWS · us-east-2, fila de la petición
  {
    x: 610,
    y: 380,
    w: 280,
    h: 160,
    color: '#7AA116',
    title: 'Amazon S3 · estáticos',
    lines: [
      '*viajacol-static-…',
      '/_next/static: JS, CSS y fuentes',
      '/media: fotos WebP del catálogo',
      'Privado: solo lo lee CloudFront',
      'Versionado y cifrado (SSE-S3)',
    ],
  },
  {
    x: 910,
    y: 380,
    w: 280,
    h: 160,
    color: '#ED7100',
    title: 'AWS Lambda · viajacol-web',
    lines: [
      'Next.js 16 standalone, Node 24 arm64',
      'Capa propia: Lambda Web Adapter 1.1',
      'Alias live sobre versiones publicadas',
      'Function URL: IAM y streaming',
      '1 GB de memoria · X-Ray activo',
    ],
  },
  {
    x: 1210,
    y: 380,
    w: 290,
    h: 160,
    color: '#DD344C',
    title: 'AWS IAM',
    lines: [
      'Un rol por función con mínimo',
      'privilegio (tablas, SSM, Cognito)',
      'Rol del runner: solo publicar',
      'Sin llaves de larga duración',
      '(la SCP del proyecto bloquea OIDC)',
    ],
  },
  // AWS · us-east-2, datos e identidad
  {
    x: 610,
    y: 590,
    w: 280,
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
    y: 704,
    w: 280,
    h: 86,
    color: '#E7157B',
    title: 'SSM Parameter Store',
    lines: ['SecureString: secreto de Better Auth', 'y secreto del cliente de Cognito'],
  },
  {
    x: 910,
    y: 590,
    w: 280,
    h: 200,
    color: '#C925D1',
    title: 'Amazon DynamoDB (bajo demanda)',
    lines: [
      '*viajacol-users',
      'perfiles de la cuenta',
      '*viajacol-trips',
      'viajes con versión e índice shareId',
      '*viajacol-events',
      'ediciones de fiestas (semilla en',
      'Terraform)',
    ],
  },
  {
    x: 1210,
    y: 590,
    w: 290,
    h: 200,
    color: '#E7157B',
    title: 'CloudWatch · SNS · X-Ray',
    lines: [
      'Registros de la función (14 días)',
      'RUM por EMF: ViajaCol/RUM, Zone=web',
      'Tablero viajacol-rum y consulta',
      'del p75 por ruta',
      'Alarmas: errores, estrangulamiento',
      'y respuestas 5xx',
      '→ SNS viajacol-alertas',
    ],
  },
  // AWS · us-east-2, publicación, estado y costos
  {
    x: 610,
    y: 828,
    w: 280,
    h: 172,
    color: '#3B48CC',
    title: 'AWS CodeBuild · viajacol-deploy',
    lines: [
      'Runner de GitHub Actions (solo',
      'jobs de la cuenta del responsable)',
      'Publica: estáticos en S3, código y',
      'versión de Lambda, alias live e',
      'invalidación de CloudFront',
      'CodeConnections viajacol-github',
    ],
  },
  {
    x: 910,
    y: 828,
    w: 280,
    h: 172,
    color: '#7AA116',
    title: 'Amazon S3 · publicación y estado',
    lines: [
      '*viajacol-artifacts-…',
      'paquetes de Lambda (30 días)',
      '*viajacol-tfstate-…',
      'estado de Terraform con bloqueo',
      'nativo (stack bootstrap)',
    ],
  },
  {
    x: 1210,
    y: 828,
    w: 290,
    h: 172,
    color: '#7AA116',
    title: 'AWS Budgets',
    lines: [
      '*viajacol-monthly: US$10 al mes',
      'Alertas reales al 60, 80 y 100 %',
      'y previsión al 100 %',
      'Proyecto sin funciones avanzadas',
      'de AWS',
    ],
  },
];

const arrows = [
  { d: 'M280,190 H306', n: 1, at: [295, 170] },
  { d: 'M540,240 H586', n: 2, at: [563, 222] },
  { d: 'M750,315 V376', n: 3, at: [750, 330] },
  { d: 'M1050,315 V376', n: 4, at: [1050, 330] },
  { d: 'M1050,540 V586', n: 5, at: [1050, 563] },
  { d: 'M910,500 H900 V642 H894', n: 6, at: [900, 567] },
  { d: 'M900,642 V747 H894' },
  { d: 'M1150,376 V350 H1610 V466', n: 7, at: [1380, 350] },
  { d: 'M160,236 V642 H606', style: 'dotted', n: 8, at: [330, 642] },
  { d: 'M1190,520 H1200 V690 H1206', style: 'dashed', n: 9, at: [1200, 567] },
  { d: 'M1500,672 H1566', style: 'dashed' },
  { d: 'M1500,914 H1665 V728', style: 'dashed' },
  { d: 'M280,914 H606', style: 'dashed', n: 10, at: [445, 914] },
  { d: 'M890,914 H906', style: 'dashed' },
];

const legend = [
  'El visitante entra por https://aisergio.dev/ViajaCol y lo atiende el Worker de Cloudflare.',
  'El Worker reenvía a CloudFront con el secreto de origen, X-Forwarded-Host y el hash del cuerpo.',
  'Los JS, CSS, fuentes y fotos salen de S3 con caché inmutable (OAC).',
  'Páginas, API y Server Actions van a la Function URL del alias live (OAC SigV4, streaming).',
  'La función guarda perfiles y viajes, y lee las ediciones de las fiestas en DynamoDB.',
  'Valida la sesión y administra la cuenta con Cognito; lee los secretos de SSM.',
  'El recomendador y Mi viaje piden el clima a Open-Meteo.',
  'Para entrar, el navegador va al managed login de Cognito y vuelve a /ViajaCol/api/auth.',
  'Registros, métricas RUM y trazas van a CloudWatch y X-Ray; alarmas y presupuesto avisan por correo.',
  'GitHub Actions espera la aprobación de production y el runner de CodeBuild publica en S3, Lambda y CloudFront.',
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

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">
<defs>${marker('flecha-tinta', INK)}${marker('flecha-roja', RED)}${marker('flecha-gris', GRAY)}</defs>
<rect width="${W}" height="${H}" fill="#FFFFFF"/>
<text x="40" y="52" font-size="26" font-weight="700" fill="${INK}">Viaja Colombia · infraestructura en AWS al cierre de la Entrega 2</text>
<text x="40" y="82" font-size="14" fill="${GRAY}">Etiqueta e2 (commit fdee168, 1 de diciembre de 2026): una sola app Next.js en Lambda, detrás de CloudFront y de un Worker de Cloudflare. Todo en Terraform.</text>
${keyItem(1330, 36, 'solid', 'Tráfico de los visitantes')}
${keyItem(1330, 58, 'dotted', 'Inicio de sesión')}
${keyItem(1330, 80, 'dashed', 'Operación y publicación')}
<rect x="570" y="110" width="970" height="930" rx="14" fill="#F7F9FA" stroke="${INK}" stroke-width="1.5"/>
<text x="586" y="137" font-size="14" font-weight="700" fill="${INK}">AWS · cuenta del proyecto ViajaCol</text>
<rect x="590" y="335" width="930" height="685" rx="12" fill="#FFFFFF" fill-opacity="0.55" stroke="#147EBA" stroke-width="1.5" stroke-dasharray="7 5"/>
<text x="1505" y="372" font-size="13.5" font-weight="700" fill="#147EBA" text-anchor="end">Región us-east-2 (Ohio)</text>
<text x="612" y="819" font-size="12" font-weight="700" fill="${GRAY}" letter-spacing="0.6">PUBLICACIÓN, ESTADO Y COSTOS</text>
${cards.map(card).join('\n')}
${arrows.map(arrow).join('\n')}
${legend
  .map((text, index) => {
    const column = index < 5 ? 0 : 1;
    const x = column === 0 ? 40 : 920;
    const y = 1078 + (index % 5) * 21;
    return `${badge(index + 1, x + 11, y - 4, index === 7 ? RED : index >= 8 ? GRAY : INK)}<text x="${x + 30}" y="${y}" font-size="12.5" fill="${INK}">${esc(text)}</text>`;
  })
  .join('\n')}
<text x="${W - 40}" y="${H - 10}" font-size="11.5" fill="${GRAY}" text-anchor="end">Fuente: Terraform de la etiqueta e2 (infra/bootstrap, infra/live y el módulo nextjs-zone). Sin datos personales.</text>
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
