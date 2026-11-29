import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { triggerAutoBackup } from '@/lib/backupService';
import { verifySession } from '@/lib/authGuard';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await verifySession(['ADMIN', 'PANITIA']);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const { teachers } = body;

    if (!Array.isArray(teachers) || teachers.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Tidak ada data guru yang dikirim untuk diimpor.' },
        { status: 400 }
      );
    }

    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const errors: string[] = [];

    // Normalize unit helper
    const normalizeUnit = (rawUnit: string): string => {
      if (!rawUnit) return 'Lainnya';
      const u = rawUnit.toUpperCase().trim();
      if (u.includes('TK')) return 'TK IT';
      if (u.includes('SD')) return 'SD IT';
      if (u.includes('SMP')) return 'SMP IT';
      if (u.includes('SMA')) return 'SMA IT';
      return rawUnit.trim();
    };

    // Normalize statusAktif helper
    const normalizeStatus = (rawStatus: any): boolean => {
      if (typeof rawStatus === 'boolean') return rawStatus;
      if (typeof rawStatus === 'number') return rawStatus === 1;
      if (typeof rawStatus === 'string') {
        const s = rawStatus.toLowerCase().trim();
        if (s === 'nonaktif' || s === 'tidak aktif' || s === 'false' || s === '0' || s === 'off') {
          return false;
        }
        return true;
      }
      return true;
    };

    for (let i = 0; i < teachers.length; i++) {
      const row = teachers[i];
      const rowNumber = i + 1;

      const rawId = row.guruId || row.Guru_ID || row.guru_id || row['ID Guru'] || row.id;
      const rawNama = row.nama || row.Nama_Guru || row.nama_guru || row['Nama Guru'] || row.namaLengkap;
      const rawUnit = row.unit || row.Unit || row['Unit Kerja'] || row.jenjang;
      const rawStatus = row.statusAktif !== undefined ? row.statusAktif : (row.Status_Aktif !== undefined ? row.Status_Aktif : row.status);

      if (!rawId || !rawNama || !rawUnit) {
        skippedCount++;
        errors.push(`Baris ${rowNumber}: Data tidak lengkap (Guru_ID, Nama, atau Unit kosong).`);
        continue;
      }

      const guruId = String(rawId).trim();
      const nama = String(rawNama).trim();
      const unit = normalizeUnit(String(rawUnit));
      const statusAktif = normalizeStatus(rawStatus);

      try {
        const existing = await prisma.teacher.findUnique({
          where: { guruId },
        });

        if (existing) {
          // Update existing teacher without changing guruId or creating duplicate
          await prisma.teacher.update({
            where: { id: existing.id },
            data: {
              nama,
              unit,
              statusAktif,
              updatedAt: new Date(),
            },
          });
          updatedCount++;
        } else {
          // Create new teacher
          await prisma.teacher.create({
            data: {
              guruId,
              nama,
              unit,
              statusAktif,
            },
          });
          createdCount++;
        }
      } catch (err: any) {
        console.error(`Error processing row ${rowNumber}:`, err);
        errors.push(`Baris ${rowNumber} (${guruId}): ${err.message}`);
        skippedCount++;
      }
    }

    triggerAutoBackup();

    return NextResponse.json({
      success: true,
      message: `Import database guru selesai: ${createdCount} guru baru ditambahkan, ${updatedCount} guru diperbarui.`,
      summary: {
        total: teachers.length,
        created: createdCount,
        updated: updatedCount,
        skipped: skippedCount,
        errors,
      },
    });
  } catch (error: any) {
    console.error('Error importing teachers:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
