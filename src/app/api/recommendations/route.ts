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
    const academicYearId = searchParams.get('academicYearId');
    const category = searchParams.get('category');
    const paymentStatus = searchParams.get('paymentStatus');
    const jenjang = searchParams.get('jenjang');
    const teacherId = searchParams.get('teacherId');

    const where: any = {
      student: {
        status: 'ACTIVE',
      },
    };

    if (academicYearId) {
      where.student.academicYearId = academicYearId;
    }
    if (category) {
      where.recommenderCategory = category;
    }
    if (paymentStatus) {
      where.paymentStatus = paymentStatus;
    }
    if (teacherId) {
      where.teacherId = teacherId;
    }

    // Scoped Jenjang for UNIT
    const effectiveJenjang = (user?.role === 'UNIT' && user?.jenjangScope)
      ? user.jenjangScope
      : jenjang;

    if (effectiveJenjang) {
      where.student.jenjang = effectiveJenjang;
    }

    const recommendations = await prisma.recommendation.findMany({
      where,
      orderBy: [{ recommenderName: 'asc' }, { student: { namaLengkap: 'asc' } }],
      include: {
        teacher: {
          select: {
            id: true,
            guruId: true,
            nama: true,
            unit: true,
            statusAktif: true,
          },
        },
        student: {
          select: {
            id: true,
            namaLengkap: true,
            jenjang: true,
            gelombang: true,
            academicYear: true,
            noPendaftaran: true,
          },
        },
      },
    });

    // Grouping by recommender to calculate aggregated totals
    const groupMap: Record<
      string,
      {
        recommenderName: string;
        category: string;
        teacherId?: string | null;
        teacherUnit?: string | null;
        guruId?: string | null;
        studentCount: number;
        totalAmount: number;
        paidAmount: number;
        unpaidAmount: number;
        students: any[];
      }
    > = {};

    let grandTotalAmount = 0;
    let grandTotalPaid = 0;
    let grandTotalUnpaid = 0;

    recommendations.forEach((rec) => {
      const key = `${rec.recommenderName.trim()}___${rec.recommenderCategory}`;
      if (!groupMap[key]) {
        groupMap[key] = {
          recommenderName: rec.recommenderName.trim(),
          category: rec.recommenderCategory,
          teacherId: rec.teacherId || null,
          teacherUnit: rec.teacher?.unit || null,
          guruId: rec.teacher?.guruId || null,
          studentCount: 0,
          totalAmount: 0,
          paidAmount: 0,
          unpaidAmount: 0,
          students: [],
        };
      }

      groupMap[key].studentCount++;
      groupMap[key].totalAmount += rec.appreciationAmount;
      grandTotalAmount += rec.appreciationAmount;

      if (rec.paymentStatus === 'Lunas') {
        groupMap[key].paidAmount += rec.appreciationAmount;
        grandTotalPaid += rec.appreciationAmount;
      } else {
        groupMap[key].unpaidAmount += rec.appreciationAmount;
        grandTotalUnpaid += rec.appreciationAmount;
      }

      groupMap[key].students.push({
        id: rec.id,
        studentId: rec.studentId,
        studentName: rec.student.namaLengkap,
        jenjang: rec.student.jenjang,
        amount: rec.appreciationAmount,
        status: rec.paymentStatus,
        paymentDate: rec.paymentDate,
        notes: rec.notes,
        teacherId: rec.teacherId,
        teacher: rec.teacher,
      });
    });

    const groupedList = Object.values(groupMap).sort((a, b) => b.totalAmount - a.totalAmount);

    return NextResponse.json({
      success: true,
      summary: {
        totalStudents: recommendations.length,
        totalRecommenders: groupedList.length,
        grandTotalAmount,
        grandTotalPaid,
        grandTotalUnpaid,
      },
      grouped: groupedList,
      data: recommendations,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await verifySession(['ADMIN', 'PANITIA', 'UNIT']);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const {
      id,
      studentId,
      teacherId,
      recommenderName,
      recommenderCategory = 'Guru/Internal',
      appreciationAmount,
      paymentStatus = 'Belum',
      notes,
    } = body;

    if (!studentId) {
      return NextResponse.json({ success: false, error: 'Pilih siswa terlebih dahulu.' }, { status: 400 });
    }

    // Resolving recommenderName & teacherId
    let finalRecommenderName = recommenderName ? String(recommenderName).trim() : '';
    let finalTeacherId = teacherId || null;

    if (recommenderCategory === 'Guru' || recommenderCategory === 'Guru/Internal') {
      if (teacherId) {
        const teacher = await prisma.teacher.findUnique({
          where: { id: teacherId },
        });
        if (teacher) {
          finalRecommenderName = teacher.nama;
          finalTeacherId = teacher.id;
        }
      }
    }

    if (!finalRecommenderName) {
      return NextResponse.json(
        { success: false, error: 'Nama Pemberi Rekomendasi wajib diisi atau dipilih dari database guru.' },
        { status: 400 }
      );
    }

    // Strict Rule: SATU SISWA SATU REKOMENDASI / SATU SISWA SATU GURU
    const existingRec = await prisma.recommendation.findUnique({
      where: { studentId },
      include: { teacher: true },
    });

    if (existingRec && (!id || existingRec.id !== id)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Siswa ini sudah memiliki pemberi rekomendasi.',
        },
        { status: 400 }
      );
    }

    // If UNIT, check that student belongs to their unit
    if (user?.role === 'UNIT' && user?.jenjangScope) {
      const student = await prisma.student.findUnique({
        where: { id: studentId },
        select: { jenjang: true },
      });
      if (!student || student.jenjang !== user.jenjangScope) {
        return NextResponse.json(
          { success: false, error: `Akses ditolak: Anda hanya dapat menambahkan rekomendasi untuk siswa Unit ${user.jenjangScope}` },
          { status: 403 }
        );
      }
    }

    const defaultNominal = recommenderCategory === 'Wali Santri' ? 250000 : 500000;
    const finalAmount = Number(appreciationAmount) >= 0 ? Number(appreciationAmount) : defaultNominal;

    let rec;
    if (id) {
      // Direct update by ID
      rec = await prisma.recommendation.update({
        where: { id },
        data: {
          studentId,
          teacherId: finalTeacherId,
          recommenderName: finalRecommenderName,
          recommenderCategory,
          appreciationAmount: finalAmount,
          paymentStatus,
          paymentDate: paymentStatus === 'Lunas' ? new Date() : null,
          notes,
        },
        include: {
          student: true,
          teacher: true,
        },
      });
    } else {
      // Create new
      rec = await prisma.recommendation.create({
        data: {
          studentId,
          teacherId: finalTeacherId,
          recommenderName: finalRecommenderName,
          recommenderCategory,
          appreciationAmount: finalAmount,
          paymentStatus,
          paymentDate: paymentStatus === 'Lunas' ? new Date() : null,
          notes,
        },
        include: {
          student: true,
          teacher: true,
        },
      });
    }

    triggerAutoBackup();

    return NextResponse.json({ success: true, data: rec, message: 'Data rekomendasi berhasil disimpan' });
  } catch (error: any) {
    console.error('Error saving recommendation:', error);
    if (error.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Siswa ini sudah memiliki pemberi rekomendasi.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { user, errorResponse } = await verifySession(['ADMIN', 'PANITIA', 'UNIT']);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const {
      mode,
      id,
      oldRecommenderName,
      recommenderName,
      recommenderCategory,
      teacherId,
      studentId,
      appreciationAmount,
      paymentStatus,
      notes,
    } = body;

    // Mode 1: Bulk update recommender name and category across all their students
    if (mode === 'bulk_recommender' || (oldRecommenderName && recommenderName && !id)) {
      if (user?.role === 'UNIT' && user?.jenjangScope) {
        return NextResponse.json(
          { success: false, error: 'Akses ditolak: Hanya Admin/Panitia yang dapat memperbarui kelompok perekomendasi' },
          { status: 403 }
        );
      }
      if (!oldRecommenderName || !recommenderName) {
        return NextResponse.json({ success: false, error: 'Nama lama dan nama baru wajib diisi' }, { status: 400 });
      }

      const updateData: any = {
        recommenderName: recommenderName.trim(),
      };
      if (recommenderCategory) {
        updateData.recommenderCategory = recommenderCategory;
      }
      if (teacherId !== undefined) {
        updateData.teacherId = teacherId || null;
      }

      await prisma.recommendation.updateMany({
        where: { recommenderName: oldRecommenderName.trim() },
        data: updateData,
      });

      triggerAutoBackup();
      return NextResponse.json({ success: true, message: 'Nama pemberi rekomendasi berhasil diperbarui untuk semua siswa terkait' });
    }

    // Mode 2: Update specific recommendation by ID
    if (!id) {
      return NextResponse.json({ success: false, error: 'ID rekomendasi wajib disertakan' }, { status: 400 });
    }

    const existing = await prisma.recommendation.findUnique({
      where: { id },
      include: { student: { select: { jenjang: true } } },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: 'Data rekomendasi tidak ditemukan' }, { status: 404 });
    }

    if (user?.role === 'UNIT' && user?.jenjangScope) {
      if (existing.student.jenjang !== user.jenjangScope) {
        return NextResponse.json(
          { success: false, error: `Akses ditolak: Anda hanya dapat mengubah rekomendasi siswa Unit ${user.jenjangScope}` },
          { status: 403 }
        );
      }
    }

    // If changing studentId, ensure target student does not already have recommendation
    if (studentId && studentId !== existing.studentId) {
      const studentHasOtherRec = await prisma.recommendation.findUnique({
        where: { studentId },
      });
      if (studentHasOtherRec) {
        return NextResponse.json(
          { success: false, error: 'Siswa ini sudah memiliki pemberi rekomendasi.' },
          { status: 400 }
        );
      }
    }

    const updateData: any = {};
    if (studentId) updateData.studentId = studentId;

    let finalName = recommenderName ? recommenderName.trim() : existing.recommenderName;
    if (teacherId) {
      const teacher = await prisma.teacher.findUnique({ where: { id: teacherId } });
      if (teacher) {
        finalName = teacher.nama;
        updateData.teacherId = teacher.id;
      }
    } else if (teacherId === null) {
      updateData.teacherId = null;
    }

    if (recommenderName || teacherId) updateData.recommenderName = finalName;
    if (recommenderCategory) updateData.recommenderCategory = recommenderCategory;
    if (appreciationAmount !== undefined) updateData.appreciationAmount = Number(appreciationAmount);
    if (paymentStatus) {
      updateData.paymentStatus = paymentStatus;
      updateData.paymentDate = paymentStatus === 'Lunas' ? new Date() : null;
    }
    if (notes !== undefined) updateData.notes = notes;

    const rec = await prisma.recommendation.update({
      where: { id },
      data: updateData,
      include: {
        student: true,
        teacher: true,
      },
    });

    triggerAutoBackup();

    return NextResponse.json({ success: true, data: rec, message: 'Data rekomendasi berhasil diperbarui' });
  } catch (error: any) {
    console.error('Error updating recommendation:', error);
    if (error.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Siswa ini sudah memiliki pemberi rekomendasi.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { user, errorResponse } = await verifySession(['ADMIN', 'PANITIA', 'UNIT']);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const { id, studentId, recommenderName, recommenderCategory, appreciationAmount, paymentStatus, notes } = body;

    const targetId = id;
    if (!targetId && !studentId) {
      return NextResponse.json({ success: false, error: 'ID atau studentId rekomendasi wajib disertakan' }, { status: 400 });
    }

    const existing = await prisma.recommendation.findFirst({
      where: targetId ? { id: targetId } : { studentId },
      include: { student: { select: { jenjang: true } } },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: 'Data rekomendasi tidak ditemukan' }, { status: 404 });
    }

    if (user?.role === 'UNIT' && user?.jenjangScope) {
      if (existing.student.jenjang !== user.jenjangScope) {
        return NextResponse.json(
          { success: false, error: `Akses ditolak: Anda hanya dapat mengedit rekomendasi siswa Unit ${user.jenjangScope}` },
          { status: 403 }
        );
      }
    }

    const updateData: any = {};
    if (recommenderName !== undefined) updateData.recommenderName = recommenderName.trim();
    if (recommenderCategory !== undefined) updateData.recommenderCategory = recommenderCategory;
    if (appreciationAmount !== undefined) updateData.appreciationAmount = Number(appreciationAmount);
    if (paymentStatus !== undefined) {
      updateData.paymentStatus = paymentStatus;
      updateData.paymentDate = paymentStatus === 'Lunas' ? new Date() : null;
    }
    if (notes !== undefined) updateData.notes = notes;

    const updated = await prisma.recommendation.update({
      where: { id: existing.id },
      data: updateData,
      include: { student: true },
    });

    triggerAutoBackup();

    return NextResponse.json({ success: true, data: updated, message: 'Data rekomendasi berhasil diperbarui' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { user, errorResponse } = await verifySession(['ADMIN', 'PANITIA', 'UNIT']);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const recommenderName = searchParams.get('recommenderName');

    if (id) {
      if (user?.role === 'UNIT' && user?.jenjangScope) {
        const existing = await prisma.recommendation.findUnique({
          where: { id },
          include: { student: { select: { jenjang: true } } },
        });
        if (!existing || existing.student.jenjang !== user.jenjangScope) {
          return NextResponse.json(
            { success: false, error: `Akses ditolak: Anda hanya dapat menghapus rekomendasi siswa Unit ${user.jenjangScope}` },
            { status: 403 }
          );
        }
      }

      await prisma.recommendation.delete({
        where: { id },
      });
      triggerAutoBackup();
      return NextResponse.json({ success: true, message: 'Rekomendasi berhasil dihapus' });
    }

    if (recommenderName) {
      if (user?.role === 'UNIT' && user?.jenjangScope) {
        return NextResponse.json(
          { success: false, error: 'Akses ditolak: Hanya Admin/Panitia yang dapat menghapus data kelompok perekomendasi' },
          { status: 403 }
        );
      }

      await prisma.recommendation.deleteMany({
        where: { recommenderName: recommenderName.trim() },
      });
      triggerAutoBackup();
      return NextResponse.json({ success: true, message: `Semua rekomendasi dari ${recommenderName} berhasil dihapus` });
    }

    return NextResponse.json({ success: false, error: 'ID atau nama perekomendasi wajib disertakan' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
