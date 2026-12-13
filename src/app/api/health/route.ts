import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  const start = Date.now();
  try {
    const [connection] = await prisma.$queryRaw<Array<{
      databaseName: string;
      activeSchema: string | null;
    }>>`SELECT current_database() AS "databaseName", current_schema() AS "activeSchema"`;
    const latency = Date.now() - start;

    if (!connection?.activeSchema) {
      return NextResponse.json(
        {
          status: 'misconfigured',
          database: connection?.databaseName ?? null,
          schema: null,
          latencyMs: latency,
          timestamp: new Date().toISOString(),
          message: 'Database terhubung, tetapi tidak ada schema aktif',
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      status: 'connected',
      database: connection.databaseName,
      schema: connection.activeSchema,
      latencyMs: latency,
      timestamp: new Date().toISOString(),
      message: 'Database Supabase terhubung dengan normal',
    });
  } catch (error: any) {
    const latency = Date.now() - start;
    return NextResponse.json(
      {
        status: 'disconnected',
        error: error.message || 'Koneksi database gagal',
        latencyMs: latency,
        timestamp: new Date().toISOString(),
        message: 'Tidak dapat terhubung ke Supabase',
      },
      { status: 503 }
    );
  }
}
