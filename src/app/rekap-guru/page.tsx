'use client';

import React, { useState, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import Modal from '@/components/Modal';
import PrintHeader from '@/components/PrintHeader';
import { formatCurrency, formatDate } from '@/lib/formatters';
import * as XLSX from 'xlsx';
import {
  Award,
  Users,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  Building2,
  ChevronRight,
  Eye,
  BarChart3,
  TrendingUp,
  FileText,
  UserCheck,
  UserX,
} from 'lucide-react';

interface StudentRec {
  id: string;
  studentId: string;
  studentName: string;
  jenjang: string;
  gelombang?: string;
  noPendaftaran?: string;
  ppdbStatus?: string;
  appreciationAmount: number;
  paymentStatus: string;
  paymentDate?: string | null;
  notes?: string | null;
}

interface TeacherRekapItem {
  id: string;
  guruId: string;
  nama: string;
  unit: string;
  statusAktif: boolean;
  noHp?: string | null;
  notes?: string | null;
  studentCount: number;
  hasBrought: boolean;
  statusText: string;
  students: StudentRec[];
  totalApresiasi: number;
  paidApresiasi: number;
  unpaidApresiasi: number;
}

export default function RekapGuruPage() {
  const { selectedYearId, selectedYearName } = useApp();

  const [activeTab, setActiveTab] = useState<'monitoring' | 'laporan'>('monitoring');
  const [rekapData, setRekapData] = useState<TeacherRekapItem[]>([]);
  const [summary, setSummary] = useState({
    totalTeachers: 0,
    sudahMembawa: 0,
    belumMembawa: 0,
    totalSiswaRekomendasi: 0,
    persentasePartisipasi: 0,
  });
  const [unitBreakdown, setUnitBreakdown] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [unitFilter, setUnitFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState('Semua'); // 'Semua' | 'sudah' | 'belum'
  const [sortBy, setSortBy] = useState<'belum_first' | 'sudah_first' | 'nama' | 'unit'>('belum_first');

  // Detail Modal
  const [selectedTeacher, setSelectedTeacher] = useState<TeacherRekapItem | null>(null);

  const fetchRekap = async () => {
    if (!selectedYearId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('academicYearId', selectedYearId);
      if (unitFilter && unitFilter !== 'Semua') params.append('unit', unitFilter);
      if (statusFilter === 'sudah') params.append('status', 'sudah');
      if (statusFilter === 'belum') params.append('status', 'belum');
      if (search.trim()) params.append('search', search.trim());

      const res = await fetch(`/api/teacher-rekap?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setRekapData(json.data || []);
        if (json.summary) setSummary(json.summary);
        if (json.unitBreakdown) setUnitBreakdown(json.unitBreakdown);
      }
    } catch (err) {
      console.error('Error fetching teacher rekap:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRekap();
  }, [selectedYearId, unitFilter, statusFilter, search]);

  // Sorting
  const sortedList = [...rekapData].sort((a, b) => {
    if (sortBy === 'belum_first') {
      if (a.hasBrought === b.hasBrought) return a.nama.localeCompare(b.nama);
      return a.hasBrought ? 1 : -1;
    }
    if (sortBy === 'sudah_first') {
      if (a.hasBrought === b.hasBrought) return b.studentCount - a.studentCount;
      return a.hasBrought ? -1 : 1;
    }
    if (sortBy === 'nama') {
      return a.nama.localeCompare(b.nama);
    }
    if (sortBy === 'unit') {
      return a.unit.localeCompare(b.unit);
    }
    return 0;
  });

  const handlePrint = () => {
    window.print();
  };

  const handleExportExcel = () => {
    const title = [
      ['LAPORAN REKAPITULASI REKOMENDASI SISWA OLEH GURU'],
      ['Yayasan Pendidikan Islam Pondok Pesantren Al-Qur\'aniyyah'],
      [`Tahun Pelajaran: ${selectedYearName} | Tanggal Unduh: ${new Date().toLocaleDateString('id-ID')}`],
      [],
    ];

    const statsHeader = [
      ['RINGKASAN EKSEKUTIF'],
      ['Total Guru Aktif', summary.totalTeachers],
      ['Guru Sudah Membawa Siswa', summary.sudahMembawa],
      ['Guru Belum Membawa Siswa', summary.belumMembawa],
      ['Total Siswa Rekomendasi', summary.totalSiswaRekomendasi],
      ['Persentase Partisipasi', `${summary.persentasePartisipasi}%`],
      [],
    ];

    const unitTable = [
      ['REKAPITULASI PER UNIT'],
      ['Unit', 'Total Guru', 'Sudah Membawa', 'Belum Membawa', '% Partisipasi', 'Total Siswa'],
      ...unitBreakdown.map((u) => [
        u.unit,
        u.totalGuru,
        u.sudahMembawa,
        u.belumMembawa,
        `${u.persentase}%`,
        u.totalSiswa,
      ]),
      [],
    ];

    const teacherHeader = [
      ['DAFTAR DETAIL GURU & REKOMENDASI SISWA'],
      ['No', 'Guru_ID', 'Nama Guru', 'Unit', 'Status Partisipasi', 'Jumlah Siswa', 'Daftar Nama Siswa', 'Total Apresiasi (Rp)', 'Status Bayar Apresiasi'],
    ];

    const teacherRows = sortedList.map((t, idx) => [
      idx + 1,
      t.guruId,
      t.nama,
      t.unit,
      t.hasBrought ? 'SUDAH MEMBAWA' : 'BELUM MEMBAWA',
      t.studentCount,
      t.students.map((st) => `${st.studentName} (${st.jenjang})`).join('; ') || '-',
      t.totalApresiasi,
      t.hasBrought ? (t.unpaidApresiasi === 0 ? 'Semua Lunas' : t.paidApresiasi > 0 ? 'Sebagian Lunas' : 'Belum Dibayar') : '-',
    ]);

    const finalAoa = [...title, ...statsHeader, ...unitTable, ...teacherHeader, ...teacherRows];
    const ws = XLSX.utils.aoa_to_sheet(finalAoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rekap_Rekomendasi_Guru');
    XLSX.writeFile(wb, `Laporan_Rekomendasi_Guru_${selectedYearName.replace('/', '-')}.xlsx`);
  };

  return (
    <div className="space-y-5 print-container">
      {/* Print Only Header */}
      <div className="hidden print:block mb-6 text-center border-b pb-4">
        <h1 className="text-xl font-bold uppercase tracking-tight text-slate-900">
          LAPORAN REKAPITULASI REKOMENDASI SISWA OLEH GURU
        </h1>
        <h2 className="text-sm font-semibold text-slate-700">
          Yayasan Pendidikan Islam Pondok Pesantren Al-Qur'aniyyah
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Tahun Pelajaran: {selectedYearName} | Filter: {unitFilter} | Dicetak: {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>

      {/* Screen Header */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Rekap Rekomendasi Guru
            </h1>
            <span className="bg-emerald-100 text-emerald-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
              T.P. {selectedYearName}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Monitoring kewajiban partisipasi guru dalam membawa calon santri baru di seluruh unit.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportExcel}
            className="px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-xs"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Export Excel</span>
          </button>
          <button
            onClick={handlePrint}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>Print Laporan / PDF</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="bg-white p-2.5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between gap-2 no-print">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('monitoring')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'monitoring'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Dashboard & Rekap Tabel</span>
          </button>
          <button
            onClick={() => setActiveTab('laporan')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'laporan'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Laporan Khusus Pimpinan</span>
          </button>
        </div>

        <div className="text-xs text-slate-500 font-medium hidden sm:block">
          Partisipasi Guru: <strong className="text-emerald-700">{summary.persentasePartisipasi}%</strong>
        </div>
      </div>

      {/* Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-semibold uppercase">Total Guru Aktif</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">{summary.totalTeachers} Guru</div>
          <span className="text-[10px] text-slate-400">Seluruh unit yayasan</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-semibold uppercase">Sudah Membawa</span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-emerald-600 mt-1">{summary.sudahMembawa} Guru</div>
          <span className="text-[10px] text-emerald-600 font-medium">Memenuhi target partisipasi</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-semibold uppercase">Belum Membawa</span>
            <UserX className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-xl font-bold text-rose-600 mt-1">{summary.belumMembawa} Guru</div>
          <span className="text-[10px] text-rose-600 font-medium">Perlu dimonitor</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-semibold uppercase">Total Siswa Dibawa</span>
            <Award className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-xl font-bold text-indigo-700 mt-1">{summary.totalSiswaRekomendasi} Santri</div>
          <span className="text-[10px] text-slate-400">Siswa baru terdaftar</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-semibold uppercase">Partisipasi Guru</span>
            <TrendingUp className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-xl font-bold text-teal-700 mt-1">{summary.persentasePartisipasi}%</div>
          <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
            <div
              className="bg-teal-600 h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(summary.persentasePartisipasi, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Laporan Khusus Pimpinan Tab Content */}
      {activeTab === 'laporan' && (
        <div className="space-y-5">
          {/* Unit Breakdown Executive Table */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Rekapitulasi Partisipasi Rekomendasi Berdasarkan Unit
                </h3>
                <p className="text-xs text-slate-500">
                  Perbandingan ketercapaian rekomendasi santri antar unit pendidikan Al-Qur'aniyyah.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Unit Yayasan</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Total Guru</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Sudah Membawa</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Belum Membawa</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Partisipasi (%)</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Total Santri Hasil</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {unitBreakdown.map((ub) => (
                    <tr key={ub.unit} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-bold text-slate-800">{ub.unit}</td>
                      <td className="py-2.5 px-3 text-center font-semibold text-slate-700">{ub.totalGuru} Guru</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          {ub.sudahMembawa} Guru
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                          {ub.belumMembawa} Guru
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-teal-700">
                        {ub.persentase}%
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold font-mono text-indigo-700">
                        {ub.totalSiswa} Santri
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar (Screen Only) */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3 no-print">
        <div className="relative flex-1 w-full sm:max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama guru atau Guru_ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex gap-2 w-full sm:w-auto justify-end flex-wrap">
          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium"
          >
            <option value="Semua">Semua Unit</option>
            <option value="TK IT">TK IT</option>
            <option value="SD IT">SD IT</option>
            <option value="SMP IT">SMP IT</option>
            <option value="SMA IT">SMA IT</option>
            <option value="Lainnya">Unit Lainnya</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium"
          >
            <option value="Semua">Semua Status</option>
            <option value="sudah">Sudah Membawa</option>
            <option value="belum">Belum Membawa</option>
          </select>

          <select
            value={sortBy}
            onChange={(e: any) => setSortBy(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium"
          >
            <option value="belum_first">Urut: Belum Membawa Dahulu</option>
            <option value="sudah_first">Urut: Sudah Membawa Dahulu</option>
            <option value="nama">Urut: Nama Guru (A-Z)</option>
            <option value="unit">Urut: Unit Guru</option>
          </select>
        </div>
      </div>

      {/* Main Rekapitulasi Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mx-auto mb-2" />
            <span className="text-xs">Memuat rekapitulasi rekomendasi guru...</span>
          </div>
        ) : sortedList.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-slate-700 text-sm">Tidak ada data guru yang cocok</p>
            <p className="text-xs text-slate-400 mt-1">Sesuaikan filter pencarian atau pastikan database guru sudah terisi.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200/80">
                <tr>
                  <th className="py-3 px-3 font-semibold">No</th>
                  <th className="py-3 px-3 font-semibold">Nama Guru</th>
                  <th className="py-3 px-3 font-semibold">Guru_ID</th>
                  <th className="py-3 px-3 font-semibold">Unit</th>
                  <th className="py-3 px-3 font-semibold text-center">Jumlah Siswa</th>
                  <th className="py-3 px-3 font-semibold">Santri yang Direkomendasikan</th>
                  <th className="py-3 px-3 font-semibold text-center">Status</th>
                  <th className="py-3 px-3 font-semibold text-right no-print">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {sortedList.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                    <td className="py-2.5 px-3">
                      <button
                        onClick={() => setSelectedTeacher(item)}
                        className="font-bold text-slate-900 text-sm hover:text-emerald-700 hover:underline text-left block"
                      >
                        {item.nama}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                      {item.guruId}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                        {item.unit}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-slate-800">
                      {item.studentCount} Siswa
                    </td>
                    <td className="py-2.5 px-3">
                      {item.studentCount === 0 ? (
                        <span className="text-slate-400 text-[11px] italic">Belum merekomendasikan siswa</span>
                      ) : (
                        <div className="max-w-xs text-[11px] space-y-1">
                          {item.students.map((st) => (
                            <div key={st.id} className="flex items-center gap-1.5 flex-wrap">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                              <span className="font-semibold text-slate-800">{st.studentName}</span>
                              <span className="text-slate-400 text-[10px]">({st.jenjang})</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {item.hasBrought ? (
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                          <span>SUDAH MEMBAWA</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-200 inline-flex items-center gap-1">
                          <XCircle className="w-3 h-3 text-rose-600" />
                          <span>BELUM MEMBAWA</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right no-print">
                      <button
                        onClick={() => setSelectedTeacher(item)}
                        className="px-2.5 py-1 text-slate-700 hover:text-emerald-700 bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-lg text-xs font-semibold transition flex items-center gap-1 shadow-xs ml-auto"
                        title="Lihat Detail Rekomendasi"
                      >
                        <Eye className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Detail</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal per Guru */}
      {selectedTeacher && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedTeacher(null)}
          title={`Detail Rekomendasi: ${selectedTeacher.nama}`}
          maxWidth="lg"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Guru_ID</span>
                <div className="font-mono font-bold text-indigo-700 text-sm mt-0.5">{selectedTeacher.guruId}</div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Unit Yayasan</span>
                <div className="font-bold text-slate-800 text-sm mt-0.5">{selectedTeacher.unit}</div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Status Partisipasi</span>
                <div className="mt-0.5">
                  {selectedTeacher.hasBrought ? (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      SUDAH MEMBAWA
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                      BELUM MEMBAWA
                    </span>
                  )}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Total Hak Apresiasi</span>
                <div className="font-bold text-emerald-700 text-sm mt-0.5 font-mono">
                  {formatCurrency(selectedTeacher.totalApresiasi)}
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-800 mb-2">
                Daftar Santri yang Direkomendasikan ({selectedTeacher.studentCount})
              </h4>
              {selectedTeacher.studentCount === 0 ? (
                <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                  <p className="font-medium text-xs">Guru ini belum membawa calon santri baru untuk tahun pelajaran {selectedYearName}.</p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Nama Santri</th>
                        <th className="py-2.5 px-3 font-semibold">Unit Tujuan</th>
                        <th className="py-2.5 px-3 font-semibold">No Pendaftaran</th>
                        <th className="py-2.5 px-3 font-semibold font-mono text-right">Nominal Apresiasi</th>
                        <th className="py-2.5 px-3 font-semibold text-center">Status Bayar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedTeacher.students.map((st) => (
                        <tr key={st.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-bold text-slate-900">{st.studentName}</td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded font-bold bg-slate-100 text-slate-700 text-[11px]">
                              {st.jenjang}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">{st.noPendaftaran || '-'}</td>
                          <td className="py-2.5 px-3 font-mono font-bold text-emerald-700 text-right">
                            {formatCurrency(st.appreciationAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                st.paymentStatus === 'Lunas'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {st.paymentStatus === 'Lunas' ? 'Sudah Lunas' : 'Belum Dibayar'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-slate-100">
              <span className="text-[11px] text-slate-400">
                Data terintegrasi otomatis dari modul rekomendasi PPDB.
              </span>
              <button
                type="button"
                onClick={() => setSelectedTeacher(null)}
                className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 font-medium"
              >
                Tutup
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
