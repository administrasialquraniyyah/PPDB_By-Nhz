'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '@/context/AppContext';
import Modal from '@/components/Modal';
import * as XLSX from 'xlsx';
import {
  GraduationCap,
  Search,
  Filter,
  Plus,
  Edit2,
  Trash2,
  Upload,
  Download,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  RefreshCw,
  Building2,
  UserCheck,
  UserX,
  Eye,
  Info,
} from 'lucide-react';

interface TeacherItem {
  id: string;
  guruId: string;
  nama: string;
  unit: string;
  statusAktif: boolean;
  noHp?: string | null;
  notes?: string | null;
  _count?: {
    recommendations: number;
  };
  recommendations?: any[];
}

export default function DatabaseGuruPage() {
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    totalActive: 0,
    totalInactive: 0,
    hasBroughtStudent: 0,
    notBroughtStudent: 0,
    byUnit: {
      'TK IT': 0,
      'SD IT': 0,
      'SMP IT': 0,
      'SMA IT': 0,
    },
  });
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [unitFilter, setUnitFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState('Semua');

  // Modals
  const [showAddEditModal, setShowAddEditModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<TeacherItem | null>(null);
  const [formData, setFormData] = useState({
    guruId: '',
    nama: '',
    unit: 'SD IT',
    statusAktif: true,
    noHp: '',
    notes: '',
  });
  const [actionLoading, setActionLoading] = useState(false);

  // Excel Import Preview Modal
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [parsedRows, setParsedRows] = useState<any[]>([]);
  const [importSummary, setImportSummary] = useState<{
    validCount: number;
    emptyCount: number;
    duplicateCount: number;
  }>({ validCount: 0, emptyCount: 0, duplicateCount: 0 });
  const [importing, setImporting] = useState(false);

  // Detail Modal
  const [selectedTeacherForDetail, setSelectedTeacherForDetail] = useState<TeacherItem | null>(null);

  const fetchTeachers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (unitFilter && unitFilter !== 'Semua') params.append('unit', unitFilter);
      if (statusFilter === 'Aktif') params.append('statusAktif', 'true');
      if (statusFilter === 'Nonaktif') params.append('statusAktif', 'false');
      if (search.trim()) params.append('search', search.trim());

      const res = await fetch(`/api/teachers?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setTeachers(json.data || []);
        if (json.summary) setSummary(json.summary);
      }
    } catch (err) {
      console.error('Error loading teachers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, [unitFilter, statusFilter, search]);

  const handleOpenAdd = () => {
    setEditingTeacher(null);
    setFormData({
      guruId: `GURU-${Date.now().toString().slice(-4)}`,
      nama: '',
      unit: 'SD IT',
      statusAktif: true,
      noHp: '',
      notes: '',
    });
    setShowAddEditModal(true);
  };

  const handleOpenEdit = (t: TeacherItem) => {
    setEditingTeacher(t);
    setFormData({
      guruId: t.guruId,
      nama: t.nama,
      unit: t.unit,
      statusAktif: t.statusAktif,
      noHp: t.noHp || '',
      notes: t.notes || '',
    });
    setShowAddEditModal(true);
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const isEdit = Boolean(editingTeacher);
      const url = '/api/teachers';
      const method = isEdit ? 'PUT' : 'POST';
      const payload = isEdit
        ? { id: editingTeacher?.id, ...formData }
        : formData;

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (json.success) {
        setShowAddEditModal(false);
        setEditingTeacher(null);
        await fetchTeachers();
      } else {
        alert(json.error || 'Gagal menyimpan data guru.');
      }
    } catch (err: any) {
      console.error(err);
      alert('Terjadi kesalahan koneksi.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteTeacher = async (t: TeacherItem) => {
    if ((t._count?.recommendations || 0) > 0) {
      alert(`Guru ini memiliki ${t._count?.recommendations} rekomendasi santri. Demi keamanan data historis, silakan nonaktifkan status guru alih-alih menghapusnya.`);
      return;
    }

    if (!confirm(`Hapus guru "${t.nama}" (${t.guruId}) dari database?`)) return;

    try {
      const res = await fetch(`/api/teachers?id=${t.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        await fetchTeachers();
      } else {
        alert(json.error || 'Gagal menghapus data.');
      }
    } catch (err) {
      alert('Terjadi kesalahan saat menghapus data.');
    }
  };

  const handleToggleStatus = async (t: TeacherItem) => {
    const nextStatus = !t.statusAktif;
    try {
      const res = await fetch('/api/teachers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: t.id,
          statusAktif: nextStatus,
        }),
      });
      const json = await res.json();
      if (json.success) {
        await fetchTeachers();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Excel Upload Handler & Preview
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const rawJson: any[] = XLSX.utils.sheet_to_json(ws);

        if (rawJson.length === 0) {
          alert('File Excel kosong atau tidak memiliki baris data.');
          return;
        }

        // Process & validate rows
        const existingIds = new Set(teachers.map((t) => t.guruId.toLowerCase().trim()));
        const seenInFile = new Set<string>();

        let valid = 0;
        let empty = 0;
        let dup = 0;

        const processed = rawJson.map((r, idx) => {
          const guruId = String(r.Guru_ID || r.guru_id || r.ID || r['ID Guru'] || '').trim();
          const nama = String(r.Nama_Guru || r.nama_guru || r.Nama || r['Nama Guru'] || '').trim();
          const unit = String(r.Unit || r.unit || r['Unit Kerja'] || '').trim();
          const statusRaw = r.Status_Aktif !== undefined ? r.Status_Aktif : (r.status !== undefined ? r.status : 'Aktif');

          const isEmpty = !guruId || !nama || !unit;
          const isFileDup = Boolean(guruId && seenInFile.has(guruId.toLowerCase()));
          const isExisting = Boolean(guruId && existingIds.has(guruId.toLowerCase()));

          if (guruId) seenInFile.add(guruId.toLowerCase());

          if (isEmpty) {
            empty++;
          } else if (isFileDup) {
            dup++;
          } else {
            valid++;
          }

          return {
            rowNum: idx + 2,
            guruId,
            nama,
            unit,
            statusAktif: String(statusRaw).toLowerCase() !== 'nonaktif' && String(statusRaw).toLowerCase() !== 'tidak aktif',
            statusRaw: String(statusRaw),
            isEmpty,
            isFileDup,
            isExisting,
          };
        });

        setParsedRows(processed);
        setImportSummary({ validCount: valid, emptyCount: empty, duplicateCount: dup });
        setShowImportModal(true);
      } catch (err: any) {
        console.error('Error parsing excel:', err);
        alert('Gagal membaca file Excel. Pastikan format file sesuai template.');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleExecuteImport = async () => {
    if (parsedRows.length === 0) return;
    setImporting(true);
    try {
      const validRows = parsedRows.filter((r) => !r.isEmpty);
      const res = await fetch('/api/teachers/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teachers: validRows }),
      });
      const json = await res.json();
      if (json.success) {
        alert(json.message);
        setShowImportModal(false);
        setParsedRows([]);
        await fetchTeachers();
      } else {
        alert(json.error || 'Gagal mengimpor database guru.');
      }
    } catch (e) {
      alert('Terjadi kesalahan saat memproses import.');
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadTemplate = () => {
    window.open('/api/teachers/template', '_blank');
  };

  const handleExportTeachersExcel = () => {
    const headers = ['No', 'Guru_ID', 'Nama_Guru', 'Unit', 'Status_Aktif', 'Jumlah_Siswa_Rekomendasi'];
    const rows = teachers.map((t, idx) => [
      idx + 1,
      t.guruId,
      t.nama,
      t.unit,
      t.statusAktif ? 'Aktif' : 'Nonaktif',
      t._count?.recommendations || 0,
    ]);

    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Database_Guru');
    XLSX.writeFile(wb, `Database_Guru_AlQuraniyyah_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Database Guru & Tenaga Pendidik
            </h1>
            <span className="bg-emerald-100 text-emerald-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
              {summary.totalActive} Guru Aktif
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Pengelolaan data guru seluruh unit Yayasan Pendidikan Islam Pondok Pesantren Al-Qur'aniyyah.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".xlsx, .xls"
            className="hidden"
          />
          <button
            onClick={handleDownloadTemplate}
            className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5"
            title="Download Template Format Excel"
          >
            <Download className="w-4 h-4 text-slate-600" />
            <span>Template Excel</span>
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
          >
            <Upload className="w-4 h-4 text-emerald-700" />
            <span>Import Excel</span>
          </button>
          <button
            onClick={handleExportTeachersExcel}
            className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Export</span>
          </button>
          <button
            onClick={handleOpenAdd}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Guru</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-[11px] text-slate-400 font-semibold uppercase">Total Guru Terdaftar</span>
          <div className="text-xl font-bold text-slate-900 mt-1">{summary.total} Orang</div>
          <span className="text-[10px] text-emerald-600 font-medium">{summary.totalActive} aktif, {summary.totalInactive} nonaktif</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-[11px] text-slate-400 font-semibold uppercase">TK IT & SD IT</span>
          <div className="text-xl font-bold text-indigo-700 mt-1">
            {summary.byUnit['TK IT']} / {summary.byUnit['SD IT']} Guru
          </div>
          <span className="text-[10px] text-slate-400">TK IT: {summary.byUnit['TK IT']} | SD IT: {summary.byUnit['SD IT']}</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-[11px] text-slate-400 font-semibold uppercase">SMP IT & SMA IT</span>
          <div className="text-xl font-bold text-teal-700 mt-1">
            {summary.byUnit['SMP IT']} / {summary.byUnit['SMA IT']} Guru
          </div>
          <span className="text-[10px] text-slate-400">SMP IT: {summary.byUnit['SMP IT']} | SMA IT: {summary.byUnit['SMA IT']}</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-[11px] text-slate-400 font-semibold uppercase">Partisipasi Rekomendasi</span>
          <div className="text-xl font-bold text-emerald-600 mt-1">
            {summary.hasBroughtStudent} Guru
          </div>
          <span className="text-[10px] text-amber-600 font-medium">
            {summary.notBroughtStudent} guru belum membawa siswa
          </span>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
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

        <div className="flex gap-2 w-full sm:w-auto justify-end">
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
            <option value="Aktif">Aktif</option>
            <option value="Nonaktif">Nonaktif</option>
          </select>
        </div>
      </div>

      {/* Teachers Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mx-auto mb-2" />
            <span className="text-xs">Memuat database guru...</span>
          </div>
        ) : teachers.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <GraduationCap className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-slate-700 text-sm">Tidak ada data guru yang cocok</p>
            <p className="text-xs text-slate-400 mt-1">Silakan upload data via Excel atau tambah guru secara manual.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200/80">
                <tr>
                  <th className="py-3 px-3 font-semibold">No</th>
                  <th className="py-3 px-3 font-semibold">Guru_ID</th>
                  <th className="py-3 px-3 font-semibold">Nama Guru</th>
                  <th className="py-3 px-3 font-semibold">Unit Yayasan</th>
                  <th className="py-3 px-3 font-semibold">Status Keaktifan</th>
                  <th className="py-3 px-3 font-semibold">Santri Dibawa</th>
                  <th className="py-3 px-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {teachers.map((t, idx) => {
                  const broughtCount = t._count?.recommendations || 0;
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-indigo-700 text-[11px]">
                        {t.guruId}
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          onClick={() => setSelectedTeacherForDetail(t)}
                          className="font-bold text-slate-900 text-sm hover:text-emerald-700 hover:underline text-left"
                        >
                          {t.nama}
                        </button>
                        {t.noHp && <div className="text-[10px] text-slate-400">{t.noHp}</div>}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                          {t.unit}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          onClick={() => handleToggleStatus(t)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold transition flex items-center gap-1 w-fit ${
                            t.statusAktif
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                          }`}
                          title="Klik untuk mengubah status aktif"
                        >
                          {t.statusAktif ? <UserCheck className="w-3 h-3 text-emerald-700" /> : <UserX className="w-3 h-3 text-slate-400" />}
                          <span>{t.statusAktif ? 'Aktif' : 'Nonaktif'}</span>
                        </button>
                      </td>
                      <td className="py-2.5 px-3">
                        {broughtCount > 0 ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {broughtCount} Siswa
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">0 Siswa</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setSelectedTeacherForDetail(t)}
                            className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition"
                            title="Lihat Detail"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(t)}
                            className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition"
                            title="Edit Data Guru"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteTeacher(t)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Hapus Guru"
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

      {/* Modal Add / Edit Teacher */}
      {showAddEditModal && (
        <Modal
          isOpen={true}
          onClose={() => {
            setShowAddEditModal(false);
            setEditingTeacher(null);
          }}
          title={editingTeacher ? `Edit Data Guru: ${editingTeacher.nama}` : 'Tambah Guru Baru'}
          maxWidth="md"
        >
          <form onSubmit={handleSaveTeacher} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Guru_ID (Identitas Unik) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Contoh: GURU-TK-001, G-102"
                value={formData.guruId}
                onChange={(e) => setFormData({ ...formData, guruId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 font-mono font-bold"
                required
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Guru_ID digunakan sebagai identitas unik permanen guru antar modul.
              </p>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Nama Lengkap Guru & Gelar <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Contoh: Ust. Ahmad Dahlan, S.Pd.I"
                value={formData.nama}
                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 font-semibold"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Unit Yayasan <span className="text-rose-500">*</span>
                </label>
                <select
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 font-semibold"
                  required
                >
                  <option value="TK IT">TK IT</option>
                  <option value="SD IT">SD IT</option>
                  <option value="SMP IT">SMP IT</option>
                  <option value="SMA IT">SMA IT</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Status Keaktifan</label>
                <select
                  value={formData.statusAktif ? 'true' : 'false'}
                  onChange={(e) => setFormData({ ...formData, statusAktif: e.target.value === 'true' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 font-semibold"
                >
                  <option value="true">Aktif</option>
                  <option value="false">Nonaktif</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Nomor WhatsApp / HP</label>
              <input
                type="text"
                placeholder="0812xxxxxxx"
                value={formData.noHp}
                onChange={(e) => setFormData({ ...formData, noHp: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Catatan / Keterangan</label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={2}
                placeholder="Catatan tambahan (jabatan, tugas khusus, dll.)..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setShowAddEditModal(false);
                  setEditingTeacher(null);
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
                {actionLoading ? 'Menyimpan...' : editingTeacher ? 'Simpan Perubahan' : 'Tambahkan Guru'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Import Preview */}
      {showImportModal && (
        <Modal
          isOpen={true}
          onClose={() => {
            setShowImportModal(false);
            setParsedRows([]);
          }}
          title="Preview Import Database Guru dari Excel"
          maxWidth="2xl"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                <span className="text-[10px] text-emerald-700 font-semibold uppercase">Data Siap Impor</span>
                <div className="text-lg font-bold text-emerald-900 mt-0.5">{importSummary.validCount} Baris</div>
              </div>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
                <span className="text-[10px] text-amber-700 font-semibold uppercase">Duplikat ID dalam File</span>
                <div className="text-lg font-bold text-amber-900 mt-0.5">{importSummary.duplicateCount} Baris</div>
              </div>
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl">
                <span className="text-[10px] text-rose-700 font-semibold uppercase">Data Kosong / Tidak Valid</span>
                <div className="text-lg font-bold text-rose-900 mt-0.5">{importSummary.emptyCount} Baris</div>
              </div>
            </div>

            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2">
              <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <span>
                <strong>Aturan Import:</strong> Jika Guru_ID sudah ada di database, data guru tersebut akan diperbarui tanpa membuat guru ganda. Jika Guru_ID belum ada, guru baru akan ditambahkan.
              </span>
            </div>

            <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/80 sticky top-0 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 font-semibold">Baris</th>
                    <th className="py-2 px-3 font-semibold">Guru_ID</th>
                    <th className="py-2 px-3 font-semibold">Nama Guru</th>
                    <th className="py-2 px-3 font-semibold">Unit</th>
                    <th className="py-2 px-3 font-semibold">Status</th>
                    <th className="py-2 px-3 font-semibold">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsedRows.map((r, i) => (
                    <tr
                      key={i}
                      className={r.isEmpty ? 'bg-rose-50/50' : r.isFileDup ? 'bg-amber-50/50' : 'hover:bg-slate-50'}
                    >
                      <td className="py-1.5 px-3 text-slate-400 font-mono text-[11px]">{r.rowNum}</td>
                      <td className="py-1.5 px-3 font-mono font-bold text-slate-800">{r.guruId || '-'}</td>
                      <td className="py-1.5 px-3 font-medium text-slate-900">{r.nama || '-'}</td>
                      <td className="py-1.5 px-3 text-slate-600">{r.unit || '-'}</td>
                      <td className="py-1.5 px-3">
                        <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${r.statusAktif ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                          {r.statusAktif ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-1.5 px-3 text-[10px]">
                        {r.isEmpty ? (
                          <span className="text-rose-600 font-bold">Kolom wajib kosong</span>
                        ) : r.isFileDup ? (
                          <span className="text-amber-700 font-bold">Duplikat di file</span>
                        ) : r.isExisting ? (
                          <span className="text-blue-600 font-semibold">Akan diperbarui</span>
                        ) : (
                          <span className="text-emerald-600 font-semibold">Guru baru</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setShowImportModal(false);
                  setParsedRows([]);
                }}
                className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 font-medium"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleExecuteImport}
                disabled={importing || importSummary.validCount === 0}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition shadow-sm disabled:opacity-50"
              >
                {importing ? 'Mengimpor Data...' : `Mulai Import (${importSummary.validCount} Guru)`}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Detail Guru & Santri Rekomendasi */}
      {selectedTeacherForDetail && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedTeacherForDetail(null)}
          title={`Detail Guru: ${selectedTeacherForDetail.nama}`}
          maxWidth="lg"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Guru_ID</span>
                <div className="font-mono font-bold text-indigo-700 text-sm mt-0.5">{selectedTeacherForDetail.guruId}</div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Unit</span>
                <div className="font-bold text-slate-800 text-sm mt-0.5">{selectedTeacherForDetail.unit}</div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Status Keaktifan</span>
                <div className="mt-0.5">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${selectedTeacherForDetail.statusAktif ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                    {selectedTeacherForDetail.statusAktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Total Santri Direkomendasikan</span>
                <div className="font-bold text-emerald-700 text-sm mt-0.5">
                  {selectedTeacherForDetail._count?.recommendations || 0} Santri
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-800 mb-2">Daftar Santri Hasil Rekomendasi</h4>
              {(!selectedTeacherForDetail.recommendations || selectedTeacherForDetail.recommendations.length === 0) ? (
                <div className="p-6 text-center text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                  <p className="font-medium text-xs">Belum ada santri yang direkomendasikan oleh guru ini.</p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3 font-semibold">Nama Santri</th>
                        <th className="py-2 px-3 font-semibold">Jenjang Tujuan</th>
                        <th className="py-2 px-3 font-semibold">No Pendaftaran</th>
                        <th className="py-2 px-3 font-semibold">Status Apresiasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedTeacherForDetail.recommendations.map((rec: any) => (
                        <tr key={rec.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-bold text-slate-900">{rec.student?.namaLengkap || '-'}</td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded font-bold bg-slate-100 text-slate-700">
                              {rec.student?.jenjang || '-'}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-600">{rec.student?.noPendaftaran || '-'}</td>
                          <td className="py-2 px-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${rec.paymentStatus === 'Lunas' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                              {rec.paymentStatus === 'Lunas' ? 'Lunas' : 'Belum Dibayar'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedTeacherForDetail(null)}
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
