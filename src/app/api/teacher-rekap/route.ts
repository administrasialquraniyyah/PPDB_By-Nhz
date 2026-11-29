import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifySession } from '@/lib/authGuard';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await verifySession(['ADMIN', 'PANITIA', 'UNIT']);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const academicYearId = searchParams.get('academicYearId');
    const unit = searchParams.get('unit');
    const status = searchParams.get('status'); // 'all' | 'sudah' | 'belum'
    const search = searchParams.get('search');
    const includeInactive = searchParams.get('includeInactive') === 'true';

    // 1. Fetch Teachers
    const teacherWhere: any = {};
    if (!includeInactive) {
      teacherWhere.statusAktif = true;
    }

    if (user?.role === 'UNIT' && user?.jenjangScope) {
      teacherWhere.unit = { contains: user.jenjangScope, mode: 'insensitive' };
    } else if (unit && unit !== 'Semua' && unit !== 'ALL') {
      teacherWhere.unit = unit;
    }

    if (search && search.trim()) {
      const q = search.trim();
      teacherWhere.OR = [
        { nama: { contains: q, mode: 'insensitive' } },
        { guruId: { contains: q, mode: 'insensitive' } },
      ];
    }

    const teachers = await prisma.teacher.findMany({
      where: teacherWhere,
      orderBy: [{ unit: 'asc' }, { nama: 'asc' }],
    });

    // 2. Fetch Active Recommendations for the selected academic year (if specified)
    const recWhere: any = {
      student: {
        status: 'ACTIVE',
      },
    };
    if (academicYearId) {
      recWhere.student.academicYearId = academicYearId;
    }

    const allRecommendations = await prisma.recommendation.findMany({
      where: recWhere,
      include: {
        teacher: true,
        student: {
          select: {
            id: true,
            namaLengkap: true,
            jenjang: true,
            gelombang: true,
            noPendaftaran: true,
            status: true,
            academicYear: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    // Map recommendations to teachers by teacherId or matching recommenderName
    const teacherRecMap: Record<string, any[]> = {};
    const matchedStudentIds = new Set<string>();

    teachers.forEach((t) => {
      teacherRecMap[t.id] = [];
    });

    allRecommendations.forEach((rec) => {
      let matchedTeacherId: string | null = rec.teacherId;

      // Fallback matching by name if teacherId is null and category is Guru / Guru/Internal
      if (!matchedTeacherId && (rec.recommenderCategory === 'Guru' || rec.recommenderCategory === 'Guru/Internal')) {
        const found = teachers.find(
          (t) => t.nama.trim().toLowerCase() === rec.recommenderName.trim().toLowerCase()
        );
        if (found) {
          matchedTeacherId = found.id;
        }
      }

      if (matchedTeacherId && teacherRecMap[matchedTeacherId]) {
        teacherRecMap[matchedTeacherId].push({
          id: rec.id,
          studentId: rec.studentId,
          studentName: rec.student.namaLengkap,
          jenjang: rec.student.jenjang,
          gelombang: rec.student.gelombang,
          noPendaftaran: rec.student.noPendaftaran,
          ppdbStatus: rec.student.status,
          appreciationAmount: rec.appreciationAmount,
          paymentStatus: rec.paymentStatus,
          paymentDate: rec.paymentDate,
          notes: rec.notes,
          recommenderCategory: rec.recommenderCategory,
        });
        matchedStudentIds.add(rec.studentId);
      }
    });

    // Build teacher rekap items
    let rekapList = teachers.map((t) => {
      const recs = teacherRecMap[t.id] || [];
      const studentCount = recs.length;
      const hasBrought = studentCount > 0;
      const totalApresiasi = recs.reduce((sum, r) => sum + r.appreciationAmount, 0);
      const paidApresiasi = recs.filter((r) => r.paymentStatus === 'Lunas').reduce((sum, r) => sum + r.appreciationAmount, 0);

      return {
        id: t.id,
        guruId: t.guruId,
        nama: t.nama,
        unit: t.unit,
        statusAktif: t.statusAktif,
        noHp: t.noHp,
        notes: t.notes,
        studentCount,
        hasBrought,
        statusText: hasBrought ? 'SUDAH MEMBAWA' : 'BELUM MEMBAWA',
        students: recs,
        totalApresiasi,
        paidApresiasi,
        unpaidApresiasi: totalApresiasi - paidApresiasi,
      };
    });

    // Filter by status (Sudah / Belum) if requested
    if (status === 'sudah') {
      rekapList = rekapList.filter((item) => item.hasBrought);
    } else if (status === 'belum') {
      rekapList = rekapList.filter((item) => !item.hasBrought);
    }

    // Calculations for Summary
    const totalTeachers = teachers.length;
    const sudahMembawa = teachers.filter((t) => (teacherRecMap[t.id] || []).length > 0).length;
    const belumMembawa = totalTeachers - sudahMembawa;
    const totalSiswaRekomendasi = matchedStudentIds.size;
    const persentasePartisipasi = totalTeachers > 0 ? ((sudahMembawa / totalTeachers) * 100).toFixed(1) : '0';

    // Unit Breakdown
    const units = ['TK IT', 'SD IT', 'SMP IT', 'SMA IT'];
    const unitBreakdown = units.map((u) => {
      const unitTeachers = teachers.filter((t) => t.unit.includes(u.split(' ')[0]));
      const unitSudah = unitTeachers.filter((t) => (teacherRecMap[t.id] || []).length > 0).length;
      const unitBelum = unitTeachers.length - unitSudah;
      const unitStudents = unitTeachers.reduce((acc, t) => acc + (teacherRecMap[t.id] || []).length, 0);
      const unitPercent = unitTeachers.length > 0 ? ((unitSudah / unitTeachers.length) * 100).toFixed(1) : '0';

      return {
        unit: u,
        totalGuru: unitTeachers.length,
        sudahMembawa: unitSudah,
        belumMembawa: unitBelum,
        totalSiswa: unitStudents,
        persentase: unitPercent,
      };
    });

    return NextResponse.json({
      success: true,
      summary: {
        totalTeachers,
        sudahMembawa,
        belumMembawa,
        totalSiswaRekomendasi,
        persentasePartisipasi: Number(persentasePartisipasi),
      },
      unitBreakdown,
      data: rekapList,
    });
  } catch (error: any) {
    console.error('Error fetching teacher rekap:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
