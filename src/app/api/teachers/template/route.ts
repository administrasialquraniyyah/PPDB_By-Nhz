import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const headers = ['Guru_ID', 'Nama_Guru', 'Unit', 'Status_Aktif'];
    const sampleData = [
      ['GURU-TK-001', 'Ustzh. Siti Aminah, S.Pd', 'TK IT', 'Aktif'],
      ['GURU-SD-001', 'Ust. Ahmad Dahlan, S.Pd.I', 'SD IT', 'Aktif'],
      ['GURU-SMP-001', 'Ust. Imam Muttaqien, Lc', 'SMP IT', 'Aktif'],
      ['GURU-SMP-002', 'Ust. Imam Nur Fauzi, S.Pd', 'SMP IT', 'Aktif'],
      ['GURU-SMA-001', 'Ust. Wahyu Effendi, M.Pd', 'SMA IT', 'Aktif'],
      ['GURU-SMA-002', 'Ust. Afrizal, S.Kom', 'SMA IT', 'Aktif'],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...sampleData]);

    // Set column widths
    worksheet['!cols'] = [
      { wch: 18 }, // Guru_ID
      { wch: 32 }, // Nama_Guru
      { wch: 16 }, // Unit
      { wch: 16 }, // Status_Aktif
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Database_Guru');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="Template_Database_Guru.xlsx"',
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
