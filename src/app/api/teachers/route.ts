import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { triggerAutoBackup } from '@/lib/backupService';
import { verifySession } from '@/lib/authGuard';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await verifySession(['ADMIN', 'PANITIA', 'UNIT']);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const unit = searchParams.get('unit');
    const statusAktif = searchParams.get('statusAktif');
    const search = searchParams.get('search');

    const where: any = {};

    // Unit filtering: for role UNIT with jenjangScope, or explicit unit filter
    if (user?.role === 'UNIT' && user?.jenjangScope) {
      where.unit = { contains: user.jenjangScope, mode: 'insensitive' };
    } else if (unit && unit !== 'Semua') {
      where.unit = unit;
    }

    if (statusAktif === 'true' || statusAktif === 'aktif') {
      where.statusAktif = true;
    } else if (statusAktif === 'false' || statusAktif === 'nonaktif') {
      where.statusAktif = false;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { nama: { contains: q, mode: 'insensitive' } },
        { guruId: { contains: q, mode: 'insensitive' } },
        { unit: { contains: q, mode: 'insensitive' } },
      ];
    }

    const teachers = await prisma.teacher.findMany({
      where,
      orderBy: [{ unit: 'asc' }, { nama: 'asc' }],
      include: {
        _count: {
          select: {
            recommendations: true,
          },
        },
        recommendations: {
          select: {
            id: true,
            studentId: true,
            appreciationAmount: true,
            paymentStatus: true,
            paymentDate: true,
            notes: true,
            student: {
              select: {
                id: true,
                namaLengkap: true,
                jenjang: true,
                gelombang: true,
                noPendaftaran: true,
              },
            },
          },
        },
      },
    });

    // Summary calculations across all teachers (unfiltered for accurate stats)
    const allTeachers = await prisma.teacher.findMany({
      select: {
        id: true,
        unit: true,
        statusAktif: true,
        _count: {
          select: { recommendations: true },
        },
      },
    });

    const summary = {
      total: allTeachers.length,
      totalActive: allTeachers.filter((t) => t.statusAktif).length,
      totalInactive: allTeachers.filter((t) => !t.statusAktif).length,
      hasBroughtStudent: allTeachers.filter((t) => t.statusAktif && t._count.recommendations > 0).length,
      notBroughtStudent: allTeachers.filter((t) => t.statusAktif && t._count.recommendations === 0).length,
      byUnit: {
        'TK IT': allTeachers.filter((t) => t.unit.includes('TK')).length,
        'SD IT': allTeachers.filter((t) => t.unit.includes('SD')).length,
        'SMP IT': allTeachers.filter((t) => t.unit.includes('SMP')).length,
        'SMA IT': allTeachers.filter((t) => t.unit.includes('SMA')).length,
      },
    };

    return NextResponse.json({
      success: true,
      data: teachers,
      summary,
    });
  } catch (error: any) {
    console.error('Error fetching teachers:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await verifySession(['ADMIN', 'PANITIA']);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const { guruId, nama, unit, statusAktif = true, noHp, notes } = body;

    if (!guruId || !nama || !unit) {
      return NextResponse.json(
        { success: false, error: 'Guru_ID, Nama Guru, dan Unit wajib diisi.' },
        { status: 400 }
      );
    }

    // Check duplicate guruId
    const existing = await prisma.teacher.findUnique({
      where: { guruId: guruId.trim() },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: `Guru_ID "${guruId}" sudah terdaftar atas nama ${existing.nama}. Gunakan ID unik lain.` },
        { status: 400 }
      );
    }

    const teacher = await prisma.teacher.create({
      data: {
        guruId: guruId.trim(),
        nama: nama.trim(),
        unit: unit.trim(),
        statusAktif: Boolean(statusAktif),
        noHp: noHp?.trim() || null,
        notes: notes?.trim() || null,
      },
    });

    triggerAutoBackup();

    return NextResponse.json({
      success: true,
      data: teacher,
      message: 'Data guru berhasil ditambahkan.',
    });
  } catch (error: any) {
    console.error('Error creating teacher:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { user, errorResponse } = await verifySession(['ADMIN', 'PANITIA']);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const { id, guruId, nama, unit, statusAktif, noHp, notes } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID guru wajib disertakan.' }, { status: 400 });
    }

    const existingTeacher = await prisma.teacher.findUnique({
      where: { id },
    });

    if (!existingTeacher) {
      return NextResponse.json({ success: false, error: 'Data guru tidak ditemukan.' }, { status: 404 });
    }

    // If guruId is changed, ensure no collision
    if (guruId && guruId.trim() !== existingTeacher.guruId) {
      const duplicateId = await prisma.teacher.findUnique({
        where: { guruId: guruId.trim() },
      });
      if (duplicateId) {
        return NextResponse.json(
          { success: false, error: `Guru_ID "${guruId}" sudah digunakan oleh guru lain.` },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.teacher.update({
      where: { id },
      data: {
        guruId: guruId ? guruId.trim() : existingTeacher.guruId,
        nama: nama ? nama.trim() : existingTeacher.nama,
        unit: unit ? unit.trim() : existingTeacher.unit,
        statusAktif: statusAktif !== undefined ? Boolean(statusAktif) : existingTeacher.statusAktif,
        noHp: noHp !== undefined ? (noHp?.trim() || null) : existingTeacher.noHp,
        notes: notes !== undefined ? (notes?.trim() || null) : existingTeacher.notes,
      },
    });

    // Also optionally update recommenderName in recommendations if teacher's name changed
    if (nama && nama.trim() !== existingTeacher.nama) {
      await prisma.recommendation.updateMany({
        where: { teacherId: id },
        data: { recommenderName: nama.trim() },
      });
    }

    triggerAutoBackup();

    return NextResponse.json({
      success: true,
      data: updated,
      message: 'Data guru berhasil diperbarui.',
    });
  } catch (error: any) {
    console.error('Error updating teacher:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { user, errorResponse } = await verifySession(['ADMIN']);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID guru wajib disertakan.' }, { status: 400 });
    }

    // Check if teacher has recommendations
    const countRec = await prisma.recommendation.count({
      where: { teacherId: id },
    });

    if (countRec > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Guru ini memiliki ${countRec} santri rekomendasi. Untuk menjaga riwayat data, nonaktifkan guru melalui opsi Status Aktif alih-alih menghapusnya.`,
        },
        { status: 400 }
      );
    }

    await prisma.teacher.delete({
      where: { id },
    });

    triggerAutoBackup();

    return NextResponse.json({
      success: true,
      message: 'Data guru berhasil dihapus.',
    });
  } catch (error: any) {
    console.error('Error deleting teacher:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
