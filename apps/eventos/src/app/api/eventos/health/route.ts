import { NextResponse } from 'next/server';

// Salud de la zona eventos (spec 014, contracts/api-eventos.md). La usan la comprobación de arranque del
// Lambda Web Adapter, la prueba de humo y la restauración de esta zona. Solo expone el estado, la zona y
// el commit publicado.
const noStore = { 'Cache-Control': 'no-store' };

export function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      zone: process.env.ZONE ?? 'eventos',
      version: process.env.APP_VERSION ?? 'dev',
    },
    { headers: noStore },
  );
}

// Devuelve el tamaño del cuerpo recibido: demuestra que un POST cruza el Worker y CloudFront (OAC exige
// el hash del cuerpo) hasta esta zona sin alterarse.
export async function POST(request: Request) {
  const body = await request.arrayBuffer();
  return NextResponse.json(
    { status: 'ok', zone: process.env.ZONE ?? 'eventos', received: body.byteLength },
    { headers: noStore },
  );
}
