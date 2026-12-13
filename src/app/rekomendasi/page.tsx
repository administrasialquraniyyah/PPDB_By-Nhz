'use client';

import React, { useState, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import Modal from '@/components/Modal';
import PrintHeader from '@/components/PrintHeader';
import { formatCurrency, formatDate } from '@/lib/formatters';
import * as XLSX from 'xlsx';
import {
  Award,
  Search,
  Filter,
  Plus,
  Edit2,
  Trash2,
  Printer,
  FileSpreadsheet,
  RefreshCw,
  CheckCircle2,
  Clock,
  UserCheck,
  Building,
  Users,
} from 'lucide-react';

export default function RekomendasiPage() {
  const { selectedYearId, selectedYearName } = useApp();

  const [userRole, setUserRole] = useState<'ADMIN' | 'PANITIA' | 'UNIT' | 'PEWAWANCARA' | null>(null);
  const [jenjangScope, setJenjangScope] = useState<string | null>(null);

  const [groupedList, setGroupedList] = useState<any[]>([]);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({
    totalStudents: 0,
    totalRecommenders: 0,
    grandTotalAmount: 0,
    grandTotalPaid: 0,
    grandTotalUnpaid: 0,
  });
  const [loading, setLoading] = useState(true);

  // Active tab: 'grouped' (Rekap Perekomendasi) or 'list' (Daftar Siswa)
  const [tab, setTab] = useState<'grouped' | 'list'>('grouped');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Add / Edit Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [activeStudents, setActiveStudents] = useState<any[]>([]);
  const [activeTeachers, setActiveTeachers] = useState<any[]>([]);
  const [actionLoading, setActionLoading] = useState(false);

  // Group Edit Modal (for recommenders with multiple students)
  const [showGroupEditModal, setShowGroupEditModal] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<any>(null);
  const [groupFormData, setGroupFormData] = useState({
    oldRecommenderName: '',
    recommenderName: '',
    recommenderCategory: 'Guru',
    teacherId: '',
  });

  const [formData, setFormData] = useState({
    id: '',
    studentId: '',
    teacherId: '',
    recommenderName: '',
    recommenderCategory: 'Guru',
    appreciationAmount: 500000,
    paymentStatus: 'Belum',
    notes: '',
  });

  const fetchRecommendations = async () => {
    if (!selectedYearId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('academicYearId', selectedYearId);
      if (categoryFilter) params.append('category', categoryFilter);
      if (statusFilter) params.append('paymentStatus', statusFilter);

      const res = await fetch(`/api/recommendations?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setGroupedList(json.grouped || []);
        setRecommendations(json.data || []);
        setSummary(json.summary || {});
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchActiveStudents = async () => {
    try {
      const res = await fetch(`/api/students?academicYearId=${selectedYearId}&status=ACTIVE`);
      const json = await res.json();
      if (json.success) {
        setActiveStudents(json.data || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchActiveTeachers = async () => {
    try {
      const res = await fetch('/api/teachers?statusAktif=true');
      const json = await res.json();
      if (json.success) {
        setActiveTeachers(json.data || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.user) {
          setUserRole(d.user.role);
          setJenjangScope(d.user.jenjangScope);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchRecommendations();
    fetchActiveStudents();
    fetchActiveTeachers();
  }, [selectedYearId, categoryFilter, statusFilter]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormData({
      id: '',
      studentId: '',
      teacherId: activeTeachers[0]?.id || '',
      recommenderName: activeTeachers[0]?.nama || '',
      recommenderCategory: 'Guru',
      appreciationAmount: 500000,
      paymentStatus: 'Belum',
      notes: '',
    });
    setShowAddModal(true);
  };

  const handleOpenEditGroup = (g: any) => {
    if (g.students.length === 1) {
      // Direct edit single recommendation
      const st = g.students[0];
      setEditingItem(st);

      // Match teacher
      const matchedTeacher = activeTeachers.find(
        (t) => t.id === st.teacherId || t.nama.toLowerCase() === g.recommenderName.toLowerCase()
      );

      setFormData({
        id: st.id,
        studentId: st.studentId,
        teacherId: matchedTeacher ? matchedTeacher.id : '',
        recommenderName: g.recommenderName,
        recommenderCategory: g.category === 'Guru/Internal' ? 'Guru' : g.category,
        appreciationAmount: st.amount,
        paymentStatus: st.status,
        notes: st.notes || '',
      });
      setShowAddModal(true);
    } else {
      // Recommender has multiple students: open multi-student manager modal
      setSelectedGroup(g);
      const matchedTeacher = activeTeachers.find(
        (t) => t.id === g.teacherId || t.nama.toLowerCase() === g.recommenderName.toLowerCase()
      );
      setGroupFormData({
        oldRecommenderName: g.recommenderName,
        recommenderName: g.recommenderName,
        recommenderCategory: g.category === 'Guru/Internal' ? 'Guru' : g.category,
        teacherId: matchedTeacher ? matchedTeacher.id : '',
      });
      setShowGroupEditModal(true);
    }
  };

  const handleEditStudentFromGroup = (st: any, group: any) => {
    setShowGroupEditModal(false);
    setEditingItem(st);
    const matchedTeacher = activeTeachers.find(
      (t) => t.id === st.teacherId || t.nama.toLowerCase() === group.recommenderName.toLowerCase()
    );
    setFormData({
      id: st.id,
      studentId: st.studentId,
      teacherId: matchedTeacher ? matchedTeacher.id : '',
      recommenderName: group.recommenderName,
      recommenderCategory: group.category === 'Guru/Internal' ? 'Guru' : group.category,
      appreciationAmount: st.amount,
      paymentStatus: st.status,
      notes: st.notes || '',
    });
    setShowAddModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const isEdit = !!formData.id;
      const res = await fetch('/api/recommendations', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const json = await res.json();
      if (json.success) {
        setShowAddModal(false);
        setEditingItem(null);
        await fetchRecommendations();
      } else {
        alert(json.error || 'Gagal menyimpan rekomendasi');
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan koneksi');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveGroupRecommender = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const res = await fetch('/api/recommendations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'bulk_recommender',
          oldRecommenderName: groupFormData.oldRecommenderName,
          recommenderName: groupFormData.recommenderName,
          recommenderCategory: groupFormData.recommenderCategory,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setShowGroupEditModal(false);
        setSelectedGroup(null);
        await fetchRecommendations();
      } else {
        alert(json.error || 'Gagal mengubah data perekomendasi');
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan koneksi');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (id: string, name?: string) => {
    const confirmMsg = name ? `Hapus data rekomendasi untuk ${name}?` : 'Hapus data rekomendasi ini?';
    if (!confirm(confirmMsg)) return;
    try {
      const res = await fetch(`/api/recommendations?id=${id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (json.success) {
        await fetchRecommendations();
      } else {
        alert(json.error || 'Gagal menghapus rekomendasi');
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan koneksi');
    }
  };

  const handleDeleteGroup = async (g: any) => {
    if (g.students.length === 1) {
      await handleDelete(g.students[0].id, g.students[0].studentName);
      return;
    }

    if (!confirm(`Hapus seluruh ${g.studentCount} data rekomendasi oleh "${g.recommenderName}"?`)) return;
    try {
      const res = await fetch(`/api/recommendations?recommenderName=${encodeURIComponent(g.recommenderName)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (json.success) {
        await fetchRecommendations();
      } else {
        alert(json.error || 'Gagal menghapus data');
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan koneksi');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportExcel = () => {
    const headers = [
      'No',
      'Nama Siswa',
      'Jenjang',
      'Pemberi Rekomendasi',
      'Kategori',
      'Nominal Apresiasi (Rp)',
      'Status Apresiasi',
      'Catatan',
    ];

    const rows = recommendations.map((r, idx) => [
      idx + 1,
      r.student?.namaLengkap || '',
      r.student?.jenjang || '',
      r.recommenderName,
      r.recommenderCategory,
      r.appreciationAmount,
      r.paymentStatus,
      r.notes || '',
    ]);

    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rekomendasi');
    XLSX.writeFile(wb, `Laporan_Rekomendasi_${selectedYearName.replace('/', '-')}.xlsx`);
  };

  // Filtered lists
  const filteredGroupedList = groupedList.filter((g) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const matchRecommender = g.recommenderName.toLowerCase().includes(q);
    const matchCategory = g.category.toLowerCase().includes(q);
    const matchStudent = g.students.some((st: any) => st.studentName.toLowerCase().includes(q));
    return matchRecommender || matchCategory || matchStudent;
  });

  const filteredRecommendations = recommendations.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const matchRecommender = r.recommenderName.toLowerCase().includes(q);
    const matchStudent = (r.student?.namaLengkap || '').toLowerCase().includes(q);
    const matchCategory = (r.recommenderCategory || '').toLowerCase().includes(q);
    return matchRecommender || matchStudent || matchCategory;
  });

  return (
    <div className="space-y-5 print-container">
      <PrintHeader
        title="Laporan Data Rekomendasi & Apresiasi PPDB"
        subtitle="Yayasan Pendidikan Islam Pondok Pesantren Al-Qur'aniyyah"
      />

      {/* Header */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {userRole === 'UNIT' && jenjangScope
                ? `Rekomendasi Unit ${jenjangScope}`
                : 'Modul Rekomendasi & Apresiasi'}
            </h1>
            <span className="bg-indigo-100 text-indigo-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
              {summary.totalStudents} Santri Direkomendasikan
            </span>
            {userRole === 'UNIT' && jenjangScope && (
              <span className="bg-teal-100 text-teal-800 border border-teal-300 text-xs px-2.5 py-0.5 rounded-full font-bold">
                Akses Khusus Unit {jenjangScope}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {userRole === 'UNIT' && jenjangScope
              ? `Data perekomendasi khusus untuk santri Unit ${jenjangScope} (${selectedYearName}).`
              : `Data perekomendasi dari guru, karyawan internal, wali santri, atau alumni (${selectedYearName}).`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportExcel}
            className="px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Export Excel</span>
          </button>
          <button
            onClick={handlePrint}
            className="px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4 text-slate-600" />
            <span>Print Laporan</span>
          </button>
          <button
            onClick={handleOpenAdd}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Rekomendasi</span>
          </button>
        </div>
      </div>

      {/* Summary Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-[11px] text-slate-400 font-semibold uppercase">Pemberi Rekomendasi</span>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {summary.totalRecommenders} Orang
          </div>
          <span className="text-[10px] text-slate-400">{summary.totalStudents} siswa terdaftar</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-[11px] text-slate-400 font-semibold uppercase">Total Komitmen Apresiasi</span>
          <div className="text-xl font-bold text-indigo-700 mt-1">
            {formatCurrency(summary.grandTotalAmount)}
          </div>
          <span className="text-[10px] text-slate-400">Total hak bisyaroh</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-[11px] text-slate-400 font-semibold uppercase">Sudah Dibayar (Lunas)</span>
          <div className="text-xl font-bold text-emerald-600 mt-1">
            {formatCurrency(summary.grandTotalPaid)}
          </div>
          <span className="text-[10px] text-emerald-600 font-medium">Telah tersalurkan</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-[11px] text-slate-400 font-semibold uppercase">Belum Dibayar (Tertunda)</span>
          <div className="text-xl font-bold text-amber-600 mt-1">
            {formatCurrency(summary.grandTotalUnpaid)}
          </div>
          <span className="text-[10px] text-amber-600 font-medium">Perlu dicairkan</span>
        </div>
      </div>

      {/* View Switcher & Filters */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-full md:w-auto">
          <button
            onClick={() => setTab('grouped')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex-1 sm:flex-none ${
              tab === 'grouped'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rekap per Pemberi Rekomendasi ({groupedList.length})
          </button>
          <button
            onClick={() => setTab('list')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex-1 sm:flex-none ${
              tab === 'list'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daftar Detail Siswa ({recommendations.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto flex-1 max-w-xl justify-end">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama perekomendasi atau santri..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium"
            >
              <option value="">Semua Kategori</option>
              <option value="Guru/Internal">Guru / Internal</option>
              <option value="Wali Santri">Wali Santri</option>
              <option value="Alumni">Alumni</option>
              <option value="Lainnya">Lainnya</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium"
            >
              <option value="">Status Bayar</option>
              <option value="Lunas">Sudah Lunas</option>
              <option value="Belum">Belum Dibayar</option>
            </select>
          </div>
        </div>
      </div>
      <p className="px-1 text-xs text-slate-500">
        Menampilkan rekomendasi siswa aktif untuk tahun ajaran {selectedYearName}
        {' · '}status pembayaran: {statusFilter || 'semua status'}
        {categoryFilter ? ` · kategori: ${categoryFilter}` : ''}
        {userRole === 'UNIT' && jenjangScope ? ` · unit: ${jenjangScope}` : ''}
      </p>

      {/* Content 1: Rekap per Pemberi Rekomendasi */}
      {tab === 'grouped' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mx-auto mb-2" />
              <span className="text-xs">Memuat rekap perekomendasi...</span>
            </div>
          ) : filteredGroupedList.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <Award className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="font-semibold text-slate-700 text-sm">Belum ada data rekomendasi</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200/80">
                  <tr>
                    <th className="py-3 px-3 font-semibold">No</th>
                    <th className="py-3 px-3 font-semibold">Nama Pemberi Rekomendasi</th>
                    <th className="py-3 px-3 font-semibold">Kategori</th>
                    <th className="py-3 px-3 font-semibold">Jumlah Siswa</th>
                    <th className="py-3 px-3 font-semibold">Daftar Siswa</th>
                    <th className="py-3 px-3 font-semibold">Total Apresiasi</th>
                    <th className="py-3 px-3 font-semibold">Status Bayar</th>
                    <th className="py-3 px-3 font-semibold text-right no-print">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans">
                  {filteredGroupedList.map((g, idx) => {
                    const isAllPaid = g.unpaidAmount === 0 && g.totalAmount > 0;
                    return (
                      <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                        <td className="py-3 px-3 font-bold text-slate-900 text-sm">
                          {g.recommenderName}
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                            {g.category}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-bold text-slate-800">
                          {g.studentCount} Siswa
                        </td>
                        <td className="py-3 px-3">
                          <div className="max-w-xs text-[11px] text-slate-600 space-y-1">
                            {g.students.map((st: any) => (
                              <div key={st.id} className="flex items-center gap-1.5 flex-wrap">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                                <span className="font-medium text-slate-800">{st.studentName}</span>
                                <span className="text-slate-400 text-[10px]">({st.jenjang})</span>
                                {g.students.length > 1 && (
                                  <button
                                    onClick={() => handleEditStudentFromGroup(st, g)}
                                    className="text-[10px] text-emerald-600 hover:text-emerald-800 underline ml-1"
                                    title="Edit rincian santri ini"
                                  >
                                    Edit
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-bold font-mono text-emerald-700 text-sm">
                          {formatCurrency(g.totalAmount)}
                        </td>
                        <td className="py-3 px-3">
                          {isAllPaid ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              Semua Lunas
                            </span>
                          ) : g.paidAmount > 0 ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                              Sebagian Dibayar
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                              Belum Dibayar
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right no-print">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleOpenEditGroup(g)}
                              className="px-2.5 py-1 text-slate-700 hover:text-emerald-700 bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-lg text-xs font-semibold transition flex items-center gap-1 shadow-sm"
                              title="Edit Data Rekomendasi"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={() => handleDeleteGroup(g)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-300 rounded-lg transition shadow-sm"
                              title="Hapus Data Rekomendasi"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Content 2: Detail per Siswa */}
      {tab === 'list' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200/80">
                <tr>
                  <th className="py-3 px-3 font-semibold">No</th>
                  <th className="py-3 px-3 font-semibold">Nama Siswa</th>
                  <th className="py-3 px-3 font-semibold">Jenjang</th>
                  <th className="py-3 px-3 font-semibold">Pemberi Rekomendasi</th>
                  <th className="py-3 px-3 font-semibold">Kategori</th>
                  <th className="py-3 px-3 font-semibold">Nominal Apresiasi</th>
                  <th className="py-3 px-3 font-semibold">Status Bayar</th>
                  <th className="py-3 px-3 font-semibold text-right no-print">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {filteredRecommendations.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{r.student?.namaLengkap}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded font-bold bg-slate-100 text-slate-700">
                        {r.student?.jenjang}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">{r.recommenderName}</td>
                    <td className="py-2.5 px-3 text-slate-600">{r.recommenderCategory}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">
                      {formatCurrency(r.appreciationAmount)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          r.paymentStatus === 'Lunas'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {r.paymentStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right no-print">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            const matchedTeacher = activeTeachers.find(
                              (t) => t.id === r.teacherId || t.nama.toLowerCase() === r.recommenderName.toLowerCase()
                            );
                            setEditingItem(r);
                            setFormData({
                              id: r.id,
                              studentId: r.studentId,
                              teacherId: matchedTeacher ? matchedTeacher.id : '',
                              recommenderName: r.recommenderName,
                              recommenderCategory: r.recommenderCategory === 'Guru/Internal' ? 'Guru' : r.recommenderCategory,
                              appreciationAmount: r.appreciationAmount,
                              paymentStatus: r.paymentStatus,
                              notes: r.notes || '',
                            });
                            setShowAddModal(true);
                          }}
                          className="px-2 py-1 text-slate-600 hover:text-emerald-700 bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-lg text-xs font-semibold transition flex items-center gap-1 shadow-sm"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => handleDelete(r.id, r.student?.namaLengkap)}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-300 rounded-lg transition shadow-sm"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Add / Edit Individual Rekomendasi */}
      {showAddModal && (
        <Modal
          isOpen={true}
          onClose={() => {
            setShowAddModal(false);
            setEditingItem(null);
          }}
          title={formData.id ? `Edit Data Rekomendasi` : 'Tambah Data Rekomendasi'}
          maxWidth="md"
        >
          {(() => {
            const takenStudentIds = new Set(
              recommendations
                .filter((r) => r.id !== formData.id)
                .map((r) => r.studentId)
            );

            return (
              <form onSubmit={handleSave} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Pilih Santri <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.studentId}
                    onChange={(e) => {
                      const sId = e.target.value;
                      if (takenStudentIds.has(sId)) {
                        alert('Siswa ini sudah memiliki pemberi rekomendasi.');
                        return;
                      }
                      setFormData({ ...formData, studentId: sId });
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 font-semibold"
                    required
                  >
                    <option value="">-- Pilih Santri --</option>
                    {activeStudents.map((s) => {
                      const isTaken = takenStudentIds.has(s.id);
                      return (
                        <option
                          key={s.id}
                          value={s.id}
                          disabled={isTaken}
                          className={isTaken ? 'text-slate-400 bg-slate-100' : ''}
                        >
                          {s.namaLengkap} ({s.jenjang}) {isTaken ? '- [Sudah Memiliki Perekomendasi]' : ''}
                        </option>
                      );
                    })}
                    {formData.studentId && !activeStudents.some((s) => s.id === formData.studentId) && (
                      <option value={formData.studentId}>
                        {editingItem?.student?.namaLengkap || editingItem?.studentName || 'Santri Terpilih'} ({editingItem?.student?.jenjang || editingItem?.jenjang || '-'})
                      </option>
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Kategori Pemberi</label>
                    <select
                      value={formData.recommenderCategory}
                      onChange={(e) => {
                        const cat = e.target.value;
                        const defaultNominal = cat === 'Wali Santri' ? 250000 : 500000;
                        setFormData({
                          ...formData,
                          recommenderCategory: cat,
                          appreciationAmount: defaultNominal,
                          teacherId: cat === 'Guru' ? (formData.teacherId || activeTeachers[0]?.id || '') : '',
                          recommenderName: cat === 'Guru' ? (formData.recommenderName || activeTeachers[0]?.nama || '') : '',
                        });
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 font-semibold"
                    >
                      <option value="Guru">Guru (Database Guru)</option>
                      <option value="Internal">Internal (Karyawan/Staff)</option>
                      <option value="Wali Santri">Wali Santri</option>
                      <option value="Alumni">Alumni</option>
                      <option value="Lainnya">Lainnya</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Nominal Apresiasi (Rp)</label>
                    <input
                      type="number"
                      value={formData.appreciationAmount}
                      onChange={(e) =>
                        setFormData({ ...formData, appreciationAmount: Number(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 font-mono font-bold text-emerald-700"
                      required
                    />
                  </div>
                </div>

                {formData.recommenderCategory === 'Guru' || formData.recommenderCategory === 'Guru/Internal' ? (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Nama Guru Pemberi Rekomendasi <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.teacherId}
                      onChange={(e) => {
                        const tId = e.target.value;
                        const selectedT = activeTeachers.find((t) => t.id === tId);
                        setFormData({
                          ...formData,
                          teacherId: tId,
                          recommenderName: selectedT ? selectedT.nama : '',
                        });
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 font-semibold"
                      required
                    >
                      <option value="">-- Pilih Guru dari Database --</option>
                      {activeTeachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nama} ({t.unit}) - {t.guruId}
                        </option>
                      ))}
                    </select>
                    <div className="flex justify-between items-center text-[10px] text-slate-400 mt-1">
                      <span>Nama guru terhubung otomatis ke Rekap Rekomendasi Guru.</span>
                      <a href="/guru" target="_blank" className="text-emerald-700 font-bold hover:underline">
                        + Buka Database Guru
                      </a>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Nama Pemberi Rekomendasi <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Bpk. Fulan, Hj. Maimunah, dll."
                      value={formData.recommenderName}
                      onChange={(e) => setFormData({ ...formData, recommenderName: e.target.value, teacherId: '' })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 font-semibold"
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Status Pembayaran Apresiasi</label>
                  <select
                    value={formData.paymentStatus}
                    onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Belum">Belum Dibayar (Tertunda)</option>
                    <option value="Lunas">Sudah Lunas (Dibayarkan)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Keterangan / Catatan</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={2}
                    placeholder="Catatan tambahan (rekening tujuan, tanggal pencairan, dll.)..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddModal(false);
                      setEditingItem(null);
                    }}
                    className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 font-medium"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl disabled:opacity-50 transition shadow-sm"
                  >
                    {actionLoading ? 'Menyimpan...' : formData.id ? 'Simpan Perubahan' : 'Simpan Rekomendasi'}
                  </button>
                </div>
              </form>
            );
          })()}
        </Modal>
      )}

      {/* Modal Multi-Student Recommender Manager (untuk perekomendasi dengan banyak siswa) */}
      {showGroupEditModal && selectedGroup && (
        <Modal
          isOpen={true}
          onClose={() => {
            setShowGroupEditModal(false);
            setSelectedGroup(null);
          }}
          title={`Kelola Rekomendasi: ${selectedGroup.recommenderName}`}
          maxWidth="lg"
        >
          <div className="space-y-5 text-xs">
            {/* Form Ubah Nama Recommender */}
            <form onSubmit={handleSaveGroupRecommender} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-3">
              <div className="flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-emerald-600" />
                <h3 className="font-bold text-slate-800 text-sm">
                  Ubah Nama & Kategori Perekomendasi
                </h3>
              </div>
              <p className="text-[11px] text-slate-500">
                Perubahan nama atau kategori di bawah akan otomatis diperbarui untuk seluruh <strong>{selectedGroup.studentCount} santri</strong> terkait.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Nama Pemberi Rekomendasi <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={groupFormData.recommenderName}
                    onChange={(e) => setGroupFormData({ ...groupFormData, recommenderName: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 font-semibold"
                    required
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Kategori</label>
                  <select
                    value={groupFormData.recommenderCategory}
                    onChange={(e) => setGroupFormData({ ...groupFormData, recommenderCategory: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Guru/Internal">Guru / Internal</option>
                    <option value="Wali Santri">Wali Santri</option>
                    <option value="Alumni">Alumni</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition shadow-sm disabled:opacity-50"
                >
                  {actionLoading ? 'Menyimpan...' : 'Perbarui Nama Perekomendasi'}
                </button>
              </div>
            </form>

            {/* List Santri Terkait */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-bold text-slate-800 text-xs">
                  Daftar Santri Direkomendasikan ({selectedGroup.students.length})
                </h4>
                <span className="text-[11px] text-slate-500">
                  Total: <strong className="text-emerald-700">{formatCurrency(selectedGroup.totalAmount)}</strong>
                </span>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100/70 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Santri</th>
                      <th className="py-2 px-3 font-semibold">Jenjang</th>
                      <th className="py-2 px-3 font-semibold">Nominal</th>
                      <th className="py-2 px-3 font-semibold">Status</th>
                      <th className="py-2 px-3 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedGroup.students.map((st: any) => (
                      <tr key={st.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-bold text-slate-800">{st.studentName}</td>
                        <td className="py-2 px-3 text-slate-600">{st.jenjang}</td>
                        <td className="py-2 px-3 font-mono font-semibold text-emerald-700">{formatCurrency(st.amount)}</td>
                        <td className="py-2 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              st.status === 'Lunas' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {st.status}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            onClick={() => handleEditStudentFromGroup(st, selectedGroup)}
                            className="px-2 py-1 text-emerald-700 hover:bg-emerald-50 border border-emerald-200 rounded-lg text-[11px] font-semibold transition"
                          >
                            Edit Rincian
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Hapus seluruh ${selectedGroup.studentCount} rekomendasi oleh "${selectedGroup.recommenderName}"?`)) {
                    setShowGroupEditModal(false);
                    handleDeleteGroup(selectedGroup);
                  }
                }}
                className="text-rose-600 hover:text-rose-700 text-xs font-semibold flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Seluruh Rekomendasi Perekomendasi Ini</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowGroupEditModal(false);
                  setSelectedGroup(null);
                }}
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
